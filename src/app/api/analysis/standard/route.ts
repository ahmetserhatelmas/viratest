import { after, NextResponse } from "next/server";
import { createClient, createServiceClient } from "@/lib/supabase/server";
import { fileToMarkdown } from "@/lib/documents/parse";
import { maskPii } from "@/lib/pii";
import {
  analyzeDocumentWithAI,
  triggerN8nWebhook,
} from "@/lib/ai/analyze";
import { MAX_DOC_BYTES, type ProcessName } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 60;

function txId() {
  return `tx_${Date.now()}_${Math.random().toString(36).slice(2, 8)}_vira`;
}

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const form = await request.formData();
    const file = form.get("file") as File | null;
    const processName = String(form.get("process") || "") as ProcessName;
    const consent = form.get("consent") === "true";
    const useSample = form.get("sample") === "true";

    if (!["Incident", "Request", "Change"].includes(processName)) {
      return NextResponse.json({ error: "Geçersiz süreç." }, { status: 400 });
    }
    if (!consent) {
      return NextResponse.json(
        { error: "Gizlilik ve veri paylaşımı onayları zorunludur." },
        { status: 400 },
      );
    }

    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("*")
      .eq("id", user.id)
      .maybeSingle();

    if (profileError) {
      return NextResponse.json(
        {
          error: `Profil okunamadı: ${profileError.message}. Supabase SQL migration çalıştırıldı mı?`,
        },
        { status: 500 },
      );
    }

    if (!profile) {
      return NextResponse.json(
        { error: "Profil bulunamadı. Çıkış yapıp tekrar kayıt olun." },
        { status: 400 },
      );
    }

    let buffer: Buffer;
    let filename: string;

    if (useSample) {
      filename = `sample-${processName.toLowerCase()}.md`;
      buffer = Buffer.from(
        `# ${processName} Management Process\n\n## Architecture\nStatuses: New, In Progress, Resolved, Closed.\n\n## Governance\nProcess Owner: IT Operations Manager.\n\n## Metrics\nP1: 4 hours. P2: 8 hours.\n\n## Policy\nEscalate after 2 hours for P1.\n`,
        "utf8",
      );
    } else {
      if (!file) {
        return NextResponse.json({ error: "Dosya gerekli." }, { status: 400 });
      }
      if (file.size > MAX_DOC_BYTES) {
        return NextResponse.json(
          { error: "Maksimum dosya boyutu 25 MB." },
          { status: 400 },
        );
      }
      const allowed = /\.(pdf|docx?|md|txt)$/i;
      if (!allowed.test(file.name)) {
        return NextResponse.json(
          { error: "Yalnızca PDF, DOCX, DOC kabul edilir." },
          { status: 400 },
        );
      }
      buffer = Buffer.from(await file.arrayBuffer());
      filename = file.name;
    }

    const transactionId = txId();
    let markdown = await fileToMarkdown(buffer, filename);
    markdown = maskPii(markdown);

    const { data: existingDocs } = await supabase
      .from("process_documents")
      .select("version_number")
      .eq("profile_id", user.id)
      .eq("process_name", processName)
      .order("version_number", { ascending: false })
      .limit(1);

    const nextVersion =
      existingDocs && existingDocs.length > 0
        ? Number(existingDocs[0].version_number) + 0.1
        : 1.0;
    const versionString = `v${nextVersion.toFixed(1)}`;

    const storagePath = `${user.id}/${processName}/${versionString}-${filename}`;
    const { error: uploadError } = await supabase.storage
      .from("documents")
      .upload(storagePath, buffer, { upsert: true });

    if (uploadError) {
      console.error("storage upload skipped:", uploadError.message);
    }

    const { data: doc, error: docError } = await supabase
      .from("process_documents")
      .insert({
        profile_id: user.id,
        process_name: processName,
        version_string: versionString,
        version_number: nextVersion,
        markdown_content: markdown,
        updated_by_role: "USER_UPLOAD",
        storage_path: storagePath,
        original_filename: filename,
      })
      .select("id")
      .single();

    if (docError) {
      return NextResponse.json(
        {
          error: `Doküman kaydı başarısız: ${docError.message}. SQL migration (001_initial_schema.sql) çalıştırıldı mı?`,
        },
        { status: 500 },
      );
    }

    const { error: txError } = await supabase.from("transactions").insert({
      id: transactionId,
      profile_id: user.id,
      platform_name: profile.itsm_platform || "ServiceNow",
      target_process: processName,
      analysis_type: "standard",
      status: "PROCESSING",
      stage: "Doküman Markdown'a dönüştürüldü, PII maskelendi",
      document_id: doc.id,
    });

    if (txError) {
      return NextResponse.json(
        { error: `İşlem kaydı başarısız: ${txError.message}` },
        { status: 500 },
      );
    }

    after(() =>
      runAnalysis({
        transactionId,
        userId: user.id,
        platform: profile.itsm_platform || "ServiceNow",
        process: processName,
        markdown,
        documentId: doc.id,
      }),
    );

    return NextResponse.json({ transactionId });
  } catch (err) {
    console.error("standard analysis POST failed", err);
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Analiz başlatılamadı (sunucu).",
      },
      { status: 500 },
    );
  }
}

async function runAnalysis(opts: {
  transactionId: string;
  userId: string;
  platform: string;
  process: ProcessName;
  markdown: string;
  documentId: string;
}) {
  let service;
  try {
    service = createServiceClient();
  } catch (err) {
    console.error("service client", err);
    return;
  }

  try {
    await service
      .from("transactions")
      .update({ stage: "Prompt şablonu yükleniyor" })
      .eq("id", opts.transactionId);

    const { data: prompt } = await service
      .from("prompt_templates")
      .select("*")
      .eq("is_active", true)
      .eq("process_name", opts.process)
      .or(`platform_name.eq.${opts.platform},platform_name.eq.ServiceNow`)
      .order("updated_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    const systemPrompt =
      prompt?.system_prompt ||
      "You are Vira AI Auditor. Analyze the ITSM process document.";
    const userPrompt =
      prompt?.user_prompt ||
      "Analyze (platform={{platform}}, process={{process}}):\n\n{{document}}";

    const n8nUrl = process.env.N8N_STANDARD_WEBHOOK_URL;
    if (n8nUrl) {
      await service
        .from("transactions")
        .update({ stage: "n8n Standard_Analysis webhook tetiklendi" })
        .eq("id", opts.transactionId);

      await triggerN8nWebhook(n8nUrl, {
        transaction_id: opts.transactionId,
        profile_id: opts.userId,
        platform: opts.platform,
        process: opts.process,
        markdown: opts.markdown,
        document_id: opts.documentId,
        callback_url: `${process.env.NEXT_PUBLIC_APP_URL}/api/webhooks/n8n`,
      });
      return;
    }

    await service
      .from("transactions")
      .update({ stage: "AI analizi çalışıyor (5 boyut)" })
      .eq("id", opts.transactionId);

    const result = await analyzeDocumentWithAI({
      markdown: opts.markdown,
      platform: opts.platform,
      process: opts.process,
      systemPrompt,
      userPromptTemplate: userPrompt,
    });

    await service.from("analysis_results").upsert({
      transaction_id: opts.transactionId,
      maturity_json: result.maturity_json,
      validation_matrix_json: result.validation_matrix_json,
      synthesis_json: result.synthesis_json,
      data_quality_json: result.data_quality_json,
    });

    await service
      .from("transactions")
      .update({ status: "COMPLETED", stage: "Tamamlandı" })
      .eq("id", opts.transactionId);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Analiz hatası";
    await service
      .from("transactions")
      .update({ status: "FAILED", error_message: message, stage: "Hata" })
      .eq("id", opts.transactionId);
  }
}

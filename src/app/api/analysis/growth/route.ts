import { NextResponse } from "next/server";
import { createClient, createServiceClient } from "@/lib/supabase/server";
import {
  computeDataQuality,
  parseExcel,
  runSynthesis,
  validateExcelColumns,
} from "@/lib/excel/synthesis";
import { demoAnalysis } from "@/lib/ai/analyze";
import type { ProcessName } from "@/lib/types";

function txId() {
  return `tx_${Date.now()}_${Math.random().toString(36).slice(2, 8)}_vira`;
}

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .single();

  if (!profile || profile.tier_status === "STANDARD") {
    return NextResponse.json(
      {
        error:
          "Growth Tier gerekli. Ödeme sonrası bu özellik açılır.",
        code: "TIER_LOCKED",
      },
      { status: 403 },
    );
  }

  const form = await request.formData();
  const file = form.get("file") as File | null;
  const processName = String(form.get("process") || "") as ProcessName;

  if (!file) {
    return NextResponse.json({ error: "Excel dosyası gerekli." }, { status: 400 });
  }
  if (!/\.xlsx?$/i.test(file.name)) {
    return NextResponse.json(
      { error: "Yalnızca .xlsx / .xls kabul edilir." },
      { status: 400 },
    );
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  let parsed;
  try {
    parsed = parseExcel(buffer);
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Excel okunamadı." },
      { status: 400 },
    );
  }

  const missing = validateExcelColumns(parsed.columns);
  if (missing.length > 0) {
    return NextResponse.json(
      {
        error: `Eksik kolonlar: ${missing.join(", ")}`,
        missing,
      },
      { status: 400 },
    );
  }

  const transactionId = txId();
  const storagePath = `${user.id}/excel/${transactionId}-${file.name}`;

  await supabase.storage.from("documents").upload(storagePath, buffer, {
    upsert: true,
  });

  await supabase.from("transactions").insert({
    id: transactionId,
    profile_id: user.id,
    platform_name: profile.itsm_platform || "ServiceNow",
    target_process: processName,
    analysis_type: "growth",
    status: "PROCESSING",
    stage: "Excel kalite skoru hesaplanıyor",
    excel_storage_path: storagePath,
  });

  const quality = computeDataQuality(parsed.rows);
  const synthesis = runSynthesis(parsed.rows);
  const base = demoAnalysis(processName);
  // Mark metrics as having dynamic evidence when excel present
  if (base.maturity_json) {
    base.maturity_json.dynamic_evidence_found = true;
    base.maturity_json.metrics = Math.min(
      100,
      base.maturity_json.metrics + 25,
    );
    base.maturity_json.integration = Math.min(
      100,
      base.maturity_json.integration + 20,
    );
    base.maturity_json.overall =
      (base.maturity_json.architecture +
        base.maturity_json.governance +
        base.maturity_json.metrics +
        base.maturity_json.integration +
        base.maturity_json.policy) /
      5;
  }

  const service = createServiceClient();
  await service.from("analysis_results").upsert({
    transaction_id: transactionId,
    maturity_json: base.maturity_json,
    validation_matrix_json: base.validation_matrix_json,
    synthesis_json: synthesis,
    data_quality_json: quality,
  });

  await service
    .from("transactions")
    .update({ status: "COMPLETED", stage: "Sentez Motoru tamamlandı" })
    .eq("id", transactionId);

  return NextResponse.json({ transactionId });
}

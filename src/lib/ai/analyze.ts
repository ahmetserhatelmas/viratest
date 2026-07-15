import { generateText, Output } from "ai";
import { z } from "zod";
import type {
  AnalysisResultPayload,
  ChecklistItem,
  MaturityScores,
  ProcessName,
} from "@/lib/types";

const analysisSchema = z.object({
  architecture: z.number().min(0).max(100),
  governance: z.number().min(0).max(100),
  metrics: z.number().min(0).max(100),
  integration: z.number().min(0).max(100),
  policy: z.number().min(0).max(100),
  dynamic_evidence_found: z.boolean(),
  phase: z
    .string()
    .describe("Türkçe faz adı, örn: Faz 1 — Temel Uyum"),
  checklist: z.array(
    z.object({
      id: z.string(),
      title: z.string().describe("Türkçe başlık"),
      description: z.string().describe("Türkçe açıklama"),
      severity: z.enum(["green", "yellow", "red"]),
      dimension: z.enum([
        "architecture",
        "governance",
        "metrics",
        "integration",
        "policy",
      ]),
      reason: z
        .string()
        .nullable()
        .describe("Türkçe gerekçe; yoksa null"),
      doc_url: z.string().nullable(),
    }),
  ),
});

const LANGUAGE_RULE = `
ZORUNLU DİL KURALI:
- phase, title, description, reason alanlarının tamamını YALNIZCA Türkçe yaz.
- Doküman İngilizce olsa bile çıktı Türkçe olacak.
- İngilizce başlık/açıklama kullanma.
- Teknik terimler (SLA, RACI, P1, Incident) olduğu gibi kalabilir; cümleler Türkçe olsun.
`.trim();

function isUnreadableDocument(markdown: string): boolean {
  const t = markdown.trim();
  return (
    !t ||
    t.startsWith("(PDF ayrıştırılamadı") ||
    t.startsWith("(boş") ||
    t.length < 40
  );
}

/** Consulting hook: cap metrics/integration when no live evidence */
export function applyScoreCap(scores: MaturityScores): MaturityScores {
  const next = { ...scores };
  if (!next.dynamic_evidence_found) {
    next.integration = Math.min(next.integration, 45);
    next.metrics = Math.min(next.metrics, 50);
  }
  next.overall =
    (next.architecture +
      next.governance +
      next.metrics +
      next.integration +
      next.policy) /
    5;
  return next;
}

export function demoAnalysis(process: ProcessName): AnalysisResultPayload {
  const checklist: ChecklistItem[] = [
    {
      id: "arch-1",
      title: "Durum geçiş kuralları tanımlı",
      description:
        "New → In Progress → Resolved → Closed akışı dokümanda şemalaştırılmış.",
      severity: "green",
      dimension: "architecture",
      doc_url: null,
    },
    {
      id: "gov-1",
      title: "RACI matrisi eksik veya muğlak",
      description:
        "Process Owner ve Process Manager rollerinin net ayrımı belirsiz.",
      severity: "yellow",
      dimension: "governance",
      reason: "Roller madde maddesi halinde listelenmemiş.",
      doc_url:
        "https://www.servicenow.com/docs/bundle/yokohama-it-service-management/page/product/incident-management/concept/c_IncidentManagement.html",
    },
    {
      id: "met-1",
      title: "Öncelik bazlı SLA tablosu yok",
      description:
        "P1–P4 çözüm süreleri tablo halinde tanımlı değil. Statik dokümanda canlı kanıt bulunmadığı için skor kısıtlandı.",
      severity: "red",
      dimension: "metrics",
      reason: "Zorunlu SLA tablosu eksik.",
      doc_url: null,
    },
    {
      id: "int-1",
      title: "Problem / Change tetikleyicileri tanımsız",
      description: `${process} dokümanında Problem veya Change Management geçiş kriterleri yok.`,
      severity: "red",
      dimension: "integration",
      reason: "Entegrasyon arayüzleri belgelenmemiş.",
      doc_url: null,
    },
    {
      id: "pol-1",
      title: "Eskalasyon politikası kısmen tanımlı",
      description: "Eskalasyon süreleri var ancak onay mercileri eksik.",
      severity: "yellow",
      dimension: "policy",
      doc_url: null,
    },
  ];

  const raw: MaturityScores = {
    architecture: 78,
    governance: 62,
    metrics: 70,
    integration: 55,
    policy: 68,
    overall: 0,
    dynamic_evidence_found: false,
    phase: "Faz 1 — Temel Uyum",
  };

  return {
    maturity_json: applyScoreCap(raw),
    validation_matrix_json: checklist,
    synthesis_json: null,
    data_quality_json: null,
  };
}

export async function analyzeDocumentWithAI(params: {
  markdown: string;
  platform: string;
  process: ProcessName;
  systemPrompt: string;
  userPromptTemplate: string;
}): Promise<AnalysisResultPayload> {
  if (
    process.env.DEMO_MODE === "true" ||
    !process.env.AI_GATEWAY_API_KEY
  ) {
    return demoAnalysis(params.process);
  }

  if (isUnreadableDocument(params.markdown)) {
    return {
      maturity_json: applyScoreCap({
        architecture: 20,
        governance: 20,
        metrics: 20,
        integration: 15,
        policy: 20,
        overall: 0,
        dynamic_evidence_found: false,
        phase: "Faz 0 — Doküman okunamadı",
      }),
      validation_matrix_json: [
        {
          id: "parse-1",
          title: "Doküman metni çıkarılamadı",
          description:
            "Yüklenen dosyadan anlamlı metin alınamadı. Tara/scan PDF veya korumalı dosyalarda bu olur. DOCX olarak kaydedip tekrar yükleyin.",
          severity: "red",
          dimension: "architecture",
          reason:
            "PDF/OCR veya ayrıştırma hatası — model düşüklüğü değil, metin çıkarma sorunu.",
          doc_url: null,
        },
      ],
      synthesis_json: null,
      data_quality_json: null,
    };
  }

  const userPrompt = params.userPromptTemplate
    .replace("{{platform}}", params.platform)
    .replace("{{process}}", params.process)
    .replace("{{document}}", params.markdown.slice(0, 80_000));

  // Free AI Gateway credits only unlock a subset of models.
  // Override with AI_MODEL in .env.local (paid credits → any model, e.g. openai/gpt-5.4).
  const model = process.env.AI_MODEL || "openai/gpt-4.1-mini";

  const { output } = await generateText({
    model,
    output: Output.object({ schema: analysisSchema }),
    system: `${params.systemPrompt}\n\n${LANGUAGE_RULE}`,
    prompt: `${userPrompt}\n\n${LANGUAGE_RULE}`,
  });

  if (!output) {
    throw new Error("AI analizi boş sonuç döndürdü.");
  }

  const maturity = applyScoreCap({
    architecture: output.architecture,
    governance: output.governance,
    metrics: output.metrics,
    integration: output.integration,
    policy: output.policy,
    overall: 0,
    dynamic_evidence_found: output.dynamic_evidence_found,
    phase: output.phase,
  });

  return {
    maturity_json: maturity,
    validation_matrix_json: output.checklist,
    synthesis_json: null,
    data_quality_json: null,
  };
}

export async function triggerN8nWebhook(
  url: string,
  payload: Record<string, unknown>,
): Promise<boolean> {
  const secret = process.env.N8N_WEBHOOK_SECRET;
  const res = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(secret ? { "X-Vira-Secret": secret } : {}),
    },
    body: JSON.stringify(payload),
  });
  return res.ok;
}

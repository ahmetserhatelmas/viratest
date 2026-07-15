import { NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";

/** n8n callback — persists analysis JSONB */
export async function POST(request: Request) {
  const secret = process.env.N8N_WEBHOOK_SECRET;
  if (secret) {
    const header = request.headers.get("X-Vira-Secret");
    if (header !== secret) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
  }

  const body = await request.json();
  const {
    transaction_id,
    maturity_json,
    validation_matrix_json,
    synthesis_json,
    data_quality_json,
    status = "COMPLETED",
    error_message,
  } = body;

  if (!transaction_id) {
    return NextResponse.json({ error: "transaction_id required" }, { status: 400 });
  }

  const service = createServiceClient();

  if (status === "FAILED") {
    await service
      .from("transactions")
      .update({
        status: "FAILED",
        error_message: error_message || "n8n failed",
        stage: "Hata",
      })
      .eq("id", transaction_id);
    return NextResponse.json({ ok: true });
  }

  await service.from("analysis_results").upsert({
    transaction_id,
    maturity_json: maturity_json ?? null,
    validation_matrix_json: validation_matrix_json ?? [],
    synthesis_json: synthesis_json ?? null,
    data_quality_json: data_quality_json ?? null,
  });

  await service
    .from("transactions")
    .update({ status: "COMPLETED", stage: "n8n tamamlandı" })
    .eq("id", transaction_id);

  return NextResponse.json({ ok: true });
}

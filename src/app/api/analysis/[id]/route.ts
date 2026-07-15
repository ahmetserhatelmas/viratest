import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { data: tx, error } = await supabase
    .from("transactions")
    .select("*")
    .eq("id", id)
    .eq("profile_id", user.id)
    .single();

  if (error || !tx) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  let result = null;
  if (tx.status === "COMPLETED") {
    const { data } = await supabase
      .from("analysis_results")
      .select("*")
      .eq("transaction_id", id)
      .maybeSingle();
    result = data;
  }

  return NextResponse.json({ transaction: tx, result });
}

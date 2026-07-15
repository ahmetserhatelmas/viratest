import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import type { ItsmPlatform } from "@/lib/types";

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const {
    first_name,
    last_name,
    company_name,
    itsm_platform,
  }: {
    first_name: string;
    last_name: string;
    company_name: string;
    itsm_platform: ItsmPlatform;
  } = body;

  if (!company_name || !itsm_platform) {
    return NextResponse.json(
      { error: "Şirket ve ITSM platformu zorunlu." },
      { status: 400 },
    );
  }

  if (itsm_platform === "Other") {
    await supabase.from("platform_requests").insert({
      profile_id: user.id,
      platform_name: body.other_platform || "Other",
      notes: body.notes || null,
    });
  }

  const { error } = await supabase
    .from("profiles")
    .update({
      first_name,
      last_name,
      company_name,
      itsm_platform,
      onboarding_completed: true,
    })
    .eq("id", user.id);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}

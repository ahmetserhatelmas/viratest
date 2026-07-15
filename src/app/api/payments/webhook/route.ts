import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

/** Stripe/Iyzico-style upgrade webhook (demo: also supports ?demo=1 unlock) */
export async function POST(request: Request) {
  const body = await request.json().catch(() => ({}));
  const supabase = await createClient();

  // Demo unlock from authenticated session
  if (body.demo === true) {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    await supabase
      .from("profiles")
      .update({ tier_status: "GROWTH_ACTIVE" })
      .eq("id", user.id);
    return NextResponse.json({ ok: true, tier: "GROWTH_ACTIVE" });
  }

  // Stripe-like webhook
  if (body.type === "payment_intent.succeeded") {
    const customerId = body.data?.object?.metadata?.customer_id;
    if (customerId) {
      const { createServiceClient } = await import("@/lib/supabase/server");
      const service = createServiceClient();
      await service
        .from("profiles")
        .update({ tier_status: "GROWTH_ACTIVE" })
        .eq("id", customerId);
    }
    return NextResponse.json({ received: true });
  }

  return NextResponse.json({ error: "Unknown event" }, { status: 400 });
}

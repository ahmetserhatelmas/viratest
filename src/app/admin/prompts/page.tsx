import { AppShell } from "@/components/app-shell";
import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";

export default async function AdminPromptsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user!.id)
    .single();

  if (profile?.role !== "admin") {
    redirect("/dashboard");
  }

  const { data: prompts } = await supabase
    .from("prompt_templates")
    .select("*")
    .order("platform_name")
    .order("process_name");

  return (
    <AppShell active="admin">
      <h1 className="text-4xl">Prompt Yönetimi</h1>
      <p className="mt-2 text-sm" style={{ color: "var(--fg-muted)" }}>
        Hardcoded değil — DB’den yönetilir. JSON import/export sonraki iterasyonda.
      </p>
      <ul className="mt-8 space-y-4">
        {(prompts || []).map((p) => (
          <li key={p.id} className="panel p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-xl">
                {p.platform_name} · {p.process_name} · v{p.version}
              </h2>
              <span className={`badge ${p.is_active ? "badge-green" : "badge-yellow"}`}>
                {p.is_active ? "aktif" : "pasif"}
              </span>
            </div>
            <p className="mt-3 text-xs uppercase tracking-wide" style={{ color: "var(--fg-muted)" }}>
              System
            </p>
            <pre className="mt-1 max-h-32 overflow-auto text-xs" style={{ color: "var(--fg-muted)" }}>
              {p.system_prompt}
            </pre>
            <p className="mt-3 text-xs uppercase tracking-wide" style={{ color: "var(--fg-muted)" }}>
              User
            </p>
            <pre className="mt-1 max-h-24 overflow-auto text-xs" style={{ color: "var(--fg-muted)" }}>
              {p.user_prompt}
            </pre>
          </li>
        ))}
      </ul>
    </AppShell>
  );
}

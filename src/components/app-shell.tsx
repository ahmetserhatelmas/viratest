import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { signOut } from "@/app/actions/auth";
import type { Profile } from "@/lib/types";

export async function AppShell({
  children,
  active,
}: {
  children: React.ReactNode;
  active?: string;
}) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .single();

  if (profile && !profile.onboarding_completed) {
    redirect("/onboarding");
  }

  const p = profile as Profile | null;
  const nav = [
    { href: "/dashboard", label: "Özet", id: "dashboard" },
    { href: "/dashboard/upload", label: "Doküman Yükle", id: "upload" },
    { href: "/dashboard/documents", label: "Versiyonlar", id: "documents" },
    { href: "/growth", label: "Growth", id: "growth" },
    ...(p?.role === "admin"
      ? [{ href: "/admin/prompts", label: "Promptlar", id: "admin" }]
      : []),
  ];

  return (
    <div className="flex min-h-full flex-col">
      <header
        className="border-b px-6 py-4"
        style={{ borderColor: "var(--line)" }}
      >
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-4">
          <div className="flex items-center gap-8">
            <Link
              href="/dashboard"
              className="text-xl"
              style={{ fontFamily: "var(--font-display)" }}
            >
              Vira
            </Link>
            <nav className="hidden gap-4 text-sm md:flex">
              {nav.map((item) => (
                <Link
                  key={item.id}
                  href={item.href}
                  style={{
                    color:
                      active === item.id ? "var(--accent)" : "var(--fg-muted)",
                  }}
                >
                  {item.label}
                </Link>
              ))}
            </nav>
          </div>
          <div className="flex items-center gap-3 text-sm">
            <span className="badge badge-green">{p?.tier_status}</span>
            <span style={{ color: "var(--fg-muted)" }}>
              {p?.company_name || user.email}
            </span>
            <form action={signOut}>
              <button
                className="btn btn-ghost"
                type="submit"
                style={{ padding: "0.4rem 0.8rem", fontSize: "0.8rem" }}
              >
                Çıkış
              </button>
            </form>
          </div>
        </div>
      </header>
      <div className="mx-auto w-full max-w-6xl flex-1 px-6 py-8">{children}</div>
    </div>
  );
}

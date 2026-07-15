"use client";

import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { useEffect, useState } from "react";

/** Lightweight client shell when server profile redirect isn't needed */
export function AppShellClient({
  children,
  active,
}: {
  children: React.ReactNode;
  active?: string;
}) {
  const [email, setEmail] = useState<string>("");
  const [tier, setTier] = useState("STANDARD");

  useEffect(() => {
    const supabase = createClient();
    void (async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;
      setEmail(user.email || "");
      const { data } = await supabase
        .from("profiles")
        .select("tier_status,company_name,email")
        .eq("id", user.id)
        .single();
      if (data) {
        setTier(data.tier_status);
        setEmail(data.company_name || data.email);
      }
    })();
  }, []);

  const nav = [
    { href: "/dashboard", label: "Özet", id: "dashboard" },
    { href: "/dashboard/upload", label: "Doküman Yükle", id: "upload" },
    { href: "/dashboard/documents", label: "Versiyonlar", id: "documents" },
    { href: "/growth", label: "Growth", id: "growth" },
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
            <span className="badge badge-green">{tier}</span>
            <span style={{ color: "var(--fg-muted)" }}>{email}</span>
          </div>
        </div>
      </header>
      <div className="mx-auto w-full max-w-6xl flex-1 px-6 py-8">{children}</div>
    </div>
  );
}

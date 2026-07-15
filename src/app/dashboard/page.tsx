import Link from "next/link";
import { AppShell } from "@/components/app-shell";
import { createClient } from "@/lib/supabase/server";

export default async function DashboardPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: txs } = await supabase
    .from("transactions")
    .select("*")
    .eq("profile_id", user!.id)
    .order("created_at", { ascending: false })
    .limit(8);

  return (
    <AppShell active="dashboard">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-4xl">Süreç Sahibi Dashboard</h1>
          <p className="mt-2 text-sm" style={{ color: "var(--fg-muted)" }}>
            Doküman analizi başlatın veya son işlemleri izleyin.
          </p>
        </div>
        <Link href="/dashboard/upload" className="btn btn-primary">
          Süreç Analizini Başlat
        </Link>
      </div>

      <div className="mt-10 grid gap-4 md:grid-cols-3">
        {[
          {
            title: "Standard",
            body: "PDF/Word → Markdown → 5 boyut checklist",
            href: "/dashboard/upload",
          },
          {
            title: "Growth",
            body: "Excel sentezi, SLA sızıntısı, kalite skoru",
            href: "/growth",
          },
          {
            title: "Versiyonlar",
            body: "USER_UPLOAD / VIRA_PLATFORM geçmişi",
            href: "/dashboard/documents",
          },
        ].map((c) => (
          <Link key={c.title} href={c.href} className="panel block p-5 transition hover:border-[rgba(61,214,198,0.35)]">
            <h2 className="text-2xl">{c.title}</h2>
            <p className="mt-2 text-sm" style={{ color: "var(--fg-muted)" }}>
              {c.body}
            </p>
          </Link>
        ))}
      </div>

      <section className="mt-12">
        <h2 className="text-2xl">Son işlemler</h2>
        <div className="mt-4 overflow-hidden rounded-[var(--radius)] border" style={{ borderColor: "var(--line)" }}>
          {(txs || []).length === 0 ? (
            <p className="p-6 text-sm" style={{ color: "var(--fg-muted)" }}>
              Henüz analiz yok. İlk dokümanınızı yükleyin.
            </p>
          ) : (
            <ul>
              {(txs || []).map((tx) => (
                <li
                  key={tx.id}
                  className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3 text-sm last:border-b-0"
                  style={{ borderColor: "var(--line)" }}
                >
                  <div>
                    <div className="font-medium">
                      {tx.target_process} · {tx.platform_name}
                    </div>
                    <div style={{ color: "var(--fg-muted)" }}>
                      {tx.id} · {tx.stage || tx.status}
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <span
                      className={`badge ${
                        tx.status === "COMPLETED"
                          ? "badge-green"
                          : tx.status === "FAILED"
                            ? "badge-red"
                            : "badge-yellow"
                      }`}
                    >
                      {tx.status}
                    </span>
                    <Link href={`/dashboard/analysis/${tx.id}`} style={{ color: "var(--accent)" }}>
                      Aç
                    </Link>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </AppShell>
  );
}

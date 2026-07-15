"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AppShellClient } from "@/components/app-shell-client";
import { createClient } from "@/lib/supabase/client";
import { PROCESSES, type ProcessName } from "@/lib/types";

export default function GrowthPage() {
  const router = useRouter();
  const [tier, setTier] = useState<string>("STANDARD");
  const [platform, setPlatform] = useState("ServiceNow");
  const [process, setProcess] = useState<ProcessName>("Incident");
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const supabase = createClient();
    void (async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;
      const { data } = await supabase
        .from("profiles")
        .select("tier_status,itsm_platform")
        .eq("id", user.id)
        .single();
      if (data) {
        setTier(data.tier_status);
        if (data.itsm_platform && data.itsm_platform !== "Other") {
          setPlatform(data.itsm_platform);
        }
      }
    })();
  }, []);

  const locked = tier === "STANDARD";

  async function unlockDemo() {
    const res = await fetch("/api/payments/webhook", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ demo: true }),
    });
    if (res.ok) {
      setTier("GROWTH_ACTIVE");
    }
  }

  async function start() {
    if (!file) {
      setError("Excel yükleyin.");
      return;
    }
    setLoading(true);
    setError(null);
    const fd = new FormData();
    fd.set("file", file);
    fd.set("process", process);
    const res = await fetch("/api/analysis/growth", { method: "POST", body: fd });
    const data = await res.json();
    setLoading(false);
    if (!res.ok) {
      setError(data.error || "Analiz başarısız");
      return;
    }
    router.push(`/dashboard/analysis/${data.transactionId}`);
  }

  return (
    <AppShellClient active="growth">
      <h1 className="text-4xl">Growth · Adli Excel & Sentez</h1>
      <p className="mt-2 max-w-2xl text-sm" style={{ color: "var(--fg-muted)" }}>
        Platform sabit; süreç seçin, şablonu indirin, doldurup yükleyin (max
        10.000 satır).
      </p>

      {locked && (
        <div className="panel relative mt-8 overflow-hidden p-6">
          <div className="blur-locked space-y-3">
            <div className="h-4 w-2/3 rounded bg-[var(--bg-soft)]" />
            <div className="h-24 rounded bg-[var(--bg-soft)]" />
            <div className="h-4 w-1/2 rounded bg-[var(--bg-soft)]" />
          </div>
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-[rgba(12,18,25,0.55)] p-6 text-center backdrop-blur-[2px]">
            <p className="text-lg">Growth Tier kilitli</p>
            <p className="mt-2 max-w-sm text-sm" style={{ color: "var(--fg-muted)" }}>
              Ödeme webhook’u (`/api/payments/webhook`) veya demo açma ile
              yükseltin.
            </p>
            <button className="btn btn-primary mt-4" onClick={unlockDemo}>
              Demo: Growth’u aç
            </button>
          </div>
        </div>
      )}

      <div className={`mt-8 grid gap-6 lg:grid-cols-2 ${locked ? "opacity-40 pointer-events-none" : ""}`}>
        <div className="panel p-6">
          <label className="label">ITSM Platformu</label>
          <p className="mt-1 text-sm">{platform} (sabit)</p>

          <label className="label mt-6">Süreç</label>
          <div className="mt-2 flex flex-wrap gap-2">
            {PROCESSES.map((p) => (
              <button
                key={p}
                type="button"
                className="btn btn-ghost"
                style={{
                  borderColor: process === p ? "rgba(61,214,198,0.55)" : undefined,
                }}
                onClick={() => setProcess(p)}
              >
                {p}
              </button>
            ))}
          </div>

          <a
            className="btn btn-ghost mt-6 inline-flex"
            href={`/api/templates/excel?process=${process}&platform=${platform}`}
          >
            Excel şablonunu indir
          </a>

          <label className="label mt-6">Doldurulmuş Excel</label>
          <input
            className="input mt-2"
            type="file"
            accept=".xlsx,.xls"
            onChange={(e) => setFile(e.target.files?.[0] || null)}
          />

          {error && (
            <p className="mt-4 text-sm" style={{ color: "var(--danger)" }}>
              {error}
            </p>
          )}

          <button
            className="btn btn-primary mt-6"
            disabled={loading || !file}
            onClick={start}
          >
            {loading ? "Analiz…" : "Veri Analizini Başlat"}
          </button>
        </div>

        <aside className="panel p-6 text-sm" style={{ color: "var(--fg-muted)" }}>
          <h2 className="text-xl text-[var(--fg)]">Zorunlu kolonlar</h2>
          <ul className="mt-3 list-disc space-y-1 pl-5">
            <li>Ticket_ID</li>
            <li>Priority (P1–P4)</li>
            <li>Created_Date / Resolved_Date</li>
            <li>Assignment_Group</li>
            <li>SLA_Status (Met / Breached)</li>
          </ul>
          <p className="mt-4">
            Sentez: SLA sızıntısı + sahipsiz efor. Sonuç ekranında Süreç + Veri
            sekmeleri birleşik gösterilir.
          </p>
        </aside>
      </div>
    </AppShellClient>
  );
}

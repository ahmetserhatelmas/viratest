"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { AppShellClient } from "@/components/app-shell-client";
import { PROCESSES, type ProcessName } from "@/lib/types";

export default function UploadPage() {
  const router = useRouter();
  const [process, setProcess] = useState<ProcessName>("Incident");
  const [file, setFile] = useState<File | null>(null);
  const [privacy, setPrivacy] = useState(false);
  const [share, setShare] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const canStart = useMemo(
    () => privacy && share && !loading,
    [privacy, share, loading],
  );

  async function start(sample = false) {
    setLoading(true);
    setError(null);
    const fd = new FormData();
    fd.set("process", process);
    fd.set("consent", "true");
    if (sample) fd.set("sample", "true");
    else if (file) fd.set("file", file);
    else {
      setError("Dosya seçin veya örnek simülasyonu kullanın.");
      setLoading(false);
      return;
    }

    const res = await fetch("/api/analysis/standard", {
      method: "POST",
      body: fd,
    });
    const text = await res.text();
    let data: { error?: string; transactionId?: string } = {};
    try {
      data = text ? JSON.parse(text) : {};
    } catch {
      setError(
        res.ok
          ? "Sunucu beklenmeyen yanıt verdi."
          : `Sunucu hatası (${res.status}). Supabase migration ve Vercel env’leri kontrol edin.`,
      );
      setLoading(false);
      return;
    }
    setLoading(false);
    if (!res.ok) {
      setError(data.error || "Yükleme başarısız");
      return;
    }
    router.push(`/dashboard/analysis/${data.transactionId}`);
  }

  return (
    <AppShellClient active="upload">
      <h1 className="text-4xl">Doküman Yükleme</h1>
      <p className="mt-2 max-w-2xl text-sm" style={{ color: "var(--fg-muted)" }}>
        Standard Tier: süreç dokümanı (PDF/DOCX, max 25 MB). Growth açıksa
        ayrıca Excel veri analizi için Growth ekranını kullanın.
      </p>

      <div className="mt-8 grid gap-6 lg:grid-cols-[1.2fr_0.8fr]">
        <div className="panel p-6">
          <label className="label">Süreç</label>
          <div className="mt-2 flex flex-wrap gap-2">
            {PROCESSES.map((p) => (
              <button
                key={p}
                type="button"
                className="btn btn-ghost"
                style={{
                  borderColor:
                    process === p ? "rgba(61,214,198,0.55)" : undefined,
                  color: process === p ? "var(--accent)" : undefined,
                }}
                onClick={() => setProcess(p)}
              >
                {p}
              </button>
            ))}
          </div>

          <label className="label mt-6">Süreç dokümanı</label>
          <input
            className="input mt-2"
            type="file"
            accept=".pdf,.doc,.docx,.md,.txt"
            onChange={(e) => setFile(e.target.files?.[0] || null)}
          />
          {file && (
            <p className="mt-2 text-xs" style={{ color: "var(--fg-muted)" }}>
              {file.name} · {(file.size / 1024 / 1024).toFixed(2)} MB
            </p>
          )}

          <div className="mt-6 space-y-3 text-sm">
            <label className="flex items-start gap-2">
              <input
                type="checkbox"
                checked={privacy}
                onChange={(e) => setPrivacy(e.target.checked)}
              />
              <span>Gizlilik politikasını kabul ediyorum (PII maskelenir).</span>
            </label>
            <label className="flex items-start gap-2">
              <input
                type="checkbox"
                checked={share}
                onChange={(e) => setShare(e.target.checked)}
              />
              <span>Veri paylaşımı ve analiz onayını veriyorum.</span>
            </label>
          </div>

          {error && (
            <p className="mt-4 text-sm" style={{ color: "var(--danger)" }}>
              {error}
            </p>
          )}

          <div className="mt-6 flex flex-wrap gap-3">
            <button
              className="btn btn-primary"
              disabled={!canStart || !file}
              onClick={() => start(false)}
            >
              {loading ? "Başlatılıyor…" : "Süreç Analizini Başlat"}
            </button>
            <button
              className="btn btn-ghost"
              disabled={!canStart}
              onClick={() => start(true)}
            >
              Örnek ile simülasyon
            </button>
          </div>
        </div>

        <aside className="panel p-6 text-sm" style={{ color: "var(--fg-muted)" }}>
          <h2 className="text-xl text-[var(--fg)]">Akış</h2>
          <ol className="mt-4 list-decimal space-y-2 pl-4">
            <li>Dosya tipi / boyut validasyonu</li>
            <li>Markdown dönüşümü</li>
            <li>PII maskeleme ([MASKED_PII])</li>
            <li>Prompt şablonu + AI / n8n</li>
            <li>Checklist + olgunluk skorları</li>
          </ol>
        </aside>
      </div>
    </AppShellClient>
  );
}

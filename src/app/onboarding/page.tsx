"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ITSM_PLATFORMS, type ItsmPlatform } from "@/lib/types";

export default function OnboardingPage() {
  const router = useRouter();
  const [platform, setPlatform] = useState<ItsmPlatform>("ServiceNow");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [otherName, setOtherName] = useState("");

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    const fd = new FormData(e.currentTarget);
    const res = await fetch("/api/onboarding", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        first_name: fd.get("first_name"),
        last_name: fd.get("last_name"),
        company_name: fd.get("company_name"),
        itsm_platform: platform,
        other_platform: otherName,
        notes: fd.get("notes"),
      }),
    });
    const data = await res.json();
    setLoading(false);
    if (!res.ok) {
      setError(data.error || "Kayıt başarısız");
      return;
    }
    router.push("/dashboard");
    router.refresh();
  }

  return (
    <main className="mx-auto w-full max-w-lg px-6 py-16">
      <h1 className="text-4xl">Kurulum</h1>
      <p className="mt-2 text-sm" style={{ color: "var(--fg-muted)" }}>
        Şirket bilgisi ve ITSM platformunuzu seçin.
      </p>
      <form onSubmit={onSubmit} className="mt-8 flex flex-col gap-4">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label">Ad</label>
            <input className="input" name="first_name" required />
          </div>
          <div>
            <label className="label">Soyad</label>
            <input className="input" name="last_name" required />
          </div>
        </div>
        <div>
          <label className="label">Şirket</label>
          <input className="input" name="company_name" required />
        </div>
        <div>
          <label className="label">ITSM Platformu</label>
          <div className="mt-2 grid gap-2">
            {ITSM_PLATFORMS.map((p) => (
              <label
                key={p}
                className="panel flex cursor-pointer items-center gap-3 px-4 py-3"
                style={{
                  borderColor:
                    platform === p ? "rgba(61,214,198,0.5)" : undefined,
                }}
              >
                <input
                  type="radio"
                  name="platform"
                  checked={platform === p}
                  onChange={() => setPlatform(p)}
                />
                <span>
                  {p === "Jira"
                    ? "Jira Service Management (JSM)"
                    : p === "BMC_Helix"
                      ? "BMC Helix"
                      : p === "Other"
                        ? "Diğer Platform (talep)"
                        : p}
                </span>
              </label>
            ))}
          </div>
        </div>
        {platform === "Other" && (
          <>
            <div>
              <label className="label">Platform adı</label>
              <input
                className="input"
                value={otherName}
                onChange={(e) => setOtherName(e.target.value)}
                required
              />
            </div>
            <div>
              <label className="label">Notlar</label>
              <textarea className="textarea" name="notes" rows={3} />
            </div>
          </>
        )}
        {error && (
          <p className="text-sm" style={{ color: "var(--danger)" }}>
            {error}
          </p>
        )}
        <button className="btn btn-primary" disabled={loading}>
          {loading ? "Kaydediliyor…" : "Devam et"}
        </button>
      </form>
    </main>
  );
}

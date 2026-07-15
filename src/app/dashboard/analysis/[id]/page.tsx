"use client";

import { useParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { AppShellClient } from "@/components/app-shell-client";
import type {
  ChecklistItem,
  ChecklistSeverity,
  DataQualityResult,
  MaturityScores,
  SynthesisResult,
} from "@/lib/types";

type Filter = "all" | ChecklistSeverity;

export default function AnalysisPage() {
  const params = useParams<{ id: string }>();
  const [status, setStatus] = useState("PROCESSING");
  const [stage, setStage] = useState("Başlatılıyor…");
  const [error, setError] = useState<string | null>(null);
  const [checklist, setChecklist] = useState<ChecklistItem[]>([]);
  const [maturity, setMaturity] = useState<MaturityScores | null>(null);
  const [quality, setQuality] = useState<DataQualityResult | null>(null);
  const [synthesis, setSynthesis] = useState<SynthesisResult | null>(null);
  const [filter, setFilter] = useState<Filter>("all");
  const [tab, setTab] = useState<"process" | "data">("process");

  useEffect(() => {
    let alive = true;
    const poll = async () => {
      const res = await fetch(`/api/analysis/${params.id}`);
      const data = await res.json();
      if (!alive) return;
      if (!res.ok) {
        setError(data.error);
        return;
      }
      setStatus(data.transaction.status);
      setStage(data.transaction.stage || data.transaction.status);
      if (data.transaction.error_message) {
        setError(data.transaction.error_message);
      }
      if (data.result) {
        setChecklist(data.result.validation_matrix_json || []);
        setMaturity(data.result.maturity_json);
        setQuality(data.result.data_quality_json);
        setSynthesis(data.result.synthesis_json);
      }
      if (
        data.transaction.status === "PROCESSING" ||
        data.transaction.status === "PENDING"
      ) {
        setTimeout(poll, 1500);
      }
    };
    void poll();
    return () => {
      alive = false;
    };
  }, [params.id]);

  const filtered = useMemo(() => {
    if (filter === "all") return checklist;
    return checklist.filter((c) => c.severity === filter);
  }, [checklist, filter]);

  const counts = useMemo(
    () => ({
      all: checklist.length,
      red: checklist.filter((c) => c.severity === "red").length,
      yellow: checklist.filter((c) => c.severity === "yellow").length,
      green: checklist.filter((c) => c.severity === "green").length,
    }),
    [checklist],
  );

  return (
    <AppShellClient active="dashboard">
      <h1 className="text-4xl">Analiz Sonucu</h1>
      <p className="mt-2 text-sm" style={{ color: "var(--fg-muted)" }}>
        {params.id}
      </p>

      {(status === "PROCESSING" || status === "PENDING") && (
        <div className="panel mt-8 p-6">
          <div className="flex items-center gap-3">
            <span
              className="inline-block h-3 w-3 animate-pulse rounded-full"
              style={{ background: "var(--accent)" }}
            />
            <span className="font-medium">{stage}</span>
          </div>
          <p className="mt-2 text-sm" style={{ color: "var(--fg-muted)" }}>
            n8n / AI katmanı işliyor. Bu ekranda aşamalar ve hatalar gösterilir.
          </p>
        </div>
      )}

      {error && status === "FAILED" && (
        <div className="panel mt-8 p-6" style={{ borderColor: "rgba(229,115,115,0.4)" }}>
          <p style={{ color: "var(--danger)" }}>{error}</p>
        </div>
      )}

      {status === "COMPLETED" && (
        <>
          {maturity && (
            <div className="mt-8 grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
              {(
                [
                  ["Genel", maturity.overall],
                  ["Mimari", maturity.architecture],
                  ["Yönetişim", maturity.governance],
                  ["Metrik", maturity.metrics],
                  ["Entegrasyon", maturity.integration],
                  ["Politika", maturity.policy],
                ] as const
              ).map(([label, score]) => (
                <div key={label} className="panel p-4 text-center">
                  <div className="text-xs uppercase tracking-wide" style={{ color: "var(--fg-muted)" }}>
                    {label}
                  </div>
                  <div className="mt-1 text-3xl" style={{ fontFamily: "var(--font-display)" }}>
                    {Math.round(score)}
                  </div>
                </div>
              ))}
            </div>
          )}

          {maturity?.phase && (
            <p className="mt-3 text-sm" style={{ color: "var(--warm)" }}>
              {maturity.phase}
              {!maturity.dynamic_evidence_found &&
                " · Statik doküman: metrik/entegrasyon skorları kısıtlandı"}
            </p>
          )}

          <div className="mt-8 flex gap-2">
            <button
              className="btn btn-ghost"
              style={{
                borderColor: tab === "process" ? "rgba(61,214,198,0.5)" : undefined,
              }}
              onClick={() => setTab("process")}
            >
              Süreç Analizi
            </button>
            <button
              className="btn btn-ghost"
              style={{
                borderColor: tab === "data" ? "rgba(61,214,198,0.5)" : undefined,
              }}
              onClick={() => setTab("data")}
            >
              Veri Analizi
            </button>
          </div>

          {tab === "process" && (
            <section className="mt-6">
              <div className="flex flex-wrap gap-2">
                {(
                  [
                    ["all", "Tümü", counts.all],
                    ["red", "Kritik", counts.red],
                    ["yellow", "İyileştirilebilir", counts.yellow],
                    ["green", "Başarılı", counts.green],
                  ] as const
                ).map(([key, label, n]) => (
                  <button
                    key={key}
                    className="btn btn-ghost"
                    style={{
                      borderColor:
                        filter === key ? "rgba(61,214,198,0.5)" : undefined,
                    }}
                    onClick={() => setFilter(key)}
                  >
                    {label} ({n})
                  </button>
                ))}
              </div>

              <ul className="mt-4 space-y-3">
                {filtered.map((item) => (
                  <li
                    key={item.id}
                    className={`panel sev-${item.severity} p-4`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <span className={`badge badge-${item.severity}`}>
                          {item.severity === "green"
                            ? "Başarılı"
                            : item.severity === "yellow"
                              ? "İyileştirilebilir"
                              : "Kritik"}
                        </span>
                        <h3 className="mt-2 text-xl">{item.title}</h3>
                        <p className="mt-1 text-sm" style={{ color: "var(--fg-muted)" }}>
                          {item.description}
                        </p>
                        {item.reason && (
                          <p className="mt-2 text-sm" style={{ color: "var(--warn)" }}>
                            Neden: {item.reason}
                          </p>
                        )}
                      </div>
                      {item.doc_url && (
                        <a
                          href={item.doc_url}
                          target="_blank"
                          rel="noreferrer"
                          className="btn btn-ghost"
                          style={{ fontSize: "0.8rem" }}
                        >
                          Dokümantasyon
                        </a>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {tab === "data" && (
            <section className="mt-6 space-y-4">
              {!quality && !synthesis ? (
                <div className="panel p-6 text-sm" style={{ color: "var(--fg-muted)" }}>
                  Bu işlemde Excel sentezi yok. Growth Tier’da veri analizi
                  yükleyin.
                </div>
              ) : (
                <>
                  {quality && (
                    <div className="panel p-6">
                      <h2 className="text-2xl">Veri kalite skoru: {quality.overall_score}</h2>
                      <div className="mt-4 grid gap-3 sm:grid-cols-3">
                        <div>Static Data %{quality.static_fill_pct}</div>
                        <div>Volume %{quality.volume_fill_pct}</div>
                        <div>Performance %{quality.performance_fill_pct}</div>
                      </div>
                      <ul className="mt-4 space-y-2">
                        {quality.issues.map((issue, i) => (
                          <li key={i} className={`panel sev-${issue.severity} p-3 text-sm`}>
                            <span className="badge badge-yellow">{issue.category}</span>{" "}
                            <strong>{issue.title}</strong> — {issue.description}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {synthesis && (
                    <div className="panel p-6">
                      <h2 className="text-2xl">Sentez Motoru</h2>
                      <p className="mt-2 text-sm" style={{ color: "var(--fg-muted)" }}>
                        {synthesis.summary}
                      </p>
                      {synthesis.unassigned_effort.critical && (
                        <p className="mt-3 text-sm" style={{ color: "var(--danger)" }}>
                          Kritik Risk: Sahipsiz efor {synthesis.unassigned_effort.count} kayıt (
                          {synthesis.unassigned_effort.percentage}%)
                        </p>
                      )}
                      {synthesis.sla_leakage.length > 0 && (
                        <div className="mt-4 overflow-x-auto text-sm">
                          <table className="w-full text-left">
                            <thead>
                              <tr style={{ color: "var(--fg-muted)" }}>
                                <th className="py-2">Ticket</th>
                                <th>Priority</th>
                                <th>Beklenen</th>
                                <th>Gerçek</th>
                                <th>SLA</th>
                              </tr>
                            </thead>
                            <tbody>
                              {synthesis.sla_leakage.slice(0, 20).map((row) => (
                                <tr key={row.ticket_id} className="border-t" style={{ borderColor: "var(--line)" }}>
                                  <td className="py-2">{row.ticket_id}</td>
                                  <td>{row.priority}</td>
                                  <td>{row.expected_hours}s</td>
                                  <td>{row.actual_hours}s</td>
                                  <td>{row.sla_status}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  )}
                </>
              )}
            </section>
          )}
        </>
      )}
    </AppShellClient>
  );
}

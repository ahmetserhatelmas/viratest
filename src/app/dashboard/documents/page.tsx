import { AppShell } from "@/components/app-shell";
import { createClient } from "@/lib/supabase/server";

export default async function DocumentsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: docs } = await supabase
    .from("process_documents")
    .select("*")
    .eq("profile_id", user!.id)
    .order("created_at", { ascending: false });

  return (
    <AppShell active="documents">
      <h1 className="text-4xl">Doküman Versiyonları</h1>
      <p className="mt-2 text-sm" style={{ color: "var(--fg-muted)" }}>
        USER_UPLOAD = siz · VIRA_PLATFORM = AI (Growth/Enterprise). Standard’da
        yalnızca kullanıcı yüklemeleri görünür.
      </p>

      <ul className="mt-8 space-y-3">
        {(docs || []).length === 0 && (
          <li className="panel p-6 text-sm" style={{ color: "var(--fg-muted)" }}>
            Henüz versiyon yok.
          </li>
        )}
        {(docs || []).map((doc) => (
          <li key={doc.id} className="panel p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-xl">
                  {doc.process_name} · {doc.version_string}
                </div>
                <div className="mt-1 text-sm" style={{ color: "var(--fg-muted)" }}>
                  {doc.original_filename || "markdown"} ·{" "}
                  {new Date(doc.created_at).toLocaleString("tr-TR")}
                </div>
              </div>
              <span
                className={`badge ${
                  doc.updated_by_role === "USER_UPLOAD"
                    ? "badge-green"
                    : "badge-yellow"
                }`}
              >
                {doc.updated_by_role === "USER_UPLOAD" ? "Sen" : "AI"}
              </span>
            </div>
            <pre
              className="mt-4 max-h-40 overflow-auto rounded-lg p-3 text-xs"
              style={{ background: "var(--bg-soft)", color: "var(--fg-muted)" }}
            >
              {doc.markdown_content.slice(0, 800)}
              {doc.markdown_content.length > 800 ? "…" : ""}
            </pre>
          </li>
        ))}
      </ul>
    </AppShell>
  );
}

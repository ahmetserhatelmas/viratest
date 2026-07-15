import Link from "next/link";

export default function HomePage() {
  return (
    <main className="flex flex-1 flex-col">
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-6 py-6">
        <div className="text-2xl tracking-tight" style={{ fontFamily: "var(--font-display)" }}>
          Vira
        </div>
        <nav className="flex items-center gap-3">
          <Link href="/login" className="btn btn-ghost">
            Giriş
          </Link>
          <Link href="/signup" className="btn btn-primary">
            Hesap oluştur
          </Link>
        </nav>
      </header>

      <section className="relative mx-auto flex w-full max-w-6xl flex-1 flex-col justify-center px-6 pb-24 pt-10">
        <p
          className="mb-4 text-sm uppercase tracking-[0.2em]"
          style={{ color: "var(--accent)" }}
        >
          AI Auditor Platform
        </p>
        <h1 className="max-w-3xl text-5xl leading-[1.05] md:text-7xl">
          ITSM süreçlerinizi <span style={{ color: "var(--accent)" }}>denetleyin</span>
        </h1>
        <p
          className="mt-6 max-w-xl text-lg leading-relaxed"
          style={{ color: "var(--fg-muted)" }}
        >
          PDF/Word süreç dokümanlarını Markdown’a dönüştürüp yeşil–sarı–kırmızı
          checklist üretin. Growth ile Excel çağrı verisini sentezleyin.
        </p>
        <div className="mt-10 flex flex-wrap gap-3">
          <Link href="/signup" className="btn btn-primary">
            Standard Tier’a başla
          </Link>
          <Link href="/login" className="btn btn-ghost">
            Zaten hesabım var
          </Link>
        </div>

        <div
          className="pointer-events-none absolute inset-x-0 bottom-0 h-40 opacity-40"
          style={{
            background:
              "linear-gradient(90deg, transparent, rgba(61,214,198,0.15), transparent)",
          }}
        />
      </section>
    </main>
  );
}

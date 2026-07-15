"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

export default function SignupPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    const fd = new FormData(e.currentTarget);
    const email = String(fd.get("email"));
    const password = String(fd.get("password"));
    const first_name = String(fd.get("first_name"));
    const last_name = String(fd.get("last_name"));
    const company_name = String(fd.get("company_name"));

    try {
      const supabase = createClient();
      const { error: err } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: { first_name, last_name, company_name },
        },
      });

      if (err) {
        setError(err.message);
        return;
      }
      router.push("/onboarding");
      router.refresh();
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "Kayıt başarısız. Vercel ortam değişkenlerini kontrol edin.",
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-full w-full max-w-md flex-col justify-center px-6 py-16">
      <Link href="/" className="mb-8 text-2xl" style={{ fontFamily: "var(--font-display)" }}>
        Vira
      </Link>
      <h1 className="text-4xl">Hesap oluştur</h1>
      <p className="mt-2 text-sm" style={{ color: "var(--fg-muted)" }}>
        Kurumsal e-posta ile Standard Tier’a başlayın.
      </p>
      <form onSubmit={onSubmit} className="mt-8 flex flex-col gap-4">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label" htmlFor="first_name">Ad</label>
            <input className="input" id="first_name" name="first_name" required />
          </div>
          <div>
            <label className="label" htmlFor="last_name">Soyad</label>
            <input className="input" id="last_name" name="last_name" required />
          </div>
        </div>
        <div>
          <label className="label" htmlFor="company_name">Şirket</label>
          <input className="input" id="company_name" name="company_name" required />
        </div>
        <div>
          <label className="label" htmlFor="email">Kurumsal e-posta</label>
          <input className="input" id="email" name="email" type="email" required />
        </div>
        <div>
          <label className="label" htmlFor="password">Şifre</label>
          <input
            className="input"
            id="password"
            name="password"
            type="password"
            minLength={8}
            required
          />
        </div>
        {error && (
          <p className="text-sm" style={{ color: "var(--danger)" }}>
            {error}
          </p>
        )}
        <button className="btn btn-primary" type="submit" disabled={loading}>
          {loading ? "Oluşturuluyor…" : "Kayıt ol"}
        </button>
      </form>
      <p className="mt-6 text-sm" style={{ color: "var(--fg-muted)" }}>
        Zaten hesabınız var mı?{" "}
        <Link href="/login" style={{ color: "var(--accent)" }}>
          Giriş yapın
        </Link>
      </p>
    </main>
  );
}

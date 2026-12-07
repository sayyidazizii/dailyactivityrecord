"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Loader2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import Logo from "@/components/Logo";

type Mode = "signin" | "signup";

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setInfo(null);
    const supabase = createClient();

    if (mode === "signin") {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      setLoading(false);
      if (error) return setError(translateError(error.message));
      router.replace("/calendar");
      router.refresh();
      return;
    }

    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: { full_name: fullName },
        emailRedirectTo: `${window.location.origin}/auth/callback`,
      },
    });
    setLoading(false);
    if (error) return setError(translateError(error.message));
    if (data.session) {
      router.replace("/calendar");
      router.refresh();
    } else {
      setInfo("Akun dibuat. Cek email kamu untuk konfirmasi, lalu masuk.");
      setMode("signin");
    }
  }

  return (
    <main className="flex min-h-screen flex-col items-center justify-center px-4 py-12">
      <Link href="/" className="mb-8">
        <Logo />
      </Link>
      <div className="card w-full max-w-[400px] p-7">
        <h1 className="text-[22px] font-bold tracking-[-0.242px]">
          {mode === "signin" ? "Masuk ke akunmu" : "Buat akun baru"}
        </h1>
        <p className="mt-1 text-sm text-graphite">
          {mode === "signin"
            ? "Lanjutkan mencatat aktivitas harianmu."
            : "Gratis. Datamu hanya milikmu, kecuali kamu jadikan profil publik."}
        </p>

        <form onSubmit={onSubmit} className="mt-6 space-y-4">
          {mode === "signup" && (
            <div className="space-y-1.5">
              <label className="label" htmlFor="name">Nama lengkap</label>
              <input id="name" className="input" value={fullName}
                onChange={(e) => setFullName(e.target.value)} placeholder="Nama kamu" autoComplete="name" />
            </div>
          )}
          <div className="space-y-1.5">
            <label className="label" htmlFor="email">Email</label>
            <input id="email" type="email" required className="input" value={email}
              onChange={(e) => setEmail(e.target.value)} placeholder="kamu@email.com" autoComplete="email" />
          </div>
          <div className="space-y-1.5">
            <label className="label" htmlFor="password">Password</label>
            <input id="password" type="password" required minLength={6} className="input" value={password}
              onChange={(e) => setPassword(e.target.value)} placeholder="Minimal 6 karakter"
              autoComplete={mode === "signin" ? "current-password" : "new-password"} />
          </div>

          {error && <p className="rounded-md bg-[#fde5e1] px-3 py-2 text-sm text-vermillion">{error}</p>}
          {info && <p className="rounded-md bg-skytint px-3 py-2 text-sm text-notion">{info}</p>}

          <button type="submit" disabled={loading} className="btn btn-primary w-full py-2">
            {loading && <Loader2 size={16} className="animate-spin" />}
            {mode === "signin" ? "Masuk" : "Daftar"}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-graphite">
          {mode === "signin" ? "Belum punya akun? " : "Sudah punya akun? "}
          <button
            type="button"
            className="font-medium text-notion hover:underline"
            onClick={() => {
              setMode(mode === "signin" ? "signup" : "signin");
              setError(null);
            }}
          >
            {mode === "signin" ? "Daftar" : "Masuk"}
          </button>
        </p>
      </div>
    </main>
  );
}

function translateError(msg: string) {
  const m = msg.toLowerCase();
  if (m.includes("invalid login")) return "Email atau password salah.";
  if (m.includes("already registered")) return "Email ini sudah terdaftar. Silakan masuk.";
  if (m.includes("email not confirmed")) return "Email belum dikonfirmasi. Cek kotak masukmu.";
  if (m.includes("password")) return "Password minimal 6 karakter.";
  return msg;
}

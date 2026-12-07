"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ArrowLeft, KeyRound, Loader2, MailCheck } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import Logo from "@/components/Logo";

type Mode = "signin" | "signup" | "check-email" | "forgot" | "forgot-sent";

const RESEND_COOLDOWN = 60;

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [needsConfirm, setNeedsConfirm] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [resending, setResending] = useState(false);

  // Pesan dari redirect (mis. link verifikasi kedaluwarsa)
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const err = q.get("error");
    if (q.get("mode") === "forgot") setMode("forgot");
    if (err === "verify" || err === "auth") {
      setError("Link verifikasi tidak valid atau sudah kedaluwarsa. Masuk untuk mengirim ulang email verifikasi.");
    }
    if (err === "recovery") {
      setMode("forgot");
      setError("Link reset password tidak valid atau sudah kedaluwarsa. Minta link baru di bawah.");
    }
  }, []);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  const redirectTo = () => `${window.location.origin}/auth/callback`;

  async function resend() {
    if (!email || cooldown > 0) return;
    setResending(true);
    setError(null);
    const { error } = await createClient().auth.resend({
      type: "signup",
      email,
      options: { emailRedirectTo: redirectTo() },
    });
    setResending(false);
    if (error) return setError(translateError(error.message));
    setInfo(`Email verifikasi dikirim ulang ke ${email}.`);
    setCooldown(RESEND_COOLDOWN);
  }

  async function sendReset(e?: React.FormEvent) {
    e?.preventDefault();
    if (!email || cooldown > 0) return;
    setLoading(true);
    setError(null);
    setInfo(null);
    const { error } = await createClient().auth.resetPasswordForEmail(email, {
      // dipakai bila template email masih bawaan ({{ .ConfirmationURL }})
      redirectTo: `${window.location.origin}/auth/callback?next=/reset-password`,
    });
    setLoading(false);
    if (error) return setError(translateError(error.message));
    setMode("forgot-sent");
    setCooldown(RESEND_COOLDOWN);
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setInfo(null);
    setNeedsConfirm(false);
    const supabase = createClient();

    if (mode === "signin") {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      setLoading(false);
      if (error) {
        if (error.message.toLowerCase().includes("email not confirmed")) setNeedsConfirm(true);
        return setError(translateError(error.message));
      }
      await logLogin("Email & password");
      router.replace("/feed");
      router.refresh();
      return;
    }

    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: { full_name: fullName },
        emailRedirectTo: redirectTo(),
      },
    });
    setLoading(false);
    if (error) return setError(translateError(error.message));

    // Supabase mengembalikan user tanpa identities bila email sudah terdaftar
    if (data.user && data.user.identities?.length === 0) {
      setMode("signin");
      return setError("Email ini sudah terdaftar. Silakan masuk.");
    }

    if (data.session) {
      await logLogin("Daftar akun baru");
      router.replace("/feed");
      router.refresh();
    } else {
      setMode("check-email");
      setCooldown(RESEND_COOLDOWN);
    }
  }

  if (mode === "forgot" || mode === "forgot-sent") {
    const sent = mode === "forgot-sent";
    return (
      <Shell>
        <button
          onClick={() => {
            setMode("signin");
            setError(null);
            setInfo(null);
          }}
          className="-mt-1 mb-4 inline-flex items-center gap-1 text-sm text-graphite hover:text-ink"
        >
          <ArrowLeft size={15} /> Kembali ke masuk
        </button>
        <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-skytint text-notion">
          {sent ? <MailCheck size={24} /> : <KeyRound size={22} />}
        </div>
        <h1 className="mt-4 text-[22px] font-bold tracking-[-0.242px]">{sent ? "Cek email kamu" : "Lupa password?"}</h1>
        {sent ? (
          <>
            <p className="mt-2 text-sm text-graphite">
              Jika <span className="font-medium text-ink">{email}</span> terdaftar, kami sudah mengirim link untuk membuat
              password baru. Link berlaku 1 jam dan bisa dibuka dari perangkat mana saja.
            </p>
            <p className="mt-2 text-xs text-stone">Tidak ada di kotak masuk? Cek folder Spam atau Promosi.</p>
            {error && <p className="mt-4 rounded-md bg-[#fde5e1] px-3 py-2 text-sm text-vermillion">{error}</p>}
            <button
              onClick={() => sendReset()}
              disabled={loading || cooldown > 0}
              className="btn btn-ghost-blue mt-6 w-full py-2"
            >
              {loading && <Loader2 size={16} className="animate-spin" />}
              {cooldown > 0 ? `Kirim ulang dalam ${cooldown} dtk` : "Kirim ulang link"}
            </button>
          </>
        ) : (
          <>
            <p className="mt-1 text-sm text-graphite">
              Masukkan email akunmu. Kami akan mengirim link untuk membuat password baru.
            </p>
            <form onSubmit={sendReset} className="mt-6 space-y-4">
              <div className="space-y-1.5">
                <label className="label" htmlFor="forgot-email">Email</label>
                <input
                  id="forgot-email"
                  type="email"
                  required
                  autoFocus
                  className="input"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="kamu@email.com"
                  autoComplete="email"
                />
              </div>
              {error && <p className="rounded-md bg-[#fde5e1] px-3 py-2 text-sm text-vermillion">{error}</p>}
              <button type="submit" disabled={loading || cooldown > 0} className="btn btn-primary w-full py-2">
                {loading && <Loader2 size={16} className="animate-spin" />}
                {cooldown > 0 ? `Tunggu ${cooldown} dtk` : "Kirim link reset"}
              </button>
            </form>
          </>
        )}
      </Shell>
    );
  }

  if (mode === "check-email") {
    return (
      <Shell>
        <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-skytint text-notion">
          <MailCheck size={24} />
        </div>
        <h1 className="mt-4 text-[22px] font-bold tracking-[-0.242px]">Cek email kamu</h1>
        <p className="mt-2 text-sm text-graphite">
          Kami mengirim link verifikasi ke <span className="font-medium text-ink">{email}</span>. Klik link itu untuk
          mengaktifkan akun. Kamu bisa membukanya dari perangkat mana saja.
        </p>
        <p className="mt-2 text-xs text-stone">Tidak ada di kotak masuk? Cek folder Spam atau Promosi.</p>

        {error && <p className="mt-4 rounded-md bg-[#fde5e1] px-3 py-2 text-sm text-vermillion">{error}</p>}
        {info && <p className="mt-4 rounded-md bg-skytint px-3 py-2 text-sm text-notion">{info}</p>}

        <button onClick={resend} disabled={resending || cooldown > 0} className="btn btn-ghost-blue mt-6 w-full py-2">
          {resending && <Loader2 size={16} className="animate-spin" />}
          {cooldown > 0 ? `Kirim ulang dalam ${cooldown} dtk` : "Kirim ulang email"}
        </button>
        <button
          onClick={() => {
            setMode("signin");
            setError(null);
            setInfo(null);
          }}
          className="btn btn-ghost mt-2 w-full"
        >
          Sudah verifikasi? Masuk
        </button>
      </Shell>
    );
  }

  return (
    <Shell>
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
          <div className="flex items-center justify-between">
            <label className="label" htmlFor="password">Password</label>
            {mode === "signin" && (
              <button
                type="button"
                onClick={() => {
                  setMode("forgot");
                  setError(null);
                  setInfo(null);
                  setNeedsConfirm(false);
                }}
                className="text-[12px] font-medium text-notion hover:underline"
              >
                Lupa password?
              </button>
            )}
          </div>
          <input id="password" type="password" required minLength={6} className="input" value={password}
            onChange={(e) => setPassword(e.target.value)} placeholder="Minimal 6 karakter"
            autoComplete={mode === "signin" ? "current-password" : "new-password"} />
        </div>

        {error && (
          <div className="rounded-md bg-[#fde5e1] px-3 py-2 text-sm text-vermillion">
            {error}
            {!needsConfirm && mode === "signin" && error === "Email atau password salah." && (
              <button
                type="button"
                onClick={() => {
                  setMode("forgot");
                  setError(null);
                }}
                className="mt-1 block font-medium underline"
              >
                Lupa password? Reset di sini
              </button>
            )}
            {needsConfirm && (
              <button
                type="button"
                onClick={resend}
                disabled={resending || cooldown > 0}
                className="mt-1 block font-medium underline disabled:no-underline disabled:opacity-60"
              >
                {cooldown > 0 ? `Kirim ulang dalam ${cooldown} dtk` : "Kirim ulang email verifikasi"}
              </button>
            )}
          </div>
        )}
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
            setInfo(null);
            setNeedsConfirm(false);
          }}
        >
          {mode === "signin" ? "Daftar" : "Masuk"}
        </button>
      </p>
    </Shell>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center px-4 py-12">
      <Link href="/" className="mb-8">
        <Logo />
      </Link>
      <div className="card w-full max-w-[400px] p-6 sm:p-7">{children}</div>
    </main>
  );
}

async function logLogin(detail: string) {
  try {
    await fetch("/api/log", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ event: "login", detail }),
    });
  } catch {
    // abaikan
  }
}

function translateError(msg: string) {
  const m = msg.toLowerCase();
  if (m.includes("invalid login")) return "Email atau password salah.";
  if (m.includes("already registered")) return "Email ini sudah terdaftar. Silakan masuk.";
  if (m.includes("email not confirmed")) return "Email belum diverifikasi. Cek kotak masukmu.";
  if (m.includes("rate limit") || m.includes("too many") || m.includes("security purposes"))
    return "Terlalu banyak percobaan. Tunggu sebentar lalu coba lagi.";
  if (m.includes("password")) return "Password minimal 6 karakter.";
  return msg;
}

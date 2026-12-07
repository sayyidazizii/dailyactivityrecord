"use client";

import { useState } from "react";
import { Check, Eye, EyeOff, Loader2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

const MIN = 8;

/** Form password baru + konfirmasi. Dipakai di /reset-password dan Pengaturan. */
export default function PasswordForm({
  submitLabel = "Simpan password",
  onDone,
}: {
  submitLabel?: string;
  onDone?: () => void;
}) {
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [show, setShow] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ok, setOk] = useState(false);

  const checks = [
    { label: `Minimal ${MIN} karakter`, pass: password.length >= MIN },
    { label: "Ada huruf dan angka", pass: /[a-zA-Z]/.test(password) && /\d/.test(password) },
    { label: "Kedua password sama", pass: password.length > 0 && password === confirm },
  ];
  const valid = checks.every((c) => c.pass);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!valid) return;
    setSaving(true);
    setError(null);
    const { error } = await createClient().auth.updateUser({ password });
    setSaving(false);
    if (error) {
      const m = error.message.toLowerCase();
      setError(
        m.includes("different from the old")
          ? "Password baru harus berbeda dari password lama."
          : m.includes("session") || m.includes("jwt")
            ? "Sesi sudah habis. Minta link reset password yang baru."
            : m.includes("weak") || m.includes("password should")
              ? "Password terlalu lemah. Gunakan kombinasi yang lebih kuat."
              : error.message,
      );
      return;
    }
    setOk(true);
    setPassword("");
    setConfirm("");
    onDone?.();
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="space-y-1.5">
        <label className="label" htmlFor="new-password">Password baru</label>
        <div className="relative">
          <input
            id="new-password"
            type={show ? "text" : "password"}
            className="input pr-10"
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
              setOk(false);
            }}
            autoComplete="new-password"
            placeholder={`Minimal ${MIN} karakter`}
          />
          <button
            type="button"
            onClick={() => setShow(!show)}
            className="absolute top-1/2 right-1.5 -translate-y-1/2 icon-btn h-7 w-7"
            aria-label={show ? "Sembunyikan password" : "Tampilkan password"}
          >
            {show ? <EyeOff size={15} /> : <Eye size={15} />}
          </button>
        </div>
      </div>
      <div className="space-y-1.5">
        <label className="label" htmlFor="confirm-password">Ulangi password baru</label>
        <input
          id="confirm-password"
          type={show ? "text" : "password"}
          className="input"
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          autoComplete="new-password"
        />
      </div>

      <ul className="space-y-1">
        {checks.map((c) => (
          <li key={c.label} className={`flex items-center gap-2 text-[13px] ${c.pass ? "text-[#17603f]" : "text-stone"}`}>
            <span
              className={`flex h-4 w-4 items-center justify-center rounded-full ${c.pass ? "bg-[#ddf3e7]" : "bg-canvas"}`}
            >
              {c.pass && <Check size={11} strokeWidth={3} />}
            </span>
            {c.label}
          </li>
        ))}
      </ul>

      {error && <p className="rounded-md bg-[#fde5e1] px-3 py-2 text-sm text-vermillion">{error}</p>}
      {ok && <p className="rounded-md bg-[#ddf3e7] px-3 py-2 text-sm text-[#17603f]">Password berhasil diubah.</p>}

      <button type="submit" disabled={!valid || saving} className="btn btn-primary w-full py-2">
        {saving && <Loader2 size={16} className="animate-spin" />}
        {submitLabel}
      </button>
    </form>
  );
}

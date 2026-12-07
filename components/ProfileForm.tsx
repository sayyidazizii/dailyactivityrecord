"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Check, Copy, ExternalLink, Globe, Loader2, Lock } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { Profile } from "@/lib/types";
import Avatar from "./Avatar";

export default function ProfileForm({ profile, email }: { profile: Profile; email: string }) {
  const router = useRouter();
  const [username, setUsername] = useState(profile.username);
  const [fullName, setFullName] = useState(profile.full_name ?? "");
  const [bio, setBio] = useState(profile.bio ?? "");
  const [isPublic, setIsPublic] = useState(profile.is_public);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [copied, setCopied] = useState(false);

  const validUsername = /^[a-z0-9_]{3,30}$/.test(username);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!validUsername) return;
    setSaving(true);
    setMsg(null);
    const supabase = createClient();
    const { error } = await supabase
      .from("profiles")
      .update({
        username,
        full_name: fullName.trim() || null,
        bio: bio.trim() || null,
        is_public: isPublic,
      })
      .eq("id", profile.id);
    setSaving(false);
    if (error) {
      setMsg({
        ok: false,
        text: error.code === "23505" ? "Username sudah dipakai orang lain." : error.message,
      });
      return;
    }
    setMsg({ ok: true, text: "Tersimpan." });
    router.refresh();
  }

  const [origin, setOrigin] = useState("");
  useEffect(() => setOrigin(window.location.origin), []);
  const publicUrl = `${origin}/u/${profile.username}`;

  return (
    <form onSubmit={save} className="mt-8 space-y-6">
      <section className="card p-4 sm:p-6">
        <div className="flex items-center gap-4">
          <Avatar name={fullName || username} size={56} />
          <div className="min-w-0">
            <p className="truncate text-lg font-semibold">{fullName || username}</p>
            <p className="truncate text-sm text-stone">{email}</p>
          </div>
        </div>

        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label className="label" htmlFor="fullname">Nama lengkap</label>
            <input id="fullname" className="input" maxLength={80} value={fullName} onChange={(e) => setFullName(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <label className="label" htmlFor="username">Username</label>
            <div className="relative">
              <span className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-sm text-stone">@</span>
              <input
                id="username"
                className="input pl-6"
                value={username}
                onChange={(e) => setUsername(e.target.value.toLowerCase())}
              />
            </div>
            {!validUsername && (
              <p className="text-xs text-vermillion">3–30 karakter: huruf kecil, angka, atau _</p>
            )}
          </div>
        </div>
        <div className="mt-4 space-y-1.5">
          <label className="label" htmlFor="bio">Bio</label>
          <textarea
            id="bio"
            className="input resize-none"
            rows={3}
            maxLength={280}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            placeholder="Contoh: Software engineer, sedang belajar bahasa Jepang, lari 3x seminggu."
          />
          <p className="text-right text-xs text-stone">{bio.length}/280</p>
        </div>
      </section>

      <section className="card p-4 sm:p-6">
        <div className="flex items-start gap-4">
          <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${isPublic ? "bg-skytint text-notion" : "bg-canvas text-graphite"}`}>
            {isPublic ? <Globe size={20} /> : <Lock size={20} />}
          </div>
          <div className="flex-1">
            <h2 className="font-semibold">Profil publik</h2>
            <p className="mt-0.5 text-sm text-graphite">
              {isPublic
                ? "Siapa pun dengan tautan bisa melihat kalender & foto aktivitasmu (hanya lihat, tidak bisa mengubah)."
                : "Hanya kamu yang bisa melihat aktivitasmu."}
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={isPublic}
            onClick={() => setIsPublic(!isPublic)}
            className={`relative h-6 w-11 shrink-0 rounded-full transition-colors duration-200 ${isPublic ? "bg-notion" : "bg-black/20"}`}
          >
            <span
              className={`absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform duration-200 ${
                isPublic ? "translate-x-5" : ""
              }`}
            />
          </button>
        </div>

        {profile.is_public && (
          <div className="mt-5 flex items-center gap-2 rounded-lg bg-canvas p-2 pl-3">
            <span className="min-w-0 flex-1 truncate text-sm text-graphite">{publicUrl}</span>
            <button
              type="button"
              className="icon-btn"
              onClick={() => {
                navigator.clipboard.writeText(publicUrl);
                setCopied(true);
                setTimeout(() => setCopied(false), 1500);
              }}
              title="Salin tautan"
            >
              {copied ? <Check size={16} /> : <Copy size={16} />}
            </button>
            <Link href={`/u/${profile.username}`} className="icon-btn" title="Buka">
              <ExternalLink size={16} />
            </Link>
          </div>
        )}
      </section>

      <div className="flex items-center justify-end gap-3">
        {msg && <span className={`text-sm ${msg.ok ? "text-[#17603f]" : "text-vermillion"}`}>{msg.text}</span>}
        <button type="submit" className="btn btn-primary" disabled={saving || !validUsername}>
          {saving && <Loader2 size={15} className="animate-spin" />} Simpan
        </button>
      </div>
    </form>
  );
}

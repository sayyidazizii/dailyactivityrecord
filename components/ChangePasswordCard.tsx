"use client";

import { useState } from "react";
import { KeyRound } from "lucide-react";
import PasswordForm from "./PasswordForm";

export default function ChangePasswordCard() {
  const [open, setOpen] = useState(false);
  return (
    <section id="password" className="card mt-6 scroll-mt-6 p-4 sm:p-6">
      <div className="flex items-start gap-4">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-canvas text-graphite">
          <KeyRound size={20} />
        </div>
        <div className="min-w-0 flex-1">
          <h2 className="font-semibold">Password</h2>
          <p className="mt-0.5 text-sm text-graphite">Ganti password untuk masuk ke akunmu.</p>
        </div>
        {!open && (
          <button onClick={() => setOpen(true)} className="btn btn-outline shrink-0 rounded-lg">
            Ubah
          </button>
        )}
      </div>
      {open && (
        <div className="mt-5 border-t border-line pt-5">
          <PasswordForm submitLabel="Simpan password baru" />
          <button onClick={() => setOpen(false)} className="btn btn-ghost mt-2 w-full">
            Tutup
          </button>
        </div>
      )}
    </section>
  );
}

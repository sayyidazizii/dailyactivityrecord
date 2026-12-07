import type { Metadata } from "next";
import Link from "next/link";
import { KeyRound } from "lucide-react";
import Logo from "@/components/Logo";
import ResetPasswordClient from "./ResetPasswordClient";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Buat password baru" };

export default async function ResetPasswordPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center px-4 py-12">
      <Link href="/" className="mb-8">
        <Logo />
      </Link>
      <div className="card w-full max-w-[400px] p-6 sm:p-7">
        <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-skytint text-notion">
          <KeyRound size={22} />
        </div>
        {user ? (
          <>
            <h1 className="mt-4 text-[22px] font-bold tracking-[-0.242px]">Buat password baru</h1>
            <p className="mt-1 mb-6 text-sm text-graphite">
              Untuk akun <span className="font-medium text-ink">{user.email}</span>.
            </p>
            <ResetPasswordClient />
          </>
        ) : (
          <>
            <h1 className="mt-4 text-[22px] font-bold tracking-[-0.242px]">Link tidak valid</h1>
            <p className="mt-2 text-sm text-graphite">
              Link reset password sudah kedaluwarsa atau sudah dipakai. Minta link baru dari halaman masuk.
            </p>
            <Link href="/login?mode=forgot" className="btn btn-primary mt-6 w-full py-2">
              Minta link baru
            </Link>
          </>
        )}
      </div>
    </main>
  );
}

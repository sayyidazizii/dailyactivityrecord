import type { Metadata } from "next";
import { redirect } from "next/navigation";
import AppShell from "@/components/AppShell";
import ProfileForm from "@/components/ProfileForm";
import CategoryManager from "@/components/CategoryManager";
import AccessLogList from "@/components/AccessLogList";
import ChangePasswordCard from "@/components/ChangePasswordCard";
import { getSessionProfile } from "@/lib/auth";

export const metadata: Metadata = { title: "Pengaturan" };

export default async function SettingsPage() {
  const { user, profile } = await getSessionProfile();
  if (!user) redirect("/login");

  return (
    <AppShell profile={profile}>
      <div className="scroll-thin flex-1 overflow-y-auto">
        <div className="mx-auto max-w-[680px] px-3 py-6 sm:px-5 sm:py-10">
          <h1 className="text-[26px] font-bold tracking-[-0.03em] sm:text-[32px]">Pengaturan</h1>
          <p className="mt-1 text-graphite">Atur profil dan siapa yang bisa melihat aktivitasmu.</p>
          {profile ? (
            <>
              <ProfileForm profile={profile} email={user.email ?? ""} />
              <CategoryManager userId={user.id} />
              <ChangePasswordCard />
              <AccessLogList userId={user.id} />
            </>
          ) : (
            <p className="mt-6 rounded-md bg-[#fde5e1] px-3 py-2 text-sm text-vermillion">
              Profil belum dibuat. Pastikan <code>supabase/schema.sql</code> sudah dijalankan, lalu daftar ulang.
            </p>
          )}
        </div>
      </div>
    </AppShell>
  );
}

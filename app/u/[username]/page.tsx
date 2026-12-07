import type { Metadata } from "next";
import Link from "next/link";
import { Globe, Lock, Settings } from "lucide-react";
import AppShell from "@/components/AppShell";
import Avatar from "@/components/Avatar";
import CalendarApp from "@/components/calendar/CalendarApp";
import { getSessionProfile } from "@/lib/auth";
import type { Profile } from "@/lib/types";

type Params = { params: Promise<{ username: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { username } = await params;
  return { title: `@${username}` };
}

export default async function PublicProfilePage({ params }: Params) {
  const { username } = await params;
  const { supabase, user, profile: me } = await getSessionProfile();

  // RLS: hanya mengembalikan profil jika publik atau milik sendiri
  const { data } = await supabase
    .from("profiles")
    .select("*")
    .eq("username", username.toLowerCase())
    .maybeSingle();
  const profile = data as Profile | null;
  const isOwner = !!user && profile?.id === user.id;

  if (!profile) {
    return (
      <AppShell profile={me}>
        <div className="flex flex-1 items-center justify-center p-6">
          <div className="card max-w-[420px] p-8 text-center">
            <Lock className="mx-auto text-stone" size={28} />
            <h1 className="mt-3 text-[22px] font-bold tracking-[-0.242px]">Profil tidak tersedia</h1>
            <p className="mt-2 text-sm text-graphite">
              Profil @{username} tidak ditemukan atau disetel privat oleh pemiliknya.
            </p>
            <Link href="/explore" className="btn btn-ghost-blue mt-5">Jelajahi profil lain</Link>
          </div>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell profile={me}>
      <div className="flex min-h-0 flex-1 flex-col">
        <div className="flex flex-wrap items-center gap-4 border-b border-line bg-canvas/60 px-5 py-4">
          <Avatar name={profile.full_name || profile.username} size={48} />
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <h1 className="truncate text-[20px] font-bold tracking-[-0.02em]">{profile.full_name || profile.username}</h1>
              {profile.is_public ? (
                <span className="pill bg-skytint text-notion"><Globe size={11} /> Publik</span>
              ) : (
                <span className="pill bg-canvas text-graphite"><Lock size={11} /> Privat</span>
              )}
            </div>
            <p className="text-sm text-stone">@{profile.username}</p>
            {profile.bio && <p className="mt-1 max-w-[640px] text-sm text-graphite">{profile.bio}</p>}
          </div>
          {isOwner && (
            <Link href="/settings" className="btn btn-outline">
              <Settings size={14} /> Atur profil
            </Link>
          )}
        </div>
        {isOwner && !profile.is_public && (
          <div className="border-b border-line bg-[#fff3d6] px-5 py-2 text-sm text-[#7a4e00]">
            Profilmu masih privat. Orang lain tidak bisa melihat halaman ini. Aktifkan di{" "}
            <Link href="/settings" className="font-medium underline">Pengaturan</Link>.
          </div>
        )}
        <CalendarApp ownerId={profile.id} editable={isOwner} />
      </div>
    </AppShell>
  );
}

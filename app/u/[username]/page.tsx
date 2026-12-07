import type { Metadata } from "next";
import Link from "next/link";
import { CalendarDays, Globe, Lock, Pencil } from "lucide-react";
import AppShell from "@/components/AppShell";
import AccessLogger from "@/components/AccessLogger";
import ActivityChart from "@/components/profile/ActivityChart";
import Avatar from "@/components/Avatar";
import CalendarApp from "@/components/calendar/CalendarApp";
import Feed from "@/components/feed/Feed";
import PhotosTab from "@/components/profile/PhotosTab";
import ProfileNow from "@/components/profile/ProfileNow";
import { getSessionProfile } from "@/lib/auth";
import { MONTHS } from "@/lib/date";
import type { Profile } from "@/lib/types";

type Props = {
  params: Promise<{ username: string }>;
  searchParams: Promise<{ tab?: string }>;
};

const TABS = [
  { key: "aktivitas", label: "Aktivitas" },
  { key: "foto", label: "Foto" },
  { key: "kalender", label: "Kalender" },
] as const;
type TabKey = (typeof TABS)[number]["key"];

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { username } = await params;
  return { title: `@${username}` };
}

export default async function ProfilePage({ params, searchParams }: Props) {
  const { username } = await params;
  const { tab: rawTab } = await searchParams;
  const tab: TabKey = TABS.some((t) => t.key === rawTab) ? (rawTab as TabKey) : "aktivitas";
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
        <div className="flex flex-1 items-center justify-center bg-canvas p-6">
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

  const [{ count: activityCount }, { count: photoCount }] = await Promise.all([
    supabase
      .from("activities")
      .select("id", { count: "exact", head: true })
      .eq("user_id", profile.id)
      .eq("is_posted", true),
    supabase
      .from("activity_photos")
      .select("id, activity:activities!inner(is_posted)", { count: "exact", head: true })
      .eq("user_id", profile.id)
      .eq("activity.is_posted", true),
  ]);

  const name = profile.full_name || profile.username;
  const firstName = name.split(/\s+/)[0];
  const joined = new Date(profile.created_at);
  const joinedText = `${MONTHS[joined.getMonth()]} ${joined.getFullYear()}`;

  return (
    <AppShell profile={me}>
      {user && <AccessLogger event="view_profile" detail={isOwner ? "Profil sendiri" : `@${profile.username}`} />}
      <div className="scroll-thin flex-1 overflow-y-auto bg-canvas">
        {/* ===== Header profil ===== */}
        <div className="border-b border-line bg-white">
          <div className="mx-auto max-w-[940px] md:px-4">
            <div className="relative h-36 overflow-hidden bg-peach sm:h-52 md:rounded-b-xl">
              <div className="absolute -right-10 -bottom-16 h-56 w-56 rounded-full bg-marigold/50" />
              <div className="absolute bottom-6 left-1/3 h-24 w-24 rounded-full bg-coral/25" />
              <div className="absolute top-6 right-1/4 h-10 w-10 rounded-full bg-white/50" />
            </div>
          </div>

          <div className="mx-auto max-w-[940px] px-4">
            <div className="flex flex-col items-center gap-3 pb-4 text-center md:flex-row md:items-end md:gap-5 md:text-left">
              <div className="relative z-10 -mt-16 rounded-full bg-white p-1 shadow-[0_0_0_1px_rgba(0,0,0,0.06)] md:-mt-12">
                <Avatar name={name} size={128} />
              </div>
              <div className="min-w-0 flex-1 md:pb-2">
                <h1 className="text-[28px] leading-tight font-bold tracking-[-0.03em]">{name}</h1>
                <p className="mt-0.5 text-sm text-stone">
                  @{profile.username} · {activityCount ?? 0} postingan · {photoCount ?? 0} foto
                </p>
              </div>
              <div className="flex gap-2 md:pb-3">
                {isOwner ? (
                  <>
                    <Link href="/calendar" className="btn btn-primary">
                      <CalendarDays size={15} /> Kalender saya
                    </Link>
                    <Link href="/settings" className="btn btn-outline rounded-lg">
                      <Pencil size={14} /> Edit profil
                    </Link>
                  </>
                ) : profile.is_public ? (
                  <span className="pill bg-skytint py-1 text-notion"><Globe size={12} /> Profil publik</span>
                ) : null}
              </div>
            </div>

            {/* Tab */}
            <nav className="-mb-px flex gap-1 overflow-x-auto border-t border-line">
              {TABS.map((t) => {
                const active = t.key === tab;
                return (
                  <Link
                    key={t.key}
                    href={t.key === "aktivitas" ? `/u/${profile.username}` : `/u/${profile.username}?tab=${t.key}`}
                    scroll={false}
                    className={`border-b-[3px] px-4 py-3 text-[15px] font-semibold whitespace-nowrap transition-colors duration-200 ${
                      active ? "border-notion text-notion" : "border-transparent text-graphite hover:bg-hover"
                    }`}
                  >
                    {t.label}
                  </Link>
                );
              })}
            </nav>
          </div>
        </div>

        {isOwner && !profile.is_public && (
          <div className="mx-auto mt-4 max-w-[940px] px-4">
            <div className="flex items-start gap-3 rounded-xl border border-[#ffb110]/40 bg-[#fff3d6] p-3.5 text-sm text-[#7a4e00]">
              <Lock size={16} className="mt-0.5 shrink-0" />
              <p>
                Profilmu masih privat. Orang lain tidak bisa melihat halaman ini.{" "}
                <Link href="/settings" className="font-medium underline">Jadikan publik</Link>
              </p>
            </div>
          </div>
        )}

        {/* ===== Isi tab ===== */}
        <div className="mx-auto max-w-[940px] px-3 py-4 sm:px-4">
          {tab === "kalender" ? (
            <div className="card flex h-[78dvh] min-h-[540px] flex-col overflow-hidden">
              <CalendarApp ownerId={profile.id} editable={isOwner} />
            </div>
          ) : (
            <div className="grid grid-cols-[minmax(0,1fr)] gap-4 md:grid-cols-[300px_minmax(0,1fr)]">
              <aside className="space-y-4 md:sticky md:top-4 md:self-start">
                <div className="card p-4">
                  <h2 className="text-[17px] font-semibold">Tentang</h2>
                  {profile.bio ? (
                    <p className="mt-2 text-[15px] text-charcoal">{profile.bio}</p>
                  ) : (
                    <p className="mt-2 text-sm text-stone">{isOwner ? "Tambahkan bio di Edit profil." : "Belum ada bio."}</p>
                  )}
                  <ul className="mt-3 space-y-1.5 border-t border-line pt-3 text-sm text-graphite">
                    <li className="flex items-center gap-2">
                      {profile.is_public ? <Globe size={15} /> : <Lock size={15} />}
                      {profile.is_public ? "Profil publik" : "Profil privat"}
                    </li>
                    <li className="flex items-center gap-2">
                      <CalendarDays size={15} /> Bergabung {joinedText}
                    </li>
                  </ul>
                </div>
                <ProfileNow userId={profile.id} firstName={isOwner ? "Kamu" : firstName} />
              </aside>

              <section className="min-w-0">
                {tab === "foto" ? (
                  <PhotosTab userId={profile.id} />
                ) : (
                  <div className="space-y-4">
                  <ActivityChart userId={profile.id} isOwner={isOwner} />
                  <Feed
                    userId={profile.id}
                    viewerId={user?.id ?? null}
                    emptyText={isOwner ? "Kamu belum memposting aktivitas. Pilih \"Posting\" saat mencatat aktivitas agar muncul di sini." : `${firstName} belum memposting aktivitas.`}
                  />
                  </div>
                )}
              </section>
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}

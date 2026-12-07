import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { CalendarDays, Compass, Lock } from "lucide-react";
import AppShell from "@/components/AppShell";
import AccessLogger from "@/components/AccessLogger";
import Avatar from "@/components/Avatar";
import HomeFeed from "@/components/feed/HomeFeed";
import { getSessionProfile } from "@/lib/auth";
import type { Profile } from "@/lib/types";

export const metadata: Metadata = { title: "Beranda" };

export default async function FeedPage() {
  const { supabase, user, profile } = await getSessionProfile();
  if (!user) redirect("/login");

  const { data } = await supabase
    .from("profiles")
    .select("*")
    .eq("is_public", true)
    .neq("id", user.id)
    .order("updated_at", { ascending: false })
    .limit(8);
  const people = (data ?? []) as Profile[];

  return (
    <AppShell profile={profile}>
      <AccessLogger event="view_feed" />
      <div className="scroll-thin flex-1 overflow-y-auto bg-canvas">
        <div className="mx-auto grid max-w-[1080px] grid-cols-[minmax(0,1fr)] gap-6 px-3 py-4 sm:px-4 sm:py-5 lg:grid-cols-[minmax(0,1fr)_300px]">
          <div className="mx-auto w-full min-w-0 max-w-[600px]">
            {profile && !profile.is_public && (
              <div className="mb-4 flex items-start gap-3 rounded-xl border border-[#ffb110]/40 bg-[#fff3d6] p-3.5 text-sm text-[#7a4e00]">
                <Lock size={16} className="mt-0.5 shrink-0" />
                <p>
                  Profilmu masih <b>privat</b>, jadi aktivitasmu hanya terlihat olehmu.{" "}
                  <Link href="/settings" className="font-medium underline">Jadikan publik</Link> agar orang lain bisa melihatnya.
                </p>
              </div>
            )}
            {profile ? (
              <HomeFeed profile={profile} />
            ) : (
              <div className="card p-6 text-sm text-vermillion">
                Profil belum dibuat. Pastikan <code>supabase/schema.sql</code> sudah dijalankan.
              </div>
            )}
          </div>

          <aside className="hidden space-y-4 lg:sticky lg:top-5 lg:block lg:self-start">
            {profile && (
              <Link href={`/u/${profile.username}`} className="card flex items-center gap-3 p-3 transition-colors duration-200 hover:bg-[#fbfaf9]">
                <Avatar name={profile.full_name || profile.username} size={40} />
                <div className="min-w-0">
                  <p className="truncate font-semibold">{profile.full_name || profile.username}</p>
                  <p className="truncate text-xs text-stone">Lihat profilmu</p>
                </div>
              </Link>
            )}

            <div className="card p-4">
              <div className="mb-2 flex items-center justify-between">
                <h2 className="text-[15px] font-semibold">Profil publik</h2>
                <Link href="/explore" className="text-xs font-medium text-notion hover:underline">Lihat semua</Link>
              </div>
              {people.length === 0 ? (
                <p className="text-sm text-graphite">Belum ada profil publik lain.</p>
              ) : (
                <ul className="-mx-2 space-y-0.5">
                  {people.map((p) => (
                    <li key={p.id}>
                      <Link href={`/u/${p.username}`} className="flex items-center gap-2.5 rounded-lg px-2 py-1.5 transition-colors duration-200 hover:bg-hover">
                        <Avatar name={p.full_name || p.username} size={34} />
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium">{p.full_name || p.username}</p>
                          <p className="truncate text-xs text-stone">@{p.username}</p>
                        </div>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2">
              <Link href="/calendar" className="card flex flex-col items-start gap-2 p-3 text-sm font-medium transition-colors duration-200 hover:bg-[#fbfaf9]">
                <CalendarDays size={18} className="text-notion" /> Kalender saya
              </Link>
              <Link href="/explore" className="card flex flex-col items-start gap-2 p-3 text-sm font-medium transition-colors duration-200 hover:bg-[#fbfaf9]">
                <Compass size={18} className="text-coral" /> Jelajahi
              </Link>
            </div>
          </aside>
        </div>
      </div>
    </AppShell>
  );
}

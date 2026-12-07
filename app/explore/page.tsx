import type { Metadata } from "next";
import Link from "next/link";
import { Compass } from "lucide-react";
import AppShell from "@/components/AppShell";
import Avatar from "@/components/Avatar";
import { getSessionProfile } from "@/lib/auth";
import type { Profile } from "@/lib/types";

export const metadata: Metadata = { title: "Jelajahi" };
export const dynamic = "force-dynamic";

export default async function ExplorePage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const { q = "" } = await searchParams;
  const { supabase, profile } = await getSessionProfile();

  let query = supabase
    .from("profiles")
    .select("*")
    .eq("is_public", true)
    .order("updated_at", { ascending: false })
    .limit(60);
  const term = q.trim().replace(/[,%()]/g, "");
  if (term) query = query.or(`username.ilike.%${term}%,full_name.ilike.%${term}%`);
  const { data } = await query;
  const profiles = (data ?? []) as Profile[];

  return (
    <AppShell profile={profile}>
      <div className="scroll-thin flex-1 overflow-y-auto">
        <div className="mx-auto max-w-[1000px] px-3 py-6 sm:px-5 sm:py-10">
          <Compass size={28} strokeWidth={1.6} />
          <h1 className="mt-3 text-[26px] font-bold tracking-[-0.03em] sm:text-[32px]">Jelajahi profil publik</h1>
          <p className="mt-1 text-graphite">Lihat bagaimana orang lain mengatur hari mereka.</p>

          <form className="mt-6 max-w-[420px]">
            <input name="q" defaultValue={q} className="input" placeholder="Cari nama atau username…" />
          </form>

          {profiles.length === 0 ? (
            <div className="card mt-8 p-10 text-center text-graphite">
              {term ? "Tidak ada profil yang cocok." : "Belum ada profil publik. Jadilah yang pertama lewat Pengaturan."}
            </div>
          ) : (
            <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {profiles.map((p) => (
                <Link
                  key={p.id}
                  href={`/u/${p.username}`}
                  className="card flex gap-3 p-5 transition-colors duration-200 hover:border-line-strong hover:bg-[#fbfaf9]"
                >
                  <Avatar name={p.full_name || p.username} size={44} />
                  <div className="min-w-0">
                    <p className="truncate font-semibold">{p.full_name || p.username}</p>
                    <p className="truncate text-sm text-stone">@{p.username}</p>
                    {p.bio && <p className="mt-2 line-clamp-2 text-sm text-graphite">{p.bio}</p>}
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}

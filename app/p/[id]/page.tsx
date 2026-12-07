import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, Lock } from "lucide-react";
import AppShell from "@/components/AppShell";
import Feed from "@/components/feed/Feed";
import { getSessionProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

type Params = { params: Promise<{ id: string }> };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function findPost(id: string) {
  if (!UUID.test(id)) return null;
  const supabase = await createClient();
  const { data } = await supabase
    .from("activities")
    .select("id, title, description, profile:profiles!activities_user_id_fkey(username, full_name)")
    .eq("id", id)
    .eq("is_posted", true)
    .maybeSingle();
  return data as
    | { id: string; title: string; description: string | null; profile: { username: string; full_name: string | null } | null }
    | null;
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const post = await findPost((await params).id);
  if (!post) return { title: "Postingan tidak ditemukan" };
  const name = post.profile?.full_name || post.profile?.username || "Seseorang";
  return {
    title: `${post.title} · ${name}`,
    description: post.description?.slice(0, 160) || `Aktivitas ${name} di dailyactivityrecord`,
    openGraph: { title: `${name}: ${post.title}`, description: post.description?.slice(0, 160) ?? undefined },
  };
}

/** Halaman satu postingan: tujuan link "Bagikan" / "Salin link" */
export default async function PostPage({ params }: Params) {
  const { id } = await params;
  const [{ user, profile }, post] = await Promise.all([getSessionProfile(), findPost(id)]);

  return (
    <AppShell profile={profile}>
      <div className="scroll-thin flex-1 overflow-y-auto bg-canvas">
        <div className="mx-auto w-full max-w-[600px] px-3 py-4 sm:px-4 sm:py-5">
          <Link
            href={user ? "/feed" : "/"}
            className="mb-3 inline-flex items-center gap-1.5 text-sm font-medium text-graphite hover:text-ink"
          >
            <ArrowLeft size={16} /> {user ? "Kembali ke beranda" : "Beranda"}
          </Link>
          {post ? (
            <Feed postId={post.id} viewerId={user?.id ?? null} />
          ) : (
            <div className="card p-8 text-center">
              <Lock className="mx-auto text-stone" size={28} />
              <h1 className="mt-3 text-lg font-semibold">Postingan tidak tersedia</h1>
              <p className="mt-1 text-sm text-graphite">
                Postingan ini sudah dihapus, dibatalkan, atau profil pemiliknya privat.
              </p>
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}

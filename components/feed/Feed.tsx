"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Loader2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { PHOTO_BUCKET, type Activity } from "@/lib/types";
import PostCard from "./PostCard";
import ActivityPanel from "../calendar/ActivityPanel";
import { CategoriesProvider } from "../calendar/CategoriesContext";
import { FEED_SELECT, type FeedItem } from "./types";

const PAGE = 10;

/**
 * Timeline aktivitas yang sudah/sedang berlangsung.
 * - tanpa userId: semua yang boleh dilihat (milik sendiri + profil publik), diatur oleh RLS
 * - dengan userId: hanya milik user tersebut (tab Aktivitas di profil)
 */
export default function Feed({
  userId,
  postId,
  viewerId,
  emptyText,
}: {
  userId?: string;
  /** tampilkan satu postingan saja (halaman /p/[id]) */
  postId?: string;
  /** user yang sedang login: boleh membatalkan posting miliknya */
  viewerId?: string | null;
  emptyText?: string;
}) {
  const supabase = useMemo(() => createClient(), []);
  const [items, setItems] = useState<FeedItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [now] = useState(() => new Date());
  const cursor = useRef<string | null>(null);
  const busy = useRef(false);
  const sentinel = useRef<HTMLDivElement>(null);
  const [editing, setEditing] = useState<Activity | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = (t: string) => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
    setToast(t);
    toastTimer.current = setTimeout(() => setToast(null), 3000);
  };

  /** Ubah baris mentah dari Supabase menjadi FeedItem (signed URL, jumlah suka/komentar) */
  const hydrate = useCallback(
    async (data: unknown[]): Promise<FeedItem[]> => {
      const rows = data as (Omit<FeedItem, "photos" | "like_count" | "comment_count" | "liked"> & {
        photos: { id: string; path: string; created_at: string }[];
        likes: { count: number }[];
        comments: { count: number }[];
      })[];
      if (!rows.length) return [];

      const paths = rows.flatMap((r) => r.photos.map((p) => p.path));
      const urlByPath = new Map<string, string>();
      const likedIds = new Set<string>();
      await Promise.all([
        paths.length
          ? supabase.storage
              .from(PHOTO_BUCKET)
              .createSignedUrls(paths, 60 * 60)
              .then(({ data: signed }) => signed?.forEach((s) => s.path && s.signedUrl && urlByPath.set(s.path, s.signedUrl)))
          : null,
        viewerId
          ? supabase
              .from("post_likes")
              .select("activity_id")
              .eq("user_id", viewerId)
              .in("activity_id", rows.map((r) => r.id))
              .then(({ data: liked }) => liked?.forEach((l) => likedIds.add(l.activity_id as string)))
          : null,
      ]);

      return rows.map(({ likes, comments, ...r }) => ({
        ...r,
        like_count: likes?.[0]?.count ?? 0,
        comment_count: comments?.[0]?.count ?? 0,
        liked: likedIds.has(r.id),
        photos: [...r.photos]
          .sort((a, b) => a.created_at.localeCompare(b.created_at))
          .map((p) => ({ id: p.id, path: p.path, url: urlByPath.get(p.path) ?? null })),
      }));
    },
    [supabase, viewerId],
  );

  const loadMore = useCallback(async () => {
    if (busy.current || done) return;
    busy.current = true;
    setLoading(true);

    let q = supabase
      .from("activities")
      .select(FEED_SELECT)
      .eq("is_posted", true)
      .order("start_at", { ascending: false })
      .limit(PAGE);
    if (postId) q = q.eq("id", postId);
    else q = q.lte("start_at", now.toISOString());
    if (userId) q = q.eq("user_id", userId);
    if (cursor.current) q = q.lt("start_at", cursor.current);

    const { data, error } = await q;
    if (error) {
      setError(error.message);
      setLoading(false);
      busy.current = false;
      return;
    }

    const rows = (data ?? []) as unknown as { start_at: string }[];
    const mapped = await hydrate(rows);

    setItems((prev) => {
      const seen = new Set(prev.map((x) => x.id));
      return [...prev, ...mapped.filter((x) => !seen.has(x.id))];
    });
    if (rows.length) cursor.current = rows[rows.length - 1].start_at;
    if (rows.length < PAGE || postId) setDone(true);
    setLoading(false);
    busy.current = false;
  }, [supabase, userId, postId, now, done, hydrate]);

  /** Muat ulang satu postingan (setelah diedit); hilang dari daftar bila tidak di-posting lagi */
  async function refreshOne(id: string) {
    const { data } = await supabase.from("activities").select(FEED_SELECT).eq("id", id).eq("is_posted", true).maybeSingle();
    if (!data) return setItems((list) => list.filter((x) => x.id !== id));
    const [fresh] = await hydrate([data]);
    setItems((list) => list.map((x) => (x.id === id ? fresh : x)));
  }

  async function openEdit(id: string) {
    const { data, error } = await supabase.from("activities").select("*, activity_photos(count)").eq("id", id).single();
    if (error) return setError(error.message);
    const { activity_photos, ...rest } = data as Activity & { activity_photos?: { count: number }[] };
    setEditing({ ...rest, photo_count: activity_photos?.[0]?.count ?? 0 } as Activity);
  }

  async function remove(it: FeedItem) {
    if (!confirm(`Hapus "${it.title}" beserta foto, suka, dan komentarnya? Tindakan ini tidak bisa dibatalkan.`)) return;
    const paths = it.photos.map((p) => p.path);
    if (paths.length) await supabase.storage.from(PHOTO_BUCKET).remove(paths);
    const { error } = await supabase.from("activities").delete().eq("id", it.id);
    if (error) return setError(error.message);
    setItems((list) => list.filter((x) => x.id !== it.id));
    showToast("Aktivitas dihapus");
  }

  async function toggleLike(it: FeedItem) {
    if (!viewerId) {
      window.location.href = "/login";
      return;
    }
    const liked = !it.liked;
    const apply = (on: boolean) =>
      setItems((list) =>
        list.map((x) =>
          x.id === it.id ? { ...x, liked: on, like_count: Math.max(0, x.like_count + (on === x.liked ? 0 : on ? 1 : -1)) } : x,
        ),
      );
    apply(liked);
    const { error } = liked
      ? await supabase.from("post_likes").insert({ activity_id: it.id, user_id: viewerId })
      : await supabase.from("post_likes").delete().eq("activity_id", it.id).eq("user_id", viewerId);
    if (error && error.code !== "23505") {
      apply(!liked);
      setError(error.message);
    }
  }

  async function share(it: FeedItem, mode: "share" | "copy") {
    const url = `${window.location.origin}/p/${it.id}`;
    const name = it.profile?.full_name || it.profile?.username || "Seseorang";
    if (mode === "share" && navigator.share) {
      try {
        await navigator.share({ title: it.title, text: `${name}: ${it.title}`, url });
        return;
      } catch (e) {
        if ((e as Error).name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      showToast("Link postingan disalin");
    } catch {
      prompt("Salin link ini:", url);
    }
  }

  async function toggleDone(it: FeedItem) {
    const next = it.status === "done" ? "planned" : "done";
    setItems((list) => list.map((x) => (x.id === it.id ? { ...x, status: next } : x)));
    const { error } = await supabase.from("activities").update({ status: next }).eq("id", it.id);
    if (error) {
      setError(error.message);
      setItems((list) => list.map((x) => (x.id === it.id ? { ...x, status: it.status } : x)));
    }
  }

  async function unpost(id: string) {
    if (!confirm("Batalkan posting? Aktivitas tetap ada di kalendermu, tapi tidak terlihat orang lain.")) return;
    const { error } = await supabase.from("activities").update({ is_posted: false }).eq("id", id);
    if (error) return setError(error.message);
    setItems((list) => list.filter((x) => x.id !== id));
  }

  useEffect(() => {
    loadMore();
    // hanya saat mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Infinite scroll
  useEffect(() => {
    const el = sentinel.current;
    if (!el || done) return;
    const io = new IntersectionObserver((entries) => entries[0].isIntersecting && loadMore(), {
      rootMargin: "600px",
    });
    io.observe(el);
    return () => io.disconnect();
  }, [loadMore, done]);

  return (
    <div className="space-y-4">
      {items.map((it) => {
        const own = !!viewerId && viewerId === it.user_id;
        return (
          <PostCard
            key={it.id}
            item={it}
            now={now}
            viewerId={viewerId}
            defaultCommentsOpen={!!postId}
            onUnpost={own ? () => unpost(it.id) : undefined}
            onToggleDone={own ? () => toggleDone(it) : undefined}
            onEdit={own ? () => openEdit(it.id) : undefined}
            onDelete={own ? () => remove(it) : undefined}
            onLike={() => toggleLike(it)}
            onCommentCount={(d) =>
              setItems((list) => list.map((x) => (x.id === it.id ? { ...x, comment_count: Math.max(0, x.comment_count + d) } : x)))
            }
            onShare={(mode) => share(it, mode)}
          />
        );
      })}

      {editing && viewerId && (
        <CategoriesProvider ownerId={viewerId}>
          <ActivityPanel
            state={{ activity: editing, start: new Date(editing.start_at), end: new Date(editing.end_at) }}
            ownerId={viewerId}
            editable
            onClose={() => setEditing(null)}
            onChanged={() => refreshOne(editing.id)}
          />
        </CategoriesProvider>
      )}

      {toast && (
        <div
          role="status"
          className="animate-fade-in fixed bottom-20 left-1/2 z-[85] -translate-x-1/2 rounded-lg bg-charcoal px-3.5 py-2 text-[13px] text-white shadow-pop md:bottom-6"
        >
          {toast}
        </div>
      )}

      {error && <p className="rounded-md bg-[#fde5e1] px-3 py-2 text-sm text-vermillion">{error}</p>}

      {loading && (
        <div className="space-y-4">
          {[0, 1].map((i) => (
            <div key={i} className="card animate-pulse p-4">
              <div className="flex gap-3">
                <div className="h-10 w-10 rounded-full bg-canvas" />
                <div className="flex-1 space-y-2 pt-1">
                  <div className="h-3 w-1/3 rounded bg-canvas" />
                  <div className="h-3 w-1/5 rounded bg-canvas" />
                </div>
              </div>
              <div className="mt-4 h-4 w-2/3 rounded bg-canvas" />
              <div className="mt-2 h-3 w-1/2 rounded bg-canvas" />
            </div>
          ))}
        </div>
      )}

      {!loading && done && items.length === 0 && (
        <div className="card p-10 text-center text-graphite">{emptyText ?? "Belum ada aktivitas."}</div>
      )}
      {!loading && done && items.length > 0 && !postId && (
        <p className="py-4 text-center text-sm text-stone">Kamu sudah melihat semuanya ✨</p>
      )}

      <div ref={sentinel} className="h-1" />
    </div>
  );
}

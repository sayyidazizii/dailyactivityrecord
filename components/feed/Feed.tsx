"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Loader2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { PHOTO_BUCKET } from "@/lib/types";
import PostCard from "./PostCard";
import { FEED_SELECT, type FeedItem } from "./types";

const PAGE = 10;

/**
 * Timeline aktivitas yang sudah/sedang berlangsung.
 * - tanpa userId: semua yang boleh dilihat (milik sendiri + profil publik), diatur oleh RLS
 * - dengan userId: hanya milik user tersebut (tab Aktivitas di profil)
 */
export default function Feed({
  userId,
  viewerId,
  emptyText,
}: {
  userId?: string;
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

  const loadMore = useCallback(async () => {
    if (busy.current || done) return;
    busy.current = true;
    setLoading(true);

    let q = supabase
      .from("activities")
      .select(FEED_SELECT)
      .eq("is_posted", true)
      .lte("start_at", now.toISOString())
      .order("start_at", { ascending: false })
      .limit(PAGE);
    if (userId) q = q.eq("user_id", userId);
    if (cursor.current) q = q.lt("start_at", cursor.current);

    const { data, error } = await q;
    if (error) {
      setError(error.message);
      setLoading(false);
      busy.current = false;
      return;
    }

    const rows = (data ?? []) as unknown as (Omit<FeedItem, "photos"> & {
      photos: { id: string; path: string; created_at: string }[];
    })[];

    // Signed URL untuk semua foto di halaman ini sekaligus
    const paths = rows.flatMap((r) => r.photos.map((p) => p.path));
    const urlByPath = new Map<string, string>();
    if (paths.length) {
      const { data: signed } = await supabase.storage.from(PHOTO_BUCKET).createSignedUrls(paths, 60 * 60);
      signed?.forEach((s) => s.path && s.signedUrl && urlByPath.set(s.path, s.signedUrl));
    }

    const mapped: FeedItem[] = rows.map((r) => ({
      ...r,
      photos: [...r.photos]
        .sort((a, b) => a.created_at.localeCompare(b.created_at))
        .map((p) => ({ id: p.id, path: p.path, url: urlByPath.get(p.path) ?? null })),
    }));

    setItems((prev) => {
      const seen = new Set(prev.map((x) => x.id));
      return [...prev, ...mapped.filter((x) => !seen.has(x.id))];
    });
    if (rows.length) cursor.current = rows[rows.length - 1].start_at;
    if (rows.length < PAGE) setDone(true);
    setLoading(false);
    busy.current = false;
  }, [supabase, userId, now, done]);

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
      {items.map((it) => (
        <PostCard
          key={it.id}
          item={it}
          now={now}
          onUnpost={viewerId && viewerId === it.user_id ? () => unpost(it.id) : undefined}
          onToggleDone={viewerId && viewerId === it.user_id ? () => toggleDone(it) : undefined}
        />
      ))}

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
      {!loading && done && items.length > 0 && (
        <p className="py-4 text-center text-sm text-stone">Kamu sudah melihat semuanya ✨</p>
      )}

      <div ref={sentinel} className="h-1" />
    </div>
  );
}

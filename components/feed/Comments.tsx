"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { Loader2, SendHorizonal, Trash2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { fmtRelative } from "@/lib/date";
import Avatar from "../Avatar";

interface Comment {
  id: string;
  user_id: string;
  body: string;
  created_at: string;
}
interface Author {
  id: string;
  username: string;
  full_name: string | null;
}

/** Daftar komentar + kolom tulis komentar untuk satu postingan */
export default function Comments({
  activityId,
  ownerId,
  viewerId,
  autoFocus,
  onCountChange,
}: {
  activityId: string;
  /** pemilik postingan: boleh menghapus komentar siapa pun di postingannya */
  ownerId: string;
  viewerId?: string | null;
  autoFocus?: boolean;
  onCountChange: (delta: number) => void;
}) {
  const supabase = useMemo(() => createClient(), []);
  const [list, setList] = useState<Comment[] | null>(null);
  const [authors, setAuthors] = useState<Map<string, Author>>(new Map());
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const [now] = useState(() => new Date());

  async function loadAuthors(ids: string[]) {
    const missing = [...new Set(ids)].filter((id) => !authors.has(id));
    if (!missing.length) return;
    const { data } = await supabase.rpc("comment_authors", { p_ids: missing });
    setAuthors((m) => {
      const next = new Map(m);
      (data as Author[] | null)?.forEach((a) => next.set(a.id, a));
      return next;
    });
  }

  useEffect(() => {
    (async () => {
      const { data, error } = await supabase
        .from("post_comments")
        .select("id, user_id, body, created_at")
        .eq("activity_id", activityId)
        .order("created_at")
        .limit(200);
      if (error) return setError(error.message);
      const rows = (data ?? []) as Comment[];
      setList(rows);
      await loadAuthors(rows.map((r) => r.user_id));
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activityId, supabase]);

  useEffect(() => {
    if (autoFocus && viewerId) inputRef.current?.focus();
  }, [autoFocus, viewerId]);

  async function send(e?: React.FormEvent) {
    e?.preventDefault();
    const body = text.trim();
    if (!body || !viewerId || sending) return;
    setSending(true);
    setError(null);
    const { data, error } = await supabase
      .from("post_comments")
      .insert({ activity_id: activityId, user_id: viewerId, body })
      .select("id, user_id, body, created_at")
      .single();
    setSending(false);
    if (error) return setError(error.message);
    setList((l) => [...(l ?? []), data as Comment]);
    setText("");
    onCountChange(1);
    loadAuthors([viewerId]);
  }

  async function remove(c: Comment) {
    if (!confirm("Hapus komentar ini?")) return;
    const { error } = await supabase.from("post_comments").delete().eq("id", c.id);
    if (error) return setError(error.message);
    setList((l) => (l ?? []).filter((x) => x.id !== c.id));
    onCountChange(-1);
  }

  return (
    <div className="border-t border-line px-4 pt-3 pb-3">
      {list === null && !error && (
        <div className="flex items-center gap-2 py-2 text-sm text-stone">
          <Loader2 size={14} className="animate-spin" /> Memuat komentar…
        </div>
      )}
      {list && list.length === 0 && <p className="pb-2 text-sm text-stone">Belum ada komentar.</p>}
      <ul className="space-y-2.5">
        {list?.map((c) => {
          const a = authors.get(c.user_id);
          const name = a?.full_name || a?.username || "Pengguna";
          const canDelete = viewerId && (viewerId === c.user_id || viewerId === ownerId);
          return (
            <li key={c.id} className="group flex items-start gap-2">
              <Avatar name={name} size={30} />
              <div className="min-w-0 flex-1">
                <div className="inline-block max-w-full rounded-2xl bg-canvas px-3 py-1.5">
                  {a ? (
                    <Link href={`/u/${a.username}`} className="text-[13px] font-semibold hover:underline">
                      {name}
                    </Link>
                  ) : (
                    <span className="text-[13px] font-semibold">{name}</span>
                  )}
                  <p className="text-[14px] leading-snug break-words whitespace-pre-wrap">{c.body}</p>
                </div>
                <div className="mt-0.5 flex items-center gap-3 px-3 text-xs text-stone">
                  <span title={new Date(c.created_at).toLocaleString("id-ID")}>{fmtRelative(new Date(c.created_at), now)}</span>
                  {canDelete && (
                    <button
                      onClick={() => remove(c)}
                      className="inline-flex items-center gap-1 font-medium hover:text-vermillion sm:opacity-0 sm:group-hover:opacity-100 sm:focus:opacity-100"
                    >
                      <Trash2 size={12} /> Hapus
                    </button>
                  )}
                </div>
              </div>
            </li>
          );
        })}
      </ul>

      {error && <p className="mt-2 rounded-md bg-[#fde5e1] px-3 py-1.5 text-sm text-vermillion">{error}</p>}

      {viewerId ? (
        <form onSubmit={send} className="mt-3 flex items-end gap-2">
          <textarea
            ref={inputRef}
            value={text}
            onChange={(e) => setText(e.target.value.slice(0, 1000))}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                send();
              }
            }}
            rows={1}
            placeholder="Tulis komentar…"
            aria-label="Tulis komentar"
            className="max-h-32 min-h-[38px] flex-1 resize-none rounded-2xl bg-canvas px-3.5 py-2 text-[16px] leading-snug outline-none focus:ring-2 focus:ring-notion/30 sm:text-[14px]"
          />
          <button
            disabled={!text.trim() || sending}
            className="flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-full text-notion transition-colors duration-200 hover:bg-skytint disabled:text-black/25 disabled:hover:bg-transparent"
            aria-label="Kirim komentar"
          >
            {sending ? <Loader2 size={18} className="animate-spin" /> : <SendHorizonal size={18} />}
          </button>
        </form>
      ) : (
        <p className="mt-3 text-sm text-graphite">
          <Link href="/login" className="font-medium text-notion hover:underline">Masuk</Link> untuk ikut berkomentar.
        </p>
      )}
    </div>
  );
}

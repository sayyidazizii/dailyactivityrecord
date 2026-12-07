"use client";

import Link from "next/link";
import { useState } from "react";
import {
  CheckCircle2, Circle, Clock, EyeOff, Globe, Link2, Lock, MessageCircle, MoreHorizontal, PenLine, Share2, ThumbsUp,
  Trash2, UserRound,
} from "lucide-react";
import Menu, { type MenuItem } from "../ui/Menu";
import Comments from "./Comments";
import Avatar from "../Avatar";
import PhotoGrid from "./PhotoGrid";
import DoneCheckbox from "../calendar/DoneCheckbox";
import { feedCategory, type FeedItem } from "./types";
import { STATUSES } from "@/lib/categories";
import { fmtDuration, fmtRelative, fmtTime } from "@/lib/date";

export default function PostCard({
  item,
  now,
  viewerId,
  onUnpost,
  onToggleDone,
  onEdit,
  onDelete,
  onLike,
  onCommentCount,
  onShare,
  defaultCommentsOpen,
}: {
  item: FeedItem;
  now: Date;
  viewerId?: string | null;
  /** hanya untuk pemilik postingan */
  onUnpost?: () => void;
  onToggleDone?: () => void;
  onEdit?: () => void;
  onDelete?: () => void;
  onLike: () => void;
  onCommentCount: (delta: number) => void;
  onShare: (mode: "share" | "copy") => void;
  defaultCommentsOpen?: boolean;
}) {
  const [expanded, setExpanded] = useState(false);
  const [menu, setMenu] = useState<{ x: number; y: number } | null>(null);
  const [comments, setComments] = useState<"closed" | "open" | "focus">(defaultCommentsOpen ? "open" : "closed");
  const isOwner = !!viewerId && viewerId === item.user_id;

  const menuItems: MenuItem[] = isOwner
    ? [
        { label: "Edit aktivitas", icon: <PenLine size={15} />, onSelect: onEdit },
        {
          label: item.status === "done" ? "Tandai belum dilakukan" : "Tandai sudah dilakukan",
          icon: item.status === "done" ? <Circle size={15} /> : <CheckCircle2 size={15} />,
          onSelect: onToggleDone,
        },
        { label: "Batalkan posting", icon: <EyeOff size={15} />, onSelect: onUnpost },
        "divider",
        { label: "Bagikan…", icon: <Share2 size={15} />, onSelect: () => onShare("share") },
        { label: "Salin link", icon: <Link2 size={15} />, onSelect: () => onShare("copy") },
        "divider",
        { label: "Hapus aktivitas", icon: <Trash2 size={15} />, danger: true, onSelect: onDelete },
      ]
    : [
        { label: "Bagikan…", icon: <Share2 size={15} />, onSelect: () => onShare("share") },
        { label: "Salin link", icon: <Link2 size={15} />, onSelect: () => onShare("copy") },
        ...(item.profile
          ? [{ label: `Lihat profil ${item.profile.username}`, icon: <UserRound size={15} />, onSelect: () => (window.location.href = `/u/${item.profile!.username}`) }]
          : []),
      ];
  const p = item.profile;
  const name = p?.full_name || p?.username || "Pengguna";
  const start = new Date(item.start_at);
  const end = new Date(item.end_at);
  const live = start <= now && now < end;
  const cat = feedCategory(item.category);
  const st = STATUSES[item.status];
  const urls = item.photos.map((ph) => ph.url).filter((u): u is string => !!u);
  const longText = (item.description?.length ?? 0) > 280;

  return (
    <article className="card overflow-hidden">
      {/* Header */}
      <header className="flex items-start gap-3 px-4 pt-4">
        <Link href={p ? `/u/${p.username}` : "#"} className="shrink-0">
          <Avatar name={name} size={42} />
        </Link>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[15px] leading-5">
            <Link href={p ? `/u/${p.username}` : "#"} className="font-semibold hover:underline">
              {name}
            </Link>
            <span className="text-graphite">
              {live ? " sedang " : " "}
              {cat.emoji} <span className="font-medium" style={{ color: cat.text }}>{cat.name.toLowerCase()}</span>
            </span>
          </p>
          <p className="mt-0.5 flex items-center gap-1 text-xs text-stone">
            <span title={start.toLocaleString("id-ID")}>{fmtRelative(start, now)}</span>
            <span>·</span>
            {p?.is_public ? <Globe size={12} aria-label="Publik" /> : <Lock size={12} aria-label="Hanya kamu" />}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          {live ? (
            <span className="pill bg-skytint text-notion">● Sedang berlangsung</span>
          ) : (
            <span className="pill" style={{ background: st.bg, color: st.color }}>
              {st.label}
            </span>
          )}
          <button
            onClick={(e) => {
              const r = e.currentTarget.getBoundingClientRect();
              setMenu({ x: r.right - 236, y: r.bottom + 4 });
            }}
            className="icon-btn h-8 w-8"
            title="Lainnya"
            aria-label="Menu postingan"
            aria-haspopup="menu"
          >
            <MoreHorizontal size={18} />
          </button>
        </div>
      </header>

      {/* Isi */}
      <div className="px-4 pt-3 pb-3">
        <div className="flex items-start gap-2.5">
          {onToggleDone && (
            <div className="pt-[3px]">
              <DoneCheckbox done={item.status === "done"} onToggle={onToggleDone} size={20} color={cat.color} />
            </div>
          )}
          <h3
            className={`min-w-0 text-[17px] leading-snug font-semibold ${
              item.status === "skipped" || (onToggleDone && item.status === "done") ? "text-black/45 line-through" : ""
            }`}
          >
            {!onToggleDone && item.status === "done" && <span className="mr-1.5 text-[#17603f]">✓</span>}
            {item.title}
          </h3>
        </div>
        <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-graphite">
          <span className="inline-flex items-center gap-1 tabular-nums">
            <Clock size={13} /> {fmtTime(start)} – {fmtTime(end)}
          </span>
          <span className="text-stone">· {fmtDuration(end.getTime() - start.getTime())}</span>
          <span className="pill" style={{ background: cat.bg, color: cat.text }}>
            {cat.emoji} {cat.name}
          </span>
        </p>
        {item.description && (
          <p className={`mt-2.5 font-serif text-[16px] leading-relaxed whitespace-pre-wrap text-charcoal ${!expanded && longText ? "line-clamp-5" : ""}`}>
            {item.description}
          </p>
        )}
        {longText && (
          <button onClick={() => setExpanded(!expanded)} className="mt-1 text-sm font-medium text-graphite hover:underline">
            {expanded ? "Sembunyikan" : "Lihat selengkapnya"}
          </button>
        )}
      </div>

      {urls.length > 0 && (
        <div className="border-t border-line">
          <PhotoGrid urls={urls} />
        </div>
      )}

      {/* Jumlah suka & komentar */}
      {(item.like_count > 0 || item.comment_count > 0) && (
        <div className="flex items-center justify-between px-4 pt-2.5 text-[13px] text-stone">
          <span className="inline-flex items-center gap-1.5">
            {item.like_count > 0 && (
              <>
                <span className="flex h-[18px] w-[18px] items-center justify-center rounded-full bg-notion text-white">
                  <ThumbsUp size={10} fill="currentColor" />
                </span>
                {item.liked
                  ? item.like_count === 1
                    ? "Kamu"
                    : `Kamu dan ${item.like_count - 1} lainnya`
                  : item.like_count}
              </>
            )}
          </span>
          {item.comment_count > 0 && (
            <button onClick={() => setComments((c) => (c === "closed" ? "open" : "closed"))} className="hover:underline">
              {item.comment_count} komentar
            </button>
          )}
        </div>
      )}

      {/* Tombol aksi */}
      <div className="mx-3 mt-1.5 grid grid-cols-3 border-t border-line py-1">
        <button
          onClick={onLike}
          aria-pressed={item.liked}
          className={`btn btn-ghost px-1 text-[14px] ${item.liked ? "text-notion" : "text-graphite"}`}
        >
          <ThumbsUp size={18} fill={item.liked ? "currentColor" : "none"} className={item.liked ? "animate-pop" : ""} />
          Suka
        </button>
        <button
          onClick={() => setComments((c) => (c === "closed" ? "focus" : "closed"))}
          aria-expanded={comments !== "closed"}
          className="btn btn-ghost px-1 text-[14px] text-graphite"
        >
          <MessageCircle size={18} /> Komentar
        </button>
        <button onClick={() => onShare("share")} className="btn btn-ghost px-1 text-[14px] text-graphite">
          <Share2 size={18} /> Bagikan
        </button>
      </div>

      {comments !== "closed" && (
        <Comments
          activityId={item.id}
          ownerId={item.user_id}
          viewerId={viewerId}
          autoFocus={comments === "focus"}
          onCountChange={onCommentCount}
        />
      )}

      {menu && <Menu x={menu.x} y={menu.y} items={menuItems} onClose={() => setMenu(null)} />}
    </article>
  );
}

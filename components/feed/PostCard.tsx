"use client";

import Link from "next/link";
import { useState } from "react";
import { Clock, EyeOff, Globe, Lock } from "lucide-react";
import Avatar from "../Avatar";
import PhotoGrid from "./PhotoGrid";
import DoneCheckbox from "../calendar/DoneCheckbox";
import { feedCategory, type FeedItem } from "./types";
import { STATUSES } from "@/lib/categories";
import { fmtDuration, fmtRelative, fmtTime } from "@/lib/date";

export default function PostCard({
  item,
  now,
  onUnpost,
  onToggleDone,
}: {
  item: FeedItem;
  now: Date;
  /** hanya untuk pemilik postingan */
  onUnpost?: () => void;
  onToggleDone?: () => void;
}) {
  const [expanded, setExpanded] = useState(false);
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
          {onUnpost && (
            <button onClick={onUnpost} className="icon-btn h-7 w-7" title="Batalkan posting" aria-label="Batalkan posting">
              <EyeOff size={15} />
            </button>
          )}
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
    </article>
  );
}

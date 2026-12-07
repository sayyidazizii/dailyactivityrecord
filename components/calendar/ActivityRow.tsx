"use client";

import { Camera, Globe } from "lucide-react";
import DoneCheckbox from "./DoneCheckbox";
import type { Activity } from "@/lib/types";
import { STATUSES } from "@/lib/categories";
import { useCategories } from "./CategoriesContext";
import { useActivityHandlers } from "./Interaction";
import { fmtDuration, fmtTime } from "@/lib/date";

export default function ActivityRow({
  activity: a,
  now,
  editable,
  onToggleDone,
}: {
  activity: Activity;
  now: Date;
  editable: boolean;
  onToggleDone?: () => void;
}) {
  const h = useActivityHandlers(a);
  const selected = !!h["data-selected"];
  const cat = useCategories().view(a.category_id);
  const st = STATUSES[a.status];
  const start = new Date(a.start_at);
  const end = new Date(a.end_at);
  const live = start <= now && now < end;
  const done = a.status === "done";

  return (
    <div
      onContextMenu={h.onContextMenu}
      onTouchStart={h.onTouchStart}
      onTouchMove={h.onTouchMove}
      onTouchEnd={h.onTouchEnd}
      onTouchCancel={h.onTouchCancel}
      className={`group flex items-start gap-3 rounded-lg px-2.5 py-2 transition-colors duration-200 select-none [-webkit-touch-callout:none] ${
        selected ? "bg-skytint ring-2 ring-notion ring-inset" : live ? "bg-skytint/60 hover:bg-hover" : "hover:bg-hover"
      }`}
    >
      {editable && onToggleDone ? (
        <DoneCheckbox done={done} onToggle={onToggleDone} size={18} color={cat.color} className="mt-0.5" />
      ) : (
        <span className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: cat.color }} />
      )}

      <button onClick={h.onClick} onKeyDown={h.onKeyDown} aria-pressed={selected || undefined} className="min-w-0 flex-1 text-left">
        <div className="flex items-baseline gap-2">
          <span className="shrink-0 text-xs font-medium text-stone tabular-nums">
            {fmtTime(start)} – {fmtTime(end)}
          </span>
          {live && <span className="text-[11px] font-semibold text-notion">● Sekarang</span>}
        </div>
        <p className={`truncate text-sm font-medium ${done || a.status === "skipped" ? "text-black/45 line-through" : ""}`}>
          {cat.emoji} {a.title}
        </p>
        <div className="mt-1 flex flex-wrap items-center gap-1.5">
          <span className="pill" style={{ background: cat.bg, color: cat.text }}>{cat.name}</span>
          <span className="pill" style={{ background: st.bg, color: st.color }}>{st.label}</span>
          <span className="text-[11px] text-stone">{fmtDuration(end.getTime() - start.getTime())}</span>
          {a.photo_count > 0 && (
            <span className="inline-flex items-center gap-0.5 text-[11px] text-stone">
              <Camera size={11} /> {a.photo_count}
            </span>
          )}
          {a.is_posted && (
            <span className="inline-flex items-center gap-0.5 text-[11px] font-medium text-notion" title="Di-posting">
              <Globe size={11} /> Diposting
            </span>
          )}
        </div>
      </button>
    </div>
  );
}

"use client";

import { Camera, Check, Globe } from "lucide-react";
import type { Activity } from "@/lib/types";
import { STATUSES } from "@/lib/categories";
import { useCategories } from "./CategoriesContext";
import { fmtDuration, fmtTime } from "@/lib/date";

export default function ActivityRow({
  activity: a,
  now,
  editable,
  onClick,
  onToggleDone,
}: {
  activity: Activity;
  now: Date;
  editable: boolean;
  onClick: () => void;
  onToggleDone?: () => void;
}) {
  const cat = useCategories().view(a.category_id);
  const st = STATUSES[a.status];
  const start = new Date(a.start_at);
  const end = new Date(a.end_at);
  const live = start <= now && now < end;
  const done = a.status === "done";

  return (
    <div
      className={`group flex items-start gap-3 rounded-lg px-2.5 py-2 transition-colors duration-200 hover:bg-hover ${
        live ? "bg-skytint/60" : ""
      }`}
    >
      {editable && onToggleDone ? (
        <button
          onClick={onToggleDone}
          aria-label={done ? "Tandai belum selesai" : "Tandai selesai"}
          className={`mt-0.5 flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded border transition-colors duration-200 ${
            done ? "border-notion bg-notion text-white" : "border-black/30 bg-white hover:border-notion"
          }`}
        >
          {done && <Check size={12} strokeWidth={3} />}
        </button>
      ) : (
        <span className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: cat.color }} />
      )}

      <button onClick={onClick} className="min-w-0 flex-1 text-left">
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

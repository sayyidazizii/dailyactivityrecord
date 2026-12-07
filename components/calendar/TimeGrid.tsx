"use client";

import { useEffect, useRef } from "react";
import { Camera } from "lucide-react";
import type { Activity } from "@/lib/types";
import { useCategories } from "./CategoriesContext";
import DoneCheckbox from "./DoneCheckbox";
import { DAYS_SHORT, addDays, fmtTime, isSameDay, pad, startOfDay } from "@/lib/date";

export const HOUR_H = 56;
const GUTTER = 56;

interface Props {
  days: Date[];
  activities: Activity[];
  now: Date;
  editable: boolean;
  onSlotClick: (start: Date) => void;
  onActivityClick: (a: Activity) => void;
  onDayClick?: (d: Date) => void;
  onToggleDone?: (a: Activity) => void;
}

export default function TimeGrid({
  days, activities, now, editable, onSlotClick, onActivityClick, onDayClick, onToggleDone,
}: Props) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const firstKey = days[0].toDateString();
  const multi = days.length > 1;
  // >3 hari (minggu penuh) diberi lebar minimum & bisa digeser; <=3 hari selalu muat layar
  const wide = days.length > 3;
  const cols = `${GUTTER}px repeat(${days.length}, minmax(${wide ? "104px" : "0px"}, 1fr))`;
  const tz = -now.getTimezoneOffset() / 60;

  // Scroll otomatis ke jam sekarang (atau jam 07:00)
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const today = new Date();
    const hasToday = days.some((d) => isSameDay(d, today));
    const hour = hasToday ? Math.max(today.getHours() - 1.5, 0) : 7;
    el.scrollTop = hour * HOUR_H;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [firstKey, days.length]);

  return (
    <div ref={scrollRef} className="scroll-thin h-full overflow-auto">
      <div style={{ minWidth: wide ? GUTTER + 104 * days.length : undefined }}>
        {/* Header hari */}
        <div className="sticky top-0 z-20 grid border-b border-line bg-white" style={{ gridTemplateColumns: cols }}>
          <div className="flex items-end justify-center pb-2 text-[10px] text-stone">
            GMT{tz >= 0 ? "+" : ""}{tz}
          </div>
          {days.map((d) => {
            const today = isSameDay(d, now);
            return (
              <button
                key={d.toDateString()}
                onClick={() => onDayClick?.(d)}
                className="flex flex-col items-center gap-0.5 border-l border-line py-2 transition-colors duration-200 hover:bg-hover"
              >
                <span className={`text-[11px] font-medium uppercase tracking-wide ${today ? "text-coral" : "text-stone"}`}>
                  {DAYS_SHORT[d.getDay()]}
                </span>
                <span
                  className={`flex h-8 min-w-8 items-center justify-center rounded-full px-1 text-lg font-semibold ${
                    today ? "bg-coral text-white" : "text-ink"
                  }`}
                >
                  {d.getDate()}
                </span>
              </button>
            );
          })}
        </div>

        {/* Grid jam */}
        <div className="grid" style={{ gridTemplateColumns: cols }}>
          <div className="relative" style={{ height: 24 * HOUR_H }}>
            {Array.from({ length: 24 }, (_, h) =>
              h === 0 ? null : (
                <span
                  key={h}
                  className="absolute right-2 -translate-y-1/2 text-[11px] text-stone tabular-nums"
                  style={{ top: h * HOUR_H }}
                >
                  {pad(h)}:00
                </span>
              ),
            )}
          </div>
          {days.map((d) => (
            <DayColumn
              key={d.toDateString()}
              day={d}
              activities={activities}
              now={now}
              editable={editable}
              onSlotClick={onSlotClick}
              onActivityClick={onActivityClick}
              onToggleDone={onToggleDone}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

interface Seg {
  a: Activity;
  s: number;
  e: number;
}

/** Atur aktivitas yang tumpang-tindih menjadi kolom berdampingan */
function layoutSegments(segs: Seg[]) {
  const sorted = [...segs].sort((x, y) => x.s - y.s || y.e - x.e);
  const result = new Map<string, { col: number; cols: number }>();
  let cluster: Seg[] = [];
  let colEnds: number[] = [];
  let clusterEnd = -Infinity;

  const flush = () => {
    cluster.forEach((seg) => {
      const r = result.get(seg.a.id)!;
      r.cols = colEnds.length;
    });
    cluster = [];
    colEnds = [];
  };

  for (const seg of sorted) {
    if (seg.s >= clusterEnd) {
      flush();
      clusterEnd = -Infinity;
    }
    let col = colEnds.findIndex((end) => end <= seg.s);
    if (col === -1) {
      col = colEnds.length;
      colEnds.push(seg.e);
    } else {
      colEnds[col] = seg.e;
    }
    result.set(seg.a.id, { col, cols: 1 });
    cluster.push(seg);
    clusterEnd = Math.max(clusterEnd, seg.e);
  }
  flush();
  return result;
}

function DayColumn({
  day,
  activities,
  now,
  editable,
  onSlotClick,
  onActivityClick,
  onToggleDone,
}: {
  day: Date;
  activities: Activity[];
  now: Date;
  editable: boolean;
  onSlotClick: (start: Date) => void;
  onActivityClick: (a: Activity) => void;
  onToggleDone?: (a: Activity) => void;
}) {
  const { view } = useCategories();
  const dayStart = startOfDay(day).getTime();
  const dayEnd = addDays(startOfDay(day), 1).getTime();

  const segs: Seg[] = [];
  for (const a of activities) {
    const s = new Date(a.start_at).getTime();
    const e = new Date(a.end_at).getTime();
    if (e <= dayStart || s >= dayEnd) continue;
    segs.push({ a, s: Math.max(s, dayStart), e: Math.min(e, dayEnd) });
  }
  const layout = layoutSegments(segs);
  const isToday = isSameDay(day, now);
  const nowTop = ((now.getTime() - dayStart) / 3_600_000) * HOUR_H;

  function handleClick(e: React.MouseEvent<HTMLDivElement>) {
    if (!editable || e.target !== e.currentTarget) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const y = e.clientY - rect.top;
    const mins = Math.min(Math.floor((y / HOUR_H) * 2) * 30, 23 * 60 + 30);
    const start = new Date(dayStart);
    start.setMinutes(mins);
    onSlotClick(start);
  }

  return (
    <div
      onClick={handleClick}
      className={`relative border-l border-line ${isToday ? "bg-[#fffaf5]" : ""} ${editable ? "cursor-cell" : ""}`}
      style={{
        height: 24 * HOUR_H,
        backgroundImage: "linear-gradient(to bottom, rgba(0,0,0,0.06) 1px, transparent 1px)",
        backgroundSize: `100% ${HOUR_H}px`,
      }}
    >
      {segs.map((seg) => {
        const { col, cols } = layout.get(seg.a.id)!;
        const top = ((seg.s - dayStart) / 3_600_000) * HOUR_H;
        const height = Math.max(((seg.e - seg.s) / 3_600_000) * HOUR_H - 2, 20);
        const cat = view(seg.a.category_id);
        const start = new Date(seg.a.start_at);
        const end = new Date(seg.a.end_at);
        const live = start <= now && now < end;
        const done = seg.a.status === "done";
        const skipped = seg.a.status === "skipped";
        const compact = height < 40;

        return (
          <div
            key={seg.a.id}
            role="button"
            tabIndex={0}
            onClick={() => onActivityClick(seg.a)}
            onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), onActivityClick(seg.a))}
            title={[seg.a.title, `${fmtTime(start)} – ${fmtTime(end)}`, done ? "✓ Sudah dilakukan" : ""]
              .filter(Boolean)
              .join("\n")}
            className="absolute cursor-pointer overflow-hidden rounded-md px-1.5 py-1 text-left transition-[filter,box-shadow] duration-200 outline-none hover:brightness-[0.97] hover:shadow-mock focus-visible:ring-2 focus-visible:ring-notion"
            style={{
              top: top + 1,
              height,
              left: `calc(${(col / cols) * 100}% + 2px)`,
              width: `calc(${100 / cols}% - 4px)`,
              background: cat.bg,
              borderLeft: `3px solid ${cat.color}`,
              color: cat.text,
              opacity: skipped ? 0.5 : done ? 0.72 : 1,
              boxShadow: live ? `0 0 0 2px ${cat.color}` : undefined,
              zIndex: live ? 3 : 2,
            }}
          >
            <div className="flex items-start gap-1">
              {editable && onToggleDone && (
                <DoneCheckbox
                  done={done}
                  onToggle={() => onToggleDone(seg.a)}
                  size={14}
                  color={cat.color}
                  className="mt-[1px]"
                />
              )}
              <p className={`min-w-0 truncate text-xs leading-4 font-semibold ${done || skipped ? "line-through" : ""}`}>
                {compact ? `${fmtTime(start)} ` : ""}
                {seg.a.title}
              </p>
            </div>
            {!compact && (
              <p className="mt-0.5 flex items-center gap-1 truncate text-[11px] leading-4 opacity-80 tabular-nums">
                {fmtTime(start)} – {fmtTime(end)}
                {seg.a.photo_count > 0 && (
                  <span className="inline-flex items-center gap-0.5">
                    · <Camera size={10} /> {seg.a.photo_count}
                  </span>
                )}
              </p>
            )}
            {!compact && height > 64 && live && (
              <span className="mt-1 inline-block rounded-full bg-white/70 px-1.5 text-[10px] font-semibold">● Sekarang</span>
            )}
          </div>
        );
      })}

      {isToday && (
        <div className="pointer-events-none absolute right-0 left-0 z-10" style={{ top: nowTop }}>
          <div className="absolute -top-[5px] -left-[5px] h-2.5 w-2.5 rounded-full bg-coral" />
          <div className="h-[2px] bg-coral" />
        </div>
      )}
    </div>
  );
}

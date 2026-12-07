"use client";

import type { Activity } from "@/lib/types";
import { DAYS_SHORT, addDays, fmtDayShort, fmtTime, isSameDay, startOfDay } from "@/lib/date";
import { useCategories } from "./CategoriesContext";
import ActivityRow from "./ActivityRow";

const ORDER = [1, 2, 3, 4, 5, 6, 0];

function itemsOn(activities: Activity[], d: Date) {
  const dStart = startOfDay(d);
  const dEnd = addDays(dStart, 1);
  return activities
    .filter((a) => new Date(a.start_at) < dEnd && new Date(a.end_at) > dStart)
    .sort((a, b) => a.start_at.localeCompare(b.start_at));
}

export default function MonthView({
  gridStart,
  month,
  selected,
  compact,
  activities,
  now,
  editable,
  onDayClick,
  onSelect,
  onActivityClick,
  onToggleDone,
}: {
  gridStart: Date;
  month: number;
  selected: Date;
  /** HP: grid ringkas (titik warna) + daftar hari terpilih di bawahnya */
  compact: boolean;
  activities: Activity[];
  now: Date;
  editable: boolean;
  onDayClick: (d: Date) => void;
  onSelect: (d: Date) => void;
  onActivityClick: (a: Activity) => void;
  onToggleDone: (a: Activity) => void;
}) {
  const { view } = useCategories();
  const days = Array.from({ length: 42 }, (_, i) => addDays(gridStart, i));

  if (compact) {
    const selItems = itemsOn(activities, selected);
    return (
      <div className="scroll-thin h-full overflow-y-auto pb-20">
        <div className="grid grid-cols-7 border-b border-line">
          {ORDER.map((d) => (
            <div key={d} className="py-1.5 text-center text-[11px] font-medium uppercase text-stone">
              {DAYS_SHORT[d]}
            </div>
          ))}
        </div>
        <div className="grid grid-cols-7">
          {days.map((d) => {
            const items = itemsOn(activities, d);
            const inMonth = d.getMonth() === month;
            const today = isSameDay(d, now);
            const sel = isSameDay(d, selected);
            return (
              <button
                key={d.toDateString()}
                onClick={() => onSelect(d)}
                className={`flex h-14 flex-col items-center gap-1 border-b border-line pt-1.5 transition-colors duration-200 ${
                  sel ? "bg-skytint/70" : ""
                }`}
                aria-label={`${fmtDayShort(d)}, ${items.length} aktivitas`}
                aria-pressed={sel}
              >
                <span
                  className={`flex h-7 w-7 items-center justify-center rounded-full text-[13px] font-semibold ${
                    today ? "bg-coral text-white" : sel ? "text-notion" : inMonth ? "text-ink" : "text-black/30"
                  }`}
                >
                  {d.getDate()}
                </span>
                <span className="flex h-1.5 gap-0.5">
                  {items.slice(0, 4).map((a) => (
                    <span key={a.id} className="h-1.5 w-1.5 rounded-full" style={{ background: view(a.category_id).color }} />
                  ))}
                </span>
              </button>
            );
          })}
        </div>

        <div className="px-1.5 pt-3">
          <div className="flex items-baseline justify-between px-2.5 pb-1">
            <h3 className="text-[15px] font-semibold">{fmtDayShort(selected)}</h3>
            <button onClick={() => onDayClick(selected)} className="text-[13px] font-medium text-notion">
              Lihat timeline
            </button>
          </div>
          {selItems.length === 0 ? (
            <p className="px-2.5 py-3 text-sm text-black/40">Tidak ada aktivitas</p>
          ) : (
            selItems.map((a) => (
              <ActivityRow
                key={a.id}
                activity={a}
                now={now}
                editable={editable}
                onClick={() => onActivityClick(a)}
                onToggleDone={() => onToggleDone(a)}
              />
            ))
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="scroll-thin flex h-full flex-col overflow-auto">
      <div className="sticky top-0 z-10 grid min-w-[700px] grid-cols-7 border-b border-line bg-white">
        {ORDER.map((d) => (
          <div key={d} className="py-2 text-center text-[11px] font-medium uppercase tracking-wide text-stone">
            {DAYS_SHORT[d]}
          </div>
        ))}
      </div>
      <div className="grid min-w-[700px] flex-1 grid-cols-7 grid-rows-6">
        {days.map((d) => {
          const items = itemsOn(activities, d);
          const inMonth = d.getMonth() === month;
          const today = isSameDay(d, now);
          const shown = items.slice(0, 3);
          return (
            <div
              key={d.toDateString()}
              onClick={(e) => e.target === e.currentTarget && onDayClick(d)}
              className={`min-h-[108px] cursor-pointer border-r border-b border-line p-1.5 transition-colors duration-200 hover:bg-[#fbfaf9] ${
                inMonth ? "" : "bg-canvas/50"
              }`}
            >
              <button
                onClick={() => onDayClick(d)}
                className={`mb-1 flex h-6 min-w-6 items-center justify-center rounded-full px-1 text-xs font-semibold ${
                  today ? "bg-coral text-white" : inMonth ? "text-ink hover:bg-hover" : "text-black/35"
                }`}
              >
                {d.getDate()}
              </button>
              <div className="space-y-0.5">
                {shown.map((a) => {
                  const cat = view(a.category_id);
                  return (
                    <button
                      key={a.id}
                      onClick={() => onActivityClick(a)}
                      className="flex w-full items-center gap-1.5 truncate rounded px-1 py-0.5 text-left text-[11px] hover:bg-hover"
                      title={a.title}
                    >
                      <span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: cat.color }} />
                      <span className="shrink-0 text-stone tabular-nums">{fmtTime(new Date(a.start_at))}</span>
                      <span className={`truncate font-medium ${a.status === "done" ? "text-black/45 line-through" : ""}`}>
                        {a.title}
                      </span>
                    </button>
                  );
                })}
                {items.length > shown.length && (
                  <button onClick={() => onDayClick(d)} className="px-1 text-[11px] font-medium text-stone hover:text-ink">
                    +{items.length - shown.length} lagi
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

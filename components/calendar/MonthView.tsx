"use client";

import type { Activity } from "@/lib/types";
import { useCategories } from "./CategoriesContext";
import { DAYS_SHORT, addDays, fmtTime, isSameDay, startOfDay } from "@/lib/date";

const ORDER = [1, 2, 3, 4, 5, 6, 0];

export default function MonthView({
  gridStart,
  month,
  activities,
  now,
  onDayClick,
  onActivityClick,
}: {
  gridStart: Date;
  month: number;
  activities: Activity[];
  now: Date;
  onDayClick: (d: Date) => void;
  onActivityClick: (a: Activity) => void;
}) {
  const { view } = useCategories();
  const days = Array.from({ length: 42 }, (_, i) => addDays(gridStart, i));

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
          const dStart = startOfDay(d);
          const dEnd = addDays(dStart, 1);
          const items = activities
            .filter((a) => new Date(a.start_at) < dEnd && new Date(a.end_at) > dStart)
            .sort((a, b) => a.start_at.localeCompare(b.start_at));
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

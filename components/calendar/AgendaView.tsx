"use client";

import { Plus } from "lucide-react";
import type { Activity } from "@/lib/types";
import { addDays, fmtDayShort, isSameDay, startOfDay } from "@/lib/date";
import ActivityRow from "./ActivityRow";

export default function AgendaView({
  start,
  activities,
  now,
  editable,
  onActivityClick,
  onToggleDone,
  onAddOnDay,
}: {
  start: Date;
  activities: Activity[];
  now: Date;
  editable: boolean;
  onActivityClick: (a: Activity) => void;
  onToggleDone: (a: Activity) => void;
  onAddOnDay: (d: Date) => void;
}) {
  const days = Array.from({ length: 7 }, (_, i) => addDays(start, i));

  return (
    <div className="scroll-thin h-full overflow-y-auto">
      <div className="mx-auto max-w-[760px] px-2 pt-4 pb-24 sm:px-3 sm:pb-4 md:px-6">
        {days.map((d) => {
          const dStart = startOfDay(d);
          const dEnd = addDays(dStart, 1);
          const items = activities
            .filter((a) => new Date(a.start_at) < dEnd && new Date(a.end_at) > dStart)
            .sort((a, b) => a.start_at.localeCompare(b.start_at));
          const today = isSameDay(d, now);
          return (
            <section key={d.toDateString()} className="mb-5">
              <div className="group flex items-center gap-2 border-b border-line px-2.5 pb-2">
                <h3 className={`text-[15px] font-semibold ${today ? "text-coral" : ""}`}>
                  {fmtDayShort(d)}
                  {today && <span className="ml-2 text-xs font-medium">Hari ini</span>}
                </h3>
                <span className="text-xs text-stone">{items.length} aktivitas</span>
                {editable && (
                  <button
                    onClick={() => onAddOnDay(d)}
                    className="icon-btn ml-auto h-7 w-7 transition-opacity duration-200 focus:opacity-100 md:opacity-0 md:group-hover:opacity-100"
                    aria-label="Tambah aktivitas"
                  >
                    <Plus size={16} />
                  </button>
                )}
              </div>
              <div className="pt-1">
                {items.length === 0 ? (
                  <p className="px-2.5 py-2 text-sm text-black/40">Tidak ada aktivitas</p>
                ) : (
                  items.map((a) => (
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
            </section>
          );
        })}
      </div>
    </div>
  );
}

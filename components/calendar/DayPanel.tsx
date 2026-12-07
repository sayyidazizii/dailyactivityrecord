"use client";

import { Plus } from "lucide-react";
import type { Activity } from "@/lib/types";
import { addDays, fmtDuration, fmtTime, isSameDay, startOfDay } from "@/lib/date";
import ActivityRow from "./ActivityRow";
import { useCategories } from "./CategoriesContext";

/** Panel daftar di samping timeline 24 jam (tampilan Hari) */
export default function DayPanel({
  day,
  activities,
  now,
  editable,
  onActivityClick,
  onToggleDone,
  onAdd,
}: {
  day: Date;
  activities: Activity[];
  now: Date;
  editable: boolean;
  onActivityClick: (a: Activity) => void;
  onToggleDone: (a: Activity) => void;
  onAdd: () => void;
}) {
  const { view } = useCategories();
  const dStart = startOfDay(day);
  const dEnd = addDays(dStart, 1);
  const items = activities
    .filter((a) => new Date(a.start_at) < dEnd && new Date(a.end_at) > dStart)
    .sort((a, b) => a.start_at.localeCompare(b.start_at));

  const isToday = isSameDay(day, now);
  const live = isToday ? items.filter((a) => new Date(a.start_at) <= now && now < new Date(a.end_at)) : [];
  const next = isToday ? items.find((a) => new Date(a.start_at) > now) : undefined;

  // Ringkasan durasi per kategori (dipotong di batas hari)
  // key: category_id, atau "" untuk tanpa kategori
  const totals = new Map<string, number>();
  for (const a of items) {
    if (a.status === "skipped") continue;
    const s = Math.max(new Date(a.start_at).getTime(), dStart.getTime());
    const e = Math.min(new Date(a.end_at).getTime(), dEnd.getTime());
    const key = a.category_id ?? "";
    totals.set(key, (totals.get(key) ?? 0) + (e - s));
  }
  const totalMs = [...totals.values()].reduce((x, y) => x + y, 0);
  const doneCount = items.filter((a) => a.status === "done").length;

  return (
    <div className="scroll-thin flex h-full flex-col overflow-y-auto pb-20 sm:pb-0">
      {isToday && (live.length > 0 || next) && (
        <div className="m-3 mb-1 rounded-xl bg-midnight p-4 text-white">
          {live.length > 0 ? (
            <>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#62aef0]">Sedang berlangsung</p>
              {live.map((a) => (
                <button key={a.id} onClick={() => onActivityClick(a)} className="mt-1.5 block w-full text-left">
                  <p className="truncate text-base font-semibold">{view(a.category_id).emoji} {a.title}</p>
                  <p className="text-xs text-white/70 tabular-nums">
                    sampai {fmtTime(new Date(a.end_at))} · sisa {fmtDuration(new Date(a.end_at).getTime() - now.getTime())}
                  </p>
                </button>
              ))}
            </>
          ) : (
            <p className="text-sm text-white/80">Tidak ada aktivitas saat ini.</p>
          )}
          {next && (
            <button onClick={() => onActivityClick(next)} className="mt-3 block w-full border-t border-white/15 pt-2.5 text-left">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-white/60">Berikutnya</p>
              <p className="truncate text-sm">
                <span className="tabular-nums text-white/70">{fmtTime(new Date(next.start_at))}</span> · {next.title}
              </p>
            </button>
          )}
        </div>
      )}

      <div className="flex items-center justify-between px-4 pt-4 pb-1">
        <h3 className="text-sm font-semibold">
          Daftar aktivitas <span className="font-normal text-stone">· {items.length}</span>
        </h3>
        {items.length > 0 && <span className="text-xs text-stone">{doneCount}/{items.length} selesai</span>}
      </div>

      <div className="px-1.5 pb-2">
        {items.length === 0 ? (
          <div className="mx-2.5 my-3 rounded-lg border border-dashed border-line-strong p-5 text-center">
            <p className="text-sm text-graphite">Belum ada aktivitas di hari ini.</p>
            {editable && (
              <button onClick={onAdd} className="btn btn-ghost-blue mt-3">
                <Plus size={15} /> Tambah aktivitas
              </button>
            )}
          </div>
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

      {totalMs > 0 && (
        <div className="mt-auto border-t border-line px-4 py-4">
          <div className="mb-2 flex items-baseline justify-between">
            <h3 className="text-sm font-semibold">Ringkasan waktu</h3>
            <span className="text-xs text-stone">{fmtDuration(totalMs)} tercatat</span>
          </div>
          <div className="flex h-2 overflow-hidden rounded-full bg-canvas">
            {[...totals.entries()].map(([c, ms]) => (
              <div key={c} style={{ width: `${(ms / totalMs) * 100}%`, background: view(c).color }} />
            ))}
          </div>
          <ul className="mt-3 space-y-1.5">
            {[...totals.entries()]
              .sort((x, y) => y[1] - x[1])
              .map(([c, ms]) => (
                <li key={c} className="flex items-center gap-2 text-sm">
                  <span className="h-2.5 w-2.5 rounded-sm" style={{ background: view(c).color }} />
                  <span className="flex-1 truncate text-graphite">{view(c).emoji} {view(c).name}</span>
                  <span className="text-xs font-medium tabular-nums">{fmtDuration(ms)}</span>
                </li>
              ))}
          </ul>
        </div>
      )}
    </div>
  );
}

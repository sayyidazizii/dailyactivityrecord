"use client";

import { useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { feedCategory, type FeedItem } from "../feed/types";
import { fmtDayShort, fmtDuration, fmtTime, isSameDay } from "@/lib/date";

type Row = Pick<FeedItem, "id" | "title" | "start_at" | "end_at" | "category">;

/** Kartu "Sedang dilakukan" + "Berikutnya" di profil */
export default function ProfileNow({ userId, firstName }: { userId: string; firstName: string }) {
  const supabase = useMemo(() => createClient(), []);
  const [rows, setRows] = useState<Row[] | null>(null);
  const [now, setNow] = useState<Date | null>(null);

  useEffect(() => {
    const n = new Date();
    setNow(n);
    supabase
      .from("activities")
      .select("id, title, start_at, end_at, category:categories(name, emoji, color)")
      .eq("user_id", userId)
      .gt("end_at", n.toISOString())
      .neq("status", "skipped")
      .order("start_at")
      .limit(5)
      .then(({ data }) => setRows((data ?? []) as unknown as Row[]));
  }, [supabase, userId]);

  if (!rows || !now) {
    return <div className="card h-32 animate-pulse" />;
  }

  const live = rows.filter((r) => new Date(r.start_at) <= now);
  const upcoming = rows.filter((r) => new Date(r.start_at) > now).slice(0, 3);

  return (
    <div className="card overflow-hidden">
      {live.length > 0 ? (
        <div className="bg-midnight p-4 text-white">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#62aef0]">Sedang dilakukan</p>
          {live.map((r) => {
            const c = feedCategory(r.category);
            return (
              <div key={r.id} className="mt-1.5">
                <p className="text-base font-semibold">{c.emoji} {r.title}</p>
                <p className="text-xs text-white/70 tabular-nums">
                  {fmtTime(new Date(r.start_at))} – {fmtTime(new Date(r.end_at))} · sisa{" "}
                  {fmtDuration(new Date(r.end_at).getTime() - now.getTime())}
                </p>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="p-4 pb-0">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-stone">Sedang dilakukan</p>
          <p className="mt-1 text-sm text-graphite">{firstName} sedang tidak ada aktivitas.</p>
        </div>
      )}

      <div className="p-4">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-stone">Berikutnya</p>
        {upcoming.length === 0 ? (
          <p className="mt-1 text-sm text-graphite">Belum ada jadwal.</p>
        ) : (
          <ul className="mt-2 space-y-2">
            {upcoming.map((r) => {
              const c = feedCategory(r.category);
              const s = new Date(r.start_at);
              return (
                <li key={r.id} className="flex items-start gap-2.5">
                  <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full" style={{ background: c.color }} />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{c.emoji} {r.title}</p>
                    <p className="text-xs text-stone tabular-nums">
                      {isSameDay(s, now) ? "Hari ini" : fmtDayShort(s)}, {fmtTime(s)}
                    </p>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}

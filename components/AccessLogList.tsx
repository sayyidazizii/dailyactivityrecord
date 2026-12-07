"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { CalendarDays, Eye, History, Home, Loader2, LogIn, LogOut, type LucideIcon } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { LOG_LABELS, describeDevice, type LogEvent } from "@/lib/access-log";
import { fmtDayShort, fmtRelative, fmtTime, isSameDay } from "@/lib/date";

interface Log {
  id: string;
  event: LogEvent;
  detail: string | null;
  path: string | null;
  ip: string | null;
  user_agent: string | null;
  created_at: string;
}

const ICONS: Record<LogEvent, { icon: LucideIcon; color: string; bg: string }> = {
  login: { icon: LogIn, color: "#17603f", bg: "#ddf3e7" },
  logout: { icon: LogOut, color: "#615d59", bg: "#efeeec" },
  view_feed: { icon: Home, color: "#00509a", bg: "#e6f3fe" },
  view_calendar: { icon: CalendarDays, color: "#7a4e00", bg: "#fff3d6" },
  view_profile: { icon: Eye, color: "#5530b0", bg: "#efe8fe" },
};

const FILTERS: { key: "all" | "login" | "pages"; label: string }[] = [
  { key: "all", label: "Semua" },
  { key: "login", label: "Login & keluar" },
  { key: "pages", label: "Akses halaman" },
];

const PAGE = 25;

export default function AccessLogList({ userId }: { userId: string }) {
  const supabase = useMemo(() => createClient(), []);
  const [logs, setLogs] = useState<Log[]>([]);
  const [filter, setFilter] = useState<"all" | "login" | "pages">("all");
  const [loading, setLoading] = useState(true);
  const [done, setDone] = useState(false);
  const [now, setNow] = useState<Date | null>(null);

  const load = useCallback(
    async (reset: boolean, before?: string) => {
      setLoading(true);
      let q = supabase
        .from("access_logs")
        .select("*")
        .eq("user_id", userId)
        .order("created_at", { ascending: false })
        .limit(PAGE);
      if (filter === "login") q = q.in("event", ["login", "logout"]);
      if (filter === "pages") q = q.in("event", ["view_feed", "view_calendar", "view_profile"]);
      if (before) q = q.lt("created_at", before);
      const { data } = await q;
      const rows = (data ?? []) as Log[];
      setLogs((prev) => (reset ? rows : [...prev, ...rows]));
      setDone(rows.length < PAGE);
      setLoading(false);
    },
    [supabase, userId, filter],
  );

  useEffect(() => {
    setNow(new Date());
    load(true);
  }, [load]);

  // Kelompokkan per hari
  const groups: { day: Date; items: Log[] }[] = [];
  for (const l of logs) {
    const d = new Date(l.created_at);
    const g = groups[groups.length - 1];
    if (g && isSameDay(g.day, d)) g.items.push(l);
    else groups.push({ day: d, items: [l] });
  }

  return (
    <section id="riwayat" className="card mt-6 scroll-mt-6 p-4 sm:p-6">
      <div className="flex items-start gap-4">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-skytint text-notion">
          <History size={20} />
        </div>
        <div>
          <h2 className="font-semibold">Riwayat akses akun</h2>
          <p className="mt-0.5 text-sm text-graphite">
            Catatan login, keluar, dan halaman yang kamu buka (Beranda, Kalender, profil). Hanya kamu yang bisa melihatnya.
          </p>
        </div>
      </div>

      <div className="mt-4 flex gap-1 rounded-lg bg-canvas p-0.5 sm:w-fit">
        {FILTERS.map((f) => (
          <button
            key={f.key}
            onClick={() => setFilter(f.key)}
            className={`flex-1 rounded-md px-2.5 py-1 text-[13px] font-medium whitespace-nowrap transition-colors duration-200 ${
              filter === f.key ? "bg-white text-ink shadow-[0_1px_2px_rgba(0,0,0,0.08)]" : "text-black/55 hover:text-ink"
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      <div className="mt-4">
        {!loading && logs.length === 0 && (
          <p className="rounded-lg border border-dashed border-line-strong p-5 text-center text-sm text-graphite">
            Belum ada riwayat.
          </p>
        )}

        {groups.map((g) => (
          <div key={g.day.toDateString()} className="mb-3">
            <p className="mb-1 text-[12px] font-semibold uppercase tracking-wide text-stone">
              {now && isSameDay(g.day, now) ? "Hari ini" : fmtDayShort(g.day)}
            </p>
            <ul className="divide-y divide-line rounded-lg border border-line">
              {g.items.map((l) => {
                const meta = ICONS[l.event] ?? ICONS.view_feed;
                const Icon = meta.icon;
                const d = new Date(l.created_at);
                return (
                  <li key={l.id} className="flex items-start gap-3 px-3 py-2.5">
                    <span
                      className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full"
                      style={{ background: meta.bg, color: meta.color }}
                    >
                      <Icon size={14} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium">
                        {LOG_LABELS[l.event] ?? l.event}
                        {l.detail && <span className="font-normal text-graphite"> · {l.detail}</span>}
                      </p>
                      <p className="truncate text-xs text-stone">
                        {describeDevice(l.user_agent)}
                        {l.ip && <> · IP {l.ip}</>}
                      </p>
                    </div>
                    <span className="shrink-0 text-xs text-stone tabular-nums" title={d.toLocaleString("id-ID")}>
                      {now ? (isSameDay(d, now) ? fmtRelative(d, now) : fmtTime(d)) : fmtTime(d)}
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}

        {loading && (
          <div className="flex items-center gap-2 py-3 text-sm text-stone">
            <Loader2 size={15} className="animate-spin" /> Memuat riwayat…
          </div>
        )}
        {!loading && !done && logs.length > 0 && (
          <button onClick={() => load(false, logs[logs.length - 1].created_at)} className="btn btn-ghost-blue w-full">
            Muat lebih banyak
          </button>
        )}
      </div>
    </section>
  );
}

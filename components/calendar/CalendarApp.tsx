"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Loader2, Plus } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { Activity } from "@/lib/types";
import {
  MONTHS, MONTHS_SHORT, addDays, addMonths, fmtDayLong, isSameDay, startOfDay, startOfMonth, startOfWeek,
} from "@/lib/date";
import TimeGrid from "./TimeGrid";
import DayPanel from "./DayPanel";
import MonthView from "./MonthView";
import AgendaView from "./AgendaView";
import ActivityPanel, { type PanelState } from "./ActivityPanel";
import { CategoriesProvider } from "./CategoriesContext";

type View = "day" | "week" | "month" | "agenda";
const VIEWS: { key: View; label: string }[] = [
  { key: "day", label: "Hari" },
  { key: "week", label: "Minggu" },
  { key: "month", label: "Bulan" },
  { key: "agenda", label: "Agenda" },
];
const VIEW_KEY = "dar:view";

export default function CalendarApp({ ownerId, editable }: { ownerId: string; editable: boolean }) {
  const supabase = useMemo(() => createClient(), []);
  // Tanggal dihitung di browser (zona waktu pengguna), bukan di server
  const [date, setDate] = useState<Date | null>(null);
  const [now, setNow] = useState<Date | null>(null);
  const [view, setView] = useState<View>("day");
  const [activities, setActivities] = useState<Activity[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [panel, setPanel] = useState<PanelState | null>(null);

  useEffect(() => {
    const n = new Date();
    setNow(n);
    setDate(startOfDay(n));
    const saved = localStorage.getItem(VIEW_KEY) as View | null;
    if (saved && VIEWS.some((v) => v.key === saved)) setView(saved);
    else if (window.innerWidth >= 1024) setView("week");
    const t = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(t);
  }, []);

  const changeView = (v: View) => {
    setView(v);
    localStorage.setItem(VIEW_KEY, v);
  };

  const range = useMemo(() => {
    if (!date) return null;
    switch (view) {
      case "day":
        return { start: date, end: addDays(date, 1) };
      case "week":
      case "agenda": {
        const s = startOfWeek(date);
        return { start: s, end: addDays(s, 7) };
      }
      case "month": {
        const s = startOfWeek(startOfMonth(date));
        return { start: s, end: addDays(s, 42) };
      }
    }
  }, [date, view]);

  const load = useCallback(async () => {
    if (!range) return;
    setLoading(true);
    const { data, error } = await supabase
      .from("activities")
      .select("*, activity_photos(count)")
      .eq("user_id", ownerId)
      .lt("start_at", range.end.toISOString())
      .gt("end_at", range.start.toISOString())
      .order("start_at");
    if (error) {
      setError(error.message);
    } else {
      setError(null);
      setActivities(
        (data ?? []).map((row) => {
          const { activity_photos, ...rest } = row as Activity & { activity_photos?: { count: number }[] };
          return { ...rest, photo_count: activity_photos?.[0]?.count ?? 0 } as Activity;
        }),
      );
    }
    setLoading(false);
  }, [range, ownerId, supabase]);

  useEffect(() => {
    load();
  }, [load]);

  if (!date || !now || !range) {
    return (
      <div className="flex flex-1 items-center justify-center text-stone">
        <Loader2 className="animate-spin" size={20} />
      </div>
    );
  }

  const navigate = (dir: -1 | 1) => {
    if (view === "day") setDate(addDays(date, dir));
    else if (view === "month") setDate(addMonths(date, dir));
    else setDate(addDays(date, 7 * dir));
  };

  const goToDay = (d: Date) => {
    setDate(startOfDay(d));
    changeView("day");
  };

  const openCreate = (start?: Date) => {
    let s = start;
    if (!s) {
      // default: jam berikutnya pada tanggal yang dipilih
      s = new Date(date);
      const base = isSameDay(date, now) ? now.getHours() + 1 : 9;
      s.setHours(Math.min(base, 23), 0, 0, 0);
    }
    setPanel({ start: s, end: new Date(s.getTime() + 60 * 60 * 1000) });
  };

  const openActivity = (a: Activity) =>
    setPanel({ activity: a, start: new Date(a.start_at), end: new Date(a.end_at) });

  const toggleDone = async (a: Activity) => {
    if (!editable) return;
    const status = a.status === "done" ? "planned" : "done";
    setActivities((list) => list.map((x) => (x.id === a.id ? { ...x, status } : x)));
    const { error } = await supabase.from("activities").update({ status }).eq("id", a.id);
    if (error) {
      setError(error.message);
      load();
    }
  };

  const title = (() => {
    if (view === "day") return fmtDayLong(date);
    if (view === "month") return `${MONTHS[date.getMonth()]} ${date.getFullYear()}`;
    const s = range.start;
    const e = addDays(range.end, -1);
    if (s.getMonth() === e.getMonth()) return `${s.getDate()}–${e.getDate()} ${MONTHS[s.getMonth()]} ${s.getFullYear()}`;
    return `${s.getDate()} ${MONTHS_SHORT[s.getMonth()]} – ${e.getDate()} ${MONTHS_SHORT[e.getMonth()]} ${e.getFullYear()}`;
  })();

  const weekDays = Array.from({ length: 7 }, (_, i) => addDays(range.start, i));

  return (
    <CategoriesProvider ownerId={ownerId}>
    <div className="flex min-h-0 flex-1 flex-col">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-line px-3 py-2.5 md:px-5">
        <div className="flex items-center gap-1">
          <button className="btn btn-outline" onClick={() => setDate(startOfDay(new Date()))}>
            Hari ini
          </button>
          <button className="icon-btn" onClick={() => navigate(-1)} aria-label="Sebelumnya">
            <ChevronLeft size={18} />
          </button>
          <button className="icon-btn" onClick={() => navigate(1)} aria-label="Berikutnya">
            <ChevronRight size={18} />
          </button>
        </div>
        <h1 className="text-[18px] font-bold tracking-[-0.242px] md:text-[22px]">{title}</h1>
        {loading && <Loader2 size={15} className="animate-spin text-stone" />}

        <div className="ml-auto flex items-center gap-2">
          <div className="flex rounded-lg bg-canvas p-0.5">
            {VIEWS.map((v) => (
              <button
                key={v.key}
                onClick={() => changeView(v.key)}
                className={`rounded-md px-2.5 py-1 text-[13px] font-medium transition-colors duration-200 ${
                  view === v.key ? "bg-white text-ink shadow-[0_1px_2px_rgba(0,0,0,0.08)]" : "text-black/55 hover:text-ink"
                }`}
              >
                {v.label}
              </button>
            ))}
          </div>
          {editable && (
            <button className="btn btn-primary" onClick={() => openCreate()}>
              <Plus size={16} /> <span className="hidden sm:inline">Aktivitas</span>
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="border-b border-line bg-[#fde5e1] px-5 py-2 text-sm text-vermillion">
          {error}
        </div>
      )}

      {/* Isi */}
      <div className="flex min-h-0 flex-1">
        {view === "day" && (
          <>
            <div className="min-w-0 flex-1">
              <TimeGrid
                days={[date]}
                activities={activities}
                now={now}
                editable={editable}
                onSlotClick={openCreate}
                onActivityClick={openActivity}
              />
            </div>
            <div className="hidden w-[340px] shrink-0 border-l border-line bg-[#fbfaf9] lg:block">
              <DayPanel
                day={date}
                activities={activities}
                now={now}
                editable={editable}
                onActivityClick={openActivity}
                onToggleDone={toggleDone}
                onAdd={() => openCreate()}
              />
            </div>
          </>
        )}
        {view === "week" && (
          <div className="min-w-0 flex-1">
            <TimeGrid
              days={weekDays}
              activities={activities}
              now={now}
              editable={editable}
              onSlotClick={openCreate}
              onActivityClick={openActivity}
              onDayClick={goToDay}
            />
          </div>
        )}
        {view === "month" && (
          <div className="min-w-0 flex-1">
            <MonthView
              gridStart={range.start}
              month={date.getMonth()}
              activities={activities}
              now={now}
              onDayClick={goToDay}
              onActivityClick={openActivity}
            />
          </div>
        )}
        {view === "agenda" && (
          <div className="min-w-0 flex-1">
            <AgendaView
              start={range.start}
              activities={activities}
              now={now}
              editable={editable}
              onActivityClick={openActivity}
              onToggleDone={toggleDone}
              onAddOnDay={(d) => {
                const s = new Date(d);
                s.setHours(9, 0, 0, 0);
                openCreate(s);
              }}
            />
          </div>
        )}
      </div>

      {panel && (
        <ActivityPanel
          key={panel.activity?.id ?? panel.start.toISOString()}
          state={panel}
          ownerId={ownerId}
          editable={editable}
          onClose={() => setPanel(null)}
          onChanged={load}
        />
      )}
    </div>
    </CategoriesProvider>
  );
}

"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { ChevronDown, ChevronLeft, ChevronRight, List, Loader2, Plus, Rows3 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { Activity } from "@/lib/types";
import {
  DAYS_SHORT, MONTHS, MONTHS_SHORT, addDays, addMonths, fmtDayLong, isSameDay, startOfDay, startOfMonth,
  startOfWeek,
} from "@/lib/date";
import { useIsMobile } from "@/lib/useMediaQuery";
import TimeGrid from "./TimeGrid";
import DayPanel from "./DayPanel";
import MonthView from "./MonthView";
import AgendaView from "./AgendaView";
import ActivityPanel, { type PanelState } from "./ActivityPanel";
import { CategoriesProvider } from "./CategoriesContext";

type View = "day" | "week" | "month" | "agenda";
const VIEWS: { key: View; label: string; mobileLabel: string }[] = [
  { key: "day", label: "Hari", mobileLabel: "Hari" },
  { key: "week", label: "Minggu", mobileLabel: "3 Hari" },
  { key: "month", label: "Bulan", mobileLabel: "Bulan" },
  { key: "agenda", label: "Agenda", mobileLabel: "Agenda" },
];
const VIEW_KEY = "dar:view";
const MOBILE_WEEK_DAYS = 3;

export default function CalendarApp({ ownerId, editable }: { ownerId: string; editable: boolean }) {
  const supabase = useMemo(() => createClient(), []);
  const isMobile = useIsMobile();
  // Tanggal dihitung di browser (zona waktu pengguna), bukan di server
  const [date, setDate] = useState<Date | null>(null);
  const [now, setNow] = useState<Date | null>(null);
  const [view, setView] = useState<View>("day");
  const [dayTab, setDayTab] = useState<"timeline" | "list">("timeline");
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
      case "week": {
        if (isMobile) return { start: date, end: addDays(date, MOBILE_WEEK_DAYS) };
        const s = startOfWeek(date);
        return { start: s, end: addDays(s, 7) };
      }
      case "agenda": {
        const s = startOfWeek(date);
        return { start: s, end: addDays(s, 7) };
      }
      case "month": {
        const s = startOfWeek(startOfMonth(date));
        return { start: s, end: addDays(s, 42) };
      }
    }
  }, [date, view, isMobile]);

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
    else if (view === "week" && isMobile) setDate(addDays(date, MOBILE_WEEK_DAYS * dir));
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
    if (view === "day") {
      return isMobile
        ? `${DAYS_SHORT[date.getDay()]}, ${date.getDate()} ${MONTHS_SHORT[date.getMonth()]}`
        : fmtDayLong(date);
    }
    if (view === "month") {
      return isMobile ? `${MONTHS_SHORT[date.getMonth()]} ${date.getFullYear()}` : `${MONTHS[date.getMonth()]} ${date.getFullYear()}`;
    }
    const s = range.start;
    const e = addDays(range.end, -1);
    const M = isMobile ? MONTHS_SHORT : MONTHS;
    if (s.getMonth() === e.getMonth()) return `${s.getDate()}–${e.getDate()} ${M[s.getMonth()]}${isMobile ? "" : ` ${s.getFullYear()}`}`;
    return `${s.getDate()} ${MONTHS_SHORT[s.getMonth()]} – ${e.getDate()} ${MONTHS_SHORT[e.getMonth()]}${isMobile ? "" : ` ${e.getFullYear()}`}`;
  })();

  const gridDays = Array.from({ length: Math.round((range.end.getTime() - range.start.getTime()) / 86_400_000) }, (_, i) =>
    addDays(range.start, i),
  ).slice(0, view === "week" ? (isMobile ? MOBILE_WEEK_DAYS : 7) : 1);

  return (
    <CategoriesProvider ownerId={ownerId}>
      <div className="relative flex min-h-0 flex-1 flex-col">
        {/* Toolbar */}
        <div className="flex items-center gap-1.5 border-b border-line px-2 py-2 sm:flex-wrap sm:gap-x-3 sm:gap-y-2 sm:px-3 sm:py-2.5 md:px-5">
          <div className="flex shrink-0 items-center gap-0.5 sm:gap-1">
            <button className="btn btn-outline px-2 sm:px-2.5" onClick={() => setDate(startOfDay(new Date()))}>
              Hari ini
            </button>
            <button className="icon-btn" onClick={() => navigate(-1)} aria-label="Sebelumnya">
              <ChevronLeft size={18} />
            </button>
            <button className="icon-btn" onClick={() => navigate(1)} aria-label="Berikutnya">
              <ChevronRight size={18} />
            </button>
          </div>
          <h1 className="min-w-0 flex-1 truncate text-[16px] font-bold tracking-[-0.242px] sm:flex-none sm:text-[18px] md:text-[22px]">
            {title}
          </h1>
          {loading && <Loader2 size={15} className="hidden shrink-0 animate-spin text-stone sm:block" />}

          <div className="flex shrink-0 items-center gap-2 sm:ml-auto">
            {/* Pilihan tampilan: dropdown di HP, segmented di layar besar */}
            <label className="relative sm:hidden">
              <span className="sr-only">Tampilan</span>
              <select
                value={view}
                onChange={(e) => changeView(e.target.value as View)}
                className="h-8 appearance-none rounded-md bg-canvas pr-7 pl-2.5 text-[13px] font-medium outline-none"
              >
                {VIEWS.map((v) => (
                  <option key={v.key} value={v.key}>{v.mobileLabel}</option>
                ))}
              </select>
              <ChevronDown size={14} className="pointer-events-none absolute top-1/2 right-2 -translate-y-1/2 text-stone" />
            </label>
            <div className="hidden rounded-lg bg-canvas p-0.5 sm:flex">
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
              <button className="btn btn-primary hidden sm:inline-flex" onClick={() => openCreate()}>
                <Plus size={16} /> Aktivitas
              </button>
            )}
          </div>
        </div>

        {/* Tab Timeline / Daftar untuk tampilan Hari di layar < lg */}
        {view === "day" && (
          <div className="flex border-b border-line px-2 lg:hidden">
            {[
              { key: "timeline" as const, label: "Timeline 24 jam", icon: Rows3 },
              { key: "list" as const, label: "Daftar & ringkasan", icon: List },
            ].map((t) => (
              <button
                key={t.key}
                onClick={() => setDayTab(t.key)}
                className={`flex flex-1 items-center justify-center gap-1.5 border-b-2 py-2 text-[13px] font-medium transition-colors duration-200 ${
                  dayTab === t.key ? "border-notion text-notion" : "border-transparent text-black/55"
                }`}
              >
                <t.icon size={15} /> {t.label}
              </button>
            ))}
          </div>
        )}

        {error && (
          <div className="border-b border-line bg-[#fde5e1] px-5 py-2 text-sm text-vermillion">
            {error}
          </div>
        )}

        {/* Isi */}
        <div className="flex min-h-0 flex-1">
          {view === "day" && (
            <>
              <div className={`min-w-0 flex-1 ${dayTab === "list" ? "hidden lg:block" : ""}`}>
                <TimeGrid
                  days={gridDays}
                  activities={activities}
                  now={now}
                  editable={editable}
                  onSlotClick={openCreate}
                  onActivityClick={openActivity}
                  onToggleDone={toggleDone}
                />
              </div>
              <div
                className={`${dayTab === "list" ? "min-w-0 flex-1" : "hidden"} bg-[#fbfaf9] lg:block lg:w-[340px] lg:flex-none lg:border-l lg:border-line`}
              >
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
                days={gridDays}
                activities={activities}
                now={now}
                editable={editable}
                onSlotClick={openCreate}
                onActivityClick={openActivity}
                onDayClick={goToDay}
                onToggleDone={toggleDone}
              />
            </div>
          )}
          {view === "month" && (
            <div className="min-w-0 flex-1">
              <MonthView
                gridStart={range.start}
                month={date.getMonth()}
                selected={date}
                compact={isMobile}
                activities={activities}
                now={now}
                editable={editable}
                onDayClick={goToDay}
                onSelect={(d) => setDate(startOfDay(d))}
                onActivityClick={openActivity}
                onToggleDone={toggleDone}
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

        {/* Tombol tambah mengambang (HP) */}
        {editable && (
          <button
            onClick={() => openCreate()}
            className="absolute right-4 bottom-4 z-30 flex h-14 w-14 items-center justify-center rounded-full bg-notion text-white shadow-[0_6px_20px_rgba(0,117,222,0.35)] transition-transform duration-200 active:scale-95 sm:hidden"
            aria-label="Tambah aktivitas"
          >
            <Plus size={26} />
          </button>
        )}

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

"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft, ArrowRight, CalendarDays, CheckCircle2, ChevronDown, ChevronLeft, ChevronRight, Circle, Copy, CopyPlus,
  Globe, List, Loader2, Lock, MoreHorizontal, MousePointerClick, PenLine, Plus, Rows3, Tag, Trash2, X,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { PHOTO_BUCKET, type Activity, type Status } from "@/lib/types";
import { STATUSES, STATUS_KEYS } from "@/lib/categories";
import {
  DAYS_SHORT, MONTHS, MONTHS_SHORT, addDays, addMonths, fmtDateInput, fmtDayLong, isSameDay, startOfDay, startOfMonth,
  startOfWeek,
} from "@/lib/date";
import { useIsMobile } from "@/lib/useMediaQuery";
import TimeGrid from "./TimeGrid";
import DayPanel from "./DayPanel";
import MonthView from "./MonthView";
import AgendaView from "./AgendaView";
import ActivityPanel, { type PanelState } from "./ActivityPanel";
import { CategoriesProvider, useCategories } from "./CategoriesContext";
import { CalendarIxProvider, type CalendarIx } from "./Interaction";
import Menu, { type MenuItem } from "../ui/Menu";

type View = "day" | "week" | "month" | "agenda";
const VIEWS: { key: View; label: string; mobileLabel: string }[] = [
  { key: "day", label: "Hari", mobileLabel: "Hari" },
  { key: "week", label: "Minggu", mobileLabel: "3 Hari" },
  { key: "month", label: "Bulan", mobileLabel: "Bulan" },
  { key: "agenda", label: "Agenda", mobileLabel: "Agenda" },
];
const VIEW_KEY = "dar:view";
const MOBILE_WEEK_DAYS = 3;

const DAY_MS = 86_400_000;

export default function CalendarApp(props: { ownerId: string; editable: boolean }) {
  // Provider kategori dipasang di luar agar menu konteks bisa memakai daftar kategori
  return (
    <CategoriesProvider ownerId={props.ownerId}>
      <CalendarInner {...props} />
    </CategoriesProvider>
  );
}

function CalendarInner({ ownerId, editable }: { ownerId: string; editable: boolean }) {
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
  const { categories } = useCategories();
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [menu, setMenu] = useState<{ x: number; y: number; ids: string[] } | null>(null);
  const [moveDialog, setMoveDialog] = useState<string[] | null>(null);
  const [toast, setToast] = useState<{ text: string; undo?: () => void } | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = useCallback((text: string, undo?: () => void) => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
    setToast({ text, undo });
    toastTimer.current = setTimeout(() => setToast(null), 5000);
  }, []);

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

  // Referensi terbaru untuk handler yang dipanggil belakangan (undo, keyboard)
  const actsRef = useRef(activities);
  actsRef.current = activities;
  const keyHandler = useRef<(e: KeyboardEvent) => void>(() => {});
  useEffect(() => {
    const f = (e: KeyboardEvent) => keyHandler.current(e);
    window.addEventListener("keydown", f);
    return () => window.removeEventListener("keydown", f);
  }, []);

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

  // ------------------------------------------------------------------
  // Aksi untuk satu atau banyak aktivitas (menu konteks, pilihan, drag)
  // ------------------------------------------------------------------
  const byIds = (ids: string[]) => actsRef.current.filter((a) => ids.includes(a.id));
  const shift = (iso: string, ms: number) => new Date(new Date(iso).getTime() + ms).toISOString();

  async function patchMany(ids: string[], fn: (a: Activity) => Partial<Activity>) {
    const patches = byIds(ids).map((a) => ({ id: a.id, patch: fn(a) }));
    if (!patches.length) return false;
    setActivities((list) =>
      list.map((a) => {
        const p = patches.find((x) => x.id === a.id);
        return p ? { ...a, ...p.patch } : a;
      }),
    );
    const results = await Promise.all(
      patches.map((p) => supabase.from("activities").update(p.patch).eq("id", p.id)),
    );
    const err = results.find((r) => r.error)?.error;
    if (err) {
      setError(err.message);
      load();
      return false;
    }
    return true;
  }

  async function moveBy(ids: string[], ms: number, silent = false) {
    if (!editable || !ms) return;
    const ok = await patchMany(ids, (a) => ({ start_at: shift(a.start_at, ms), end_at: shift(a.end_at, ms) }));
    if (ok && !silent) showToast(`${ids.length} aktivitas dipindah`, () => moveBy(ids, -ms, true));
  }

  async function resize(id: string, end: Date) {
    const before = byIds([id])[0]?.end_at;
    const ok = await patchMany([id], () => ({ end_at: end.toISOString() }));
    if (ok && before) showToast("Durasi diubah", () => patchMany([id], () => ({ end_at: before })));
  }

  async function setStatusMany(ids: string[], status: Status) {
    await patchMany(ids, () => ({ status }));
  }

  async function setPostedMany(ids: string[], is_posted: boolean) {
    const ok = await patchMany(ids, () => ({ is_posted }));
    if (ok) showToast(is_posted ? `${ids.length} aktivitas diposting` : `${ids.length} aktivitas jadi privat`);
  }

  async function setCategoryMany(ids: string[], category_id: string | null) {
    await patchMany(ids, () => ({ category_id }));
  }

  /** Duplikat (beserta fotonya), opsional digeser sejauh ms */
  async function duplicate(ids: string[], ms = 0) {
    if (!editable) return;
    const src = byIds(ids);
    if (!src.length) return;
    const rows = src.map((a) => ({
      user_id: ownerId,
      title: a.title,
      description: a.description,
      category_id: a.category_id,
      status: "planned" as Status,
      is_posted: false,
      start_at: shift(a.start_at, ms),
      end_at: shift(a.end_at, ms),
    }));
    const { data, error } = await supabase.from("activities").insert(rows).select("id");
    if (error || !data) return setError(error?.message ?? "Gagal menduplikat.");
    const newIds = data.map((r) => r.id as string);

    // Salin foto/video ke aktivitas baru
    const withMedia = src.map((a, i) => ({ a, newId: newIds[i] })).filter((x) => x.a.photo_count > 0 && x.newId);
    if (withMedia.length) {
      const { data: media } = await supabase
        .from("activity_photos")
        .select("activity_id, path")
        .in("activity_id", withMedia.map((x) => x.a.id));
      for (const m of media ?? []) {
        const target = withMedia.find((x) => x.a.id === m.activity_id)!.newId;
        const ext = m.path.split(".").pop() ?? "jpg";
        const path = `${ownerId}/${target}/${crypto.randomUUID()}.${ext}`;
        const cp = await supabase.storage.from(PHOTO_BUCKET).copy(m.path, path);
        if (!cp.error) await supabase.from("activity_photos").insert({ activity_id: target, user_id: ownerId, path });
      }
    }

    setSelected(new Set());
    await load();
    showToast(`${newIds.length} aktivitas diduplikat`, async () => {
      const { data: m } = await supabase.from("activity_photos").select("path").in("activity_id", newIds);
      const paths = (m ?? []).map((r: { path: string }) => r.path);
      if (paths.length) await supabase.storage.from(PHOTO_BUCKET).remove(paths);
      await supabase.from("activities").delete().in("id", newIds);
      load();
    });
  }

  async function removeMany(ids: string[]) {
    if (!editable || !ids.length) return;
    const n = ids.length;
    const label = n === 1 ? `"${byIds(ids)[0]?.title ?? "aktivitas ini"}"` : `${n} aktivitas`;
    if (!confirm(`Hapus ${label} beserta fotonya? Tindakan ini tidak bisa dibatalkan.`)) return;
    const { data } = await supabase.from("activity_photos").select("path").in("activity_id", ids);
    const paths = (data ?? []).map((r: { path: string }) => r.path);
    if (paths.length) await supabase.storage.from(PHOTO_BUCKET).remove(paths);
    const { error } = await supabase.from("activities").delete().in("id", ids);
    if (error) return setError(error.message);
    setActivities((list) => list.filter((a) => !ids.includes(a.id)));
    setSelected((s) => new Set([...s].filter((id) => !ids.includes(id))));
    showToast(`${n} aktivitas dihapus`);
  }

  const toggleSelect = (id: string) =>
    setSelected((s) => {
      const next = new Set(s);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const ix: CalendarIx = {
    editable,
    selected,
    click: (a, e) => {
      if (editable && (e.ctrlKey || e.metaKey || e.shiftKey || selected.size > 0)) return toggleSelect(a.id);
      openActivity(a);
    },
    menu: (a, x, y) => setMenu({ x, y, ids: selected.has(a.id) && selected.size > 1 ? [...selected] : [a.id] }),
    dragIds: (a) => (selected.has(a.id) ? [...selected] : [a.id]),
    moveBy: (ids, ms) => moveBy(ids, ms),
    resize,
  };

  function menuItems(ids: string[]): MenuItem[] {
    const list = byIds(ids);
    const one = list.length === 1 ? list[0] : null;
    if (!editable) return one ? [{ label: "Lihat detail", icon: <PenLine size={15} />, onSelect: () => openActivity(one) }] : [];
    const allDone = list.every((a) => a.status === "done");
    const allPosted = list.every((a) => a.is_posted);
    const allSelected = list.every((a) => selected.has(a.id));
    return [
      ...(one ? [{ label: "Buka & edit", icon: <PenLine size={15} />, hint: "Enter", onSelect: () => openActivity(one) }] : []),
      {
        label: allDone ? "Tandai belum dilakukan" : "Tandai sudah dilakukan",
        icon: allDone ? <Circle size={15} /> : <CheckCircle2 size={15} />,
        onSelect: () => setStatusMany(ids, allDone ? "planned" : "done"),
      },
      {
        label: "Status",
        icon: <Circle size={15} />,
        submenu: STATUS_KEYS.map((k) => ({
          label: STATUSES[k].label,
          checked: list.every((a) => a.status === k),
          onSelect: () => setStatusMany(ids, k),
        })),
      },
      {
        label: "Kategori",
        icon: <Tag size={15} />,
        submenu: [
          ...categories.map((c) => ({
            label: `${c.emoji} ${c.name}`,
            checked: list.every((a) => a.category_id === c.id),
            onSelect: () => setCategoryMany(ids, c.id),
          })),
          { label: "Tanpa kategori", checked: list.every((a) => !a.category_id), onSelect: () => setCategoryMany(ids, null) },
        ],
      },
      "divider",
      { label: "Duplikat", icon: <Copy size={15} />, hint: "Ctrl+D", onSelect: () => duplicate(ids) },
      { label: "Duplikat ke besok", icon: <CopyPlus size={15} />, onSelect: () => duplicate(ids, DAY_MS) },
      { label: "Pindah ke besok", icon: <ArrowRight size={15} />, onSelect: () => moveBy(ids, DAY_MS) },
      { label: "Pindah ke kemarin", icon: <ArrowLeft size={15} />, onSelect: () => moveBy(ids, -DAY_MS) },
      { label: "Pindah ke tanggal…", icon: <CalendarDays size={15} />, onSelect: () => setMoveDialog(ids) },
      "divider",
      {
        label: allPosted ? "Batalkan posting" : "Posting ke beranda",
        icon: allPosted ? <Lock size={15} /> : <Globe size={15} />,
        onSelect: () => setPostedMany(ids, !allPosted),
      },
      {
        label: allSelected ? "Batal pilih" : "Pilih",
        icon: <MousePointerClick size={15} />,
        hint: allSelected ? undefined : "Ctrl+klik",
        onSelect: () =>
          setSelected((s) => {
            const next = new Set(s);
            ids.forEach((id) => (allSelected ? next.delete(id) : next.add(id)));
            return next;
          }),
      },
      "divider",
      {
        label: ids.length > 1 ? `Hapus ${ids.length} aktivitas` : "Hapus",
        icon: <Trash2 size={15} />,
        danger: true,
        hint: "Del",
        onSelect: () => removeMany(ids),
      },
    ];
  }

  keyHandler.current = (e: KeyboardEvent) => {
    if (panel || menu || moveDialog || !editable) return;
    const t = e.target as HTMLElement;
    if (t.closest("input, textarea, select, [contenteditable=true]")) return;
    if (e.key === "Escape" && selected.size) {
      setSelected(new Set());
    } else if ((e.key === "Delete" || e.key === "Backspace") && selected.size) {
      e.preventDefault();
      removeMany([...selected]);
    } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "d" && selected.size) {
      e.preventDefault();
      duplicate([...selected]);
    } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "a" && activities.length) {
      e.preventDefault();
      setSelected(new Set(activities.map((a) => a.id)));
    }
  };

  /** Klik slot kosong: keluar dari mode pilih, atau buat aktivitas baru */
  const slotClick = (d: Date) => (selected.size ? setSelected(new Set()) : openCreate(d));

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
    <CalendarIxProvider value={ix}>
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
                  onSlotClick={slotClick}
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
                onSlotClick={slotClick}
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
        {editable && selected.size === 0 && (
          <button
            onClick={() => openCreate()}
            className="absolute right-4 bottom-4 z-30 flex h-14 w-14 items-center justify-center rounded-full bg-notion text-white shadow-[0_6px_20px_rgba(0,117,222,0.35)] transition-transform duration-200 active:scale-95 sm:hidden"
            aria-label="Tambah aktivitas"
          >
            <Plus size={26} />
          </button>
        )}

        {/* Toolbar saat ada aktivitas yang dipilih */}
        {selected.size > 0 && (
          <div className="absolute bottom-4 left-1/2 z-40 flex max-w-[calc(100%-16px)] -translate-x-1/2 items-center gap-0.5 rounded-xl bg-midnight px-1.5 py-1.5 text-white shadow-pop">
            <span className="px-2 text-[13px] font-semibold whitespace-nowrap tabular-nums">{selected.size} dipilih</span>
            <span className="mx-0.5 h-5 w-px bg-white/20" />
            {[
              { label: "Selesai", icon: CheckCircle2, run: () => setStatusMany([...selected], "done") },
              { label: "Pindah", icon: CalendarDays, run: () => setMoveDialog([...selected]) },
              { label: "Duplikat", icon: Copy, run: () => duplicate([...selected]) },
              { label: "Hapus", icon: Trash2, run: () => removeMany([...selected]) },
            ].map((b) => (
              <button
                key={b.label}
                onClick={b.run}
                className="flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-[13px] font-medium hover:bg-white/10"
                title={b.label}
              >
                <b.icon size={16} />
                <span className="hidden sm:inline">{b.label}</span>
              </button>
            ))}
            <button
              onClick={(e) => {
                const r = e.currentTarget.getBoundingClientRect();
                setMenu({ x: r.left, y: r.top - 8, ids: [...selected] });
              }}
              className="rounded-lg p-1.5 hover:bg-white/10"
              aria-label="Aksi lainnya"
            >
              <MoreHorizontal size={17} />
            </button>
            <button onClick={() => setSelected(new Set())} className="rounded-lg p-1.5 hover:bg-white/10" aria-label="Batal pilih">
              <X size={17} />
            </button>
          </div>
        )}

        {/* Notifikasi singkat + urungkan */}
        {toast && (
          <div
            className={`animate-fade-in absolute left-1/2 z-40 flex -translate-x-1/2 items-center gap-3 rounded-lg bg-charcoal px-3.5 py-2 text-[13px] text-white shadow-pop ${
              selected.size ? "bottom-20" : "bottom-4 max-sm:bottom-20"
            }`}
          >
            <span className="whitespace-nowrap">{toast.text}</span>
            {toast.undo && (
              <button
                onClick={() => {
                  toast.undo?.();
                  setToast(null);
                }}
                className="font-semibold text-[#62aef0] hover:underline"
              >
                Urungkan
              </button>
            )}
          </div>
        )}

        {menu && (
          <Menu
            x={menu.x}
            y={menu.y}
            title={menu.ids.length > 1 ? `${menu.ids.length} aktivitas dipilih` : byIds(menu.ids)[0]?.title}
            items={menuItems(menu.ids)}
            onClose={() => setMenu(null)}
          />
        )}

        {moveDialog && (
          <MoveDialog
            activities={byIds(moveDialog)}
            onClose={() => setMoveDialog(null)}
            onMove={(ms) => {
              moveBy(moveDialog, ms);
              setMoveDialog(null);
            }}
          />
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
    </CalendarIxProvider>
  );
}

/** Pindahkan aktivitas ke tanggal lain (jam tetap sama) */
function MoveDialog({
  activities,
  onClose,
  onMove,
}: {
  activities: Activity[];
  onClose: () => void;
  onMove: (ms: number) => void;
}) {
  const first = activities.reduce<Date | null>((min, a) => {
    const d = new Date(a.start_at);
    return !min || d < min ? d : min;
  }, null);
  const base = first ? startOfDay(first) : startOfDay(new Date());
  const [value, setValue] = useState(fmtDateInput(base));
  const target = new Date(`${value}T00:00`);
  const days = isNaN(target.getTime()) ? 0 : Math.round((target.getTime() - base.getTime()) / DAY_MS);

  return (
    <div className="fixed inset-0 z-[75] flex items-end justify-center sm:items-center" onKeyDown={(e) => e.key === "Escape" && onClose()}>
      <div className="animate-fade-in absolute inset-0 bg-black/30" onClick={onClose} />
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (days) onMove(days * DAY_MS);
          else onClose();
        }}
        className="relative w-full rounded-t-2xl bg-white p-5 pb-[max(20px,env(safe-area-inset-bottom))] shadow-pop sm:max-w-[360px] sm:rounded-xl"
      >
        <h2 className="text-[17px] font-semibold">Pindah ke tanggal</h2>
        <p className="mt-1 text-sm text-graphite">
          {activities.length === 1 ? `"${activities[0].title}"` : `${activities.length} aktivitas`} dipindah dengan jam yang sama.
        </p>
        <input
          type="date"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          className="input mt-4"
          autoFocus
          required
        />
        <p className="mt-2 h-5 text-xs text-stone">
          {days === 0 ? "Tanggal sama" : days > 0 ? `${days} hari ke depan` : `${-days} hari ke belakang`}
        </p>
        <div className="mt-3 flex justify-end gap-2">
          <button type="button" className="btn btn-ghost" onClick={onClose}>Batal</button>
          <button className="btn btn-primary" disabled={!days}>Pindahkan</button>
        </div>
      </form>
    </div>
  );
}

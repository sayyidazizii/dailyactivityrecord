"use client";

import { createContext, useContext, useRef } from "react";
import type { Activity } from "@/lib/types";

/**
 * Interaksi bersama untuk semua tampilan kalender:
 * - klik biasa: buka detail (atau pilih/batal pilih saat mode pilih aktif)
 * - Ctrl/⌘/Shift + klik: tambah/kurangi pilihan
 * - klik kanan / tekan lama (HP): menu konteks
 * - geser (drag): pindah waktu/hari, beberapa aktivitas sekaligus bila dipilih
 */
export interface CalendarIx {
  editable: boolean;
  selected: Set<string>;
  click: (a: Activity, e: { ctrlKey: boolean; metaKey: boolean; shiftKey: boolean }) => void;
  menu: (a: Activity, x: number, y: number) => void;
  /** id yang ikut digeser bila `a` digeser: semua yang dipilih, atau `a` saja */
  dragIds: (a: Activity) => string[];
  /** geser aktivitas sejauh ms (bisa negatif) */
  moveBy: (ids: string[], ms: number) => void;
  /** ubah jam selesai satu aktivitas */
  resize: (id: string, end: Date) => void;
}

const Ctx = createContext<CalendarIx | null>(null);
export const CalendarIxProvider = Ctx.Provider;

export function useCalendarIx() {
  const ix = useContext(Ctx);
  if (!ix) throw new Error("useCalendarIx harus dipakai di dalam CalendarIxProvider");
  return ix;
}

const LONG_PRESS_MS = 480;

/**
 * Handler siap pakai untuk satu elemen aktivitas: klik, klik kanan, Enter,
 * dan tekan lama di layar sentuh (membuka menu, bukan memilih teks).
 */
export function useActivityHandlers(a: Activity) {
  const ix = useCalendarIx();
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const origin = useRef<{ x: number; y: number } | null>(null);
  const fired = useRef(false);

  const cancel = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  };

  return {
    "data-selected": ix.selected.has(a.id) || undefined,
    onClick: (e: React.MouseEvent) => {
      if (fired.current) {
        fired.current = false;
        return;
      }
      e.stopPropagation();
      ix.click(a, e);
    },
    onKeyDown: (e: React.KeyboardEvent) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        ix.click(a, e);
      } else if (e.key === "ContextMenu" || (e.shiftKey && e.key === "F10")) {
        e.preventDefault();
        const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
        ix.menu(a, r.left + 8, r.bottom);
      }
    },
    onContextMenu: (e: React.MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();
      cancel();
      ix.menu(a, e.clientX, e.clientY);
    },
    onTouchStart: (e: React.TouchEvent) => {
      const t = e.touches[0];
      origin.current = { x: t.clientX, y: t.clientY };
      fired.current = false;
      cancel();
      timer.current = setTimeout(() => {
        fired.current = true;
        navigator.vibrate?.(10);
        ix.menu(a, t.clientX, t.clientY);
      }, LONG_PRESS_MS);
    },
    onTouchMove: (e: React.TouchEvent) => {
      const t = e.touches[0];
      const o = origin.current;
      if (o && Math.hypot(t.clientX - o.x, t.clientY - o.y) > 8) cancel();
    },
    onTouchEnd: cancel,
    onTouchCancel: cancel,
  };
}

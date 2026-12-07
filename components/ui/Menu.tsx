"use client";

import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Check, ChevronLeft, ChevronRight } from "lucide-react";

export type MenuItem =
  | {
      label: string;
      icon?: ReactNode;
      onSelect?: () => void;
      submenu?: MenuItem[];
      danger?: boolean;
      checked?: boolean;
      disabled?: boolean;
      hint?: string;
    }
  | "divider";

/**
 * Menu konteks (klik kanan / tombol titik tiga).
 * Layar besar: popover di posisi (x, y). HP: lembar aksi dari bawah.
 * Submenu ditampilkan menggantikan isi menu, dengan tombol kembali.
 */
export default function Menu({
  x,
  y,
  items,
  title,
  onClose,
}: {
  x: number;
  y: number;
  items: MenuItem[];
  title?: string;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [stack, setStack] = useState<{ label: string; items: MenuItem[] }[]>([]);
  const [pos, setPos] = useState({ left: x, top: y });
  const [sheet, setSheet] = useState(false);
  const [mounted, setMounted] = useState(false);
  const current = stack.length ? stack[stack.length - 1] : { label: title ?? "", items };

  useEffect(() => {
    setMounted(true);
    setSheet(window.innerWidth < 640);
  }, []);

  // Jaga agar menu tidak keluar layar
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || sheet) return;
    const r = el.getBoundingClientRect();
    const pad = 8;
    setPos({
      left: Math.max(pad, Math.min(x, window.innerWidth - r.width - pad)),
      top: y + r.height + pad > window.innerHeight ? Math.max(pad, y - r.height) : y,
    });
  }, [x, y, sheet, stack.length, mounted]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      if (stack.length) setStack((s) => s.slice(0, -1));
      else onClose();
    };
    const onDown = (e: PointerEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose();
    };
    const onScroll = (e: Event) => {
      if (!sheet && ref.current && !ref.current.contains(e.target as Node)) onClose();
    };
    window.addEventListener("keydown", onKey, true);
    window.addEventListener("pointerdown", onDown, true);
    window.addEventListener("scroll", onScroll, true);
    window.addEventListener("resize", onClose);
    return () => {
      window.removeEventListener("keydown", onKey, true);
      window.removeEventListener("pointerdown", onDown, true);
      window.removeEventListener("scroll", onScroll, true);
      window.removeEventListener("resize", onClose);
    };
  }, [onClose, sheet, stack.length]);

  // Fokus item pertama agar bisa dipakai dengan keyboard
  useEffect(() => {
    ref.current?.querySelector<HTMLButtonElement>("button[data-item]:not(:disabled)")?.focus();
  }, [stack.length, mounted]);

  function onKeyNav(e: React.KeyboardEvent) {
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    e.preventDefault();
    const btns = Array.from(ref.current?.querySelectorAll<HTMLButtonElement>("button[data-item]:not(:disabled)") ?? []);
    const i = btns.indexOf(document.activeElement as HTMLButtonElement);
    const next = e.key === "ArrowDown" ? (i + 1) % btns.length : (i - 1 + btns.length) % btns.length;
    btns[next]?.focus();
  }

  if (!mounted) return null;

  const list = (
    <div role="menu" onKeyDown={onKeyNav} className="py-1">
      {stack.length > 0 && (
        <button
          data-item
          onClick={() => setStack((s) => s.slice(0, -1))}
          className="flex w-full items-center gap-2 px-3 py-2 text-left text-[13px] font-semibold text-graphite outline-none hover:bg-hover focus-visible:bg-hover"
        >
          <ChevronLeft size={16} /> {current.label}
        </button>
      )}
      {stack.length === 0 && title && (
        <p className="truncate px-3 pt-1.5 pb-1 text-xs font-medium text-stone">{title}</p>
      )}
      {current.items.map((it, i) =>
        it === "divider" ? (
          <div key={i} className="my-1 h-px bg-line" />
        ) : (
          <button
            key={i}
            data-item
            role="menuitem"
            disabled={it.disabled}
            onClick={() => {
              if (it.submenu) return setStack((s) => [...s, { label: it.label, items: it.submenu! }]);
              onClose();
              it.onSelect?.();
            }}
            className={`flex w-full items-center gap-2.5 px-3 text-left outline-none transition-colors duration-150 hover:bg-hover focus-visible:bg-hover disabled:opacity-40 ${
              sheet ? "py-3 text-[15px]" : "py-1.5 text-[14px]"
            } ${it.danger ? "text-vermillion" : "text-ink"}`}
          >
            <span className={`flex w-4 shrink-0 justify-center ${it.danger ? "" : "text-graphite"}`}>{it.icon}</span>
            <span className="min-w-0 flex-1 truncate">{it.label}</span>
            {it.checked && <Check size={15} className="shrink-0 text-notion" />}
            {it.hint && <span className="shrink-0 text-xs text-stone">{it.hint}</span>}
            {it.submenu && <ChevronRight size={15} className="shrink-0 text-stone" />}
          </button>
        ),
      )}
    </div>
  );

  return createPortal(
    sheet ? (
      <div className="fixed inset-0 z-[80]">
        <div className="animate-fade-in absolute inset-0 bg-black/30" />
        <div
          ref={ref}
          className="animate-sheet-up absolute right-0 bottom-0 left-0 max-h-[75dvh] overflow-y-auto rounded-t-2xl bg-white pb-[max(8px,env(safe-area-inset-bottom))] shadow-pop"
        >
          <div className="mx-auto mt-2 mb-1 h-1 w-10 rounded-full bg-black/15" />
          {list}
        </div>
      </div>
    ) : (
      <div
        ref={ref}
        className="fixed z-[80] w-[236px] overflow-hidden rounded-lg border border-line bg-white shadow-pop"
        style={{ left: pos.left, top: pos.top }}
        onContextMenu={(e) => e.preventDefault()}
      >
        {list}
      </div>
    ),
    document.body,
  );
}

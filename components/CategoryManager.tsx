"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowDown, ArrowUp, Loader2, Plus, Tags, Trash2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { COLORS, COLOR_KEYS, EMOJI_CHOICES } from "@/lib/categories";
import type { Category, ColorKey } from "@/lib/types";

type Row = Category & { count: number };

export default function CategoryManager({ userId }: { userId: string }) {
  const supabase = useMemo(() => createClient(), []);
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState<string | null>(null);

  const [newName, setNewName] = useState("");
  const [newEmoji, setNewEmoji] = useState("📌");
  const [newColor, setNewColor] = useState<ColorKey>("blue");
  const [adding, setAdding] = useState(false);

  const load = useCallback(async () => {
    const { data, error } = await supabase
      .from("categories")
      .select("*, activities(count)")
      .eq("user_id", userId)
      .order("position")
      .order("created_at");
    if (error) setMsg(error.message);
    setRows(
      (data ?? []).map((r) => {
        const { activities, ...rest } = r as Category & { activities?: { count: number }[] };
        return { ...rest, count: activities?.[0]?.count ?? 0 };
      }),
    );
    setLoading(false);
  }, [supabase, userId]);

  useEffect(() => {
    load();
  }, [load]);

  const errText = (e: { code?: string; message: string }) =>
    e.code === "23505" ? "Nama kategori itu sudah dipakai." : e.message;

  async function update(id: string, patch: Partial<Pick<Category, "name" | "emoji" | "color">>) {
    const prev = rows;
    setMsg(null);
    setRows((list) => list.map((c) => (c.id === id ? { ...c, ...patch } : c)));
    const { error } = await supabase.from("categories").update(patch).eq("id", id);
    if (error) {
      setRows(prev);
      setMsg(errText(error));
    }
  }

  async function move(index: number, dir: -1 | 1) {
    const target = index + dir;
    if (target < 0 || target >= rows.length) return;
    const next = [...rows];
    [next[index], next[target]] = [next[target], next[index]];
    const withPos = next.map((c, i) => ({ ...c, position: i }));
    const changed = withPos.filter((c, i) => rows[i]?.id !== c.id || rows[i]?.position !== i);
    setRows(withPos);
    const results = await Promise.all(
      changed.map((c) => supabase.from("categories").update({ position: c.position }).eq("id", c.id)),
    );
    const failed = results.find((r) => r.error);
    if (failed?.error) {
      setMsg(failed.error.message);
      load();
    }
  }

  async function remove(row: Row) {
    const note = row.count
      ? `\n\n${row.count} aktivitas yang memakai kategori ini akan menjadi "Tanpa kategori" (aktivitasnya tidak dihapus).`
      : "";
    if (!confirm(`Hapus kategori "${row.name}"?${note}`)) return;
    const { error } = await supabase.from("categories").delete().eq("id", row.id);
    if (error) return setMsg(error.message);
    setRows((list) => list.filter((c) => c.id !== row.id));
  }

  async function add(e: React.FormEvent) {
    e.preventDefault();
    const name = newName.trim();
    if (!name) return;
    setAdding(true);
    setMsg(null);
    const { error } = await supabase.from("categories").insert({
      user_id: userId,
      name,
      emoji: newEmoji.trim() || "📌",
      color: newColor,
      position: rows.length ? Math.max(...rows.map((r) => r.position)) + 1 : 0,
    });
    setAdding(false);
    if (error) return setMsg(errText(error));
    setNewName("");
    setNewEmoji("📌");
    setNewColor(COLOR_KEYS[(COLOR_KEYS.indexOf(newColor) + 3) % COLOR_KEYS.length]);
    load();
  }

  return (
    <section id="kategori" className="card mt-6 scroll-mt-6 p-4 sm:p-6">
      <div className="flex items-start gap-4">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#fff3d6] text-[#7a4e00]">
          <Tags size={20} />
        </div>
        <div>
          <h2 className="font-semibold">Kategori aktivitas</h2>
          <p className="mt-0.5 text-sm text-graphite">
            Kategori ini milikmu sendiri. Ubah nama, emoji, warna, dan urutannya sesukamu.
          </p>
        </div>
      </div>

      <div className="mt-5">
        {loading ? (
          <div className="flex items-center gap-2 py-4 text-sm text-stone">
            <Loader2 size={15} className="animate-spin" /> Memuat kategori…
          </div>
        ) : rows.length === 0 ? (
          <p className="rounded-lg border border-dashed border-line-strong p-4 text-center text-sm text-graphite">
            Belum ada kategori. Tambahkan di bawah.
          </p>
        ) : (
          <ul className="divide-y divide-line rounded-lg border border-line">
            {rows.map((row, i) => (
              <CategoryRow
                key={row.id}
                row={row}
                first={i === 0}
                last={i === rows.length - 1}
                onUpdate={(patch) => update(row.id, patch)}
                onMove={(dir) => move(i, dir)}
                onRemove={() => remove(row)}
              />
            ))}
          </ul>
        )}
      </div>

      {/* Tambah baru */}
      <form onSubmit={add} className="mt-4 flex flex-wrap items-center gap-2 rounded-lg bg-canvas p-2">
        <EmojiButton value={newEmoji} onChange={setNewEmoji} />
        <ColorButton value={newColor} onChange={setNewColor} />
        <input
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          maxLength={40}
          placeholder="Nama kategori baru, mis. Ibadah"
          className="input min-w-[160px] flex-1"
        />
        <button type="submit" className="btn btn-primary" disabled={adding || !newName.trim()}>
          {adding ? <Loader2 size={15} className="animate-spin" /> : <Plus size={15} />} Tambah
        </button>
      </form>

      {msg && <p className="mt-3 rounded-md bg-[#fde5e1] px-3 py-2 text-sm text-vermillion">{msg}</p>}
    </section>
  );
}

function CategoryRow({
  row,
  first,
  last,
  onUpdate,
  onMove,
  onRemove,
}: {
  row: Row;
  first: boolean;
  last: boolean;
  onUpdate: (patch: Partial<Pick<Category, "name" | "emoji" | "color">>) => void;
  onMove: (dir: -1 | 1) => void;
  onRemove: () => void;
}) {
  const [name, setName] = useState(row.name);
  useEffect(() => setName(row.name), [row.name]);
  const c = COLORS[row.color] ?? COLORS.gray;

  const commitName = () => {
    const v = name.trim();
    if (!v) return setName(row.name);
    if (v !== row.name) onUpdate({ name: v });
  };

  return (
    <li className="group flex items-center gap-2 px-2 py-2">
      <EmojiButton value={row.emoji} onChange={(emoji) => onUpdate({ emoji })} />
      <ColorButton value={row.color} onChange={(color) => onUpdate({ color })} />
      <input
        value={name}
        maxLength={40}
        onChange={(e) => setName(e.target.value)}
        onBlur={commitName}
        onKeyDown={(e) => {
          if (e.key === "Enter") (e.target as HTMLInputElement).blur();
          if (e.key === "Escape") setName(row.name);
        }}
        className="input min-w-0 flex-1 border-transparent hover:border-line-strong"
        aria-label="Nama kategori"
      />
      <span className="pill hidden sm:inline-flex" style={{ background: c.bg, color: c.text }}>
        {row.emoji} {name || row.name}
      </span>
      <span className="hidden w-20 text-right text-xs text-stone md:inline">{row.count} aktivitas</span>
      <div className="flex items-center">
        <button type="button" className="icon-btn h-7 w-7 disabled:opacity-30" disabled={first} onClick={() => onMove(-1)} aria-label="Naikkan">
          <ArrowUp size={14} />
        </button>
        <button type="button" className="icon-btn h-7 w-7 disabled:opacity-30" disabled={last} onClick={() => onMove(1)} aria-label="Turunkan">
          <ArrowDown size={14} />
        </button>
        <button type="button" className="icon-btn h-7 w-7 hover:bg-[#fde5e1] hover:text-vermillion" onClick={onRemove} aria-label="Hapus">
          <Trash2 size={14} />
        </button>
      </div>
    </li>
  );
}

function Popover({
  open,
  onClose,
  children,
  className = "",
}: {
  open: boolean;
  onClose: () => void;
  children: React.ReactNode;
  className?: string;
}) {
  if (!open) return null;
  return (
    <>
      <div className="fixed inset-0 z-40" onClick={onClose} />
      <div className={`animate-fade-in absolute top-full left-0 z-50 mt-1 rounded-lg bg-white p-2 shadow-pop ${className}`}>
        {children}
      </div>
    </>
  );
}

function EmojiButton({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const [open, setOpen] = useState(false);
  const [custom, setCustom] = useState("");
  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="flex h-9 w-9 items-center justify-center rounded-md border border-line-strong bg-white text-lg transition-colors duration-200 hover:bg-hover"
        aria-label="Pilih emoji"
      >
        {value}
      </button>
      <Popover open={open} onClose={() => setOpen(false)} className="w-[264px]">
        <div className="grid grid-cols-8 gap-0.5">
          {EMOJI_CHOICES.map((e) => (
            <button
              key={e}
              type="button"
              onClick={() => {
                onChange(e);
                setOpen(false);
              }}
              className={`flex h-7 w-7 items-center justify-center rounded text-base hover:bg-hover ${e === value ? "bg-skytint" : ""}`}
            >
              {e}
            </button>
          ))}
        </div>
        <div className="mt-2 flex gap-1 border-t border-line pt-2">
          <input
            value={custom}
            onChange={(e) => setCustom(e.target.value)}
            placeholder="Emoji lain…"
            maxLength={8}
            className="input h-8 py-0 text-sm"
          />
          <button
            type="button"
            className="btn btn-ghost-blue h-8 px-2.5 py-0 text-xs"
            disabled={!custom.trim()}
            onClick={() => {
              onChange(custom.trim());
              setCustom("");
              setOpen(false);
            }}
          >
            Pakai
          </button>
        </div>
      </Popover>
    </div>
  );
}

function ColorButton({ value, onChange }: { value: ColorKey; onChange: (v: ColorKey) => void }) {
  const [open, setOpen] = useState(false);
  const current = COLORS[value] ?? COLORS.gray;
  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="flex h-9 w-9 items-center justify-center rounded-md border border-line-strong bg-white transition-colors duration-200 hover:bg-hover"
        aria-label={`Warna: ${current.label}`}
        title={current.label}
      >
        <span className="h-4 w-4 rounded-full" style={{ background: current.color }} />
      </button>
      <Popover open={open} onClose={() => setOpen(false)} className="w-[180px]">
        {COLOR_KEYS.map((k) => {
          const c = COLORS[k];
          return (
            <button
              key={k}
              type="button"
              onClick={() => {
                onChange(k);
                setOpen(false);
              }}
              className={`flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-sm hover:bg-hover ${k === value ? "bg-hover font-medium" : ""}`}
            >
              <span className="h-4 w-4 rounded" style={{ background: c.bg, boxShadow: `inset 0 0 0 1.5px ${c.color}` }} />
              {c.label}
            </button>
          );
        })}
      </Popover>
    </div>
  );
}

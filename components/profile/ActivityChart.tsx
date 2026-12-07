"use client";

import { useEffect, useMemo, useState } from "react";
import { BarChart3, Loader2, Table2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { COLORS, UNCATEGORIZED } from "@/lib/categories";
import type { ColorKey } from "@/lib/types";
import { DAYS_SHORT, MONTHS_SHORT, addDays, fmtDateInput, startOfDay, startOfWeek } from "@/lib/date";

type Range = "7d" | "30d" | "12w";
const RANGES: { key: Range; label: string; days: number }[] = [
  { key: "7d", label: "7 hari", days: 7 },
  { key: "30d", label: "30 hari", days: 30 },
  { key: "12w", label: "12 minggu", days: 84 },
];

const MAX_SERIES = 5; // sisanya digabung ke "Lainnya"
const PLOT_H = 168;
const OTHER_KEY = "__other";
const OTHER_COLOR = COLORS.gray.color;

// Text tokens (teks tidak pernah memakai warna seri)
const INK = "#191919";
const INK_2 = "#666666";
const GRID = "#ececea";

interface Row {
  day: string;
  category_id: string | null;
  name: string | null;
  emoji: string | null;
  color: ColorKey | null;
  minutes: number;
}
interface Series {
  key: string;
  name: string;
  emoji: string;
  color: string;
  total: number;
}
interface Bucket {
  key: string;
  short: string;
  long: string;
  values: Record<string, number>;
  total: number;
}

const fmtH = (min: number) =>
  `${(min / 60).toLocaleString("id-ID", { maximumFractionDigits: min < 600 ? 1 : 0 })} j`;

function parseDay(s: string) {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d);
}

function niceStep(maxHours: number) {
  for (const s of [0.5, 1, 2, 3, 4, 6, 8, 12, 24, 48, 96]) if (maxHours / s <= 4) return s;
  return Math.ceil(maxHours / 4);
}

export default function ActivityChart({ userId, isOwner }: { userId: string; isOwner: boolean }) {
  const supabase = useMemo(() => createClient(), []);
  const [range, setRange] = useState<Range>("7d");
  const [rows, setRows] = useState<Row[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [hover, setHover] = useState<number | null>(null);
  const [showTable, setShowTable] = useState(false);
  const [today, setToday] = useState<Date | null>(null);

  useEffect(() => {
    const t = startOfDay(new Date());
    setToday(t);
    setRows(null);
    setHover(null);
    const days = RANGES.find((r) => r.key === range)!.days;
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "Asia/Jakarta";
    supabase
      .rpc("profile_activity_stats", { p_user: userId, p_days: days, p_tz: tz })
      .then(({ data, error }) => {
        if (error) setError(error.message);
        setRows((data ?? []) as Row[]);
      });
  }, [supabase, userId, range]);

  const model = useMemo(() => {
    if (!rows || !today) return null;

    // 1) Seri: 5 kategori teratas berdasarkan total, sisanya "Lainnya"
    const totals = new Map<string, Series>();
    for (const r of rows) {
      const key = r.category_id ?? "__none";
      const meta = r.category_id && r.color
        ? { name: r.name ?? "", emoji: r.emoji ?? "", color: (COLORS[r.color] ?? COLORS.gray).color }
        : { name: UNCATEGORIZED.name, emoji: UNCATEGORIZED.emoji, color: OTHER_COLOR };
      const s = totals.get(key) ?? { key, ...meta, total: 0 };
      s.total += r.minutes;
      totals.set(key, s);
    }
    const sorted = [...totals.values()].sort((a, b) => b.total - a.total);
    const named = sorted.filter((s) => s.key !== "__none");
    const top = named.slice(0, MAX_SERIES);
    const topKeys = new Set(top.map((s) => s.key));
    const otherTotal = sorted.filter((s) => !topKeys.has(s.key)).reduce((n, s) => n + s.total, 0);
    const series: Series[] = [...top];
    if (otherTotal > 0) series.push({ key: OTHER_KEY, name: "Lainnya", emoji: "", color: OTHER_COLOR, total: otherTotal });
    const seriesOf = (catKey: string) => (topKeys.has(catKey) ? catKey : OTHER_KEY);

    // 2) Bucket: harian (7/30 hari) atau mingguan (12 minggu)
    const buckets: Bucket[] = [];
    const index = new Map<string, Bucket>();
    if (range === "12w") {
      const first = addDays(startOfWeek(today), -7 * 11);
      for (let i = 0; i < 12; i++) {
        const s = addDays(first, 7 * i);
        const e = addDays(s, 6);
        const b: Bucket = {
          key: fmtDateInput(s),
          short: `${s.getDate()} ${MONTHS_SHORT[s.getMonth()]}`,
          long: `${s.getDate()} ${MONTHS_SHORT[s.getMonth()]} – ${e.getDate()} ${MONTHS_SHORT[e.getMonth()]}`,
          values: {},
          total: 0,
        };
        buckets.push(b);
        index.set(b.key, b);
      }
    } else {
      const n = range === "7d" ? 7 : 30;
      for (let i = n - 1; i >= 0; i--) {
        const d = addDays(today, -i);
        const b: Bucket = {
          key: fmtDateInput(d),
          short: n === 7 ? DAYS_SHORT[d.getDay()] : String(d.getDate()),
          long: `${DAYS_SHORT[d.getDay()]}, ${d.getDate()} ${MONTHS_SHORT[d.getMonth()]}`,
          values: {},
          total: 0,
        };
        buckets.push(b);
        index.set(b.key, b);
      }
    }
    for (const r of rows) {
      const d = parseDay(r.day);
      const b = index.get(range === "12w" ? fmtDateInput(startOfWeek(d)) : fmtDateInput(d));
      if (!b) continue;
      const sk = seriesOf(r.category_id ?? "__none");
      b.values[sk] = (b.values[sk] ?? 0) + r.minutes;
      b.total += r.minutes;
    }

    const total = buckets.reduce((n, b) => n + b.total, 0);
    const maxMin = Math.max(...buckets.map((b) => b.total), 0);
    const step = niceStep(Math.max(maxMin / 60, 1));
    const topH = Math.max(Math.ceil(maxMin / 60 / step), 1) * step;
    const ticks = Array.from({ length: Math.round(topH / step) + 1 }, (_, i) => i * step);
    const busiest = buckets.reduce<Bucket | null>((m, b) => (b.total > (m?.total ?? 0) ? b : m), null);
    const days = range === "12w" ? 84 : range === "7d" ? 7 : 30;

    return { series, buckets, total, topH, ticks, busiest, avgPerDay: total / days };
  }, [rows, today, range]);

  const n = model?.buckets.length ?? 0;
  const labelEvery = n > 14 ? 5 : n > 7 ? 2 : 1;

  return (
    <section className="card p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-[17px] font-semibold">Intensitas aktivitas</h2>
          <p className="mt-0.5 text-[13px]" style={{ color: INK_2 }}>
            Jam tercatat per {range === "12w" ? "minggu" : "hari"}, menurut kategori
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          <div className="flex rounded-lg bg-canvas p-0.5" role="tablist" aria-label="Rentang waktu">
            {RANGES.map((r) => (
              <button
                key={r.key}
                role="tab"
                aria-selected={range === r.key}
                onClick={() => setRange(r.key)}
                className={`rounded-md px-2.5 py-1 text-[12px] font-medium transition-colors duration-200 ${
                  range === r.key ? "bg-white text-ink shadow-[0_1px_2px_rgba(0,0,0,0.08)]" : "text-black/55 hover:text-ink"
                }`}
              >
                {r.label}
              </button>
            ))}
          </div>
          <button
            onClick={() => setShowTable(!showTable)}
            className="icon-btn"
            title={showTable ? "Tampilkan grafik" : "Tampilkan tabel"}
            aria-label={showTable ? "Tampilkan grafik" : "Tampilkan tabel"}
          >
            {showTable ? <BarChart3 size={16} /> : <Table2 size={16} />}
          </button>
        </div>
      </div>

      {error && <p className="mt-3 rounded-md bg-[#fde5e1] px-3 py-2 text-sm text-vermillion">{error}</p>}

      {!model ? (
        <div className="flex h-[260px] items-center justify-center text-stone">
          <Loader2 size={18} className="animate-spin" />
        </div>
      ) : model.total === 0 ? (
        <div className="mt-4 flex h-[200px] items-center justify-center rounded-lg bg-canvas text-sm" style={{ color: INK_2 }}>
          Belum ada aktivitas tercatat di rentang ini.
        </div>
      ) : (
        <>
          {/* Stat tiles */}
          <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {[
              { label: "Total", value: fmtH(model.total) },
              { label: "Rata-rata per hari", value: fmtH(model.avgPerDay) },
              { label: range === "12w" ? "Minggu teraktif" : "Hari teraktif", value: model.busiest?.long ?? "–" },
              {
                label: "Kategori teratas",
                value: model.series[0] ? `${model.series[0].emoji} ${model.series[0].name}` : "–",
              },
            ].map((t) => (
              <div key={t.label} className="rounded-lg bg-canvas px-3 py-2.5">
                <p className="text-[12px]" style={{ color: INK_2 }}>{t.label}</p>
                <p className="mt-0.5 truncate text-[17px] font-semibold tabular-nums" style={{ color: INK }}>{t.value}</p>
              </div>
            ))}
          </div>

          {/* Legenda */}
          <ul className="mt-4 flex flex-wrap gap-x-4 gap-y-1.5">
            {model.series.map((s) => (
              <li key={s.key} className="flex items-center gap-1.5 text-[12px]" style={{ color: INK_2 }}>
                <span className="h-2.5 w-2.5 rounded-[3px]" style={{ background: s.color }} />
                {s.emoji ? `${s.emoji} ` : ""}
                {s.name}
              </li>
            ))}
          </ul>

          {showTable ? (
            <div className="scroll-thin mt-3 max-h-[320px] overflow-auto rounded-lg border border-line">
              <table className="w-full text-left text-[13px] tabular-nums">
                <thead className="sticky top-0 bg-white">
                  <tr className="border-b border-line" style={{ color: INK_2 }}>
                    <th className="px-3 py-2 font-medium">{range === "12w" ? "Minggu" : "Hari"}</th>
                    <th className="px-3 py-2 text-right font-medium">Total</th>
                    {model.series.map((s) => (
                      <th key={s.key} className="px-3 py-2 text-right font-medium whitespace-nowrap">{s.name}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {[...model.buckets].reverse().map((b) => (
                    <tr key={b.key} className="border-b border-line last:border-0" style={{ color: INK }}>
                      <td className="px-3 py-1.5 whitespace-nowrap">{b.long}</td>
                      <td className="px-3 py-1.5 text-right font-medium">{b.total ? fmtH(b.total) : "–"}</td>
                      {model.series.map((s) => (
                        <td key={s.key} className="px-3 py-1.5 text-right">{b.values[s.key] ? fmtH(b.values[s.key]) : "–"}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            /* Plot */
            <div className="relative mt-3 pl-9" onMouseLeave={() => setHover(null)}>
              {/* Gridlines + label sumbu Y */}
              <div className="absolute inset-y-0 right-0 left-0" style={{ height: PLOT_H }}>
                {model.ticks.map((t) => (
                  <div
                    key={t}
                    className="absolute right-0 left-9"
                    style={{ bottom: (t / model.topH) * PLOT_H, borderTop: `1px solid ${GRID}` }}
                  >
                    <span className="absolute -top-2 -left-9 w-7 text-right text-[11px] tabular-nums" style={{ color: INK_2 }}>
                      {t.toLocaleString("id-ID")}j
                    </span>
                  </div>
                ))}
              </div>

              {/* Batang */}
              <div className="relative flex items-end" style={{ height: PLOT_H }}>
                {model.buckets.map((b, i) => {
                  const order = model.series.filter((s) => b.values[s.key]);
                  return (
                    <button
                      key={b.key}
                      type="button"
                      className="group relative flex h-full flex-1 items-end justify-center outline-none"
                      onMouseEnter={() => setHover(i)}
                      onFocus={() => setHover(i)}
                      onClick={() => setHover(hover === i ? null : i)}
                      aria-label={`${b.long}: ${b.total ? fmtH(b.total) : "tidak ada aktivitas"}`}
                    >
                      {hover === i && <span className="absolute inset-y-0 inset-x-0.5 rounded bg-black/[0.035]" />}
                      <span
                        className="relative flex flex-col-reverse gap-[2px]"
                        style={{ width: `min(24px, 62%)` }}
                      >
                        {order.map((s, si) => {
                          const h = (b.values[s.key] / (model.topH * 60)) * PLOT_H;
                          const isTop = si === order.length - 1;
                          return (
                            <span
                              key={s.key}
                              className={isTop ? "rounded-t-[4px]" : ""}
                              style={{ height: Math.max(h - 2, 1.5), background: s.color }}
                            />
                          );
                        })}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Sumbu X */}
              <div className="flex border-t" style={{ borderColor: "#d6d5d2" }}>
                {model.buckets.map((b, i) => (
                  <span key={b.key} className="flex-1 pt-1.5 text-center text-[11px] whitespace-nowrap" style={{ color: INK_2 }}>
                    {(n - 1 - i) % labelEvery === 0 ? b.short : ""}
                  </span>
                ))}
              </div>

              {/* Tooltip */}
              {hover !== null && model.buckets[hover] && (
                <Tooltip
                  bucket={model.buckets[hover]}
                  series={model.series}
                  index={hover}
                  count={n}
                  barH={(model.buckets[hover].total / (model.topH * 60)) * PLOT_H}
                />
              )}
            </div>
          )}

          {isOwner && (
            <p className="mt-3 text-[12px]" style={{ color: INK_2 }}>
              Grafik ini dihitung dari semua aktivitasmu (kecuali yang dilewati). Orang lain hanya melihat total jam per
              kategori, bukan judul atau detail aktivitas yang tidak kamu posting.
            </p>
          )}
        </>
      )}
    </section>
  );
}

function Tooltip({
  bucket,
  series,
  index,
  count,
  barH,
}: {
  bucket: Bucket;
  series: Series[];
  index: number;
  count: number;
  barH: number;
}) {
  const pct = ((index + 0.5) / count) * 100;
  const align = pct < 25 ? "0%" : pct > 75 ? "-100%" : "-50%";
  const items = series.filter((s) => bucket.values[s.key]);
  return (
    <div
      className="pointer-events-none absolute z-10 w-max max-w-[220px] rounded-lg bg-white p-2.5 shadow-pop"
      style={{ left: `calc(36px + (100% - 36px) * ${pct / 100})`, bottom: 24 + Math.min(barH, PLOT_H - 40) + 10, transform: `translateX(${align})` }}
      role="tooltip"
    >
      <p className="text-[12px] font-semibold" style={{ color: INK }}>{bucket.long}</p>
      <p className="text-[12px] tabular-nums" style={{ color: INK_2 }}>
        {bucket.total ? `${fmtH(bucket.total)} total` : "Tidak ada aktivitas"}
      </p>
      {items.length > 0 && (
        <ul className="mt-1.5 space-y-0.5">
          {items.map((s) => (
            <li key={s.key} className="flex items-center gap-1.5 text-[12px]" style={{ color: INK }}>
              <span className="h-2 w-2 shrink-0 rounded-[2px]" style={{ background: s.color }} />
              <span className="truncate">{s.name}</span>
              <span className="ml-auto pl-3 tabular-nums" style={{ color: INK_2 }}>{fmtH(bucket.values[s.key])}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

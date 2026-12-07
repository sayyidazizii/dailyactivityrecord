import type { Category, ColorKey, Status } from "./types";

export interface ColorMeta {
  label: string;
  /** warna utama (garis kiri, titik, bar) */
  color: string;
  /** latar lembut untuk blok kalender & pill */
  bg: string;
  /** teks di atas bg */
  text: string;
}

/**
 * Palet warna kategori ala Notion.
 * `color` dipakai untuk mark (garis kalender, titik, batang grafik) dan sudah
 * divalidasi (lightness band + kontras >= 3:1 terhadap putih).
 */
export const COLORS: Record<ColorKey, ColorMeta> = {
  gray: { label: "Abu-abu", color: "#878381", bg: "#efeeec", text: "#4f4b47" },
  brown: { label: "Cokelat", color: "#a0541f", bg: "#f3e9e2", text: "#6e4a35" },
  orange: { label: "Oranye", color: "#d9700a", bg: "#fdebd8", text: "#8f4a06" },
  yellow: { label: "Kuning", color: "#c48a00", bg: "#fff3d6", text: "#7a4e00" },
  green: { label: "Hijau", color: "#24945f", bg: "#ddf3e7", text: "#17603f" },
  blue: { label: "Biru", color: "#0b6fd6", bg: "#e6f3fe", text: "#00509a" },
  teal: { label: "Toska", color: "#0a9690", bg: "#d9f3f1", text: "#0b5e5b" },
  purple: { label: "Ungu", color: "#8452e6", bg: "#efe8fe", text: "#5530b0" },
  pink: { label: "Merah muda", color: "#cf3f86", bg: "#fce6f1", text: "#9a2763" },
  red: { label: "Merah", color: "#de3b25", bg: "#fde5e1", text: "#a8281a" },
};

export const COLOR_KEYS = Object.keys(COLORS) as ColorKey[];

/** Bentuk siap-tampil dari sebuah kategori (atau "Tanpa kategori") */
export interface CategoryView extends ColorMeta {
  id: string | null;
  name: string;
  emoji: string;
}

export const UNCATEGORIZED: CategoryView = {
  id: null,
  name: "Tanpa kategori",
  emoji: "▫️",
  ...COLORS.gray,
  label: COLORS.gray.label,
};

export function resolveCategory(c: Category | null | undefined): CategoryView {
  if (!c) return UNCATEGORIZED;
  const meta = COLORS[c.color] ?? COLORS.gray;
  return { id: c.id, name: c.name, emoji: c.emoji, ...meta };
}

export const EMOJI_CHOICES = [
  "💼", "💻", "📚", "✍️", "🧠", "🎓", "🏃", "🏋️", "🚴", "🧘", "⚽", "🏊",
  "😴", "🛌", "☕", "🍽️", "🕌", "🙏", "🌱", "🏠", "🧹", "🛒", "🚗", "✈️",
  "👥", "❤️", "👨‍👩‍👧", "🎮", "🎬", "🎵", "🎨", "📷", "💰", "🩺", "💊", "📌",
];

export const STATUSES: Record<Status, { label: string; color: string; bg: string }> = {
  planned: { label: "Direncanakan", color: "#615d59", bg: "#efeeec" },
  in_progress: { label: "Sedang berjalan", color: "#0075de", bg: "#e6f3fe" },
  done: { label: "Selesai", color: "#17603f", bg: "#ddf3e7" },
  skipped: { label: "Dilewati", color: "#a8281a", bg: "#fde5e1" },
};

export const STATUS_KEYS = Object.keys(STATUSES) as Status[];

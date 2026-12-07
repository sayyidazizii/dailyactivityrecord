"use client";

import { Check } from "lucide-react";

/** Kotak centang "sudah dilakukan". Klik tidak ikut membuka detail aktivitas. */
export default function DoneCheckbox({
  done,
  onToggle,
  size = 18,
  color = "#0075de",
  className = "",
}: {
  done: boolean;
  onToggle: () => void;
  size?: number;
  /** warna saat tercentang (mis. warna kategori) */
  color?: string;
  className?: string;
}) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={done}
      aria-label={done ? "Tandai belum dilakukan" : "Tandai sudah dilakukan"}
      title={done ? "Sudah dilakukan (klik untuk batal)" : "Tandai sudah dilakukan"}
      onClick={(e) => {
        e.stopPropagation();
        onToggle();
      }}
      onKeyDown={(e) => e.stopPropagation()}
      className={`relative flex shrink-0 items-center justify-center rounded-[5px] border-[1.5px] transition-colors duration-200 before:absolute before:-inset-2 before:content-[''] ${
        done ? "text-white" : "border-black/35 bg-white hover:border-black/60"
      } ${className}`}
      style={{
        width: size,
        height: size,
        ...(done ? { background: color, borderColor: color } : {}),
      }}
    >
      {done && <Check size={Math.round(size * 0.7)} strokeWidth={3} />}
    </button>
  );
}

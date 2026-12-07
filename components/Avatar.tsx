const RING = ["#0075de", "#ffb110", "#f64932", "#2a9d68", "#8a5cf5", "#b18164"];

function hash(s: string) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

export default function Avatar({ name, size = 40 }: { name: string; size?: number }) {
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("");
  const color = RING[hash(name) % RING.length];
  return (
    <span
      className="inline-flex shrink-0 items-center justify-center rounded-full bg-white font-semibold text-ink"
      style={{
        width: size,
        height: size,
        border: `2px solid ${color}`,
        fontSize: Math.round(size * 0.38),
      }}
      aria-hidden
    >
      {initials || "?"}
    </span>
  );
}

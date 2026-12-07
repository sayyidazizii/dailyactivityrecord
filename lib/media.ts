/** Batas unggahan foto & video per aktivitas */
export const MAX_MEDIA = 10;
export const MAX_VIDEOS = 3;
export const IMAGE_MAX_BYTES = 5 * 1024 * 1024; // 5 MB
export const VIDEO_MAX_BYTES = 50 * 1024 * 1024; // 50 MB (batas unggah paket gratis Supabase)
export const VIDEO_MAX_SECONDS = 180; // 3 menit

const VIDEO_EXT = ["mp4", "webm", "mov", "m4v"];

/** Deteksi video dari path storage atau signed URL (berdasarkan ekstensi) */
export function isVideoSrc(src: string) {
  const clean = src.split("?")[0].split("#")[0];
  const ext = clean.split(".").pop()?.toLowerCase();
  return !!ext && VIDEO_EXT.includes(ext);
}

export function fmtBytes(n: number) {
  return n >= 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : `${Math.round(n / 1024)} KB`;
}

/** Durasi video (detik) dibaca di browser; null bila tidak bisa dibaca */
export function readVideoDuration(file: File): Promise<number | null> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const v = document.createElement("video");
    v.preload = "metadata";
    const done = (d: number | null) => {
      URL.revokeObjectURL(url);
      resolve(d);
    };
    v.onloadedmetadata = () => done(isFinite(v.duration) ? v.duration : null);
    v.onerror = () => done(null);
    setTimeout(() => done(null), 5000);
    v.src = url;
  });
}

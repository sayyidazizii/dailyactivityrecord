import type { SupabaseClient } from "@supabase/supabase-js";

export const LOG_EVENTS = ["login", "logout", "view_feed", "view_calendar", "view_profile"] as const;
export type LogEvent = (typeof LOG_EVENTS)[number];

export const LOG_LABELS: Record<LogEvent, string> = {
  login: "Masuk",
  logout: "Keluar",
  view_feed: "Membuka Beranda",
  view_calendar: "Membuka Kalender",
  view_profile: "Membuka profil",
};

/** Catat satu entri log untuk user yang sedang login (server-side). Tidak melempar error. */
export async function writeAccessLog(
  supabase: SupabaseClient,
  headers: Headers,
  entry: { event: LogEvent; detail?: string | null; path?: string | null },
) {
  try {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;
    const ip =
      headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      headers.get("x-real-ip") ||
      null;
    await supabase.from("access_logs").insert({
      user_id: user.id,
      event: entry.event,
      detail: entry.detail?.slice(0, 200) ?? null,
      path: entry.path?.slice(0, 300) ?? null,
      ip: ip?.slice(0, 64) ?? null,
      user_agent: headers.get("user-agent")?.slice(0, 400) ?? null,
    });
  } catch {
    // log tidak boleh mengganggu alur utama
  }
}

/** "Chrome · Windows" dari user-agent */
export function describeDevice(ua: string | null) {
  if (!ua) return "Perangkat tidak dikenal";
  const browser = /Edg\//.test(ua)
    ? "Edge"
    : /OPR\/|Opera/.test(ua)
      ? "Opera"
      : /SamsungBrowser/.test(ua)
        ? "Samsung Internet"
        : /Chrome\//.test(ua)
          ? "Chrome"
          : /Firefox\//.test(ua)
            ? "Firefox"
            : /Safari\//.test(ua)
              ? "Safari"
              : "Browser";
  const os = /Android/.test(ua)
    ? "Android"
    : /iPhone|iPad|iPod/.test(ua)
      ? "iOS"
      : /Windows/.test(ua)
        ? "Windows"
        : /Mac OS X/.test(ua)
          ? "macOS"
          : /Linux/.test(ua)
            ? "Linux"
            : "OS lain";
  return `${browser} · ${os}`;
}

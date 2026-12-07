"use client";

import { useEffect } from "react";
import type { LogEvent } from "@/lib/access-log";

const THROTTLE_MS = 60_000;

/** Kirim satu log akses saat halaman dibuka (maks. sekali per menit per halaman) */
export default function AccessLogger({ event, detail }: { event: LogEvent; detail?: string }) {
  useEffect(() => {
    const path = window.location.pathname + window.location.search;
    const key = `dar:log:${event}:${path}`;
    const last = Number(sessionStorage.getItem(key) || 0);
    if (Date.now() - last < THROTTLE_MS) return;
    sessionStorage.setItem(key, String(Date.now()));
    fetch("/api/log", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ event, detail, path }),
      keepalive: true,
    }).catch(() => {});
  }, [event, detail]);

  return null;
}

"use client";

import { useEffect, useState } from "react";

/** true bila media query cocok. Bernilai false saat render pertama (SSR-safe). */
export function useMediaQuery(query: string) {
  const [matches, setMatches] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia(query);
    const update = () => setMatches(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, [query]);
  return matches;
}

/** Layar HP (< 640px) */
export const useIsMobile = () => useMediaQuery("(max-width: 639px)");

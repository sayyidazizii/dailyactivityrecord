"use client";

import { useEffect } from "react";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { isVideoSrc } from "@/lib/media";

export default function Lightbox({
  images,
  index,
  onIndex,
  onClose,
  isVideo = isVideoSrc,
}: {
  /** URL foto atau video */
  images: string[];
  index: number;
  onIndex: (i: number) => void;
  onClose: () => void;
  isVideo?: (src: string) => boolean;
}) {
  const n = images.length;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowLeft" && n > 1) onIndex((index - 1 + n) % n);
      if (e.key === "ArrowRight" && n > 1) onIndex((index + 1) % n);
    };
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [index, n, onClose, onIndex]);

  if (!images[index]) return null;

  return (
    <div className="animate-fade-in fixed inset-0 z-[70] flex items-center justify-center bg-black/90" onClick={onClose}>
      <button className="absolute top-4 right-4 rounded-full p-2 text-white/80 hover:bg-white/10" aria-label="Tutup">
        <X size={24} />
      </button>
      {n > 1 && (
        <>
          <button
            className="absolute left-2 rounded-full p-2 text-white/80 hover:bg-white/10 md:left-4"
            onClick={(e) => {
              e.stopPropagation();
              onIndex((index - 1 + n) % n);
            }}
            aria-label="Sebelumnya"
          >
            <ChevronLeft size={30} />
          </button>
          <button
            className="absolute right-2 rounded-full p-2 text-white/80 hover:bg-white/10 md:right-4"
            onClick={(e) => {
              e.stopPropagation();
              onIndex((index + 1) % n);
            }}
            aria-label="Berikutnya"
          >
            <ChevronRight size={30} />
          </button>
        </>
      )}
      {isVideo(images[index]) ? (
        <video
          key={images[index]}
          src={images[index]}
          controls
          autoPlay
          playsInline
          className="max-h-[88dvh] max-w-[94vw] rounded-lg bg-black"
          onClick={(e) => e.stopPropagation()}
        />
      ) : (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={images[index]}
          alt=""
          className="max-h-[88dvh] max-w-[94vw] rounded-lg object-contain"
          onClick={(e) => e.stopPropagation()}
        />
      )}
      {n > 1 && (
        <span className="absolute bottom-5 text-sm text-white/70">
          {index + 1} / {n}
        </span>
      )}
    </div>
  );
}

"use client";

import { useState } from "react";
import { Play } from "lucide-react";
import Lightbox from "../Lightbox";
import { isVideoSrc } from "@/lib/media";

/** Grid foto/video ala postingan Facebook: 1, 2, 3, atau 4+ (dengan "+N") */
export default function PhotoGrid({ urls }: { urls: string[] }) {
  const [open, setOpen] = useState<number | null>(null);
  if (urls.length === 0) return null;

  const shown = urls.slice(0, 4);
  const extra = urls.length - shown.length;

  const Img = ({ i, className = "" }: { i: number; className?: string }) => (
    <button type="button" onClick={() => setOpen(i)} className={`relative block overflow-hidden bg-canvas ${className}`}>
      <MediaPreview src={shown[i]} />
      {i === 3 && extra > 0 && (
        <span className="absolute inset-0 flex items-center justify-center bg-black/45 text-3xl font-semibold text-white">
          +{extra}
        </span>
      )}
    </button>
  );

  return (
    <>
      {shown.length === 1 && <Img i={0} className="max-h-[520px] w-full [&>img]:max-h-[520px]" />}
      {shown.length === 2 && (
        <div className="grid grid-cols-2 gap-0.5">
          <Img i={0} className="aspect-square" />
          <Img i={1} className="aspect-square" />
        </div>
      )}
      {shown.length === 3 && (
        <div className="grid aspect-[4/3] grid-cols-2 grid-rows-2 gap-0.5">
          <Img i={0} className="row-span-2" />
          <Img i={1} />
          <Img i={2} />
        </div>
      )}
      {shown.length === 4 && (
        <div className="grid aspect-square grid-cols-2 grid-rows-2 gap-0.5">
          {[0, 1, 2, 3].map((i) => (
            <Img key={i} i={i} />
          ))}
        </div>
      )}
      {open !== null && <Lightbox images={urls} index={open} onIndex={setOpen} onClose={() => setOpen(null)} />}
    </>
  );
}

/** Pratinjau foto, atau frame pertama video dengan ikon putar */
export function MediaPreview({ src, className = "" }: { src: string; className?: string }) {
  if (isVideoSrc(src)) {
    return (
      <>
        <video
          src={`${src}#t=0.1`}
          muted
          playsInline
          preload="metadata"
          className={`h-full w-full bg-black object-cover ${className}`}
        />
        <span className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur-sm">
            <Play size={22} fill="currentColor" className="ml-0.5" />
          </span>
        </span>
      </>
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt=""
      loading="lazy"
      className={`h-full w-full object-cover transition-transform duration-200 hover:scale-[1.02] ${className}`}
    />
  );
}

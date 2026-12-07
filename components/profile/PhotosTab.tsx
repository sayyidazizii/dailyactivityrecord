"use client";

import { useEffect, useMemo, useState } from "react";
import { Loader2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { PHOTO_BUCKET } from "@/lib/types";
import Lightbox from "../Lightbox";
import { MediaPreview } from "../feed/PhotoGrid";

/** Semua foto & video aktivitas milik satu user, grid 3 kolom */
export default function PhotosTab({ userId }: { userId: string }) {
  const supabase = useMemo(() => createClient(), []);
  const [urls, setUrls] = useState<string[] | null>(null);
  const [open, setOpen] = useState<number | null>(null);

  useEffect(() => {
    (async () => {
      const { data } = await supabase
        .from("activity_photos")
        .select("path, activity:activities!inner(is_posted)")
        .eq("user_id", userId)
        .eq("activity.is_posted", true)
        .order("created_at", { ascending: false })
        .limit(120);
      const paths = (data ?? []).map((r: { path: string }) => r.path);
      if (!paths.length) return setUrls([]);
      const { data: signed } = await supabase.storage.from(PHOTO_BUCKET).createSignedUrls(paths, 60 * 60);
      setUrls((signed ?? []).map((s) => s.signedUrl).filter((u): u is string => !!u));
    })();
  }, [supabase, userId]);

  if (urls === null) {
    return (
      <div className="card flex items-center justify-center gap-2 p-10 text-sm text-stone">
        <Loader2 size={16} className="animate-spin" /> Memuat foto…
      </div>
    );
  }

  if (urls.length === 0) {
    return <div className="card p-10 text-center text-graphite">Belum ada foto atau video.</div>;
  }

  return (
    <div className="card p-4">
      <h2 className="mb-3 text-[17px] font-semibold">Foto & video · {urls.length}</h2>
      <div className="grid grid-cols-3 gap-1.5">
        {urls.map((u, i) => (
          <button key={u} onClick={() => setOpen(i)} className="relative aspect-square overflow-hidden rounded-md bg-canvas">
            <MediaPreview src={u} />
          </button>
        ))}
      </div>
      {open !== null && <Lightbox images={urls} index={open} onIndex={setOpen} onClose={() => setOpen(null)} />}
    </div>
  );
}

"use client";

import Link from "next/link";
import { useState } from "react";
import { CalendarDays, ImagePlus, Timer } from "lucide-react";
import Avatar from "../Avatar";
import Feed from "./Feed";
import ActivityPanel, { type PanelState } from "../calendar/ActivityPanel";
import { CategoriesProvider } from "../calendar/CategoriesContext";
import type { Profile } from "@/lib/types";

/** Kotak "Apa yang sedang kamu lakukan?" + timeline beranda */
export default function HomeFeed({ profile }: { profile: Profile }) {
  const [panel, setPanel] = useState<PanelState | null>(null);
  const [version, setVersion] = useState(0);
  const name = profile.full_name || profile.username;
  const firstName = name.split(/\s+/)[0];

  const open = () => {
    const s = new Date();
    s.setMinutes(s.getMinutes() < 30 ? 0 : 30, 0, 0);
    setPanel({ start: s, end: new Date(s.getTime() + 60 * 60 * 1000), posted: true });
  };

  return (
    <CategoriesProvider ownerId={profile.id}>
      <div className="card px-4 pt-4 pb-2">
        <div className="flex items-center gap-3">
          <Link href={`/u/${profile.username}`} className="shrink-0">
            <Avatar name={name} size={40} />
          </Link>
          <button
            onClick={open}
            className="min-w-0 flex-1 truncate rounded-full bg-canvas px-4 py-2.5 text-left text-[15px] text-black/50 transition-colors duration-200 hover:bg-black/[0.07]"
          >
            Apa yang sedang kamu lakukan, {firstName}?
          </button>
        </div>
        <div className="mt-3 grid grid-cols-3 border-t border-line pt-1.5">
          <button onClick={open} className="btn btn-ghost px-2 text-graphite">
            <Timer size={18} className="text-coral" /> <span>Aktivitas</span>
          </button>
          <button onClick={open} className="btn btn-ghost px-2 text-graphite">
            <ImagePlus size={18} className="text-[#2a9d68]" /> <span>Foto</span>
          </button>
          <Link href="/calendar" className="btn btn-ghost px-2 text-graphite">
            <CalendarDays size={18} className="text-notion" /> <span>Kalender</span>
          </Link>
        </div>
      </div>

      <div className="mt-4">
        <Feed
          key={version}
          viewerId={profile.id}
          emptyText="Belum ada postingan. Posting aktivitas pertamamu, atau jelajahi profil publik orang lain."
        />
      </div>

      {panel && (
        <ActivityPanel
          state={panel}
          ownerId={profile.id}
          editable
          onClose={() => setPanel(null)}
          onChanged={() => setVersion((v) => v + 1)}
        />
      )}
    </CategoriesProvider>
  );
}

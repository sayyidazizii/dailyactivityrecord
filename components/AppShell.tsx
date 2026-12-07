"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { CalendarDays, Compass, Globe, LogIn, LogOut, Menu, Settings, X } from "lucide-react";
import type { Profile } from "@/lib/types";
import Logo from "./Logo";
import Avatar from "./Avatar";

export default function AppShell({
  profile,
  children,
}: {
  profile: Profile | null;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  useEffect(() => setOpen(false), [pathname]);

  const nav = [
    ...(profile ? [{ href: "/calendar", label: "Kalender saya", icon: CalendarDays }] : []),
    { href: "/explore", label: "Jelajahi profil", icon: Compass },
    ...(profile
      ? [
          { href: `/u/${profile.username}`, label: "Profil publik", icon: Globe },
          { href: "/settings", label: "Pengaturan", icon: Settings },
        ]
      : []),
  ];

  const sidebar = (
    <div className="flex h-full flex-col">
      <div className="flex h-14 items-center justify-between px-4">
        <Link href={profile ? "/calendar" : "/"}>
          <Logo />
        </Link>
        <button className="icon-btn md:hidden" onClick={() => setOpen(false)} aria-label="Tutup menu">
          <X size={18} />
        </button>
      </div>

      <nav className="flex-1 space-y-0.5 px-2 py-2">
        {nav.map(({ href, label, icon: Icon }) => {
          const active = pathname === href || (href !== "/" && pathname.startsWith(href + "/"));
          return (
            <Link
              key={href}
              href={href}
              className={`flex items-center gap-2.5 rounded-md px-2.5 py-1.5 text-sm font-medium transition-colors duration-200 ${
                active ? "bg-black/[0.06] text-ink" : "text-black/60 hover:bg-hover hover:text-ink"
              }`}
            >
              <Icon size={17} strokeWidth={1.8} />
              {label}
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-line p-3">
        {profile ? (
          <div className="flex items-center gap-2.5">
            <Avatar name={profile.full_name || profile.username} size={32} />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">{profile.full_name || profile.username}</p>
              <p className="truncate text-xs text-stone">@{profile.username}</p>
            </div>
            <form action="/auth/signout" method="post">
              <button className="icon-btn" title="Keluar" aria-label="Keluar">
                <LogOut size={16} />
              </button>
            </form>
          </div>
        ) : (
          <Link href="/login" className="btn btn-primary w-full">
            <LogIn size={16} /> Masuk / Daftar
          </Link>
        )}
      </div>
    </div>
  );

  return (
    <div className="flex h-dvh overflow-hidden">
      {/* Sidebar desktop */}
      <aside className="hidden w-60 shrink-0 border-r border-line bg-canvas md:block">{sidebar}</aside>

      {/* Sidebar mobile */}
      {open && (
        <div className="fixed inset-0 z-50 md:hidden">
          <div className="animate-fade-in absolute inset-0 bg-black/30" onClick={() => setOpen(false)} />
          <aside className="animate-slide-in absolute inset-y-0 left-0 w-64 bg-canvas shadow-pop">{sidebar}</aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col bg-white">
        <header className="flex h-12 items-center gap-2 border-b border-line px-3 md:hidden">
          <button className="icon-btn" onClick={() => setOpen(true)} aria-label="Buka menu">
            <Menu size={18} />
          </button>
          <Logo />
        </header>
        <main className="flex min-h-0 flex-1 flex-col">{children}</main>
      </div>
    </div>
  );
}

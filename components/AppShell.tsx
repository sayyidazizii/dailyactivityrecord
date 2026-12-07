"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import {
  CalendarDays, Compass, Home, LogIn, LogOut, Menu, Settings, UserRound, X, type LucideIcon,
} from "lucide-react";
import type { Profile } from "@/lib/types";
import Logo from "./Logo";
import Avatar from "./Avatar";

interface NavItem {
  href: string;
  label: string;
  short: string;
  icon: LucideIcon;
}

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

  const nav: NavItem[] = [
    ...(profile
      ? [
          { href: "/feed", label: "Beranda", short: "Beranda", icon: Home },
          { href: `/u/${profile.username}`, label: "Profil saya", short: "Profil", icon: UserRound },
          { href: "/calendar", label: "Kalender saya", short: "Kalender", icon: CalendarDays },
        ]
      : []),
    { href: "/explore", label: "Jelajahi profil", short: "Jelajahi", icon: Compass },
    ...(profile ? [{ href: "/settings", label: "Pengaturan", short: "Pengaturan", icon: Settings }] : []),
  ];

  const isActive = (href: string) => pathname === href || pathname.startsWith(href + "/");

  // Navigasi bawah (HP): 4 tujuan utama + Menu
  const bottom: NavItem[] = profile
    ? [
        nav.find((n) => n.href === "/feed")!,
        nav.find((n) => n.href === "/calendar")!,
        nav.find((n) => n.href === "/explore")!,
        nav.find((n) => n.href.startsWith("/u/"))!,
      ]
    : [];

  const sidebar = (
    <div className="flex h-full flex-col">
      <div className="flex h-14 items-center justify-between px-4">
        <Link href={profile ? "/feed" : "/"}>
          <Logo />
        </Link>
        <button className="icon-btn md:hidden" onClick={() => setOpen(false)} aria-label="Tutup menu">
          <X size={18} />
        </button>
      </div>

      <nav className="flex-1 space-y-0.5 px-2 py-2">
        {nav.map(({ href, label, icon: Icon }) => (
          <Link
            key={href}
            href={href}
            className={`flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm font-medium transition-colors duration-200 md:py-1.5 ${
              isActive(href) ? "bg-black/[0.06] text-ink" : "text-black/60 hover:bg-hover hover:text-ink"
            }`}
          >
            <Icon size={17} strokeWidth={1.8} />
            {label}
          </Link>
        ))}
      </nav>

      <div className="pb-safe border-t border-line p-3">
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

      {/* Laci menu (HP) */}
      {open && (
        <div className="fixed inset-0 z-50 md:hidden">
          <div className="animate-fade-in absolute inset-0 bg-black/30" onClick={() => setOpen(false)} />
          <aside className="animate-slide-in absolute inset-y-0 right-0 w-72 max-w-[85vw] bg-canvas shadow-pop">{sidebar}</aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col bg-white">
        {/* Header atas (HP) */}
        <header className="flex h-12 shrink-0 items-center justify-between gap-2 border-b border-line px-3 md:hidden">
          <Link href={profile ? "/feed" : "/"}>
            <Logo />
          </Link>
          {profile ? (
            <Link href={`/u/${profile.username}`} aria-label="Profil saya">
              <Avatar name={profile.full_name || profile.username} size={30} />
            </Link>
          ) : (
            <div className="flex items-center gap-1">
              <Link href="/explore" className="icon-btn" aria-label="Jelajahi">
                <Compass size={18} />
              </Link>
              <Link href="/login" className="btn btn-primary px-3 py-1 text-[13px]">Masuk</Link>
            </div>
          )}
        </header>

        <main className="flex min-h-0 flex-1 flex-col">{children}</main>

        {/* Navigasi bawah (HP) */}
        {profile && (
          <nav className="pb-safe shrink-0 border-t border-line bg-white md:hidden" aria-label="Navigasi utama">
            <ul className="grid grid-cols-5">
              {bottom.map(({ href, short, icon: Icon }) => {
                const active = isActive(href);
                return (
                  <li key={href}>
                    <Link
                      href={href}
                      className={`flex h-14 flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors duration-200 ${
                        active ? "text-notion" : "text-black/55"
                      }`}
                      aria-current={active ? "page" : undefined}
                    >
                      <Icon size={22} strokeWidth={active ? 2.2 : 1.8} />
                      {short}
                    </Link>
                  </li>
                );
              })}
              <li>
                <button
                  onClick={() => setOpen(true)}
                  className={`flex h-14 w-full flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
                    isActive("/settings") ? "text-notion" : "text-black/55"
                  }`}
                >
                  <Menu size={22} strokeWidth={1.8} />
                  Menu
                </button>
              </li>
            </ul>
          </nav>
        )}
      </div>
    </div>
  );
}

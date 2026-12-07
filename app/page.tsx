import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, Camera, Clock, Globe, Lock } from "lucide-react";
import Logo from "@/components/Logo";
import { createClient } from "@/lib/supabase/server";
import { COLORS } from "@/lib/categories";

// Contoh kategori untuk tampilan landing (data asli tiap user ada di database)
const DEMO = {
  work: { ...COLORS.blue, label: "Bekerja", emoji: "💼" },
  study: { ...COLORS.yellow, label: "Belajar", emoji: "📚" },
  exercise: { ...COLORS.red, label: "Olahraga", emoji: "🏃" },
  rest: { ...COLORS.brown, label: "Istirahat", emoji: "😴" },
  personal: { ...COLORS.green, label: "Pribadi", emoji: "🌱" },
};

export default async function HomePage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (user) redirect("/feed");

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-30 bg-canvas/90 shadow-nav backdrop-blur">
        <div className="mx-auto flex h-14 max-w-[1200px] items-center justify-between px-4 sm:h-16 sm:px-5">
          <Logo />
          <nav className="flex items-center gap-1">
            <Link href="/explore" className="btn btn-ghost hidden text-black/60 sm:inline-flex">Jelajahi</Link>
            <Link href="/login" className="btn btn-ghost px-3 sm:px-[15px]">Masuk</Link>
            <Link href="/login" className="btn btn-primary px-3 sm:px-[15px]">Mulai gratis</Link>
          </nav>
        </div>
      </header>

      {/* Hero */}
      <section className="mx-auto max-w-[1200px] px-5 pt-16 pb-12 text-center sm:pt-24">
        <div className="mb-8 flex justify-center gap-3">
          {Object.values(DEMO).map((c) => (
            <span
              key={c.label}
              className="flex h-11 w-11 items-center justify-center rounded-full bg-white text-xl"
              style={{ border: `2px solid ${c.color}` }}
            >
              {c.emoji}
            </span>
          ))}
        </div>
        <h1 className="mx-auto max-w-[880px] text-[38px] leading-[1.08] font-bold tracking-[-0.035em] sm:text-[64px]">
          Setiap jam dalam harimu,{" "}
          <span className="inline-block rounded-full bg-peach px-5 py-1 align-middle">tercatat rapi</span>
        </h1>
        <p className="mx-auto mt-6 max-w-[620px] font-serif text-[18px] leading-relaxed text-graphite sm:text-[20px]">
          Rencanakan dan catat aktivitas harianmu (bekerja, belajar, olahraga, istirahat) di kalender 24 jam.
          Tambahkan catatan dan foto, lalu bagikan lewat profil publik kalau kamu mau.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link href="/login" className="btn btn-primary px-5 py-2.5 text-[15px]">
            Mulai catat hari ini <ArrowRight size={16} />
          </Link>
          <Link href="/explore" className="btn btn-ghost-blue px-5 py-2.5 text-[15px]">
            Lihat profil publik
          </Link>
        </div>

        <MockCalendar />
      </section>

      {/* Fitur */}
      <section className="mx-auto grid max-w-[1200px] gap-4 px-5 py-16 md:grid-cols-3">
        {[
          { icon: Clock, title: "Kalender 24 jam", body: "Tampilan hari, minggu, bulan, dan agenda. Klik slot kosong untuk menambah aktivitas di jam itu." },
          { icon: Camera, title: "Foto opsional", body: "Lampirkan satu, beberapa, atau tanpa foto. Cocok untuk bukti olahraga, catatan belajar, atau momen kerja." },
          { icon: Lock, title: "Datamu milikmu", body: "Setiap akun hanya melihat datanya sendiri. Aktifkan profil publik bila ingin dilihat orang lain." },
        ].map(({ icon: Icon, title, body }) => (
          <div key={title} className="card p-6 text-left">
            <Icon size={22} strokeWidth={1.8} className="text-notion" />
            <h3 className="mt-4 text-[20px] font-semibold tracking-[-0.011em]">{title}</h3>
            <p className="mt-2 text-[15px] text-graphite">{body}</p>
          </div>
        ))}
      </section>

      <section className="mx-auto max-w-[1200px] px-5 pb-20">
        <div className="grid gap-4 md:grid-cols-2">
          <div className="rounded-xl bg-marigold p-8">
            <p className="text-sm font-semibold uppercase tracking-wide">Rencana vs kenyataan</p>
            <h3 className="mt-3 text-[30px] leading-tight font-bold tracking-[-0.03em]">
              Tandai status: direncanakan, berjalan, selesai, atau dilewati.
            </h3>
          </div>
          <div className="rounded-xl bg-midnight p-8 text-white">
            <Globe size={22} />
            <h3 className="mt-3 text-[30px] leading-tight font-bold tracking-[-0.03em]">
              Profil publik untuk berbagi rutinitas.
            </h3>
            <Link href="/explore" className="mt-6 inline-flex items-center gap-1.5 text-sm font-medium text-[#62aef0] hover:underline">
              Jelajahi profil <ArrowRight size={14} />
            </Link>
          </div>
        </div>
      </section>

      <footer className="border-t border-line py-8 text-center text-sm text-stone">
        Daily Activity Record · dibuat dengan Next.js & Supabase
      </footer>
    </div>
  );
}

function MockCalendar() {
  const hours = [7, 8, 9, 10, 11, 12, 13];
  const H = 44;
  const blocks = [
    { cat: DEMO.exercise, title: "Lari pagi", time: "07:00 – 07:45", top: 0, h: 0.75, col: 0 },
    { cat: DEMO.work, title: "Daily standup", time: "08:30 – 09:00", top: 1.5, h: 0.5, col: 0 },
    { cat: DEMO.work, title: "Deep work: fitur baru", time: "09:00 – 11:30", top: 2, h: 2.5, col: 1 },
    { cat: DEMO.study, title: "Kursus TypeScript", time: "08:00 – 09:30", top: 1, h: 1.5, col: 2 },
    { cat: DEMO.rest, title: "Makan siang", time: "12:00 – 13:00", top: 5, h: 1, col: 1 },
    { cat: DEMO.personal, title: "Membaca", time: "10:00 – 11:00", top: 3, h: 1, col: 2 },
  ];
  return (
    <div className="mx-auto mt-14 max-w-[920px] overflow-hidden rounded-xl border border-line bg-white text-left shadow-mock">
      <div className="flex items-center gap-2 border-b border-line px-4 py-3">
        <span className="h-3 w-3 rounded-full bg-[#ff5f57]" />
        <span className="h-3 w-3 rounded-full bg-[#febc2e]" />
        <span className="h-3 w-3 rounded-full bg-[#28c840]" />
        <span className="ml-3 text-sm font-semibold">Minggu ini</span>
      </div>
      <div className="grid grid-cols-[52px_repeat(3,1fr)] border-b border-line text-center text-xs text-stone">
        <div />
        {["Sen 7", "Sel 8", "Rab 9"].map((d) => (
          <div key={d} className="border-l border-line py-2 font-medium">{d}</div>
        ))}
      </div>
      <div className="relative grid grid-cols-[52px_repeat(3,1fr)]" style={{ height: hours.length * H }}>
        <div>
          {hours.map((h) => (
            <div key={h} className="pr-2 text-right text-[11px] text-stone" style={{ height: H }}>
              {String(h).padStart(2, "0")}:00
            </div>
          ))}
        </div>
        {[0, 1, 2].map((c) => (
          <div
            key={c}
            className="relative border-l border-line"
            style={{
              backgroundImage: "linear-gradient(to bottom, rgba(0,0,0,0.06) 1px, transparent 1px)",
              backgroundSize: `100% ${H}px`,
            }}
          >
            {blocks
              .filter((b) => b.col === c)
              .map((b) => (
                <div
                  key={b.title}
                  className="absolute right-1.5 left-1.5 overflow-hidden rounded-md px-2 py-1"
                  style={{
                    top: b.top * H + 1,
                    height: b.h * H - 2,
                    background: b.cat.bg,
                    borderLeft: `3px solid ${b.cat.color}`,
                    color: b.cat.text,
                  }}
                >
                  <p className="truncate text-xs font-semibold">{b.cat.emoji} {b.title}</p>
                  <p className="text-[11px] opacity-80">{b.time}</p>
                </div>
              ))}
          </div>
        ))}
      </div>
    </div>
  );
}

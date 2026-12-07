import Link from "next/link";

export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center px-5 text-center">
      <p className="text-[72px] leading-none font-bold tracking-[-0.028em]">404</p>
      <p className="mt-3 text-graphite">Halaman yang kamu cari tidak ditemukan.</p>
      <Link href="/" className="btn btn-primary mt-6">Kembali ke beranda</Link>
    </main>
  );
}

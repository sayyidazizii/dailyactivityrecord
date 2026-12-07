export default function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2">
      <span className="flex h-7 w-7 items-center justify-center rounded-md border-2 border-ink bg-white text-[13px] font-bold">
        D
      </span>
      {!compact && (
        <span className="text-[15px] font-semibold tracking-[-0.01em]">Daily Record</span>
      )}
    </span>
  );
}

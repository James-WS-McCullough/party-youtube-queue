export default function SkipMeter({ votes, threshold }: { votes: number; threshold: number }) {
  const pct = Math.min(100, (votes / threshold) * 100);
  return (
    <div className="flex flex-col gap-1">
      <div className="flex justify-between text-xs text-white/60">
        <span>Skip votes</span>
        <span>
          {votes} / {threshold}
        </span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-white/10">
        <div className="h-full rounded-full bg-pink-500 transition-all" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

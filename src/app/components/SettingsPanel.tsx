"use client";

import type { PartyState } from "@/lib/types";

const LENGTH_OPTIONS = [3, 5, 10, 15, 20, 30, 45, 60];

type Props = {
  state: PartyState;
  showQr: boolean;
  onShowQr: (v: boolean) => void;
  onSettings: (update: { skipThreshold?: number; maxDurationMinutes?: number }) => void;
  onSkip: () => void;
  onFullscreen: () => void;
};

export default function SettingsPanel({ state, showQr, onShowQr, onSettings, onSkip, onFullscreen }: Props) {
  const maxMinutes = Math.round(state.maxDurationSec / 60);
  const lengthOptions = LENGTH_OPTIONS.includes(maxMinutes) || maxMinutes === 0
    ? LENGTH_OPTIONS
    : [...LENGTH_OPTIONS, maxMinutes].sort((a, b) => a - b);

  return (
    <div className="flex w-80 flex-col gap-4 rounded-2xl border border-white/10 bg-black/80 p-5 shadow-2xl backdrop-blur-md">
      <h2 className="text-lg font-semibold">⚙️ Party settings</h2>

      <div className="flex items-center justify-between gap-3">
        <label className="text-sm text-white/70">Votes needed to skip</label>
        <div className="flex items-center gap-2">
          <button
            onClick={() => onSettings({ skipThreshold: state.skipThreshold - 1 })}
            disabled={state.skipThreshold <= 1}
            className="h-8 w-8 rounded-lg bg-white/10 hover:bg-white/20 disabled:opacity-30"
            aria-label="Fewer votes needed"
          >
            −
          </button>
          <span className="w-6 text-center font-semibold">{state.skipThreshold}</span>
          <button
            onClick={() => onSettings({ skipThreshold: state.skipThreshold + 1 })}
            className="h-8 w-8 rounded-lg bg-white/10 hover:bg-white/20"
            aria-label="More votes needed"
          >
            +
          </button>
        </div>
      </div>

      <div className="flex items-center justify-between gap-3">
        <label htmlFor="max-length" className="text-sm text-white/70">
          Max video length
        </label>
        <select
          id="max-length"
          value={maxMinutes}
          onChange={(e) => onSettings({ maxDurationMinutes: Number(e.target.value) })}
          className="rounded-lg bg-white/10 px-2 py-1.5 text-sm outline-none focus:ring-2 focus:ring-pink-500 [&>option]:bg-slate-900"
        >
          {lengthOptions.map((m) => (
            <option key={m} value={m}>
              {m} min
            </option>
          ))}
          <option value={0}>No limit</option>
        </select>
      </div>

      <label className="flex cursor-pointer items-center justify-between gap-3 text-sm text-white/70">
        Show QR code
        <input
          type="checkbox"
          checked={showQr}
          onChange={(e) => onShowQr(e.target.checked)}
          className="h-4 w-4 accent-pink-500"
        />
      </label>

      <div className="flex gap-2 pt-1">
        <button
          onClick={onSkip}
          disabled={!state.current}
          className="flex-1 rounded-lg bg-white/10 py-2 text-sm hover:bg-white/20 disabled:opacity-30"
        >
          ⏭️ Skip now
        </button>
        <button onClick={onFullscreen} className="flex-1 rounded-lg bg-white/10 py-2 text-sm hover:bg-white/20">
          ⛶ Fullscreen
        </button>
      </div>
    </div>
  );
}

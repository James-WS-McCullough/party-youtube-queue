"use client";

import { FormEvent, useState } from "react";
import type { PartyState } from "@/lib/types";
import PinInput from "./PinInput";

const LENGTH_OPTIONS = [3, 5, 10, 15, 20, 30, 45, 60];

/** Resolves to an error message, or null on success. */
type PinAction = (pin: string) => Promise<string | null>;

type Props = {
  state: PartyState;
  showQr: boolean;
  onShowQr: (v: boolean) => void;
  onSettings: (update: { skipThreshold?: number; maxDurationMinutes?: number }) => void;
  onSkip: () => void;
  onFullscreen: () => void;
  onSetPin: (pin: string | null) => Promise<string | null>;
  onUnlock: PinAction;
  onEditBackup: () => void;
};

function PinForm({ submitLabel, onSubmit, onCancel }: { submitLabel: string; onSubmit: PinAction; onCancel?: () => void }) {
  const [pin, setPin] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (pin.length !== 4 || busy) return;
    setBusy(true);
    const message = await onSubmit(pin);
    setBusy(false);
    setErr(message);
    if (!message) setPin("");
  };
  return (
    <form onSubmit={submit} className="flex flex-col gap-2">
      <div className="flex gap-2">
        <PinInput value={pin} onChange={setPin} autoFocus />
        <button
          type="submit"
          disabled={pin.length !== 4 || busy}
          className="shrink-0 rounded-xl bg-pink-600 px-4 text-sm font-semibold hover:bg-pink-500 disabled:opacity-40"
        >
          {submitLabel}
        </button>
      </div>
      {err && <p className="text-sm text-red-300">{err}</p>}
      {onCancel && (
        <button type="button" onClick={onCancel} className="self-start text-xs text-white/50 hover:text-white">
          Cancel
        </button>
      )}
    </form>
  );
}

function HostPinSection({ state, onSetPin }: Pick<Props, "state" | "onSetPin">) {
  const [changing, setChanging] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  if (!state.hostPinSet || changing) {
    return (
      <div className="flex flex-col gap-2 border-t border-white/10 pt-4">
        <p className="text-sm font-semibold">🔒 {changing ? "New host PIN" : "Set a host PIN"}</p>
        {!changing && (
          <p className="text-xs text-white/50">
            Locks these settings, and lets you skip, pause and remove songs from your phone (tap “Host” on the guest page).
          </p>
        )}
        <PinForm
          submitLabel={changing ? "Save" : "Set PIN"}
          onSubmit={async (pin) => {
            const message = await onSetPin(pin);
            if (!message) setChanging(false);
            return message;
          }}
          onCancel={changing ? () => setChanging(false) : undefined}
        />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2 border-t border-white/10 pt-4">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-semibold">🔒 Host PIN is set ✅</p>
        <div className="flex gap-1">
          <button onClick={() => setChanging(true)} className="rounded-lg bg-white/10 px-3 py-1 text-xs hover:bg-white/20">
            Change
          </button>
          <button
            onClick={async () => setErr(await onSetPin(null))}
            className="rounded-lg bg-white/10 px-3 py-1 text-xs hover:bg-red-500/40"
          >
            Remove
          </button>
        </div>
      </div>
      {err && <p className="text-sm text-red-300">{err}</p>}
    </div>
  );
}

export default function SettingsPanel(props: Props) {
  const { state, showQr, onShowQr, onSettings, onSkip, onFullscreen, onSetPin, onUnlock, onEditBackup } = props;
  const locked = state.hostPinSet && !state.isHost;
  const maxMinutes = Math.round(state.maxDurationSec / 60);
  const lengthOptions =
    LENGTH_OPTIONS.includes(maxMinutes) || maxMinutes === 0
      ? LENGTH_OPTIONS
      : [...LENGTH_OPTIONS, maxMinutes].sort((a, b) => a - b);

  const localControls = (
    <>
      <label className="flex cursor-pointer items-center justify-between gap-3 text-sm text-white/70">
        Show QR code
        <input
          type="checkbox"
          checked={showQr}
          onChange={(e) => onShowQr(e.target.checked)}
          className="h-4 w-4 accent-pink-500"
        />
      </label>
    </>
  );

  return (
    <div className="flex w-80 flex-col gap-4 rounded-2xl border border-white/10 bg-black/80 p-5 shadow-2xl backdrop-blur-md">
      <h2 className="text-lg font-semibold">⚙️ Party settings</h2>

      {locked ? (
        <>
          <div className="flex flex-col gap-2">
            <p className="text-sm text-white/70">🔒 Settings are locked. Enter the host PIN to unlock this screen.</p>
            <PinForm submitLabel="Unlock" onSubmit={onUnlock} />
          </div>
          {localControls}
          <button onClick={onFullscreen} className="rounded-lg bg-white/10 py-2 text-sm hover:bg-white/20">
            ⛶ Fullscreen
          </button>
        </>
      ) : (
        <>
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

          <div className="flex items-center justify-between gap-3">
            <span className="text-sm text-white/70">
              🎶 Backup playlist
              <span className="ml-1 text-white/40">
                ({state.backupCount === 0 ? "empty" : `${state.backupCount} song${state.backupCount === 1 ? "" : "s"}`})
              </span>
            </span>
            <button onClick={onEditBackup} className="rounded-lg bg-white/10 px-3 py-1.5 text-xs hover:bg-white/20">
              Edit
            </button>
          </div>

          {localControls}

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

          <HostPinSection state={state} onSetPin={onSetPin} />
        </>
      )}
    </div>
  );
}

"use client";

import { FormEvent, useCallback, useEffect, useRef, useState } from "react";
import type { AdvanceReason, PartyState, QueueItem } from "@/lib/types";
import { formatDuration } from "@/lib/youtube";
import BackupEditor from "./components/BackupEditor";
import Curtain, { type CurtainContent } from "./components/Curtain";
import JoinQR, { LocalhostWarning, useJoinUrl } from "./components/JoinQR";
import PinInput from "./components/PinInput";
import SettingsPanel from "./components/SettingsPanel";
import { ToastStack, useToasts } from "./components/Toasts";
import { useHostToken } from "./components/useHostToken";
import { postJson, usePartyState } from "./components/usePartyState";
import { sleep } from "./components/util";
import YouTubePlayer, { type PlayerHandle } from "./components/YouTubePlayer";

/** Show the "next up" banner this many seconds before a video ends. */
const NEXT_UP_LEAD_SEC = 20;
const FADE_OUT_MS = 600;
const TITLE_CARD_MS = 1800;
const FADE_IN_MS = 900;
const CONTROLS_IDLE_MS = 2500;
const QR_PREF_KEY = "party-queue-show-qr";

function curtainLabel(reason: AdvanceReason | null, prev: QueueItem | null, next: QueueItem | null): string {
  if (!next) return "📭 That's the end of the queue";
  switch (reason) {
    case "vote":
      return "⏭️ Skipped by popular vote";
    case "owner":
      return `⏭️ ${prev?.addedBy ?? "Someone"} skipped their own pick`;
    case "host":
      return "⏭️ Skipped";
    case "too-long":
      return "⏱️ Too long — skipped";
    case "error":
      return "⚠️ Couldn't play that one — moving on";
    default:
      return "🎬 Now playing";
  }
}

/**
 * Start screen controls. With no PIN yet the host can optionally set one; if a
 * PIN exists and this screen doesn't hold a host token, it must be entered so
 * the TV can drive the queue.
 */
function StartForm({
  state,
  onSetPin,
  onUnlock,
  onStart,
}: {
  state: PartyState;
  onSetPin: (pin: string) => Promise<string | null>;
  onUnlock: (pin: string) => Promise<string | null>;
  onStart: () => void;
}) {
  const [pin, setPin] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const needsUnlock = state.hostPinSet && !state.isHost;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    if (needsUnlock || pin) {
      if (pin.length !== 4) return setErr("The PIN is 4 digits");
      setBusy(true);
      const message = needsUnlock ? await onUnlock(pin) : await onSetPin(pin);
      setBusy(false);
      if (message) return setErr(message);
    }
    onStart();
  };

  return (
    <form onSubmit={submit} className="flex w-full max-w-sm flex-col items-center gap-4">
      {!state.isHost && (
        <div className="flex w-full flex-col gap-2 text-center">
          <label className="text-sm text-white/70">
            {needsUnlock ? "🔒 This party has a host PIN — enter it to run the TV" : "🔒 Host PIN (optional)"}
          </label>
          <PinInput value={pin} onChange={setPin} size="lg" autoFocus={needsUnlock} />
          {!needsUnlock && (
            <p className="text-xs text-white/50">Lets you skip, pause and remove songs from your phone, and stops guests changing settings.</p>
          )}
          {err && <p className="text-sm text-red-300">{err}</p>}
        </div>
      )}
      <button
        type="submit"
        disabled={busy || (needsUnlock && pin.length !== 4)}
        className="rounded-full bg-pink-600 px-10 py-5 text-2xl font-semibold shadow-lg shadow-pink-600/30 transition hover:scale-105 hover:bg-pink-500 disabled:opacity-40 disabled:hover:scale-100"
      >
        {needsUnlock ? "🔓 Unlock & start" : "▶️ Start the party"}
      </button>
    </form>
  );
}

export default function HostPage() {
  const [hostToken, setHostToken] = useHostToken();
  const { state, setState, offline } = usePartyState({ hostToken, intervalMs: 1000 });
  const join = useJoinUrl();
  const { toasts, push } = useToasts();

  // Browsers block autoplay-with-sound until the page has been interacted with,
  // so the host taps once to kick things off.
  const [started, setStarted] = useState(false);

  /** What the player is actually showing — lags the server during transitions. */
  const [shown, setShown] = useState<QueueItem | null>(null);
  const [curtain, setCurtain] = useState<CurtainContent | null>(null);
  const [curtainVisible, setCurtainVisible] = useState(false);

  const [controlsVisible, setControlsVisible] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [showQr, setShowQr] = useState(true);
  const [backupOpen, setBackupOpen] = useState(false);

  const playerRef = useRef<PlayerHandle>(null);
  const stateRef = useRef<PartyState | null>(null);
  const shownRef = useRef<QueueItem | null>(null);
  stateRef.current = state;
  shownRef.current = shown;

  // ---- Server actions ------------------------------------------------------

  const advance = useCallback(
    async (reason: AdvanceReason) => {
      const item = shownRef.current;
      if (!item) return;
      const { data } = await postJson("/api/next", { currentId: item.id, reason }, hostToken);
      if (data.state) setState(data.state);
    },
    [setState, hostToken],
  );

  const changeSettings = async (update: { skipThreshold?: number; maxDurationMinutes?: number }) => {
    const { data } = await postJson("/api/settings", update, hostToken);
    if (data.state) setState(data.state);
    if (data.pruned > 0) {
      push({
        icon: "✂️",
        label: "Queue trimmed",
        title: `Removed ${data.pruned} queued video${data.pruned === 1 ? "" : "s"} over the new limit`,
      });
    }
  };

  // ---- Host PIN / pause --------------------------------------------------------

  /** Set (pin) or remove (null) the host PIN. Resolves to an error message or null. */
  const setPin = async (pin: string | null) => {
    const { ok, data } = await postJson("/api/host/pin", { pin }, hostToken);
    if (!ok) return data.error ?? "Couldn't update the PIN";
    // Same tick → React batches these, so the stale-token check never sees a half-update.
    if (data.state) setState(data.state);
    setHostToken(data.token);
    push({ icon: "🔒", label: "Host PIN", title: pin ? "PIN saved — tap “Host” on your phone to use it" : "PIN removed" });
    return null;
  };

  const unlock = async (pin: string) => {
    const { ok, data } = await postJson("/api/host/login", { pin });
    if (!ok) return data.error ?? "Couldn't unlock";
    setHostToken(data.token);
    return null;
  };

  // No PIN on the server (removed, or the server restarted) means the token is meaningless.
  useEffect(() => {
    if (state && hostToken && !state.hostPinSet) setHostToken(null);
  }, [state, hostToken, setHostToken]);

  const togglePause = async () => {
    const s = stateRef.current;
    if (!s?.current) return;
    const { data } = await postJson("/api/host/playback", { paused: !s.paused }, hostToken);
    if (data.state) setState(data.state);
  };

  // The server's `paused` flag is the source of truth (the host's phone can flip it too).
  const paused = state?.paused ?? false;
  useEffect(() => {
    if (paused) playerRef.current?.pause();
    else playerRef.current?.play();
  }, [paused, shown?.id]);

  // ---- Smooth transitions between videos ----------------------------------

  const transitionToken = useRef(0);
  const curtainKey = useRef(0);
  const baseVolume = useRef(100);
  const inTransition = useRef(false);
  const currentId = state?.current?.id ?? null;

  useEffect(() => {
    if (!started) return;
    const s = stateRef.current;
    const next = s?.current ?? null;
    const prev = shownRef.current;
    if (next?.id === prev?.id) return;

    const token = ++transitionToken.current;
    const reason = prev && s?.lastAdvance?.fromId === prev.id ? s.lastAdvance.reason : null;
    const player = playerRef.current;
    if (!inTransition.current && player) baseVolume.current = player.volume() || 100;
    inTransition.current = true;

    (async () => {
      setCurtain({ key: ++curtainKey.current, label: curtainLabel(reason, prev, next), item: next });
      setCurtainVisible(true);
      // Fade the audio out under the curtain so skips don't cut off mid-note.
      if (prev && player) await player.fadeVolume(0, FADE_OUT_MS);
      else await sleep(FADE_OUT_MS);
      if (token !== transitionToken.current) return;

      setShown(next);
      await sleep(next ? TITLE_CARD_MS : 2500);
      if (token !== transitionToken.current) return;

      setCurtainVisible(false);
      inTransition.current = false;
      if (next) playerRef.current?.fadeVolume(baseVolume.current, FADE_IN_MS);
    })();
  }, [currentId, started]);

  // ---- Toasts: "added to queue" and "next up" ------------------------------

  const seenIds = useRef<Set<string> | null>(null);
  useEffect(() => {
    if (!state) return;
    const items = [state.current, ...state.upcoming].filter((i): i is QueueItem => !!i);
    if (!seenIds.current) {
      seenIds.current = new Set(items.map((i) => i.id)); // don't toast what was already queued
      return;
    }
    for (const item of state.upcoming) {
      if (seenIds.current.has(item.id)) continue;
      push({
        icon: "➕",
        label: item.addedBy ? `${item.addedBy} added` : "Added to the queue",
        title: item.title,
        detail: `#${state.upcoming.indexOf(item) + 1} in the queue${item.duration ? ` · ${formatDuration(item.duration)}` : ""}`,
        videoId: item.videoId,
      });
    }
    items.forEach((i) => seenIds.current!.add(i.id));
  }, [state, push]);

  const nextUpShownFor = useRef<string | null>(null);
  useEffect(() => {
    const timer = setInterval(() => {
      const item = shownRef.current;
      const s = stateRef.current;
      const p = playerRef.current?.progress();
      if (!item || !s || !p || p.duration <= 0 || nextUpShownFor.current === item.id) return;
      const remaining = p.duration - p.current;
      if (remaining > NEXT_UP_LEAD_SEC || p.current < 5) return;

      nextUpShownFor.current = item.id;
      const next = s.upcoming[0] ?? s.backupNext;
      const ms = Math.max(6000, remaining * 1000);
      if (next) {
        push({
          icon: "🎬",
          label: "Next up",
          title: next.title,
          detail: next.fromBackup
            ? "🎶 from the backup playlist — scan to add your own!"
            : next.addedBy
              ? `added by ${next.addedBy}`
              : undefined,
          videoId: next.videoId,
          ms,
        });
      } else {
        push({ icon: "🎵", label: "Queue's running dry", title: "Scan the QR code to add something!", ms });
      }
    }, 500);
    return () => clearInterval(timer);
  }, [push]);

  // ---- Max-length backstop (for videos whose length we couldn't look up) ---

  const onPlaying = useCallback(
    (duration: number) => {
      const max = stateRef.current?.maxDurationSec ?? 0;
      const item = shownRef.current;
      // Backup songs were picked by the host, so the guest length limit doesn't apply.
      if (item && !item.fromBackup && max > 0 && duration > max + 1) {
        push({ icon: "⏱️", label: "Too long", title: `${item.title} is ${formatDuration(duration)} — skipping` });
        advance("too-long");
      }
    },
    [advance, push],
  );

  // ---- Hover-to-reveal controls --------------------------------------------

  const idleTimer = useRef<ReturnType<typeof setTimeout>>();
  const poke = useCallback(() => {
    setControlsVisible(true);
    clearTimeout(idleTimer.current);
    idleTimer.current = setTimeout(() => setControlsVisible(false), CONTROLS_IDLE_MS);
  }, []);
  const controlsShown = controlsVisible || settingsOpen || !started;

  useEffect(() => {
    try {
      setShowQr(localStorage.getItem(QR_PREF_KEY) !== "0");
    } catch {}
  }, []);
  const toggleQr = (v: boolean) => {
    setShowQr(v);
    try {
      localStorage.setItem(QR_PREF_KEY, v ? "1" : "0");
    } catch {}
  };

  const toggleFullscreen = () => {
    if (document.fullscreenElement) document.exitFullscreen();
    else document.documentElement.requestFullscreen?.().catch(() => {});
  };

  const idle = started && !shown && !curtainVisible;

  return (
    <main
      onMouseMove={poke}
      className={`relative h-screen w-screen overflow-hidden bg-black ${controlsShown ? "" : "cursor-none"}`}
    >
      {/* Video */}
      {started && shown && (
        <div className="absolute inset-0">
          <YouTubePlayer
            ref={playerRef}
            videoId={shown.videoId}
            onEnded={() => advance("ended")}
            onError={() => advance("error")}
            onPlaying={onPlaying}
          />
        </div>
      )}

      {/* Transparent layer: the iframe would otherwise swallow mouse events. Click = play/pause. */}
      <div className="absolute inset-0 z-10" onClick={togglePause} />

      {/* Paused badge */}
      {started && shown && paused && !curtainVisible && (
        <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center">
          <div className="animate-toast-in rounded-full bg-black/70 px-8 py-4 text-3xl font-semibold backdrop-blur">⏸️ Paused</div>
        </div>
      )}

      {/* Empty queue */}
      {idle && (
        <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-6 bg-gradient-to-br from-indigo-950 via-slate-950 to-fuchsia-950">
          <p className="text-5xl font-bold">📭 The queue is empty</p>
          <p className="text-xl text-white/70">Scan to add the first video 🎶</p>
          <JoinQR size={260} />
        </div>
      )}

      <Curtain content={curtain} visible={curtainVisible} />

      {/* Start screen */}
      {!started && (
        <div className="absolute inset-0 z-40 flex flex-col items-center justify-center gap-8 bg-gradient-to-br from-indigo-950 via-slate-950 to-fuchsia-950 p-6">
          <h1 className="text-6xl font-bold">🎉 Party Queue</h1>
          {state && <StartForm state={state} onSetPin={setPin} onUnlock={unlock} onStart={() => setStarted(true)} />}
          <JoinQR size={180} />
          {join?.isLocalhost && (
            <div className="max-w-md">
              <LocalhostWarning />
            </div>
          )}
        </div>
      )}

      {/* Top bar, revealed on hover */}
      {started && (
        <div
          className={`absolute inset-x-0 top-0 z-30 flex items-start justify-between gap-4 bg-gradient-to-b from-black/80 to-transparent p-5 pb-16 transition-opacity duration-300 ${
            controlsShown ? "opacity-100" : "pointer-events-none opacity-0"
          }`}
        >
          <div className="min-w-0">
            {shown && (
              <>
                <p className="text-xs font-semibold uppercase tracking-widest text-pink-300">Now playing</p>
                <p className="truncate text-2xl font-semibold">{shown.title}</p>
                {shown.fromBackup ? (
                  <p className="text-sm text-white/60">🎶 Backup playlist</p>
                ) : (
                  shown.addedBy && <p className="text-sm text-white/60">added by {shown.addedBy}</p>
                )}
              </>
            )}
          </div>
          <div className="relative flex shrink-0 items-center gap-2">
            {offline && <span className="rounded-full bg-red-600/80 px-3 py-1 text-sm">⚠️ Offline</span>}
            {state?.hostPinSet && !state.isHost && (
              <span className="rounded-full bg-amber-600/80 px-3 py-1 text-sm">🔒 Locked — enter the PIN in ⚙️</span>
            )}
            <button
              onClick={() => setSettingsOpen((o) => !o)}
              className={`flex h-11 w-11 items-center justify-center rounded-full text-xl backdrop-blur transition hover:bg-white/25 ${
                settingsOpen ? "bg-white/25" : "bg-white/10"
              }`}
              aria-label="Settings"
              aria-expanded={settingsOpen}
            >
              ⚙️
            </button>
            {settingsOpen && state && (
              <div className="absolute right-0 top-14">
                <SettingsPanel
                  state={state}
                  showQr={showQr}
                  onShowQr={toggleQr}
                  onSettings={changeSettings}
                  onSkip={() => advance("host")}
                  onFullscreen={toggleFullscreen}
                  onSetPin={setPin}
                  onUnlock={unlock}
                  onEditBackup={() => {
                    setSettingsOpen(false);
                    setBackupOpen(true);
                  }}
                />
                {join?.isLocalhost && (
                  <div className="mt-2 w-80">
                    <LocalhostWarning />
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Bottom-right: skip votes + QR */}
      {started && !idle && (
        <div className="absolute bottom-6 right-6 z-30 flex flex-col items-end gap-3">
          {state && state.skipVotes > 0 && (
            <div className="animate-toast-in rounded-full bg-black/70 px-4 py-2 text-sm font-semibold backdrop-blur">
              👎 {state.skipVotes} / {state.skipThreshold} votes to skip
            </div>
          )}
          {showQr && (
            <div className="flex flex-col items-center gap-1 rounded-2xl bg-black/60 p-3 backdrop-blur">
              <JoinQR size={96} caption={false} />
              <p className="text-xs font-medium text-white/80">Scan to add songs</p>
            </div>
          )}
        </div>
      )}

      <ToastStack toasts={toasts} />

      {backupOpen && (
        <BackupEditor
          hostToken={hostToken}
          onClose={() => setBackupOpen(false)}
          onSaved={(next, summary) => {
            setState(next);
            setBackupOpen(false);
            push({ icon: "🎶", label: "Backup playlist", title: summary });
          }}
        />
      )}
    </main>
  );
}

"use client";

import { FormEvent, ReactNode, useEffect, useState } from "react";
import type { PartyState, QueueItem } from "@/lib/types";
import { formatDuration } from "@/lib/youtube";
import PinInput from "../components/PinInput";
import QueueList from "../components/QueueList";
import SortableQueue from "../components/SortableQueue";
import { useGuestId } from "../components/useGuestId";
import { useHostToken } from "../components/useHostToken";
import { useNickname } from "../components/useNickname";
import { postJson, usePartyState } from "../components/usePartyState";

const inputClass =
  "w-full rounded-2xl bg-white/10 px-4 py-3.5 text-base outline-none ring-pink-500 placeholder:text-white/40 focus:ring-2";
const primaryButton =
  "rounded-2xl bg-pink-600 py-3.5 font-semibold transition hover:bg-pink-500 disabled:opacity-40";

/** Bottom sheet used for renaming and the host PIN. */
function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-sm sm:items-center" onClick={onClose}>
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex w-full max-w-md animate-toast-in flex-col gap-4 rounded-t-3xl bg-slate-900 p-6 pb-10 shadow-2xl sm:rounded-3xl sm:pb-6"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold">{title}</h2>
          <button onClick={onClose} className="-mr-2 rounded-full px-3 py-1 text-2xl text-white/50 hover:text-white" aria-label="Close">
            ×
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

function NameForm({ initial, submitLabel, onSave }: { initial: string; submitLabel: string; onSave: (v: string) => void }) {
  const [value, setValue] = useState(initial);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (value.trim()) onSave(value);
      }}
      className="flex w-full flex-col gap-3"
    >
      <input
        id="nickname"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        maxLength={24}
        autoFocus
        autoComplete="nickname"
        placeholder="Your name"
        aria-label="Your name"
        className={`${inputClass} text-center`}
      />
      <button type="submit" disabled={!value.trim()} className={primaryButton}>
        {submitLabel}
      </button>
    </form>
  );
}

/** First visit: just ask for a name. */
function Welcome({ onSave }: { onSave: (v: string) => void }) {
  return (
    <main className="mx-auto flex min-h-screen max-w-sm flex-col items-center justify-center gap-6 p-6 text-center">
      <div className="text-6xl">🎉</div>
      <div>
        <h1 className="text-3xl font-bold">Party Queue</h1>
        <p className="mt-2 text-white/60">What should we call you?</p>
      </div>
      <NameForm initial="" submitLabel="Join the party" onSave={onSave} />
    </main>
  );
}

function HostLogin({ pinSet, onToken }: { pinSet: boolean; onToken: (token: string) => void }) {
  const [pin, setPin] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (!pinSet) {
    return <p className="text-sm text-white/70">No host PIN yet — set one from ⚙️ on the TV first.</p>;
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (pin.length !== 4 || busy) return;
    setBusy(true);
    const { ok, data } = await postJson("/api/host/login", { pin });
    setBusy(false);
    if (ok) return onToken(data.token);
    setErr(data.error ?? "Couldn't log in");
    setPin("");
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-3">
      <PinInput value={pin} onChange={setPin} autoFocus size="lg" />
      {err && <p className="text-center text-sm text-red-300">{err}</p>}
      <button type="submit" disabled={pin.length !== 4 || busy} className={primaryButton}>
        {busy ? "Checking…" : "Unlock"}
      </button>
    </form>
  );
}

function NowPlaying({
  state,
  isHost,
  canVote,
  onVote,
  onPause,
  onSkip,
}: {
  state: PartyState;
  isHost: boolean;
  canVote: boolean;
  onVote: () => void;
  onPause: () => void;
  onSkip: () => void;
}) {
  const current = state.current;
  if (!current) {
    return (
      <div className="flex aspect-video flex-col items-center justify-center gap-2 rounded-3xl bg-white/5 text-white/50">
        <span className="text-4xl">🎵</span>
        <p className="text-sm">Nothing playing — add the first song!</p>
      </div>
    );
  }

  const meta = [
    current.fromBackup ? "🎶 Backup playlist" : current.mine ? "You" : current.addedBy,
    current.duration !== null && formatDuration(current.duration),
  ].filter(Boolean);
  const pct = Math.min(100, (state.skipVotes / state.skipThreshold) * 100);
  const secondary = "flex-1 rounded-2xl bg-white/10 py-3.5 font-semibold transition hover:bg-white/15";

  return (
    <section className="flex flex-col gap-3">
      <div className="relative aspect-video overflow-hidden rounded-3xl bg-black shadow-xl shadow-black/40">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={`https://i.ytimg.com/vi/${current.videoId}/hqdefault.jpg`} alt="" className="absolute inset-0 h-full w-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/30 to-transparent" />
        <span className="absolute left-3 top-3 rounded-full bg-black/60 px-2.5 py-1 text-xs font-semibold backdrop-blur">
          {state.paused ? "❚❚ Paused" : "▶ Now playing"}
        </span>
        <div className="absolute inset-x-0 bottom-0 p-4">
          <p className="line-clamp-2 text-lg font-bold leading-snug">{current.title}</p>
          {meta.length > 0 && <p className="text-sm text-white/70">{meta.join(" · ")}</p>}
        </div>
      </div>

      {isHost ? (
        <div className="flex gap-2">
          <button onClick={onPause} className={secondary}>
            {state.paused ? "▶ Play" : "❚❚ Pause"}
          </button>
          <button onClick={onSkip} className={secondary}>
            ⏭ Skip
          </button>
        </div>
      ) : current.mine ? (
        <button onClick={onSkip} disabled={!canVote} className={secondary}>
          ⏭ Skip my song
        </button>
      ) : (
        // One button that doubles as the vote meter: it fills up as votes come in.
        <button
          onClick={onVote}
          disabled={!canVote || state.hasVoted}
          className="relative overflow-hidden rounded-2xl bg-white/10 py-3.5 font-semibold transition enabled:hover:bg-white/15"
        >
          <span className="absolute inset-y-0 left-0 bg-pink-500/40 transition-all duration-500" style={{ width: `${pct}%` }} />
          <span className="relative flex items-center justify-between px-5">
            <span className={state.hasVoted ? "text-white/70" : ""}>{state.hasVoted ? "✓ You voted to skip" : "👎 Vote to skip"}</span>
            <span className="text-sm text-white/60">
              {state.skipVotes}/{state.skipThreshold}
            </span>
          </span>
        </button>
      )}
    </section>
  );
}

export default function GuestPage() {
  const guestId = useGuestId();
  const [nickname, setNickname] = useNickname();
  const [hostToken, setHostToken] = useHostToken();
  const [sheet, setSheet] = useState<"name" | "host" | null>(null);
  const { state, setState, refresh, offline } = usePartyState({ guestId, hostToken });
  const isHost = !!state?.isHost;

  // No PIN on the server (removed, or the server restarted) means the token is meaningless.
  useEffect(() => {
    if (state && hostToken && !state.hostPinSet) setHostToken(null);
  }, [state, hostToken, setHostToken]);

  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<{ text: string; ok: boolean } | null>(null);

  const flash = (text: string, ok: boolean) => {
    setToast({ text, ok });
    setTimeout(() => setToast((t) => (t?.text === text ? null : t)), 3000);
  };

  /** POST, adopt the returned state, and toast the outcome. */
  const act = async (path: string, body: unknown, success: string | ((data: any) => string)) => {
    const { ok, data } = await postJson(path, body, hostToken);
    if (data.state) setState(data.state);
    flash(ok ? (typeof success === "string" ? success : success(data)) : data.error ?? "That didn't work 😢", ok);
    return ok;
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy || !url.trim()) return;
    setBusy(true);
    const ok = await act("/api/queue", { url, guestId, nickname }, (d) => `Added “${d.title}” 🎶`);
    setBusy(false);
    if (ok) setUrl("");
  };

  const current = state?.current;
  const vote = () => current && act("/api/skip", { guestId, itemId: current.id }, (d) => (d.skipped ? "Skipped ⏭" : "Vote counted 👎"));
  const skip = () =>
    current &&
    (isHost
      ? act("/api/next", { currentId: current.id, reason: "host" }, "Skipped ⏭")
      : act("/api/skip", { guestId, itemId: current.id }, "Skipped ⏭"));
  const pause = () => state && act("/api/host/playback", { paused: !state.paused }, state.paused ? "Playing ▶" : "Paused ❚❚");
  const remove = (item: QueueItem) => act("/api/remove", { guestId, itemId: item.id }, "Removed from the queue");
  const move = async (item: QueueItem, toIndex: number, reordered: QueueItem[]) => {
    // Show the new order straight away; the server's answer confirms (or corrects) it.
    setState((s) => (s ? { ...s, upcoming: reordered } : s));
    const { ok, data } = await postJson("/api/host/reorder", { itemId: item.id, toIndex }, hostToken);
    if (data.state) setState(data.state);
    if (!ok) flash(data.error ?? "Couldn't move that", false);
  };

  // Wait for localStorage before deciding whether to ask for a name.
  if (nickname === null) return <main className="min-h-screen" />;
  if (!nickname) return <Welcome onSave={setNickname} />;

  const upcoming = state?.upcoming ?? [];
  const mine = upcoming.filter((item) => item.mine);
  const positionOf = (item: QueueItem) => upcoming.indexOf(item) + 1;

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col gap-5 p-4 pb-24">
      <header className="flex items-center justify-between gap-3 pt-1">
        <h1 className="text-xl font-bold">🎉 Party Queue</h1>
        <div className="flex items-center gap-2">
          <button
            onClick={() => (isHost ? (setHostToken(null), flash("Left host mode", true)) : (refresh(), setSheet("host")))}
            className={`flex h-10 items-center justify-center rounded-full px-3 text-sm font-semibold transition ${
              isHost ? "bg-amber-400/20 text-amber-200 ring-1 ring-amber-400/40" : "w-10 bg-white/10 hover:bg-white/15"
            }`}
            aria-label={isHost ? "Leave host mode" : "Host controls"}
          >
            {isHost ? "👑 Host ✕" : "👑"}
          </button>
          <button
            onClick={() => setSheet("name")}
            className="flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br from-pink-500 to-fuchsia-700 font-bold uppercase shadow-lg shadow-pink-600/20"
            aria-label={`Change your name (${nickname})`}
          >
            {nickname.charAt(0)}
          </button>
        </div>
      </header>

      {offline && <p className="rounded-xl bg-red-500/20 px-4 py-2 text-center text-sm text-red-200">Reconnecting to the party… 📡</p>}

      <form onSubmit={submit} className="relative">
        <input
          type="url"
          inputMode="url"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="Paste a YouTube link…"
          aria-label="YouTube link"
          className={`${inputClass} pr-16`}
        />
        <button
          type="submit"
          disabled={busy || !url.trim()}
          className="absolute right-1.5 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-xl bg-pink-600 text-2xl font-light transition hover:bg-pink-500 disabled:opacity-40"
          aria-label="Add to queue"
        >
          {busy ? <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" /> : "+"}
        </button>
      </form>

      {state && (
        <NowPlaying state={state} isHost={isHost} canVote={!!guestId} onVote={vote} onPause={pause} onSkip={skip} />
      )}

      <section className="flex flex-col gap-2">
        <div className="flex items-baseline justify-between px-1">
          <h2 className="font-semibold">{isHost ? "Full queue" : "Your queue"}</h2>
          <span className="text-xs text-white/40">{upcoming.length} in line</span>
        </div>
        {isHost && upcoming.length > 0 ? (
          <SortableQueue items={upcoming} onMove={move} onRemove={remove} />
        ) : (
          <QueueList
            items={isHost ? upcoming : mine}
            positionOf={positionOf}
            emptyText={isHost ? "No guest picks queued." : "Nothing from you yet — paste a link above 🎵"}
            canRemove={(item) => item.mine}
            onRemove={remove}
          />
        )}
        {isHost && state && state.backupCount > 0 && (
          <p className="px-1 text-xs text-white/40">
            Then 🎶 backup playlist ({state.backupCount} song{state.backupCount === 1 ? "" : "s"}
            {state.backupNext ? ` · next: ${state.backupNext.title}` : ""})
          </p>
        )}
      </section>

      {sheet === "name" && (
        <Sheet title="Your name" onClose={() => setSheet(null)}>
          <NameForm
            initial={nickname}
            submitLabel="Save"
            onSave={(v) => {
              setNickname(v);
              setSheet(null);
            }}
          />
        </Sheet>
      )}

      {sheet === "host" && !isHost && (
        <Sheet title="👑 Host PIN" onClose={() => setSheet(null)}>
          <HostLogin
            pinSet={!!state?.hostPinSet}
            onToken={(token) => {
              setHostToken(token);
              setSheet(null);
              flash("You're the host 👑", true);
            }}
          />
        </Sheet>
      )}

      {toast && (
        <div className="pointer-events-none fixed inset-x-0 bottom-6 z-40 flex justify-center px-4">
          <div
            role="status"
            className={`max-w-sm animate-toast-in truncate rounded-full px-5 py-2.5 text-sm font-semibold shadow-xl ${
              toast.ok ? "bg-emerald-600" : "bg-red-600"
            }`}
          >
            {toast.text}
          </div>
        </div>
      )}
    </main>
  );
}

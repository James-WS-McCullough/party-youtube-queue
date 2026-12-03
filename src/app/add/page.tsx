"use client";

import { FormEvent, useState } from "react";
import type { QueueItem } from "@/lib/types";
import { formatDuration, thumbnailUrl } from "@/lib/youtube";
import QueueList from "../components/QueueList";
import SkipMeter from "../components/SkipMeter";
import { useGuestId } from "../components/useGuestId";
import { useNickname } from "../components/useNickname";
import { postJson, usePartyState } from "../components/usePartyState";

function NicknameForm({ initial, onSave, onCancel }: { initial: string; onSave: (v: string) => void; onCancel?: () => void }) {
  const [value, setValue] = useState(initial);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (value.trim()) onSave(value);
      }}
      className="flex flex-col gap-3 rounded-2xl bg-white/5 p-4"
    >
      <label htmlFor="nickname" className="font-semibold">
        👋 What should we call you?
      </label>
      <p className="-mt-2 text-sm text-white/60">Shown on the TV next to the songs you add.</p>
      <input
        id="nickname"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        maxLength={24}
        autoFocus
        autoComplete="nickname"
        placeholder="Your name"
        className="rounded-xl bg-white/10 px-4 py-3 text-base outline-none ring-pink-500 placeholder:text-white/40 focus:ring-2"
      />
      <div className="flex gap-2">
        {onCancel && (
          <button type="button" onClick={onCancel} className="flex-1 rounded-xl bg-white/10 py-3 font-semibold hover:bg-white/20">
            Cancel
          </button>
        )}
        <button
          type="submit"
          disabled={!value.trim()}
          className="flex-1 rounded-xl bg-pink-600 py-3 font-semibold hover:bg-pink-500 disabled:opacity-40"
        >
          Let&apos;s go 🎉
        </button>
      </div>
    </form>
  );
}

export default function GuestPage() {
  const guestId = useGuestId();
  const [nickname, setNickname] = useNickname();
  const [editingName, setEditingName] = useState(false);
  const { state, setState, offline } = usePartyState(guestId);
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<{ text: string; ok: boolean } | null>(null);

  const flash = (text: string, ok: boolean) => {
    setToast({ text, ok });
    setTimeout(() => setToast((t) => (t?.text === text ? null : t)), 3500);
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    const { ok, data } = await postJson("/api/queue", { url, guestId, nickname });
    setBusy(false);
    if (ok) {
      setUrl("");
      if (data.state) setState(data.state);
      flash(`Added “${data.title}” 🎶`, true);
    } else {
      flash(data.error ?? "Couldn't add that one 😢", false);
    }
  };

  const voteSkip = async () => {
    if (!guestId || !state?.current) return;
    const { ok, data } = await postJson("/api/skip", { guestId, itemId: state.current.id });
    if (data.state) setState(data.state);
    if (ok) flash(data.skipped ? "Skipped! ⏭️" : "Vote counted 👎", true);
    else flash(data.error ?? "Couldn't vote", false);
  };

  const remove = async (item: QueueItem) => {
    if (!guestId) return;
    const { ok, data } = await postJson("/api/remove", { guestId, itemId: item.id });
    if (data.state) setState(data.state);
    flash(ok ? "Removed from the queue 🗑️" : data.error ?? "Couldn't remove that", ok);
  };

  // Wait for localStorage before deciding whether to ask for a name.
  if (nickname === null) return <main className="min-h-screen" />;

  const current = state?.current;
  const needsName = !nickname || editingName;
  const maxMin = state ? Math.round(state.maxDurationSec / 60) : 0;

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col gap-6 p-4 pb-16">
      <header className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">🎉 Party Queue</h1>
        {nickname && !editingName && (
          <button onClick={() => setEditingName(true)} className="truncate text-sm text-white/60 hover:text-white">
            {nickname} ✏️
          </button>
        )}
      </header>

      {needsName ? (
        <NicknameForm
          initial={nickname}
          onSave={(v) => {
            setNickname(v);
            setEditingName(false);
          }}
          onCancel={nickname ? () => setEditingName(false) : undefined}
        />
      ) : (
        <form onSubmit={submit} className="flex flex-col gap-2">
          <label htmlFor="url" className="text-sm text-white/70">
            Add a YouTube video{maxMin > 0 && <span className="text-white/40"> · max {maxMin} min</span>}
          </label>
          <input
            id="url"
            type="url"
            inputMode="url"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="Paste a YouTube link…"
            className="rounded-xl bg-white/10 px-4 py-3 text-base outline-none ring-pink-500 placeholder:text-white/40 focus:ring-2"
          />
          <button
            type="submit"
            disabled={busy || !url.trim()}
            className="rounded-xl bg-pink-600 py-3 font-semibold hover:bg-pink-500 disabled:opacity-40"
          >
            {busy ? "Adding…" : "➕ Add to queue"}
          </button>
        </form>
      )}

      <section className="flex flex-col gap-3 rounded-2xl bg-white/5 p-4">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-white/50">Now playing</h2>
        {current && state ? (
          <>
            <div className="flex items-center gap-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={thumbnailUrl(current.videoId)} alt="" className="h-14 w-24 shrink-0 rounded object-cover" />
              <div className="min-w-0">
                <p className="line-clamp-3 font-medium">{current.title}</p>
                <p className="text-xs text-white/50">
                  {current.mine ? "added by you" : current.addedBy && `added by ${current.addedBy}`}
                  {current.duration !== null && ` · ${formatDuration(current.duration)}`}
                </p>
              </div>
            </div>
            {current.mine ? (
              <button
                onClick={voteSkip}
                disabled={!guestId}
                className="rounded-xl bg-white/10 py-4 text-lg font-semibold hover:bg-white/20 disabled:opacity-40"
              >
                ⏭️ Skip my video
              </button>
            ) : (
              <>
                <SkipMeter votes={state.skipVotes} threshold={state.skipThreshold} />
                <button
                  onClick={voteSkip}
                  disabled={!guestId || state.hasVoted}
                  className="rounded-xl bg-white/10 py-4 text-lg font-semibold hover:bg-white/20 disabled:opacity-40"
                >
                  {state.hasVoted ? "✅ You voted to skip" : "👎 Vote to skip"}
                </button>
              </>
            )}
          </>
        ) : (
          <p className="text-sm text-white/50">Nothing playing — add something! 🎵</p>
        )}
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-white/50">Up next</h2>
        <QueueList items={state?.upcoming ?? []} emptyText="Nothing queued yet." onRemove={remove} />
      </section>

      {offline && <p className="text-sm text-red-300">⚠️ Can&apos;t reach the party server — retrying…</p>}

      {toast && (
        <div
          role="status"
          className={`fixed inset-x-4 bottom-4 mx-auto max-w-md animate-toast-in rounded-xl px-4 py-3 text-center font-medium shadow-lg ${
            toast.ok ? "bg-emerald-600" : "bg-red-600"
          }`}
        >
          {toast.text}
        </div>
      )}
    </main>
  );
}

"use client";

import { FormEvent, useState } from "react";
import QueueList from "../components/QueueList";
import SkipMeter from "../components/SkipMeter";
import { useGuestId } from "../components/useGuestId";
import { postJson, usePartyState } from "../components/usePartyState";
import { thumbnailUrl } from "@/lib/youtube";

export default function GuestPage() {
  const guestId = useGuestId();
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
    const { ok, data } = await postJson("/api/queue", { url, guestId });
    setBusy(false);
    if (ok) {
      setUrl("");
      if (data.state) setState(data.state);
      flash(`Added “${data.item.title}” 🎶`, true);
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

  const current = state?.current;

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col gap-6 p-4 pb-16">
      <h1 className="text-2xl font-bold">🎉 Party Queue</h1>

      <form onSubmit={submit} className="flex flex-col gap-2">
        <label htmlFor="url" className="text-sm text-white/70">
          Add a YouTube video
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

      <section className="flex flex-col gap-3 rounded-2xl bg-white/5 p-4">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-white/50">Now playing</h2>
        {current ? (
          <>
            <div className="flex items-center gap-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={thumbnailUrl(current.videoId)} alt="" className="h-14 w-24 shrink-0 rounded object-cover" />
              <p className="line-clamp-3 font-medium">{current.title}</p>
            </div>
            <SkipMeter votes={state!.skipVotes} threshold={state!.skipThreshold} />
            <button
              onClick={voteSkip}
              disabled={!guestId || state!.hasVoted}
              className="rounded-xl bg-white/10 py-4 text-lg font-semibold hover:bg-white/20 disabled:opacity-40"
            >
              {state!.hasVoted ? "✅ You voted to skip" : "👎 Vote to skip"}
            </button>
          </>
        ) : (
          <p className="text-sm text-white/50">Nothing playing — add something! 🎵</p>
        )}
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-white/50">Up next</h2>
        <QueueList items={state?.upcoming ?? []} emptyText="Nothing queued yet." />
      </section>

      {offline && <p className="text-sm text-red-300">⚠️ Can&apos;t reach the party server — retrying…</p>}

      {toast && (
        <div
          role="status"
          className={`fixed inset-x-4 bottom-4 mx-auto max-w-md rounded-xl px-4 py-3 text-center font-medium shadow-lg ${
            toast.ok ? "bg-emerald-600" : "bg-red-600"
          }`}
        >
          {toast.text}
        </div>
      )}
    </main>
  );
}

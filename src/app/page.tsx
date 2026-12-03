"use client";

import { useState } from "react";
import QRCodeGenerator from "./components/QRCodeGenerator";
import QueueList from "./components/QueueList";
import SkipMeter from "./components/SkipMeter";
import YouTubePlayer from "./components/YouTubePlayer";
import { postJson, usePartyState } from "./components/usePartyState";

export default function HostPage() {
  const { state, setState, offline } = usePartyState();
  // Browsers block autoplay-with-sound until the page has been interacted with,
  // so the host taps once to kick things off.
  const [started, setStarted] = useState(false);

  const current = state?.current ?? null;

  const advance = async () => {
    if (!current) return;
    const { data } = await postJson("/api/next", { currentId: current.id });
    if (data.state) setState(data.state);
  };

  const changeThreshold = async (delta: number) => {
    if (!state) return;
    const { data } = await postJson("/api/settings", { skipThreshold: state.skipThreshold + delta });
    if (data.state) setState(data.state);
  };

  return (
    <main className="grid min-h-screen gap-6 p-6 lg:grid-cols-[1fr_320px]">
      <section className="flex flex-col gap-4">
        <h1 className="text-3xl font-bold">🎉 Party Queue</h1>
        <div className="relative aspect-video w-full overflow-hidden rounded-2xl bg-black">
          {!started ? (
            <button
              onClick={() => setStarted(true)}
              className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-2xl font-semibold hover:bg-white/5"
            >
              <span className="text-6xl">▶️</span>
              Tap to start the party
            </button>
          ) : current ? (
            <YouTubePlayer videoId={current.videoId} onFinished={advance} />
          ) : (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-white/60">
              <span className="text-6xl">📭</span>
              Queue&apos;s empty — scan the QR code to add something!
            </div>
          )}
        </div>
        {current && (
          <div className="flex flex-wrap items-center justify-between gap-4">
            <p className="text-xl font-semibold">{current.title}</p>
            <button onClick={advance} className="rounded-lg bg-white/10 px-4 py-2 text-sm hover:bg-white/20">
              ⏭️ Skip now
            </button>
          </div>
        )}
        {offline && <p className="text-sm text-red-300">⚠️ Can&apos;t reach the server — retrying…</p>}
      </section>

      <aside className="flex flex-col gap-6">
        <div className="rounded-2xl bg-white/5 p-4">
          <h2 className="mb-3 text-center font-semibold">📱 Scan to add songs &amp; vote to skip</h2>
          <QRCodeGenerator />
        </div>

        {state && (
          <div className="flex flex-col gap-3 rounded-2xl bg-white/5 p-4">
            <SkipMeter votes={current ? state.skipVotes : 0} threshold={state.skipThreshold} />
            <div className="flex items-center justify-between text-sm">
              <span className="text-white/60">Votes needed to skip</span>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => changeThreshold(-1)}
                  disabled={state.skipThreshold <= 1}
                  className="h-8 w-8 rounded bg-white/10 hover:bg-white/20 disabled:opacity-30"
                  aria-label="Fewer votes needed"
                >
                  −
                </button>
                <span className="w-6 text-center font-semibold">{state.skipThreshold}</span>
                <button
                  onClick={() => changeThreshold(1)}
                  className="h-8 w-8 rounded bg-white/10 hover:bg-white/20"
                  aria-label="More votes needed"
                >
                  +
                </button>
              </div>
            </div>
          </div>
        )}

        <div className="rounded-2xl bg-white/5 p-4">
          <h2 className="mb-3 font-semibold">Up next</h2>
          <QueueList items={state?.upcoming ?? []} emptyText="Nothing queued yet." />
        </div>
      </aside>
    </main>
  );
}

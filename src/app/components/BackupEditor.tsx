"use client";

import { useEffect, useState } from "react";
import type { PartyState } from "@/lib/types";
import { postJson } from "./usePartyState";

type Props = {
  hostToken: string | null;
  onClose: () => void;
  onSaved: (state: PartyState, summary: string) => void;
};

/** TV-side editor: paste a list of YouTube links to play whenever guest picks run out. */
export default function BackupEditor({ hostToken, onClose, onSaved }: Props) {
  const [text, setText] = useState("");
  const [shuffle, setShuffle] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/host/backup", { cache: "no-store", headers: hostToken ? { "x-host-token": hostToken } : {} })
      .then((r) => r.json())
      .then((data) => {
        if (data.entries) {
          setText(data.entries.map((e: { videoId: string; title: string }) => `https://youtu.be/${e.videoId}  ${e.title}`).join("\n"));
          setShuffle(!!data.shuffle);
        } else setErr(data.error ?? "Couldn't load the playlist");
      })
      .catch(() => setErr("Couldn't load the playlist"))
      .finally(() => setLoaded(true));
  }, [hostToken]);

  const save = async (urls: string) => {
    setBusy(true);
    setErr(null);
    const { ok, data } = await postJson("/api/host/backup", { urls, shuffle }, hostToken);
    setBusy(false);
    if (!ok) return setErr(data.error ?? "Couldn't save");
    const extras = [
      data.skipped > 0 && `${data.skipped} line${data.skipped === 1 ? "" : "s"} skipped`,
      data.truncated > 0 && `${data.truncated} over the 500 limit`,
    ].filter(Boolean);
    const summary = data.count === 0 ? "Backup playlist cleared" : `Loaded ${data.count} song${data.count === 1 ? "" : "s"}`;
    onSaved(data.state, extras.length ? `${summary} (${extras.join(", ")})` : summary);
  };

  // Count what will be kept, roughly, as you type.
  const linkCount = text.split(/\n|,/).filter((line) => /youtu\.?be/.test(line)).length;

  return (
    <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/70 p-6 backdrop-blur-sm" onClick={onClose}>
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-full w-full max-w-2xl animate-toast-in flex-col gap-4 rounded-3xl border border-white/10 bg-slate-900 p-6 shadow-2xl"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold">🎶 Backup playlist</h2>
            <p className="text-sm text-white/60">
              Plays whenever the guest queue is empty — guest picks always go first. Paste YouTube links, one per line.
            </p>
          </div>
          <button onClick={onClose} className="-mr-2 rounded-full px-3 py-1 text-2xl text-white/50 hover:text-white" aria-label="Close">
            ×
          </button>
        </div>

        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          disabled={!loaded}
          spellCheck={false}
          placeholder={"https://www.youtube.com/watch?v=…\nhttps://youtu.be/…"}
          aria-label="Backup playlist links"
          className="min-h-[16rem] flex-1 resize-none rounded-2xl bg-white/5 p-4 font-mono text-sm leading-relaxed outline-none ring-pink-500 placeholder:text-white/30 focus:ring-2"
        />

        {err && <p className="text-sm text-red-300">{err}</p>}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <label className="flex cursor-pointer items-center gap-2 text-sm text-white/80">
            <input type="checkbox" checked={shuffle} onChange={(e) => setShuffle(e.target.checked)} className="h-4 w-4 accent-pink-500" />
            🔀 Shuffle
          </label>
          <div className="flex items-center gap-2">
            <span className="mr-2 text-sm text-white/40">~{linkCount} link{linkCount === 1 ? "" : "s"}</span>
            <button
              onClick={() => save("")}
              disabled={busy || !loaded}
              className="rounded-xl bg-white/10 px-4 py-2.5 text-sm font-semibold hover:bg-red-500/40 disabled:opacity-40"
            >
              Clear
            </button>
            <button
              onClick={() => save(text)}
              disabled={busy || !loaded}
              className="rounded-xl bg-pink-600 px-5 py-2.5 text-sm font-semibold hover:bg-pink-500 disabled:opacity-40"
            >
              {busy ? "Loading titles…" : "Save playlist"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

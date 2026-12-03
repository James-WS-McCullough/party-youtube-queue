"use client";

import { forwardRef, useEffect, useImperativeHandle, useRef } from "react";
import { sleep } from "./util";

/* Minimal typings for the bits of the YouTube IFrame API we use. */
type YTPlayer = {
  loadVideoById(id: string): void;
  destroy(): void;
  getCurrentTime(): number;
  getDuration(): number;
  getVolume(): number;
  setVolume(v: number): void;
  getPlayerState(): number;
  playVideo(): void;
  pauseVideo(): void;
};
type YTNamespace = {
  Player: new (el: HTMLElement, opts: Record<string, unknown>) => YTPlayer;
  PlayerState: { ENDED: number; PLAYING: number };
};

declare global {
  interface Window {
    YT?: YTNamespace;
    onYouTubeIframeAPIReady?: () => void;
  }
}

let apiPromise: Promise<YTNamespace> | null = null;
function loadYouTubeApi(): Promise<YTNamespace> {
  if (apiPromise) return apiPromise;
  apiPromise = new Promise((resolve) => {
    if (window.YT?.Player) return resolve(window.YT);
    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      prev?.();
      resolve(window.YT!);
    };
    const script = document.createElement("script");
    script.src = "https://www.youtube.com/iframe_api";
    document.head.appendChild(script);
  });
  return apiPromise;
}

export type PlayerHandle = {
  /** Playback position, or null if the player isn't ready. */
  progress(): { current: number; duration: number } | null;
  volume(): number;
  /** Ramp the volume to `to` (0–100) over `ms`. */
  fadeVolume(to: number, ms: number): Promise<void>;
  togglePlay(): void;
};

type Props = {
  videoId: string;
  /** Fired when the video finishes. */
  onEnded: () => void;
  /** Fired when a video can't be played (removed, embedding disabled…). */
  onError: () => void;
  /** Fired once per video when it starts playing, with its real duration. */
  onPlaying?: (duration: number) => void;
};

const YouTubePlayer = forwardRef<PlayerHandle, Props>(function YouTubePlayer(
  { videoId, onEnded, onError, onPlaying },
  ref,
) {
  const hostRef = useRef<HTMLDivElement>(null);
  const playerRef = useRef<YTPlayer | null>(null);
  const readyRef = useRef(false);
  const loadedIdRef = useRef(videoId);
  const wantedIdRef = useRef(videoId);
  const reportedIdRef = useRef<string | null>(null);
  const fadeTokenRef = useRef(0);
  const callbacks = useRef({ onEnded, onError, onPlaying });
  callbacks.current = { onEnded, onError, onPlaying };
  wantedIdRef.current = videoId;

  useImperativeHandle(ref, () => ({
    progress() {
      const p = playerRef.current;
      if (!readyRef.current || !p) return null;
      return { current: p.getCurrentTime() || 0, duration: p.getDuration() || 0 };
    },
    volume() {
      return readyRef.current && playerRef.current ? playerRef.current.getVolume() : 100;
    },
    async fadeVolume(to, ms) {
      const p = playerRef.current;
      if (!readyRef.current || !p) return;
      const token = ++fadeTokenRef.current;
      const from = p.getVolume();
      const steps = Math.max(1, Math.round(ms / 50));
      for (let i = 1; i <= steps; i++) {
        await sleep(ms / steps);
        if (token !== fadeTokenRef.current || playerRef.current !== p) return;
        p.setVolume(Math.round(from + ((to - from) * i) / steps));
      }
    },
    togglePlay() {
      const p = playerRef.current;
      if (!readyRef.current || !p || !window.YT) return;
      if (p.getPlayerState() === window.YT.PlayerState.PLAYING) p.pauseVideo();
      else p.playVideo();
    },
  }));

  // Create the player once.
  useEffect(() => {
    let cancelled = false;
    const host = hostRef.current!;
    // The API replaces the element it's given, so hand it a child React doesn't own.
    const mount = document.createElement("div");
    host.appendChild(mount);

    loadYouTubeApi().then((YT) => {
      if (cancelled) return;
      playerRef.current = new YT.Player(mount, {
        width: "100%",
        height: "100%",
        videoId: loadedIdRef.current,
        playerVars: { autoplay: 1, playsinline: 1, rel: 0, controls: 0, disablekb: 1, iv_load_policy: 3 },
        events: {
          onReady: () => {
            readyRef.current = true;
            if (wantedIdRef.current !== loadedIdRef.current) {
              loadedIdRef.current = wantedIdRef.current;
              playerRef.current?.loadVideoById(wantedIdRef.current);
            }
          },
          onStateChange: (e: { data: number }) => {
            if (e.data === YT.PlayerState.ENDED) callbacks.current.onEnded();
            if (e.data === YT.PlayerState.PLAYING && reportedIdRef.current !== loadedIdRef.current) {
              reportedIdRef.current = loadedIdRef.current;
              callbacks.current.onPlaying?.(playerRef.current?.getDuration() ?? 0);
            }
          },
          onError: () => callbacks.current.onError(),
        },
      });
    });

    return () => {
      cancelled = true;
      playerRef.current?.destroy();
      playerRef.current = null;
      readyRef.current = false;
      host.innerHTML = "";
    };
  }, []);

  // Swap videos in place when the queue moves on.
  useEffect(() => {
    if (!readyRef.current || loadedIdRef.current === videoId) return;
    loadedIdRef.current = videoId;
    playerRef.current?.loadVideoById(videoId);
  }, [videoId]);

  return <div ref={hostRef} className="h-full w-full [&>*]:h-full [&>*]:w-full" />;
});

export default YouTubePlayer;

"use client";

import { useEffect, useRef } from "react";

/* Minimal typings for the bits of the YouTube IFrame API we use. */
type YTPlayer = { loadVideoById(id: string): void; destroy(): void };
type YTNamespace = {
  Player: new (el: HTMLElement, opts: Record<string, unknown>) => YTPlayer;
  PlayerState: { ENDED: number };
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

type Props = {
  videoId: string;
  /** Fired when the video finishes, or can't be played (removed, embed-blocked…). */
  onFinished: () => void;
};

export default function YouTubePlayer({ videoId, onFinished }: Props) {
  const hostRef = useRef<HTMLDivElement>(null);
  const playerRef = useRef<YTPlayer | null>(null);
  const readyRef = useRef(false);
  const loadedIdRef = useRef(videoId);
  const wantedIdRef = useRef(videoId);
  const onFinishedRef = useRef(onFinished);
  onFinishedRef.current = onFinished;
  wantedIdRef.current = videoId;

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
        playerVars: { autoplay: 1, playsinline: 1, rel: 0 },
        events: {
          onReady: () => {
            readyRef.current = true;
            if (wantedIdRef.current !== loadedIdRef.current) {
              loadedIdRef.current = wantedIdRef.current;
              playerRef.current?.loadVideoById(wantedIdRef.current);
            }
          },
          onStateChange: (e: { data: number }) => {
            if (e.data === YT.PlayerState.ENDED) onFinishedRef.current();
          },
          onError: () => onFinishedRef.current(),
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
}

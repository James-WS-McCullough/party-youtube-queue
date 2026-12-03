"use client";

import { useCallback, useRef, useState } from "react";
import { thumbnailUrl } from "@/lib/youtube";

export type Toast = {
  id: number;
  icon: string;
  label: string;
  title: string;
  detail?: string;
  videoId?: string;
  leaving?: boolean;
};

type NewToast = Omit<Toast, "id" | "leaving"> & { ms?: number; key?: string };

const MAX_VISIBLE = 3;
const LEAVE_MS = 300;

export function useToasts() {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const nextId = useRef(1);

  const dismiss = useCallback((id: number) => {
    setToasts((all) => all.map((t) => (t.id === id ? { ...t, leaving: true } : t)));
    setTimeout(() => setToasts((all) => all.filter((t) => t.id !== id)), LEAVE_MS);
  }, []);

  const push = useCallback(
    ({ ms = 6000, ...toast }: NewToast) => {
      const id = nextId.current++;
      setToasts((all) => [...all, { ...toast, id }].slice(-MAX_VISIBLE));
      setTimeout(() => dismiss(id), ms);
    },
    [dismiss],
  );

  return { toasts, push };
}

/** Lower-third style banners stacked in the bottom-left corner. */
export function ToastStack({ toasts }: { toasts: Toast[] }) {
  return (
    <div className="pointer-events-none absolute bottom-6 left-6 z-30 flex w-[min(30rem,calc(100vw-3rem))] flex-col gap-3">
      {toasts.map((t) => (
        <div
          key={t.id}
          className={`flex animate-toast-in items-center gap-4 overflow-hidden rounded-2xl border border-white/10 bg-black/70 p-3 pr-5 shadow-2xl backdrop-blur-md transition-all duration-300 ${
            t.leaving ? "translate-y-4 opacity-0" : ""
          }`}
        >
          {t.videoId ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={thumbnailUrl(t.videoId)} alt="" className="h-16 w-28 shrink-0 rounded-lg object-cover" />
          ) : (
            <span className="flex h-16 w-16 shrink-0 items-center justify-center text-4xl">{t.icon}</span>
          )}
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-widest text-pink-300">
              {t.videoId && `${t.icon} `}
              {t.label}
            </p>
            <p className="line-clamp-2 text-lg font-semibold leading-snug">{t.title}</p>
            {t.detail && <p className="truncate text-sm text-white/60">{t.detail}</p>}
          </div>
        </div>
      ))}
    </div>
  );
}

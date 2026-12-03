"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { PartyState } from "@/lib/types";

type Options = {
  guestId?: string | null;
  hostToken?: string | null;
  intervalMs?: number;
};

const authHeaders = (hostToken?: string | null): Record<string, string> =>
  hostToken ? { "x-host-token": hostToken } : {};

export function usePartyState({ guestId, hostToken, intervalMs = 2000 }: Options = {}) {
  const [state, setState] = useState<PartyState | null>(null);
  const [offline, setOffline] = useState(false);
  const tokenRef = useRef(hostToken);
  tokenRef.current = hostToken;

  const refresh = useCallback(async () => {
    try {
      const qs = guestId ? `?guestId=${encodeURIComponent(guestId)}` : "";
      const res = await fetch(`/api/queue${qs}`, { cache: "no-store", headers: authHeaders(hostToken) });
      if (!res.ok) throw new Error(String(res.status));
      const next = await res.json();
      // Drop answers to requests made with a token we've since replaced.
      if (tokenRef.current !== hostToken) return;
      setState(next);
      setOffline(false);
    } catch {
      setOffline(true);
    }
  }, [guestId, hostToken]);

  useEffect(() => {
    refresh();
    const timer = setInterval(refresh, intervalMs);
    return () => clearInterval(timer);
  }, [refresh, intervalMs]);

  return { state, setState, refresh, offline };
}

export async function postJson<T = any>(
  url: string,
  body: unknown,
  hostToken?: string | null,
): Promise<{ ok: boolean; status: number; data: T }> {
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...authHeaders(hostToken) },
      body: JSON.stringify(body),
    });
    const data = await res.json().catch(() => ({}));
    return { ok: res.ok, status: res.status, data };
  } catch {
    return { ok: false, status: 0, data: { error: "Can't reach the party server 📡" } as T };
  }
}

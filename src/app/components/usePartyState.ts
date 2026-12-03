"use client";

import { useCallback, useEffect, useState } from "react";
import type { PartyState } from "@/lib/types";

const POLL_MS = 2000;

export function usePartyState(guestId?: string | null) {
  const [state, setState] = useState<PartyState | null>(null);
  const [offline, setOffline] = useState(false);

  const refresh = useCallback(async () => {
    try {
      const qs = guestId ? `?guestId=${encodeURIComponent(guestId)}` : "";
      const res = await fetch(`/api/queue${qs}`, { cache: "no-store" });
      if (!res.ok) throw new Error(String(res.status));
      setState(await res.json());
      setOffline(false);
    } catch {
      setOffline(true);
    }
  }, [guestId]);

  useEffect(() => {
    refresh();
    const timer = setInterval(refresh, POLL_MS);
    return () => clearInterval(timer);
  }, [refresh]);

  return { state, setState, refresh, offline };
}

export async function postJson<T = any>(url: string, body: unknown): Promise<{ ok: boolean; data: T }> {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  return { ok: res.ok, data };
}

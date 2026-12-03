"use client";

import { useCallback, useEffect, useState } from "react";

const KEY = "party-queue-host-token";

/** Host token remembered on this device after entering (or setting) the PIN. */
export function useHostToken() {
  const [token, setToken] = useState<string | null>(null);
  useEffect(() => {
    try {
      setToken(localStorage.getItem(KEY));
    } catch {}
  }, []);
  const save = useCallback((value: string | null) => {
    setToken(value);
    try {
      if (value) localStorage.setItem(KEY, value);
      else localStorage.removeItem(KEY);
    } catch {}
  }, []);
  return [token, save] as const;
}

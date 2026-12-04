"use client";

import { useCallback, useEffect, useState } from "react";

const KEY = "party-queue-nickname";

/** Nickname remembered on this device. `null` until loaded from storage. */
export function useNickname() {
  const [name, setName] = useState<string | null>(null);
  useEffect(() => {
    try {
      setName(localStorage.getItem(KEY) ?? "");
    } catch {
      setName("");
    }
  }, []);
  const save = useCallback((value: string) => {
    const clean = value.replace(/\s+/g, " ").trim().slice(0, 24);
    setName(clean);
    try {
      localStorage.setItem(KEY, clean);
    } catch {}
  }, []);
  return [name, save] as const;
}

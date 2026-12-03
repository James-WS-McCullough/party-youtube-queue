"use client";

import { useEffect, useState } from "react";

const KEY = "party-queue-guest-id";

// crypto.randomUUID only exists in secure contexts, and guests will usually be
// hitting the host over plain http on the LAN — so roll our own.
function makeId() {
  const chars = "abcdefghijklmnopqrstuvwxyz0123456789";
  let id = "";
  const bytes = new Uint8Array(20);
  if (typeof crypto !== "undefined" && crypto.getRandomValues) crypto.getRandomValues(bytes);
  else for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
  bytes.forEach((b) => (id += chars[b % chars.length]));
  return id;
}

/** A stable per-device id so each guest only gets one skip vote per video. */
export function useGuestId() {
  const [id, setId] = useState<string | null>(null);
  useEffect(() => {
    let stored: string | null = null;
    try {
      stored = localStorage.getItem(KEY);
      if (!stored) {
        stored = makeId();
        localStorage.setItem(KEY, stored);
      }
    } catch {
      stored = makeId();
    }
    setId(stored);
  }, []);
  return id;
}

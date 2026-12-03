import type { AdvanceReason, LastAdvance, PartyState, QueueItem } from "./types";

/**
 * In-memory party state. Lives as long as the server process, which is what we
 * want for a party running off one machine. Stashed on globalThis so dev-mode
 * hot reloads don't wipe the queue.
 */

/** What we keep server-side. `ownerId` never leaves the server. */
type StoredItem = Omit<QueueItem, "mine"> & { ownerId: string | null };

type Store = {
  current: StoredItem | null;
  upcoming: StoredItem[];
  skipVotes: Set<string>;
  skipThreshold: number;
  maxDurationSec: number;
  lastAdvance: LastAdvance | null;
  nextId: number;
};

export const DEFAULT_SKIP_THRESHOLD = 3;
export const MAX_SKIP_THRESHOLD = 50;
export const DEFAULT_MAX_DURATION_SEC = 15 * 60;
export const MAX_QUEUE_LENGTH = 200;

const g = globalThis as unknown as { __partyStore?: Store };
const store: Store = (g.__partyStore ??= {
  current: null,
  upcoming: [],
  skipVotes: new Set(),
  skipThreshold: DEFAULT_SKIP_THRESHOLD,
  maxDurationSec: DEFAULT_MAX_DURATION_SEC,
  lastAdvance: null,
  nextId: 1,
});
// Fill in fields added since an older store was created (dev hot reload).
store.maxDurationSec ??= DEFAULT_MAX_DURATION_SEC;
store.lastAdvance ??= null;

function toPublic(item: StoredItem, guestId: string | null): QueueItem {
  const { ownerId, ...rest } = item;
  return { ...rest, duration: rest.duration ?? null, addedBy: rest.addedBy ?? null, mine: !!guestId && ownerId === guestId };
}

export function getState(guestId?: string | null): PartyState {
  const gid = guestId ?? null;
  return {
    current: store.current && toPublic(store.current, gid),
    upcoming: store.upcoming.map((item) => toPublic(item, gid)),
    skipVotes: store.skipVotes.size,
    skipThreshold: store.skipThreshold,
    maxDurationSec: store.maxDurationSec,
    lastAdvance: store.lastAdvance,
    hasVoted: !!gid && store.skipVotes.has(gid),
  };
}

const tooLong = (duration: number | null) =>
  store.maxDurationSec > 0 && duration !== null && duration > store.maxDurationSec;

export type NewVideo = {
  videoId: string;
  title: string;
  duration: number | null;
  ownerId: string | null;
  addedBy: string | null;
};

export type AddResult =
  | { ok: true; item: StoredItem }
  | { ok: false; reason: "duplicate" | "full" | "too-long" };

export function addVideo(video: NewVideo): AddResult {
  const all = store.current ? [store.current, ...store.upcoming] : store.upcoming;
  if (all.some((item) => item.videoId === video.videoId)) return { ok: false, reason: "duplicate" };
  if (store.upcoming.length >= MAX_QUEUE_LENGTH) return { ok: false, reason: "full" };
  if (tooLong(video.duration)) return { ok: false, reason: "too-long" };

  const item: StoredItem = { ...video, id: String(store.nextId++), addedAt: Date.now() };
  if (store.current) store.upcoming.push(item);
  else store.current = item;
  return { ok: true, item };
}

/** Guests can pull their own not-yet-playing videos out of the queue. */
export function removeVideo(itemId: string, guestId: string): "removed" | "not-found" | "not-yours" {
  const index = store.upcoming.findIndex((item) => item.id === itemId);
  if (index === -1) return "not-found";
  if (store.upcoming[index].ownerId !== guestId) return "not-yours";
  store.upcoming.splice(index, 1);
  return "removed";
}

/**
 * Move on to the next video. If `expectedId` is given we only advance when it
 * still matches what's playing, so a late "video ended" from the player can't
 * accidentally skip the song that replaced it.
 */
export function advance(expectedId: string | undefined, reason: AdvanceReason): boolean {
  if (expectedId !== undefined && store.current?.id !== expectedId) return false;
  const fromId = store.current?.id ?? null;
  store.current = store.upcoming.shift() ?? null;
  store.skipVotes.clear();
  store.lastAdvance = { fromId, toId: store.current?.id ?? null, reason, at: Date.now() };
  return true;
}

export type VoteResult =
  | { ok: true; skipped: boolean }
  | { ok: false; reason: "nothing-playing" | "already-voted" };

export function voteSkip(guestId: string, itemId?: string): VoteResult {
  // Vote is tied to a specific video — a stale tap from a guest whose screen
  // hasn't refreshed yet shouldn't count against the next song.
  if (!store.current || (itemId !== undefined && store.current.id !== itemId)) {
    return { ok: false, reason: "nothing-playing" };
  }
  // Whoever added it can always bail on their own pick.
  if (store.current.ownerId === guestId) {
    advance(undefined, "owner");
    return { ok: true, skipped: true };
  }
  if (store.skipVotes.has(guestId)) return { ok: false, reason: "already-voted" };

  store.skipVotes.add(guestId);
  if (store.skipVotes.size >= store.skipThreshold) {
    advance(undefined, "vote");
    return { ok: true, skipped: true };
  }
  return { ok: true, skipped: false };
}

export type SettingsUpdate = { skipThreshold?: number; maxDurationSec?: number };

/** Returns how many queued videos were dropped for exceeding a new length limit. */
export function updateSettings(update: SettingsUpdate): { pruned: number } {
  let pruned = 0;

  if (update.maxDurationSec !== undefined) {
    store.maxDurationSec = Math.max(0, Math.round(update.maxDurationSec));
    const before = store.upcoming.length;
    store.upcoming = store.upcoming.filter((item) => !tooLong(item.duration));
    pruned = before - store.upcoming.length;
  }

  if (update.skipThreshold !== undefined) {
    store.skipThreshold = Math.min(MAX_SKIP_THRESHOLD, Math.max(1, Math.round(update.skipThreshold)));
    // Lowering the bar below the votes already cast skips straight away.
    if (store.current && store.skipVotes.size >= store.skipThreshold) advance(undefined, "vote");
  }

  return { pruned };
}

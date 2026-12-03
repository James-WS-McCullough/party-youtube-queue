import type { PartyState, QueueItem } from "./types";

/**
 * In-memory party state. Lives as long as the server process, which is what we
 * want for a party running off one machine. Stashed on globalThis so dev-mode
 * hot reloads don't wipe the queue.
 */
type Store = {
  current: QueueItem | null;
  upcoming: QueueItem[];
  skipVotes: Set<string>;
  skipThreshold: number;
  nextId: number;
};

export const DEFAULT_SKIP_THRESHOLD = 3;
export const MAX_SKIP_THRESHOLD = 50;
export const MAX_QUEUE_LENGTH = 200;

const g = globalThis as unknown as { __partyStore?: Store };
const store: Store = (g.__partyStore ??= {
  current: null,
  upcoming: [],
  skipVotes: new Set(),
  skipThreshold: DEFAULT_SKIP_THRESHOLD,
  nextId: 1,
});

export function getState(guestId?: string | null): PartyState {
  return {
    current: store.current,
    upcoming: store.upcoming,
    skipVotes: store.skipVotes.size,
    skipThreshold: store.skipThreshold,
    hasVoted: !!guestId && store.skipVotes.has(guestId),
  };
}

export type AddResult =
  | { ok: true; item: QueueItem }
  | { ok: false; reason: "duplicate" | "full" };

export function addVideo(videoId: string, title: string): AddResult {
  const all = store.current ? [store.current, ...store.upcoming] : store.upcoming;
  if (all.some((item) => item.videoId === videoId)) return { ok: false, reason: "duplicate" };
  if (store.upcoming.length >= MAX_QUEUE_LENGTH) return { ok: false, reason: "full" };

  const item: QueueItem = { id: String(store.nextId++), videoId, title, addedAt: Date.now() };
  if (store.current) store.upcoming.push(item);
  else store.current = item;
  return { ok: true, item };
}

/**
 * Move on to the next video. If `expectedId` is given we only advance when it
 * still matches what's playing, so a late "video ended" from the player can't
 * accidentally skip the song that replaced it.
 */
export function advance(expectedId?: string): boolean {
  if (expectedId !== undefined && store.current?.id !== expectedId) return false;
  store.current = store.upcoming.shift() ?? null;
  store.skipVotes.clear();
  return true;
}

export type VoteResult = { ok: true; skipped: boolean } | { ok: false; reason: "nothing-playing" | "already-voted" };

export function voteSkip(guestId: string, itemId?: string): VoteResult {
  // Vote is tied to a specific video — a stale tap from a guest whose screen
  // hasn't refreshed yet shouldn't count against the next song.
  if (!store.current || (itemId !== undefined && store.current.id !== itemId)) {
    return { ok: false, reason: "nothing-playing" };
  }
  if (store.skipVotes.has(guestId)) return { ok: false, reason: "already-voted" };

  store.skipVotes.add(guestId);
  if (store.skipVotes.size >= store.skipThreshold) {
    advance();
    return { ok: true, skipped: true };
  }
  return { ok: true, skipped: false };
}

export function setSkipThreshold(value: number): number {
  store.skipThreshold = Math.min(MAX_SKIP_THRESHOLD, Math.max(1, Math.round(value)));
  // Lowering the bar below the votes already cast skips straight away.
  if (store.current && store.skipVotes.size >= store.skipThreshold) advance();
  return store.skipThreshold;
}

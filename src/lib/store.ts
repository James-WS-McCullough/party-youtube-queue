import { randomBytes } from "node:crypto";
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
  paused: boolean;
  hostPin: string | null;
  /** Tokens handed out to devices that entered the PIN. */
  hostTokens: Set<string>;
  pinFailures: number;
  pinLockedUntil: number;
  /** Host's fallback playlist; plays (looping) whenever guest picks run out. */
  backup: BackupEntry[];
  backupShuffle: boolean;
  /** Play order (indexes into `backup`) for the current lap, and where we are in it. */
  backupOrder: number[];
  backupPos: number;
};

export type BackupEntry = { videoId: string; title: string };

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
  paused: false,
  hostPin: null,
  hostTokens: new Set(),
  pinFailures: 0,
  pinLockedUntil: 0,
  backup: [],
  backupShuffle: false,
  backupOrder: [],
  backupPos: 0,
});
// Fill in fields added since an older store was created (dev hot reload).
store.maxDurationSec ??= DEFAULT_MAX_DURATION_SEC;
store.lastAdvance ??= null;
store.paused ??= false;
store.hostPin ??= null;
store.hostTokens ??= new Set();
store.pinFailures ??= 0;
store.pinLockedUntil ??= 0;
store.backup ??= [];
store.backupShuffle ??= false;
store.backupOrder ??= [];
store.backupPos ??= 0;

function toPublic(item: StoredItem, guestId: string | null): QueueItem {
  const { ownerId, ...rest } = item;
  return {
    ...rest,
    duration: rest.duration ?? null,
    addedBy: rest.addedBy ?? null,
    fromBackup: !!rest.fromBackup,
    mine: !!guestId && ownerId === guestId,
  };
}

export function getState(guestId?: string | null, isHost = false): PartyState {
  const gid = guestId ?? null;
  return {
    current: store.current && toPublic(store.current, gid),
    upcoming: store.upcoming.map((item) => toPublic(item, gid)),
    skipVotes: store.skipVotes.size,
    skipThreshold: store.skipThreshold,
    maxDurationSec: store.maxDurationSec,
    lastAdvance: store.lastAdvance,
    hasVoted: !!gid && store.skipVotes.has(gid),
    backupNext: peekBackupItem(),
    backupCount: store.backup.length,
    paused: store.paused,
    hostPinSet: store.hostPin !== null,
    isHost,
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

  const item: StoredItem = { ...video, id: String(store.nextId++), addedAt: Date.now(), fromBackup: false };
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

/** Host moves a queued video to a new position (0-based, clamped). */
export function moveVideo(itemId: string, toIndex: number): boolean {
  const from = store.upcoming.findIndex((item) => item.id === itemId);
  if (from === -1) return false;
  const [item] = store.upcoming.splice(from, 1);
  const to = Math.min(store.upcoming.length, Math.max(0, Math.round(toIndex)));
  store.upcoming.splice(to, 0, item);
  return true;
}

/** Host removes any queued (not yet playing) video. */
export function removeAnyVideo(itemId: string): boolean {
  const index = store.upcoming.findIndex((item) => item.id === itemId);
  if (index === -1) return false;
  store.upcoming.splice(index, 1);
  return true;
}

/**
 * Move on to the next video. If `expectedId` is given we only advance when it
 * still matches what's playing, so a late "video ended" from the player can't
 * accidentally skip the song that replaced it.
 */
export function advance(expectedId: string | undefined, reason: AdvanceReason): boolean {
  if (expectedId !== undefined && store.current?.id !== expectedId) return false;
  const fromId = store.current?.id ?? null;
  // Guest picks always come first; the backup playlist fills the gaps.
  store.current = store.upcoming.shift() ?? takeBackupItem();
  store.skipVotes.clear();
  store.paused = false;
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

export function setPaused(paused: boolean) {
  store.paused = store.current ? paused : false;
}

// ---- Host PIN --------------------------------------------------------------

const MAX_PIN_FAILURES = 5;
const PIN_LOCKOUT_MS = 30_000;

export const isValidPin = (v: unknown): v is string => typeof v === "string" && /^\d{4}$/.test(v);
export const hostPinSet = () => store.hostPin !== null;
export const isHostToken = (token: string | null | undefined) => !!token && store.hostTokens.has(token);

function issueToken() {
  const token = randomBytes(24).toString("base64url");
  store.hostTokens.add(token);
  return token;
}

/**
 * Set, change (pin) or remove (null) the host PIN. Logs out every other host
 * device; returns a fresh token for the device that made the change.
 */
export function setHostPin(pin: string | null): string | null {
  store.hostPin = pin;
  store.hostTokens.clear();
  store.pinFailures = 0;
  store.pinLockedUntil = 0;
  return pin ? issueToken() : null;
}

export type LoginResult =
  | { ok: true; token: string }
  | { ok: false; reason: "no-pin" | "wrong" | "locked"; retryAfterSec?: number };

/** Check a PIN. After 5 wrong guesses in a row, everyone waits 30s (10k PINs ≈ 16h to brute-force). */
export function loginHost(pin: string): LoginResult {
  if (!store.hostPin) return { ok: false, reason: "no-pin" };
  const now = Date.now();
  if (now < store.pinLockedUntil) {
    return { ok: false, reason: "locked", retryAfterSec: Math.ceil((store.pinLockedUntil - now) / 1000) };
  }
  if (pin !== store.hostPin) {
    if (++store.pinFailures >= MAX_PIN_FAILURES) {
      store.pinFailures = 0;
      store.pinLockedUntil = now + PIN_LOCKOUT_MS;
      return { ok: false, reason: "locked", retryAfterSec: PIN_LOCKOUT_MS / 1000 };
    }
    return { ok: false, reason: "wrong" };
  }
  store.pinFailures = 0;
  return { ok: true, token: issueToken() };
}

// ---- Backup playlist -------------------------------------------------------

export const MAX_BACKUP_LENGTH = 500;

function shuffled(n: number): number[] {
  const order = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order;
}

/** Start a new lap through the playlist when the current one is used up. */
function ensureBackupLap() {
  const n = store.backup.length;
  if (n === 0 || (store.backupPos < store.backupOrder.length && store.backupOrder.length === n)) return;
  store.backupOrder = store.backupShuffle ? shuffled(n) : Array.from({ length: n }, (_, i) => i);
  // Don't play the same song twice in a row (new lap, reshuffle, or a freshly
  // loaded list that contains what's playing right now): rotate it to the end.
  if (n > 1 && store.backup[store.backupOrder[0]].videoId === store.current?.videoId) {
    store.backupOrder.push(store.backupOrder.shift()!);
  }
  store.backupPos = 0;
}

function backupItem(entry: BackupEntry, id: string): StoredItem {
  return { ...entry, id, duration: null, addedAt: Date.now(), addedBy: null, ownerId: null, fromBackup: true };
}

function peekBackupItem(): QueueItem | null {
  ensureBackupLap();
  const entry = store.backup[store.backupOrder[store.backupPos]];
  return entry ? toPublic(backupItem(entry, "backup-next"), null) : null;
}

function takeBackupItem(): StoredItem | null {
  ensureBackupLap();
  const entry = store.backup[store.backupOrder[store.backupPos]];
  if (!entry) return null;
  store.backupPos++;
  return backupItem(entry, String(store.nextId++));
}

export const getBackup = () => ({ entries: store.backup, shuffle: store.backupShuffle });

/** Replace the backup playlist. If nothing is playing, it starts right away. */
export function setBackup(entries: BackupEntry[], shuffle: boolean) {
  store.backup = entries.slice(0, MAX_BACKUP_LENGTH);
  store.backupShuffle = shuffle;
  store.backupOrder = [];
  store.backupPos = 0;
  if (!store.current && store.upcoming.length === 0 && store.backup.length > 0) advance(undefined, "host");
}

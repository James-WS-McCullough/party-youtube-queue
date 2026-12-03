export type QueueItem = {
  id: string;
  videoId: string;
  title: string;
  /** Length in seconds, when we could look it up. */
  duration: number | null;
  addedAt: number;
  /** Nickname of the guest who added it. */
  addedBy: string | null;
  /** True when the guest asking for state is the one who added it. */
  mine: boolean;
  /** Came from the host's backup playlist rather than a guest. */
  fromBackup: boolean;
};

export type AdvanceReason = "ended" | "vote" | "owner" | "host" | "too-long" | "error";

export type LastAdvance = {
  fromId: string | null;
  toId: string | null;
  reason: AdvanceReason;
  at: number;
};

export type PartyState = {
  current: QueueItem | null;
  upcoming: QueueItem[];
  skipVotes: number;
  skipThreshold: number;
  /** 0 means no limit. */
  maxDurationSec: number;
  /** Why the queue last moved on — lets the host show "skipped by vote" etc. */
  lastAdvance: LastAdvance | null;
  /** Whether the guest who asked has already voted to skip the current video. */
  hasVoted: boolean;
  /** What plays next from the backup playlist once guest picks run out. */
  backupNext: QueueItem | null;
  /** Songs in the backup playlist. */
  backupCount: number;
  /** Host paused playback (the TV follows this). */
  paused: boolean;
  /** Whether a host PIN protects the host controls. */
  hostPinSet: boolean;
  /** Whether the requester sent a valid host token. */
  isHost: boolean;
};

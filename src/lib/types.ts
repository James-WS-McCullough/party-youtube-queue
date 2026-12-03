export type QueueItem = {
  id: string;
  videoId: string;
  title: string;
  addedAt: number;
};

export type PartyState = {
  current: QueueItem | null;
  upcoming: QueueItem[];
  skipVotes: number;
  skipThreshold: number;
  /** Whether the guest who asked has already voted to skip the current video. */
  hasVoted: boolean;
};

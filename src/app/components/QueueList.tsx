import type { QueueItem } from "@/lib/types";
import { formatDuration, thumbnailUrl } from "@/lib/youtube";

type Props = {
  items: QueueItem[];
  emptyText: string;
  /** Position in the whole queue (1-based). */
  positionOf: (item: QueueItem) => number;
  /** Shows a remove button on items this returns true for. */
  canRemove?: (item: QueueItem) => boolean;
  onRemove?: (item: QueueItem) => void;
  /** Show who added each item (host view). */
  showAddedBy?: boolean;
};

export function TrashIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5" aria-hidden>
      <path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v6M14 11v6" />
    </svg>
  );
}

export default function QueueList({ items, emptyText, positionOf, canRemove, onRemove, showAddedBy }: Props) {
  if (items.length === 0) {
    return <p className="rounded-2xl bg-white/5 px-4 py-6 text-center text-sm text-white/50">{emptyText}</p>;
  }
  return (
    <ol className="divide-y divide-white/5 rounded-2xl bg-white/5 px-3">
      {items.map((item) => {
        const pos = positionOf(item);
        const meta = [
          showAddedBy && (item.mine ? "You" : item.addedBy),
          item.duration !== null && formatDuration(item.duration),
        ].filter(Boolean);
        return (
          <li key={item.id} className="flex items-center gap-3 py-2.5">
            <span className="w-7 shrink-0 text-center text-sm font-semibold text-white/40">#{pos}</span>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={thumbnailUrl(item.videoId)} alt="" className="h-11 w-[78px] shrink-0 rounded-lg object-cover" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">{item.title}</p>
              {pos === 1 && !showAddedBy ? (
                <p className="text-xs font-semibold text-emerald-300">🎉 Up next!</p>
              ) : (
                meta.length > 0 && <p className="truncate text-xs text-white/50">{meta.join(" · ")}</p>
              )}
            </div>
            {onRemove && canRemove?.(item) && (
              <button
                onClick={() => onRemove(item)}
                className="-mr-1 shrink-0 rounded-full p-2 text-white/40 transition hover:bg-white/10 hover:text-red-300"
                aria-label={`Remove ${item.title}`}
              >
                <TrashIcon />
              </button>
            )}
          </li>
        );
      })}
    </ol>
  );
}

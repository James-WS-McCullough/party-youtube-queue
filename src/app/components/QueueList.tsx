import type { QueueItem } from "@/lib/types";
import { formatDuration, thumbnailUrl } from "@/lib/youtube";

type Props = {
  items: QueueItem[];
  emptyText: string;
  /** When given, the guest's own items (or every item, with `canRemoveAll`) get a remove button. */
  onRemove?: (item: QueueItem) => void;
  canRemoveAll?: boolean;
  /** Position in the whole queue (1-based); defaults to the index in `items`. */
  positionOf?: (item: QueueItem) => number;
};

export default function QueueList({ items, emptyText, onRemove, canRemoveAll, positionOf }: Props) {
  if (items.length === 0) return <p className="text-sm text-white/50">{emptyText}</p>;
  return (
    <ol className="flex flex-col gap-2">
      {items.map((item, i) => (
        <li
          key={item.id}
          className={`flex items-center gap-3 rounded-lg p-2 ${item.mine ? "bg-pink-500/10 ring-1 ring-pink-500/30" : "bg-white/5"}`}
        >
          <span className="w-7 shrink-0 text-right text-sm text-white/40">
            {positionOf ? `#${positionOf(item)}` : i + 1}
          </span>
          <div className="relative shrink-0">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={thumbnailUrl(item.videoId)} alt="" className="h-10 w-[72px] rounded object-cover" />
            {item.duration !== null && (
              <span className="absolute bottom-0.5 right-0.5 rounded bg-black/80 px-1 text-[10px] leading-tight">
                {formatDuration(item.duration)}
              </span>
            )}
          </div>
          <div className="min-w-0 flex-1">
            <p className="line-clamp-2 text-sm">{item.title}</p>
            {positionOf && positionOf(item) === 1 ? (
              <p className="text-xs font-semibold text-emerald-300">🎉 Up next!</p>
            ) : (
              (item.addedBy || item.mine) && (
                <p className="truncate text-xs text-white/50">{item.mine ? "added by you" : `added by ${item.addedBy}`}</p>
              )
            )}
          </div>
          {onRemove && (item.mine || canRemoveAll) && (
            <button
              onClick={() => onRemove(item)}
              className="shrink-0 rounded-lg px-2 py-1 text-lg hover:bg-white/10"
              aria-label={`Remove ${item.title}`}
              title="Remove from queue"
            >
              🗑️
            </button>
          )}
        </li>
      ))}
    </ol>
  );
}

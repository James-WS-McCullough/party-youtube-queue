import type { QueueItem } from "@/lib/types";
import { thumbnailUrl } from "@/lib/youtube";

export default function QueueList({ items, emptyText }: { items: QueueItem[]; emptyText: string }) {
  if (items.length === 0) return <p className="text-sm text-white/50">{emptyText}</p>;
  return (
    <ol className="flex flex-col gap-2">
      {items.map((item, i) => (
        <li key={item.id} className="flex items-center gap-3 rounded-lg bg-white/5 p-2">
          <span className="w-5 shrink-0 text-right text-sm text-white/40">{i + 1}</span>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={thumbnailUrl(item.videoId)} alt="" className="h-10 w-[72px] shrink-0 rounded object-cover" />
          <span className="line-clamp-2 text-sm">{item.title}</span>
        </li>
      ))}
    </ol>
  );
}

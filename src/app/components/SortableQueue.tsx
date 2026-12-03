"use client";

import { useState } from "react";
import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import { restrictToParentElement, restrictToVerticalAxis } from "@dnd-kit/modifiers";
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import type { QueueItem } from "@/lib/types";
import { formatDuration, thumbnailUrl } from "@/lib/youtube";
import { TrashIcon } from "./QueueList";

function GripIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className="h-5 w-5" aria-hidden>
      {[6, 12, 18].flatMap((y) => [9, 15].map((x) => <circle key={`${x}-${y}`} cx={x} cy={y} r="1.6" />))}
    </svg>
  );
}

function Row({ item, position, onRemove }: { item: QueueItem; position: number; onRemove: (item: QueueItem) => void }) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({
    id: item.id,
  });
  const meta = [`#${position}`, item.mine ? "You" : item.addedBy, item.duration !== null && formatDuration(item.duration)].filter(
    Boolean,
  );

  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={`relative flex items-center gap-3 py-2.5 ${
        isDragging ? "z-10 -mx-2 rounded-xl bg-slate-800 px-2 shadow-2xl ring-1 ring-pink-500/50" : ""
      }`}
    >
      <button
        ref={setActivatorNodeRef}
        {...attributes}
        {...listeners}
        className="-ml-1 shrink-0 cursor-grab touch-none rounded-lg p-1.5 text-white/40 hover:text-white active:cursor-grabbing"
        aria-label={`Drag to reorder ${item.title}`}
      >
        <GripIcon />
      </button>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={thumbnailUrl(item.videoId)} alt="" className="h-11 w-[78px] shrink-0 rounded-lg object-cover" />
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium">{item.title}</p>
        <p className="truncate text-xs text-white/50">{meta.join(" · ")}</p>
      </div>
      <button
        onClick={() => onRemove(item)}
        className="-mr-1 shrink-0 rounded-full p-2 text-white/40 transition hover:bg-white/10 hover:text-red-300"
        aria-label={`Remove ${item.title}`}
      >
        <TrashIcon />
      </button>
    </li>
  );
}

type Props = {
  items: QueueItem[];
  onMove: (item: QueueItem, toIndex: number, reordered: QueueItem[]) => void;
  onRemove: (item: QueueItem) => void;
};

/** Host's full queue: drag the grip to reorder. */
export default function SortableQueue({ items, onMove, onRemove }: Props) {
  // Hold the list still while dragging so background polling can't shuffle it under your finger.
  const [frozen, setFrozen] = useState<QueueItem[] | null>(null);
  const list = frozen ?? items;

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const onDragEnd = ({ active, over }: DragEndEvent) => {
    setFrozen(null);
    if (!over || active.id === over.id) return;
    const from = list.findIndex((i) => i.id === active.id);
    const to = list.findIndex((i) => i.id === over.id);
    if (from === -1 || to === -1) return;
    onMove(list[from], to, arrayMove(list, from, to));
  };

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      modifiers={[restrictToVerticalAxis, restrictToParentElement]}
      onDragStart={() => setFrozen(items)}
      onDragCancel={() => setFrozen(null)}
      onDragEnd={onDragEnd}
    >
      <SortableContext items={list.map((i) => i.id)} strategy={verticalListSortingStrategy}>
        <ol className="divide-y divide-white/5 rounded-2xl bg-white/5 px-3">
          {list.map((item, i) => (
            <Row key={item.id} item={item} position={i + 1} onRemove={onRemove} />
          ))}
        </ol>
      </SortableContext>
    </DndContext>
  );
}

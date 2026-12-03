import type { QueueItem } from "@/lib/types";
import { thumbnailUrl } from "@/lib/youtube";

export type CurtainContent = {
  /** Bumped per transition so the title card re-animates. */
  key: number;
  label: string;
  item: QueueItem | null;
};

/**
 * Full-screen title card that fades over the player while it swaps videos,
 * e.g. "⏭️ Skipped by vote → Now playing: …".
 */
export default function Curtain({ content, visible }: { content: CurtainContent | null; visible: boolean }) {
  return (
    <div
      className={`absolute inset-0 z-20 flex items-center justify-center overflow-hidden bg-black transition-opacity duration-500 ${
        visible ? "opacity-100" : "pointer-events-none opacity-0"
      }`}
    >
      {content?.item && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={`https://i.ytimg.com/vi/${content.item.videoId}/hqdefault.jpg`}
          alt=""
          className="absolute inset-0 h-full w-full scale-110 object-cover opacity-40 blur-3xl"
        />
      )}
      {content && (
        <div key={content.key} className="relative flex max-w-3xl animate-card-in flex-col items-center gap-5 px-8 text-center">
          <p className="text-xl font-semibold uppercase tracking-widest text-pink-300">{content.label}</p>
          {content.item ? (
            <>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={thumbnailUrl(content.item.videoId)} alt="" className="w-80 rounded-2xl shadow-2xl" />
              <p className="text-4xl font-bold leading-tight">{content.item.title}</p>
              {content.item.fromBackup ? (
                <p className="text-lg text-white/60">🎶 from the backup playlist</p>
              ) : (
                content.item.addedBy && <p className="text-lg text-white/60">added by {content.item.addedBy}</p>
              )}
            </>
          ) : (
            <p className="text-4xl font-bold">Scan the QR code to add more! 🎵</p>
          )}
        </div>
      )}
    </div>
  );
}

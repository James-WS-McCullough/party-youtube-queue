import { cleanNickname, error, isGuestId, json, readJson, stateFor } from "@/lib/api";
import { addVideo, getState } from "@/lib/store";
import { fetchVideoDuration, fetchVideoTitle, formatDuration, parseVideoId } from "@/lib/youtube";

export const dynamic = "force-dynamic";

export function GET(req: Request) {
  const guestId = new URL(req.url).searchParams.get("guestId");
  return json(stateFor(req, guestId));
}

export async function POST(req: Request) {
  const { url, guestId, nickname } = await readJson(req);
  if (typeof url !== "string" || !url.trim()) return error("Paste a YouTube link first 🙂");

  const videoId = parseVideoId(url);
  if (!videoId) return error("That doesn't look like a YouTube link 🤔");

  const [title, duration] = await Promise.all([fetchVideoTitle(videoId), fetchVideoDuration(videoId)]);
  const result = addVideo({
    videoId,
    title: title ?? `YouTube video ${videoId}`,
    duration,
    ownerId: isGuestId(guestId) ? guestId : null,
    addedBy: cleanNickname(nickname),
  });
  if (!result.ok) {
    const max = getState().maxDurationSec;
    const messages = {
      duplicate: "That one's already in the queue 👀",
      full: "The queue is full right now 😅",
      "too-long": `That one's ${formatDuration(duration ?? 0)} — the max is ${Math.round(max / 60)} min ⏱️`,
    };
    return error(messages[result.reason], 409);
  }
  return json({ title: result.item.title, state: stateFor(req, guestId) }, 201);
}

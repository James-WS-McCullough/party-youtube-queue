import { error, json, readJson, stateFor } from "@/lib/api";
import { addVideo } from "@/lib/store";
import { fetchVideoTitle, parseVideoId } from "@/lib/youtube";

export const dynamic = "force-dynamic";

export function GET(req: Request) {
  const guestId = new URL(req.url).searchParams.get("guestId");
  return json(stateFor(guestId));
}

export async function POST(req: Request) {
  const { url, guestId } = await readJson(req);
  if (typeof url !== "string" || !url.trim()) return error("Paste a YouTube link first 🙂");

  const videoId = parseVideoId(url);
  if (!videoId) return error("That doesn't look like a YouTube link 🤔");

  const title = (await fetchVideoTitle(videoId)) ?? `YouTube video ${videoId}`;
  const result = addVideo(videoId, title);
  if (!result.ok) {
    return error(
      result.reason === "duplicate" ? "That one's already in the queue 👀" : "The queue is full right now 😅",
      409,
    );
  }
  return json({ item: result.item, state: stateFor(guestId) }, 201);
}

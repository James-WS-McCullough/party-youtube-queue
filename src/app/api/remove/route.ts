import { error, isGuestId, json, readJson, stateFor } from "@/lib/api";
import { removeVideo } from "@/lib/store";

export const dynamic = "force-dynamic";

/** Guests remove one of their own queued (not yet playing) videos. */
export async function POST(req: Request) {
  const { guestId, itemId } = await readJson(req);
  if (!isGuestId(guestId)) return error("Missing guest id");
  if (typeof itemId !== "string") return error("Missing item id");

  const result = removeVideo(itemId, guestId);
  if (result === "not-yours") return json({ error: "You can only remove videos you added", state: stateFor(guestId) }, 403);
  if (result === "not-found") return json({ error: "That video isn't in the queue anymore", state: stateFor(guestId) }, 404);
  return json({ state: stateFor(guestId) });
}

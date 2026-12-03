import { error, isGuestId, isHostRequest, json, readJson, stateFor } from "@/lib/api";
import { removeAnyVideo, removeVideo } from "@/lib/store";

export const dynamic = "force-dynamic";

/** Guests remove their own queued videos; a host can remove any queued video. */
export async function POST(req: Request) {
  const { guestId, itemId } = await readJson(req);
  if (typeof itemId !== "string") return error("Missing item id");

  if (isHostRequest(req)) {
    if (!removeAnyVideo(itemId)) {
      return json({ error: "That video isn't in the queue anymore", state: stateFor(req, guestId) }, 404);
    }
    return json({ state: stateFor(req, guestId) });
  }

  if (!isGuestId(guestId)) return error("Missing guest id");
  const result = removeVideo(itemId, guestId);
  if (result === "not-yours") return json({ error: "You can only remove videos you added", state: stateFor(req, guestId) }, 403);
  if (result === "not-found") return json({ error: "That video isn't in the queue anymore", state: stateFor(req, guestId) }, 404);
  return json({ state: stateFor(req, guestId) });
}

import { error, isGuestId, json, readJson, stateFor } from "@/lib/api";
import { voteSkip } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const { guestId, itemId } = await readJson(req);
  if (!isGuestId(guestId)) return error("Missing guest id");
  if (itemId !== undefined && typeof itemId !== "string") return error("Bad item id");

  const result = voteSkip(guestId, itemId);
  if (!result.ok) {
    const msg = result.reason === "already-voted" ? "You already voted to skip this one" : "That video isn't playing anymore";
    return json({ error: msg, state: stateFor(req, guestId) }, 409);
  }
  return json({ skipped: result.skipped, state: stateFor(req, guestId) });
}

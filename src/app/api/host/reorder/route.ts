import { error, json, readJson, requireHost, stateFor } from "@/lib/api";
import { moveVideo } from "@/lib/store";

export const dynamic = "force-dynamic";

/** Body: { itemId, toIndex } — move one queued video (0-based position among upcoming). */
export async function POST(req: Request) {
  const denied = requireHost(req);
  if (denied) return denied;
  const { itemId, toIndex } = await readJson(req);
  if (typeof itemId !== "string" || typeof toIndex !== "number" || !Number.isFinite(toIndex)) {
    return error("Need itemId and toIndex");
  }
  if (!moveVideo(itemId, toIndex)) {
    return json({ error: "That video isn't in the queue anymore", state: stateFor(req) }, 404);
  }
  return json({ state: stateFor(req) });
}

import { error, json, readJson, requireHost, stateFor } from "@/lib/api";
import { setPaused } from "@/lib/store";

export const dynamic = "force-dynamic";

/** `{ paused: boolean }` — the TV follows this flag. */
export async function POST(req: Request) {
  const denied = requireHost(req);
  if (denied) return denied;
  const { paused } = await readJson(req);
  if (typeof paused !== "boolean") return error("paused must be true or false");
  setPaused(paused);
  return json({ state: stateFor(req) });
}

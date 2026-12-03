import { json, readJson, stateFor } from "@/lib/api";
import { advance } from "@/lib/store";

export const dynamic = "force-dynamic";

/** Called by the host player when a video finishes (or fails to play). */
export async function POST(req: Request) {
  const { currentId } = await readJson(req);
  const advanced = advance(typeof currentId === "string" ? currentId : undefined);
  return json({ advanced, state: stateFor() });
}

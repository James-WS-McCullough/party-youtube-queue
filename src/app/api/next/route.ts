import { json, readJson, requireHost, stateFor } from "@/lib/api";
import { advance } from "@/lib/store";
import type { AdvanceReason } from "@/lib/types";

export const dynamic = "force-dynamic";

const REASONS: AdvanceReason[] = ["ended", "host", "too-long", "error"];

/** Called by the host player when a video finishes, fails, runs too long, or the host skips. */
export async function POST(req: Request) {
  const denied = requireHost(req);
  if (denied) return denied;
  const { currentId, reason } = await readJson(req);
  const why = REASONS.includes(reason as AdvanceReason) ? (reason as AdvanceReason) : "host";
  const advanced = advance(typeof currentId === "string" ? currentId : undefined, why);
  return json({ advanced, state: stateFor(req) });
}

import { error, json, readJson, requireHost, stateFor } from "@/lib/api";
import { updateSettings, type SettingsUpdate } from "@/lib/store";

export const dynamic = "force-dynamic";

const isNum = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);

/** Body: { skipThreshold?: number, maxDurationMinutes?: number (0 = no limit) } */
export async function POST(req: Request) {
  const denied = requireHost(req);
  if (denied) return denied;
  const { skipThreshold, maxDurationMinutes } = await readJson(req);
  const update: SettingsUpdate = {};

  if (skipThreshold !== undefined) {
    if (!isNum(skipThreshold)) return error("skipThreshold must be a number");
    update.skipThreshold = skipThreshold;
  }
  if (maxDurationMinutes !== undefined) {
    if (!isNum(maxDurationMinutes) || maxDurationMinutes < 0) {
      return error("maxDurationMinutes must be a number ≥ 0");
    }
    update.maxDurationSec = maxDurationMinutes * 60;
  }

  const { pruned } = updateSettings(update);
  return json({ pruned, state: stateFor(req) });
}

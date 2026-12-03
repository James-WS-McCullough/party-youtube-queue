import { error, json, readJson, stateFor } from "@/lib/api";
import { setSkipThreshold } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const { skipThreshold } = await readJson(req);
  if (typeof skipThreshold !== "number" || !Number.isFinite(skipThreshold)) {
    return error("skipThreshold must be a number");
  }
  setSkipThreshold(skipThreshold);
  return json({ state: stateFor() });
}

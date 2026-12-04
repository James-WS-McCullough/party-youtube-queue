import { error, json, readJson } from "@/lib/api";
import { isValidPin, loginHost } from "@/lib/store";

export const dynamic = "force-dynamic";

/** Exchange the host PIN for a host token. */
export async function POST(req: Request) {
  const { pin } = await readJson(req);
  if (!isValidPin(pin)) return error("The PIN is 4 digits");

  const result = loginHost(pin);
  if (result.ok) return json({ token: result.token });
  if (result.reason === "no-pin") return error("No host PIN has been set yet — set one from ⚙️ on the TV", 409);
  if (result.reason === "locked") return error(`Too many wrong tries — wait ${result.retryAfterSec}s ⏳`, 429);
  return error("Wrong PIN ❌", 401);
}

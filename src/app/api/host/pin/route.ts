import { error, isHostRequest, json, readJson, stateFor } from "@/lib/api";
import { hostPinSet, isValidPin, setHostPin } from "@/lib/store";

export const dynamic = "force-dynamic";

/**
 * Set the host PIN (`{ pin: "1234" }`) or remove it (`{ pin: null }`). The
 * first PIN can be set by anyone (the TV does it before guests arrive);
 * changing or removing it after that needs a host token.
 */
export async function POST(req: Request) {
  const { pin } = await readJson(req);
  if (pin !== null && !isValidPin(pin)) return error("The PIN must be exactly 4 digits");
  if (hostPinSet() && !isHostRequest(req)) return error("Enter the current host PIN first 🔒", 401);

  const token = setHostPin(pin);
  // Answer as the new token holder so `isHost` reflects the change.
  const state = { ...stateFor(req), isHost: token !== null };
  return json({ token, state });
}

import { NextResponse } from "next/server";
import { getState, hostPinSet, isHostToken } from "./store";

export const json = (body: unknown, status = 200) => NextResponse.json(body, { status });

export const error = (message: string, status = 400) => json({ error: message }, status);

export async function readJson(req: Request): Promise<Record<string, unknown>> {
  try {
    const body = await req.json();
    return body && typeof body === "object" ? (body as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

export const isGuestId = (v: unknown): v is string =>
  typeof v === "string" && /^[A-Za-z0-9_-]{8,64}$/.test(v);

/** Host devices send their token in this header. */
export const HOST_TOKEN_HEADER = "x-host-token";

/** True only for requests carrying a valid host token. */
export const isHostRequest = (req: Request) => isHostToken(req.headers.get(HOST_TOKEN_HEADER));

/**
 * Gate for host-only actions. Until a PIN is set the party is open (anyone can
 * use host controls, as before); once it is, a valid token is required.
 */
export function requireHost(req: Request): NextResponse | null {
  if (!hostPinSet() || isHostRequest(req)) return null;
  return json({ error: "Host PIN required 🔒", state: stateFor(req) }, 401);
}

export const stateFor = (req: Request, guestId?: unknown) =>
  getState(isGuestId(guestId) ? guestId : null, isHostRequest(req));

export const MAX_NICKNAME_LENGTH = 24;

/** Trim, strip control characters and cap length; null if nothing's left. */
export function cleanNickname(v: unknown): string | null {
  if (typeof v !== "string") return null;
  // eslint-disable-next-line no-control-regex
  const name = v.replace(/[\u0000-\u001f\u007f]/g, "").replace(/\s+/g, " ").trim().slice(0, MAX_NICKNAME_LENGTH);
  return name || null;
}

import { NextResponse } from "next/server";
import { getState } from "./store";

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

export const stateFor = (guestId?: unknown) => getState(isGuestId(guestId) ? guestId : null);

export const MAX_NICKNAME_LENGTH = 24;

/** Trim, strip control characters and cap length; null if nothing's left. */
export function cleanNickname(v: unknown): string | null {
  if (typeof v !== "string") return null;
  // eslint-disable-next-line no-control-regex
  const name = v.replace(/[\u0000-\u001f\u007f]/g, "").replace(/\s+/g, " ").trim().slice(0, MAX_NICKNAME_LENGTH);
  return name || null;
}

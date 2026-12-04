import { json } from "@/lib/api";
import { lanAddresses } from "@/lib/network";

export const dynamic = "force-dynamic";

/**
 * Tells the TV which address to put in the QR code. PUBLIC_URL (set when
 * starting the server) wins; otherwise we offer this machine's LAN IPs so a TV
 * opened at http://localhost still gives guests a reachable link.
 */
export function GET() {
  const publicUrl = process.env.PUBLIC_URL || process.env.NEXT_PUBLIC_PUBLIC_URL || null;
  return json({ publicUrl, lanAddresses: lanAddresses() });
}

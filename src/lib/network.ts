import { networkInterfaces } from "node:os";

/** Interface names that are almost always virtual (VMs, containers, VPNs). */
const VIRTUAL_NAME = /(docker|bridge|br-|veth|virbr|vmnet|vbox|virtualbox|hyper-v|vethernet|wsl|tailscale|zerotier|utun|tun|tap|loopback)/i;

/** Higher = more likely to be the address phones on the same Wi-Fi can reach. */
function score(name: string, address: string): number {
  let s = 0;
  if (address.startsWith("192.168.")) s += 30;
  else if (address.startsWith("10.")) s += 20;
  else if (/^172\.(1[6-9]|2\d|3[01])\./.test(address)) s += 10; // also used by Docker/WSL, so lowest
  else return -1; // public or link-local (169.254.x.x): not a LAN address phones can use
  if (address.startsWith("192.168.56.")) s -= 25; // VirtualBox host-only default
  if (VIRTUAL_NAME.test(name)) s -= 50;
  if (/^(en|eth|wl|wi-?fi|wlan|ethernet)/i.test(name)) s += 5; // real NICs
  return s;
}

type Interfaces = Record<string, { family: string | number; internal: boolean; address: string }[] | undefined>;

/** Private IPv4 addresses from an interface list, best guess first. */
export function pickLanAddresses(interfaces: Interfaces): string[] {
  const candidates: { address: string; score: number }[] = [];
  for (const [name, addrs] of Object.entries(interfaces)) {
    for (const a of addrs ?? []) {
      // Node 18.0–18.3 reported family as the number 4.
      if ((a.family !== "IPv4" && a.family !== 4) || a.internal) continue;
      const s = score(name, a.address);
      if (s >= 0) candidates.push({ address: a.address, score: s });
    }
  }
  return candidates.sort((a, b) => b.score - a.score).map((c) => c.address);
}

/** This machine's private IPv4 addresses, best guess first. */
export const lanAddresses = () => pickLanAddresses(networkInterfaces());

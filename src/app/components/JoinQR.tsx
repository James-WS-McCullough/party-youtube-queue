"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode.react";

const LOCAL_HOST = /^(localhost|127\.|\[::1\]|0\.0\.0\.0)/;

/**
 * Where guests should go. Priority: PUBLIC_URL from the server's environment,
 * then the address the TV opened (if it isn't localhost), then this machine's
 * detected LAN IP with the same port.
 */
export function useJoinUrl() {
  const [info, setInfo] = useState<{ url: string; isLocalhost: boolean } | null>(null);
  useEffect(() => {
    const { protocol, hostname, port, origin } = window.location;
    const finish = (base: string) => {
      const clean = base.replace(/\/$/, "");
      setInfo({ url: `${clean}/add`, isLocalhost: LOCAL_HOST.test(new URL(clean).hostname) });
    };
    if (!LOCAL_HOST.test(hostname) && !process.env.NEXT_PUBLIC_PUBLIC_URL) return finish(origin);

    fetch("/api/network", { cache: "no-store" })
      .then((r) => r.json())
      .then((net: { publicUrl: string | null; lanAddresses: string[] }) => {
        if (net.publicUrl) return finish(net.publicUrl);
        const ip = net.lanAddresses[0];
        finish(ip ? `${protocol}//${ip}${port ? `:${port}` : ""}` : origin);
      })
      .catch(() => finish(process.env.NEXT_PUBLIC_PUBLIC_URL || origin));
  }, []);
  return info;
}

export function LocalhostWarning() {
  return (
    <p className="rounded-lg bg-amber-500/20 px-3 py-2 text-sm text-amber-200">
      ⚠️ Couldn&apos;t find this computer&apos;s network address, so the QR code points at{" "}
      <code>localhost</code>, which phones can&apos;t reach. Start the server with{" "}
      <code>PUBLIC_URL=http://&lt;your-ip&gt;:3000</code>, or open this page using your computer&apos;s IP.
    </p>
  );
}

export default function JoinQR({ size, caption = true }: { size: number; caption?: boolean }) {
  const join = useJoinUrl();
  if (!join) return <div style={{ width: size, height: size }} />;
  return (
    <div className="flex flex-col items-center gap-2 text-center">
      <div className="rounded-xl bg-white p-2">
        <QRCode value={join.url} size={size} />
      </div>
      {caption && <p className="max-w-[16rem] break-all text-xs text-white/70">{join.url}</p>}
    </div>
  );
}

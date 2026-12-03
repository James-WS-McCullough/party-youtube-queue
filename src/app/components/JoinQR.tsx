"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode.react";

/**
 * Where guests should go. Set NEXT_PUBLIC_PUBLIC_URL if the address guests
 * should use differs from the one the TV opened.
 */
export function useJoinUrl() {
  const [info, setInfo] = useState<{ url: string; isLocalhost: boolean } | null>(null);
  useEffect(() => {
    const base = (process.env.NEXT_PUBLIC_PUBLIC_URL || window.location.origin).replace(/\/$/, "");
    setInfo({
      url: `${base}/add`,
      isLocalhost: /^(localhost|127\.|\[::1\])/.test(new URL(base).hostname),
    });
  }, []);
  return info;
}

export function LocalhostWarning() {
  return (
    <p className="rounded-lg bg-amber-500/20 px-3 py-2 text-sm text-amber-200">
      ⚠️ Phones can&apos;t reach <code>localhost</code>. Open this page using your computer&apos;s network
      IP (e.g. <code>http://192.168.x.x:3000</code>) so the QR code works.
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

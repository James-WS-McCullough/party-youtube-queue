"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode.react";

/**
 * QR code pointing guests at the /add page. Set NEXT_PUBLIC_PUBLIC_URL if the
 * address guests should use differs from the one the TV opened.
 */
export default function QRCodeGenerator() {
  const [url, setUrl] = useState<string | null>(null);
  const [isLocalhost, setIsLocalhost] = useState(false);

  useEffect(() => {
    const base = (process.env.NEXT_PUBLIC_PUBLIC_URL || window.location.origin).replace(/\/$/, "");
    setUrl(`${base}/add`);
    setIsLocalhost(/^(localhost|127\.|\[::1\])/.test(new URL(base).hostname));
  }, []);

  if (!url) return <div className="aspect-square w-full rounded-xl bg-white/10" />;

  return (
    <div className="flex flex-col items-center gap-3 text-center">
      <div className="rounded-xl bg-white p-3">
        <QRCode value={url} size={180} />
      </div>
      <p className="text-sm text-white/70 break-all">{url}</p>
      {isLocalhost && (
        <p className="rounded-lg bg-amber-500/20 px-3 py-2 text-xs text-amber-200">
          ⚠️ Phones can&apos;t reach <code>localhost</code>. Open this page using your computer&apos;s
          network IP (e.g. <code>http://192.168.x.x:3000</code>) so the QR code works.
        </p>
      )}
    </div>
  );
}

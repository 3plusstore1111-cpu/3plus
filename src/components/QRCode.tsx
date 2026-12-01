"use client";

import { useEffect, useState } from "react";
import QRCodeLib from "qrcode";

/** يولّد صورة QR من نص (كود تتبع الصيانة) */
export default function QRCode({
  value,
  size = 180,
}: {
  value: string;
  size?: number;
}) {
  const [src, setSrc] = useState<string>("");

  useEffect(() => {
    let alive = true;
    QRCodeLib.toDataURL(value, {
      width: size,
      margin: 1,
      color: { dark: "#000000", light: "#ffffff" },
    })
      .then((url) => {
        if (alive) setSrc(url);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [value, size]);

  if (!src)
    return (
      <div
        className="flex items-center justify-center rounded-lg bg-white text-xs text-slate-500"
        style={{ width: size, height: size }}
      >
        QR…
      </div>
    );
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt="QR" width={size} height={size} className="rounded-lg" />
  );
}

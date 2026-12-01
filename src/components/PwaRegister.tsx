"use client";

import { useEffect } from "react";

/** تسجيل الـ service worker لتثبيت التطبيق والعمل دون اتصال */
export default function PwaRegister() {
  useEffect(() => {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {
        /* يعمل التطبيق بدونه أيضًا */
      });
    }
  }, []);
  return null;
}

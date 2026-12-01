import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // service worker يجب ألا يُخزَّن مؤقتًا
  async headers() {
    return [
      {
        source: "/sw.js",
        headers: [
          { key: "Cache-Control", value: "public, max-age=0, must-revalidate" },
          { key: "Service-Worker-Allowed", value: "/" },
        ],
      },
    ];
  },
};

export default nextConfig;

import type { NextConfig } from "next";
import { rejectLiveKeys } from "./src/lib/environment";

rejectLiveKeys(process.env);

const privatePage = [
  { key: "Referrer-Policy", value: "no-referrer" },
  { key: "X-Robots-Tag", value: "noindex, nofollow" },
];

const nextConfig: NextConfig = {
  headers: async () => [
    { source: "/shop/:path*", headers: privatePage },
    { source: "/runs/:path*", headers: privatePage },
  ],
};

export default nextConfig;

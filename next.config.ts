import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  ...(process.env.npm_lifecycle_event === "build:cloudflare"
    ? { output: "export" as const }
    : {}),
};

export default nextConfig;

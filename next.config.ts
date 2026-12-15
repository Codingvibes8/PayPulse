import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  serverExternalPackages: ["ws"],
  outputFileTracingRoot: process.cwd(),
};

export default nextConfig;

import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["@sparefind/shared", "@sparefind/db"],
};

export default nextConfig;

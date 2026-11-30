import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Keep the dev badge away from the sidebar's profile card (bottom-left).
  devIndicators: { position: "bottom-right" },
};

export default nextConfig;

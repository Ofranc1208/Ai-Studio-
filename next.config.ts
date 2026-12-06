import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Bind decisions are enforced by npm scripts (--hostname 127.0.0.1).
  poweredByHeader: false,
  reactStrictMode: true,
  // Prevent Next.js from appending to our project AGENTS.md.
  agentRules: false,
  // npm run dev sets STUDIO_DIST_DIR so port 5000 does not share .next with the 3000 (npm start) build.
  ...(process.env.STUDIO_DIST_DIR ? { distDir: process.env.STUDIO_DIST_DIR } : {}),
};

export default nextConfig;

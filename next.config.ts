import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Bind decisions are enforced by npm scripts (--hostname 127.0.0.1).
  poweredByHeader: false,
  reactStrictMode: true,
  // Prevent Next.js from appending to our project AGENTS.md.
  agentRules: false,
};

export default nextConfig;

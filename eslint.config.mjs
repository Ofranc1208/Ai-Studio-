import next from "eslint-config-next";

const nextConfig = Array.isArray(next) ? next : next.default;
const config = [
  { ignores: ["runtimes/**", ".next/**", ".next-*/**", "node_modules/**"] },
  ...(Array.isArray(nextConfig) ? nextConfig : [nextConfig]),
];

export default config;

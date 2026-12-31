import type { NextConfig } from "next";

// The address before the rename to Skywake. People are sent to the new one; the API, MCP and agent
// sign-in (including its /?signin= step) keep answering there for installed apps and connected agents.
const LEGACY_HOST = [{ type: "host" as const, value: "lodestar.xanom.co" }];

const nextConfig: NextConfig = {
  redirects: async () => [
    { source: "/", has: LEGACY_HOST, missing: [{ type: "query", key: "signin" }], destination: "https://skywake.co/", permanent: false },
    // The Xanom callback is on the new address, so the flow's cookie has to be set there too.
    ...["/t/:token", "/reset", "/api/xanom/start"].map((source) => ({ source, has: LEGACY_HOST, destination: `https://skywake.co${source}`, permanent: false })),
  ],
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;

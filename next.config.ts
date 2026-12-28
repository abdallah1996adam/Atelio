import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  experimental: {
    agentFeedback: true,
  },
  cacheComponents: true,
  partialPrefetching: true,
  // @cline/llms maps the `react-server` condition to its browser build; keep
  // the Cline packages external so the route loads the Node build at runtime.
  serverExternalPackages: ["@cline/sdk", "@cline/core", "@cline/llms"],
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

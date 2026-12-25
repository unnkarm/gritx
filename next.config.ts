import type { NextConfig } from "next";
import { PHASE_DEVELOPMENT_SERVER } from "next/constants";

export default function nextConfig(phase: string): NextConfig {
  return {
    distDir: phase === PHASE_DEVELOPMENT_SERVER ? ".next-dev" : ".next",
    serverExternalPackages: ["@electric-sql/pglite", "pg"],
    outputFileTracingIncludes: {
      "/*": ["./supabase/migrations/*.sql"],
    },
    images: {
      unoptimized: true,
    },
    async rewrites() {
      return [
        {
          source: "/.well-known/assetlinks.json",
          destination: "/api/well-known/assetlinks",
        },
      ];
    },
  };
}

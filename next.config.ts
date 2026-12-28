import type { NextConfig } from "next";
import { PHASE_PRODUCTION_BUILD } from "next/constants";

/** Without these the site silently runs on demo data, so a production build stops instead. */
const REQUIRED_ENV = [
  "NEXT_PUBLIC_FIREBASE_API_KEY",
  "NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN",
  "NEXT_PUBLIC_FIREBASE_PROJECT_ID",
  "NEXT_PUBLIC_FIREBASE_APP_ID",
  "NEXT_PUBLIC_TOWNSHIP_ID",
];

function checkProductionEnv() {
  const missing = REQUIRED_ENV.filter((name) => !process.env[name]);
  if (missing.length) {
    throw new Error(`Production build stopped. Missing environment variables: ${missing.join(", ")}. See README.md.`);
  }
  if (!process.env.NEXT_PUBLIC_SITE_URL) {
    console.warn("NEXT_PUBLIC_SITE_URL is not set: link previews, robots.txt and the sitemap will have no site address.");
  }
}

// Static export: `next build` writes plain HTML/CSS/JS to `out/` and there is no Next.js server.
// - Cache Components and Partial Prefetching don't work with a static export, so they stay off.
// - A static export can't send response headers: the security headers and the
//   Content-Security-Policy are set by Firebase Hosting in firebase.json instead.
const nextConfig: NextConfig = {
  output: "export",
  reactCompiler: true,
  poweredByHeader: false,
  experimental: {
    agentUpgrade: "security",
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default function config(phase: string): NextConfig {
  if (phase === PHASE_PRODUCTION_BUILD) checkProductionEnv();
  return nextConfig;
}

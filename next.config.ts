import type { NextConfig } from "next";

// Content Security Policy. Scripts and styles: this origin plus Next's inline bootstrap (no nonces, so
// 'unsafe-inline'); everything the browser fetches or plays comes from here or Supabase (API, realtime,
// signed audio/video URLs). Stripe Checkout, the billing portal and Google sign-in are full-page
// navigations, which CSP doesn't restrict. No framing, plugins, <base> hijacking or off-site form posts.
// Only this project's Supabase host: "*.supabase.co" let a script injected into a page send data to (or load media
// from) any Supabase project, including one an attacker made. The wildcard is only the fallback with no URL set.
const SUPABASE_HOST = (() => {
  try {
    return new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").host;
  } catch {
    return "";
  }
})();
const SUPABASE_HTTP = SUPABASE_HOST ? `https://${SUPABASE_HOST}` : "https://*.supabase.co";
const SUPABASE_WS = SUPABASE_HOST ? `wss://${SUPABASE_HOST}` : "wss://*.supabase.co";
const CSP = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'" + (process.env.NODE_ENV === "development" ? " 'unsafe-eval'" : ""),
  "style-src 'self' 'unsafe-inline'",
  `img-src 'self' data: blob: ${SUPABASE_HTTP}`,
  `media-src 'self' data: blob: ${SUPABASE_HTTP}`,
  "font-src 'self' data:",
  `connect-src 'self' ${SUPABASE_HTTP} ${SUPABASE_WS}`,
  "worker-src 'self' blob:",
  "frame-src 'none'",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
].join("; ");

const nextConfig: NextConfig = {
  // When this build was made (each update to the site is a new build): the owner panel's paywall count starts from it.
  env: { UNSPOOL_BUILT_AT: new Date().toISOString() },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  serverExternalPackages: ["mammoth", "web-push"],
  // The per-reel job renders video in-function: ship the ffmpeg-static binary (resolved by path in
  // src/lib/video/render.ts, never imported, so no other route carries it) and the caption font.
  outputFileTracingIncludes: {
    "/api/jobs/reel": ["./node_modules/ffmpeg-static/ffmpeg", "./assets/fonts/**/*"],
    // Every route that voices reels measures the one-take voiceover with it to cut it cleanly (src/lib/tts.ts): reel 1
    // is voiced inside the process job, and voice repair runs from its own job and the daily cleanup.
    "/api/jobs/process": ["./node_modules/ffmpeg-static/ffmpeg"],
    "/api/jobs/revoice": ["./node_modules/ffmpeg-static/ffmpeg"],
    "/api/cron/cleanup": ["./node_modules/ffmpeg-static/ffmpeg"],
    // The owner's before/after reel maker reads and renders clips in-function, captions in its own font.
    "/api/owner/reel-maker": ["./node_modules/ffmpeg-static/ffmpeg", "./assets/reel-maker-fonts/**/*"],
    "/r/**": ["./brand/fonts/Unbounded-700.ttf", "./brand/fonts/Syne-800.ttf", "./brand/fonts/InstrumentSans-500.ttf"],
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
          // No framing (clickjacking on delete-account / checkout), no <base> or plugin injection.
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Content-Security-Policy", value: CSP },
          // Subdomains too, so a network attacker can't plant cookies through a plain-http subdomain.
          { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
          { key: "Cross-Origin-Opener-Policy", value: "same-origin-allow-popups" },
        ],
      },
      {
        // the push service worker: never cached, so a fix reaches every phone straight away
        source: "/sw.js",
        headers: [
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
        ],
      },
      {
        source: "/demo/:path*",
        headers: [{ key: "Cache-Control", value: "public, max-age=604800, stale-while-revalidate=86400" }],
      },
      {
        source: "/:file(og-image.png|icon.svg|favicon.ico|apple-touch-icon-180.png|android-chrome-:size.png|maskable-512.png)",
        headers: [{ key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=604800" }],
      },
    ];
  },
};

export default nextConfig;

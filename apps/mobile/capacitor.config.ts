/**
 * Capacitor config for Unspool's iPhone and Android apps (Capacitor 9.2).
 *
 * The app is a native shell around the live site (a "hosted URL"): the web view loads https://www.unspool.cc, so the
 * cookie session, the anonymous-upload cookie and the same-origin check in src/proxy.ts work exactly as on the web.
 * Why hosted rather than bundled, and everything still to build, is in README.md.
 *
 * This file is deliberately import-free. The website's root tsconfig.json type-checks every *.ts file in the repo
 * (Vercel's build included), and @capacitor/cli is installed only here in apps/mobile, so importing its
 * `CapacitorConfig` type would break the website's build. `MobileConfig` is the subset of that type this file uses
 * (node_modules/@capacitor/cli/dist/declarations.d.ts); `npm run config` prints what Capacitor actually reads.
 */

type MobileConfig = {
  appId: string;
  appName: string;
  webDir: string;
  appendUserAgent: string;
  backgroundColor: string;
  server: { url: string; allowNavigation: string[]; errorPath: string };
  ios: { contentInset: "automatic" | "scrollableAxes" | "never" | "always"; allowsLinkPreview: boolean };
  android: { minWebViewVersion: number };
  plugins: {
    SystemBars: { style: "DARK" | "LIGHT" | "DEFAULT"; initialViewportFitValueHint: "auto" | "contain" | "cover" };
  };
};

/** The page the app opens. https only: Capacitor's `cleartext` option stays off. */
export const SITE_URL = "https://www.unspool.cc";

/** Supabase project host. Already public: it is in the site's CSP and in docs/supabase-email-templates.md. */
const SUPABASE_HOST = "ydlfimhjvvxejdpjgxuv.supabase.co";

/**
 * The only hosts the web view may show as a page. Every other link opens in the system browser (Capacitor's default
 * for a top-level navigation off the app's own site).
 *
 * - www.unspool.cc: the site. server.url already covers it; it is listed so that putting a path in server.url can
 *   never send the rest of the site out to Safari (iOS only treats paths under server.url's path as the app).
 * - unspool.cc: the bare domain answers with a redirect to www, so a link to it stays in the app.
 * - The Supabase host: "Continue with Apple" goes through Supabase's /auth/v1/authorize and comes back through
 *   /auth/v1/callback.
 * - appleid.apple.com: Sign in with Apple's web page, which works in a web view. The native Apple sheet replaces it
 *   in the sign-in PR (README, next steps).
 *
 * Left out on purpose:
 * - accounts.google.com: Google refuses sign-in inside embedded web views (error disallowed_useragent), so the page
 *   opens in the browser instead. Google sign-in in the app needs the native SDK (sign-in PR); until then the site
 *   must hide its Google button in the app.
 * - checkout.stripe.com, billing.stripe.com: App Store and Play rules. Stripe must never open inside the app; the
 *   optional US-only "pay on the web" button opens Safari, which is exactly what leaving them out does.
 */
export const ALLOWED_NAVIGATION = ["www.unspool.cc", "unspool.cc", SUPABASE_HOST, "appleid.apple.com"];

const config = {
  // The bundle id (iOS) and application id (Android). The owner confirms it before the first App Store Connect and
  // Play Console records are made: it can't be changed once either store has it.
  appId: "cc.unspool.app",
  appName: "Unspool",
  // Bundled pages: the offline page (server.errorPath) and a fallback index.html. The site itself is not bundled.
  webDir: "www",
  // Lets the site tell the app from a browser (hide Stripe, the site footer and the "get the app" bits; count app
  // visits as "Unspool app" in the owner panel). The page should also check Capacitor.isNativePlatform().
  appendUserAgent: "UnspoolApp/1",
  // The site's --paper colour (src/app/theme.css), so the web view is never white while a page loads.
  backgroundColor: "#0f1d18",
  server: {
    url: SITE_URL,
    allowNavigation: ALLOWED_NAVIGATION,
    // Shown when a page can't load (offline, site down) and, on Android, when the system web view is too old.
    errorPath: "offline.html",
  },
  ios: {
    // The site already pads itself with env(safe-area-inset-*) (viewport-fit=cover in src/app/layout.tsx).
    contentInset: "never",
    // No Safari-style link previews on long press: they offer "Open in Safari" and fight the reel's own gestures.
    allowsLinkPreview: false,
  },
  android: {
    // Next.js 16 supports Chrome 111 and later. On an older Android System WebView the site would half-work, so the
    // app shows offline.html instead, which tells the person to update it.
    minWebViewVersion: 111,
  },
  plugins: {
    SystemBars: {
      // The site is dark only (color-scheme: dark), so the status bar's text and icons are always light.
      style: "DARK",
      // The site always asks for viewport-fit=cover; saying so up front avoids a layout jump on Android.
      initialViewportFitValueHint: "cover",
    },
  },
} satisfies MobileConfig;

export default config;

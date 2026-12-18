// Which user agents count as an app's built-in browser (src/lib/device.ts inAppBrowser), where the sign-in pop-up
// leads with the email code because Google refuses to sign people in there. The user agents are the shapes these apps
// send; a real phone is still the only proof that Google blocks them (a copied user agent can't reproduce that).
// Run with `node --experimental-strip-types --no-warnings scripts/auth-inapp-test.mts`.
import assert from "node:assert/strict";
import { test } from "node:test";
import { inAppBrowser, parseDevice } from "../src/lib/device.ts";

const IN_APP: [string, string, ReturnType<typeof inAppBrowser>][] = [
  [
    "Facebook, iPhone",
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/22B83 [FBAN/FBIOS;FBAV/486.0.0.55.70;FBBV/656339034;FBDV/iPhone16,2;FBMD/iPhone;FBSN/iOS;FBSV/18.1;FBSS/3;FBCR/;FBID/phone;FBLC/en_US;FBOP/80]",
    { app: "Facebook", os: "iOS" },
  ],
  [
    "Facebook, iPhone (older, no FBAV)",
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_1_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 [FBAN/FBIOS;FBDV/iPhone14,5;FBMD/iPhone;FBSN/iOS;FBSV/17.1.2;FBSS/3;FBID/phone;FBLC/en_US;FBOP/5;FBRV/0]",
    { app: "Facebook", os: "iOS" },
  ],
  [
    "Facebook, Android",
    "Mozilla/5.0 (Linux; Android 14; SM-S918B Build/UP1A.231005.007; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0.6778.39 Mobile Safari/537.36 [FB_IAB/FB4A;FBAV/490.0.0.56.81;]",
    { app: "Facebook", os: "Android" },
  ],
  [
    "Messenger, iPhone",
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 [FBAN/MessengerForiOS;FBAV/460.0.0.36.109;FBBV/598374719;FBDV/iPhone15,2;FBMD/iPhone;FBSN/iOS;FBSV/17.5;FBSS/3;FBCR/;FBID/phone;FBLC/en_US;FBOP/5]",
    { app: "Messenger", os: "iOS" },
  ],
  [
    "Messenger, Android",
    "Mozilla/5.0 (Linux; Android 13; Pixel 7 Build/TQ3A.230901.001; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/120.0.6099.43 Mobile Safari/537.36 [FB_IAB/Orca-Android;FBAV/439.0.0.29.119;]",
    { app: "Messenger", os: "Android" },
  ],
  [
    "Instagram, iPhone",
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 307.0.0.34.111 (iPhone15,3; iOS 17_1; en_US; en; scale=3.00; 1290x2796; 532277068)",
    { app: "Instagram", os: "iOS" },
  ],
  [
    "Instagram, Android",
    "Mozilla/5.0 (Linux; Android 13; SM-A536B Build/TP1A.220624.014; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/119.0.6045.163 Mobile Safari/537.36 Instagram 309.1.0.41.113 Android (33/13; 450dpi; 1080x2177; samsung; SM-A536B; a53x; s5e8825; en_US; 541635890)",
    { app: "Instagram", os: "Android" },
  ],
  [
    "TikTok, iPhone",
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_2_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 musical_ly_32.9.0 JsSdk/2.0 NetType/WIFI Channel/App Store ByteLocale/en Region/US RevealType/Dialog isDarkMode/1 WKWebView/1 BytedanceWebview/d8a21c6 FalconTag/",
    { app: "TikTok", os: "iOS" },
  ],
  [
    "TikTok, Android (trill build)",
    "Mozilla/5.0 (Linux; Android 12; SM-G991B Build/SP1A.210812.016; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/116.0.0.0 Mobile Safari/537.36 trill_310503 JsSdk/1.0 NetType/WIFI Channel/googleplay AppName/trill app_version/31.5.3 ByteLocale/en Region/US",
    { app: "TikTok", os: "Android" },
  ],
  [
    "Snapchat, iPhone",
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Snapchat/12.58.0.37 (like Safari/8617.1.17.10.9, panda)",
    { app: "Snapchat", os: "iOS" },
  ],
  [
    "LinkedIn, iPhone",
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 [LinkedInApp]/9.29.6120",
    { app: "LinkedIn", os: "iOS" },
  ],
  [
    "another Android app's WebView",
    "Mozilla/5.0 (Linux; Android 14; Pixel 8 Build/AP1A.240305.019; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/122.0.6261.119 Mobile Safari/537.36",
    { app: null, os: "Android" },
  ],
];

const REAL_BROWSERS: [string, string | null | undefined][] = [
  ["Safari, iPhone", "Mozilla/5.0 (iPhone; CPU iPhone OS 17_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.1 Mobile/15E148 Safari/604.1"],
  ["Chrome, iPhone", "Mozilla/5.0 (iPhone; CPU iPhone OS 17_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/120.0.6099.119 Mobile/15E148 Safari/604.1"],
  // Added to the Home Screen it has no "Safari/" either: that's no reason to treat it as an app's browser.
  ["home-screen web app, iPhone", "Mozilla/5.0 (iPhone; CPU iPhone OS 17_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148"],
  ["Chrome, Android", "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36"],
  ["Samsung Internet", "Mozilla/5.0 (Linux; Android 14; SAMSUNG SM-S918B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/25.0 Chrome/121.0.0.0 Mobile Safari/537.36"],
  ["Firefox, Android", "Mozilla/5.0 (Android 14; Mobile; rv:133.0) Gecko/133.0 Firefox/133.0"],
  ["Chrome, Windows", "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"],
  ["Safari, Mac", "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.1 Safari/605.1.15"],
  // Facebook's link-preview robot is not a person in Facebook's browser.
  ["Facebook link preview", "facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)"],
  // "trill" only as TikTok's own token, not inside another word.
  ["a word starting with trill", "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Trillian/6.5"],
  ["empty", ""],
  ["missing", null],
  ["undefined", undefined],
];

for (const [name, ua, want] of IN_APP) {
  test(`in-app: ${name}`, () => assert.deepEqual(inAppBrowser(ua), want));
}

for (const [name, ua] of REAL_BROWSERS) {
  test(`not in-app: ${name}`, () => assert.equal(inAppBrowser(ua), null));
}

test("parseDevice still labels the apps for the owner panel", () => {
  assert.equal(parseDevice(IN_APP[0][1]).label, "iPhone · Facebook app");
  assert.equal(parseDevice(IN_APP[5][1]).label, "iPhone · Instagram app");
  assert.equal(parseDevice(IN_APP[7][1]).label, "iPhone · TikTok app");
  assert.equal(parseDevice(REAL_BROWSERS[0][1]).label, "iPhone · Safari");
});

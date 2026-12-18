// Checks that the Capacitor config, the bundled pages and the generated native projects agree with each other and
// with the website. Run with `npm test` in apps/mobile (Node 24, which loads capacitor.config.ts directly).

import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";
import config, { ALLOWED_NAVIGATION, SITE_URL } from "../capacitor.config.ts";

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const all = (text, re) => [...text.matchAll(re)].map((m) => m[1]);
const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

test("the app loads the live site over https", () => {
  assert.equal(SITE_URL, "https://www.unspool.cc");
  assert.equal(config.server.url, SITE_URL);
  assert.equal("cleartext" in config.server, false);
  assert.equal("allowMixedContent" in config.android, false);
});

test("the web view may only show the site and the sign-in pages", () => {
  assert.deepEqual(
    [...ALLOWED_NAVIGATION].sort(),
    ["appleid.apple.com", "unspool.cc", "www.unspool.cc", "ydlfimhjvvxejdpjgxuv.supabase.co"],
  );
  assert.deepEqual(config.server.allowNavigation, ALLOWED_NAVIGATION);
  for (const host of ALLOWED_NAVIGATION) assert.doesNotMatch(host, /[*/:]/, `${host}: exact hosts only`);
  // Google blocks sign-in in web views; Stripe must never open inside the app (App Store and Play billing rules).
  for (const host of ["accounts.google.com", "checkout.stripe.com", "billing.stripe.com"]) {
    assert.equal(ALLOWED_NAVIGATION.includes(host), false, host);
  }
});

test("the bundled pages exist and the offline page goes back to the site", () => {
  assert.ok(existsSync(new URL(`../${config.webDir}/index.html`, import.meta.url)));
  assert.ok(existsSync(new URL(`../${config.webDir}/${config.server.errorPath}`, import.meta.url)));
  const offline = read(`${config.webDir}/${config.server.errorPath}`);
  assert.match(offline, new RegExp(`var SITE = "${escape(SITE_URL)}/";`));
  assert.match(offline, new RegExp(`var MIN_CHROME = ${config.android.minWebViewVersion};`));
  // Shown when there is no connection, so nothing in it may come from the network.
  assert.doesNotMatch(offline, /<(script|img|link|iframe|video|audio|source)\b[^>]*\b(src|href)=["']?https?:/i);
  assert.doesNotMatch(offline, /url\(\s*["']?https?:/i);
});

test("the web view's colour is the site's background", () => {
  const theme = readFileSync(new URL("../../../src/app/theme.css", import.meta.url), "utf8");
  const paper = /--paper:\s*(#[0-9a-f]{6})/i.exec(theme)?.[1];
  assert.equal(config.backgroundColor.toLowerCase(), paper?.toLowerCase());
  assert.match(read("ios/App/App/Info.plist"), /<key>UIUserInterfaceStyle<\/key>\s*<string>Dark<\/string>/);
  assert.equal(config.plugins.SystemBars.style, "DARK");
});

test("iOS and Android use the app id from the config", () => {
  const pbx = read("ios/App/App.xcodeproj/project.pbxproj");
  const ids = all(pbx, /PRODUCT_BUNDLE_IDENTIFIER = ([^;]+);/g);
  assert.ok(ids.length >= 2);
  for (const id of ids) assert.equal(id, config.appId);
  const gradle = read("android/app/build.gradle");
  assert.match(gradle, new RegExp(`applicationId "${escape(config.appId)}"`));
  assert.match(gradle, new RegExp(`namespace = "${escape(config.appId)}"`));
  assert.ok(existsSync(new URL(`../android/app/src/main/java/${config.appId.replaceAll(".", "/")}/MainActivity.java`, import.meta.url)));
});

test("version 1 is iPhone only and needs iOS 16.4 (the site supports Safari 16.4 and later)", () => {
  const pbx = read("ios/App/App.xcodeproj/project.pbxproj");
  const families = all(pbx, /TARGETED_DEVICE_FAMILY = ([^;]+);/g);
  assert.ok(families.length >= 2);
  for (const family of families) assert.equal(family, "1");
  const targets = all(pbx, /IPHONEOS_DEPLOYMENT_TARGET = ([\d.]+);/g);
  assert.ok(targets.length >= 2);
  for (const target of targets) assert.equal(target, "16.4");
});

test("Capacitor's packages are all on one version", () => {
  const pkg = JSON.parse(read("package.json"));
  const deps = { ...pkg.dependencies, ...pkg.devDependencies };
  const versions = new Set(["@capacitor/core", "@capacitor/ios", "@capacitor/android", "@capacitor/cli"].map((n) => deps[n]));
  assert.equal(versions.size, 1, [...versions].join(", "));
  assert.match([...versions][0], /^9\.\d+\.\d+$/);
});

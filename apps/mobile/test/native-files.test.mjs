// Checks the hand-edited native files and the generated icons: things Xcode or Gradle would only catch on a Mac or
// with the Android SDK, neither of which the website's tooling has.

import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import config from "../capacitor.config.ts";

const APP = fileURLToPath(new URL("..", import.meta.url));
// xml2js and plist come with @capacitor/cli, which uses them to edit these same files.
const require = createRequire(join(APP, "node_modules/@capacitor/cli/package.json"));
const { parseStringPromise } = require("xml2js");
const plist = require("plist");

const read = (path) => readFileSync(join(APP, path), "utf8");
const xmlFiles = (dir) =>
  readdirSync(join(APP, dir), { recursive: true }).filter((f) => f.endsWith(".xml")).map((f) => join(dir, f));

test("every Android XML file, the launch storyboard and Info.plist parse", async () => {
  const files = [
    "android/app/src/main/AndroidManifest.xml",
    ...xmlFiles("android/app/src/main/res"),
    "ios/App/App/Base.lproj/LaunchScreen.storyboard",
  ];
  assert.ok(files.length >= 8);
  for (const file of files) await assert.doesNotReject(parseStringPromise(read(file), { strict: true }), file);
  const info = plist.parse(read("ios/App/App/Info.plist"));
  assert.equal(info.UIUserInterfaceStyle, "Dark");
  assert.equal(info.CFBundleDisplayName, config.appName);
});

test("the App Store icon is a 1024 px square with no transparency", async () => {
  const icon = await sharp(join(APP, "ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png")).metadata();
  assert.deepEqual([icon.width, icon.height, icon.hasAlpha], [1024, 1024, false]);
});

test("the Android adaptive icon's artwork stays inside the safe circle", async () => {
  const { data, info } = await sharp(join(APP, "android/app/src/main/res/mipmap-xxxhdpi/ic_launcher_foreground.png"))
    .raw()
    .toBuffer({ resolveWithObject: true });
  assert.equal(info.width, 432);
  let farthest = 0;
  let opaque = 0;
  for (let y = 0; y < info.height; y++) {
    for (let x = 0; x < info.width; x++) {
      if (data[(y * info.width + x) * info.channels + 3] === 0) continue;
      opaque++;
      farthest = Math.max(farthest, Math.hypot(x + 0.5 - info.width / 2, y + 0.5 - info.height / 2));
    }
  }
  assert.ok(opaque > 0.1 * info.width * info.height, "the foreground is not empty");
  // 66 dp safe circle in the 108 dp layer.
  assert.ok(farthest / info.width <= 33 / 108, `farthest pixel at ${(farthest / info.width).toFixed(3)} of the width`);
});

test("the icon background and launch screens use the web view's colour", async () => {
  const colour = /<color name="ic_launcher_background">(#[0-9A-Fa-f]{6})<\/color>/.exec(read("android/app/src/main/res/values/ic_launcher_background.xml"))?.[1];
  assert.equal(colour?.toLowerCase(), config.backgroundColor);
  assert.match(read("android/app/src/main/res/values/styles.xml"), /<item name="windowSplashScreenBackground">@color\/ic_launcher_background<\/item>/);
  for (const file of ["ios/App/App/Assets.xcassets/Splash.imageset/splash-2732x2732.png", "android/app/src/main/res/drawable/splash.png"]) {
    const { channels } = await sharp(join(APP, file)).stats();
    // One flat colour: every channel's minimum and maximum are equal.
    assert.ok(channels.every((c) => c.min === c.max), `${file} is one colour`);
    const hex = `#${channels.slice(0, 3).map((c) => c.min.toString(16).padStart(2, "0")).join("")}`;
    assert.equal(hex, config.backgroundColor, file);
  }
});

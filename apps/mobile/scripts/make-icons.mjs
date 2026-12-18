#!/usr/bin/env node
// Makes the app icons and launch images from the brand mark (brand/logo/mark.svg), replacing Capacitor's placeholder
// images in place: same file names, same sizes. `npm run icons` after the mark changes.
//
// - iOS: the 1024 px App Store icon (opaque, as Apple requires) and a plain launch screen in the site's background
//   colour (Apple's guidance: a launch screen should look like the app's first screen, not show a logo).
// - Android: the adaptive icon's foreground layer (the artwork alone, inside the 66 dp safe circle of the 108 dp
//   layer; its background is the colour in res/values/ic_launcher_background.xml), the legacy square and round icons,
//   and plain launch images. Android 12+ draws its own launch screen from the icon and the launch theme's
//   windowSplashScreenBackground (res/values/styles.xml).

import { readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

sharp.cache(false); // each launch image is read for its size, then overwritten

const APP = join(dirname(fileURLToPath(import.meta.url)), "..");
const PAPER = "#0f1d18"; // the site's --paper (src/app/theme.css) and the mark's own background
const MARK = readFileSync(join(APP, "../../brand/logo/mark.svg"), "utf8");
const BACKGROUND = `<rect width="64" height="64" fill="${PAPER}"/>`;
if (!MARK.includes(BACKGROUND) || !MARK.includes('viewBox="0 0 64 64"')) {
  throw new Error("brand/logo/mark.svg no longer has the 64-unit grid and background this script expects");
}

/** The whole mark (background included) as an SVG of `size` px. */
const mark = (size) => Buffer.from(MARK.replace('viewBox="0 0 64 64"', `viewBox="0 0 64 64" width="${size}" height="${size}"`));

/**
 * The artwork alone on a transparent square of `size` px, `fraction` of it wide. The artwork is 48 x 44 units of the
 * 64-unit grid, centred on (32, 32), so its corners sit 0.678 x `fraction` of the width from the centre.
 */
function artwork(size, fraction) {
  const span = 48 / fraction;
  const box = `viewBox="${32 - span / 2} ${32 - span / 2} ${span} ${span}" width="${size}" height="${size}"`;
  return Buffer.from(MARK.replace(BACKGROUND, "").replace('viewBox="0 0 64 64"', box));
}

const plain = (width, height) => sharp({ create: { width, height, channels: 3, background: PAPER } }).png({ compressionLevel: 9 });

// iOS
const ios = join(APP, "ios/App/App/Assets.xcassets");
await sharp(mark(1024)).removeAlpha().png({ compressionLevel: 9 }).toFile(join(ios, "AppIcon.appiconset/AppIcon-512@2x.png"));
for (const name of readdirSync(join(ios, "Splash.imageset")).filter((f) => f.endsWith(".png"))) {
  const file = join(ios, "Splash.imageset", name);
  const { width, height } = await sharp(file).metadata();
  await plain(width, height).toFile(file);
}

// Android
const res = join(APP, "android/app/src/main/res");
for (const [density, scale] of Object.entries({ mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 })) {
  const icon = 48 * scale;
  const layer = 108 * scale;
  // 44% wide puts the artwork's farthest corner at 0.298 of the layer from its centre, inside the 66 dp safe circle
  // (0.306) with room for the anti-aliased edge.
  await sharp(artwork(layer, 0.44)).png({ compressionLevel: 9 }).toFile(join(res, `mipmap-${density}/ic_launcher_foreground.png`));
  await sharp(mark(icon)).removeAlpha().png({ compressionLevel: 9 }).toFile(join(res, `mipmap-${density}/ic_launcher.png`));
  const disc = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${icon}" height="${icon}"><circle cx="${icon / 2}" cy="${icon / 2}" r="${icon / 2}" fill="${PAPER}"/></svg>`);
  await sharp(disc).composite([{ input: await sharp(artwork(icon, 0.62)).png().toBuffer() }]).png({ compressionLevel: 9 }).toFile(join(res, `mipmap-${density}/ic_launcher_round.png`));
}
for (const dir of readdirSync(res).filter((d) => d.startsWith("drawable"))) {
  for (const name of readdirSync(join(res, dir)).filter((f) => f === "splash.png")) {
    const file = join(res, dir, name);
    const { width, height } = await sharp(file).metadata();
    await plain(width, height).toFile(file);
  }
}
console.log("Icons and launch images written from brand/logo/mark.svg");

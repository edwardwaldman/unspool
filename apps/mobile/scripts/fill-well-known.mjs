#!/usr/bin/env node
// Fills the universal-link (iOS) and App Links (Android) templates in apps/mobile/well-known/ with the owner's
// Apple Team ID and Android signing-certificate fingerprint, checks the result, and writes it out.
//
//   npm run well-known -- --team-id <TEAM_ID> --sha256 <FINGERPRINT> [--sha256 <ANOTHER>] [--out <dir>]
//
// Without --out it prints both files. With --out ../../public/.well-known it writes them where the website serves
// them, which is a website change: do it in the pull request that also serves them as application/json with no
// redirect (README.md, "Universal links and App Links").
//
// Where the values are:
// - Team ID: developer.apple.com > Account > Membership details (10 letters and digits).
// - SHA-256 fingerprint: Play Console > the app > Test and release > App integrity > App signing > "App signing key
//   certificate". Add the upload key's fingerprint as a second --sha256 only if you also install builds you sign
//   yourself; debug builds have their own (./gradlew signingReport).

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { parseArgs } from "node:util";

export const TEAM_PLACEHOLDER = "__APPLE_TEAM_ID__";
export const FINGERPRINT_PLACEHOLDER = "__ANDROID_SHA256_FINGERPRINT__";
export const TEMPLATE_DIR = join(dirname(fileURLToPath(import.meta.url)), "..", "well-known");
export const AASA = "apple-app-site-association";
export const ASSETLINKS = "assetlinks.json";

/** An Apple Team ID: exactly 10 letters and digits, upper case. Throws on anything else. */
export function normaliseTeamId(value) {
  const id = String(value ?? "").trim().toUpperCase();
  if (!/^[A-Z0-9]{10}$/.test(id)) throw new Error(`Not an Apple Team ID (10 letters and digits): "${value}"`);
  return id;
}

/** A SHA-256 certificate fingerprint as Google writes it: 32 upper-case hex pairs joined by colons. */
export function normaliseFingerprint(value) {
  const hex = String(value ?? "").trim().replace(/:/g, "").toUpperCase();
  if (!/^[0-9A-F]{64}$/.test(hex)) throw new Error(`Not a SHA-256 fingerprint (32 hex pairs): "${value}"`);
  if (/^0+$/.test(hex)) throw new Error("The fingerprint is all zeros");
  return hex.match(/../g).join(":");
}

/** Both files, filled. Throws if a value is malformed or a placeholder would be left behind. */
export function fill({ teamId, fingerprints, templateDir = TEMPLATE_DIR }) {
  const team = normaliseTeamId(teamId);
  const prints = [...new Set((fingerprints ?? []).map(normaliseFingerprint))];
  if (prints.length === 0) throw new Error("At least one --sha256 fingerprint is needed");

  const aasa = JSON.parse(readFileSync(join(templateDir, AASA), "utf8"));
  const withTeam = (appId) => appId.replace(TEAM_PLACEHOLDER, team);
  for (const detail of aasa.applinks.details) detail.appIDs = detail.appIDs.map(withTeam);
  aasa.webcredentials.apps = aasa.webcredentials.apps.map(withTeam);

  const assetlinks = JSON.parse(readFileSync(join(templateDir, ASSETLINKS), "utf8"));
  for (const statement of assetlinks) statement.target.sha256_cert_fingerprints = prints;

  const files = {
    [AASA]: `${JSON.stringify(aasa, null, 2)}\n`,
    [ASSETLINKS]: `${JSON.stringify(assetlinks, null, 2)}\n`,
  };
  for (const [name, text] of Object.entries(files)) {
    if (/__[A-Z0-9_]+__/.test(text)) throw new Error(`${name} still has a placeholder`);
  }
  return files;
}

function main() {
  const { values } = parseArgs({
    options: {
      "team-id": { type: "string" },
      sha256: { type: "string", multiple: true },
      out: { type: "string" },
    },
  });
  let files;
  try {
    files = fill({ teamId: values["team-id"], fingerprints: values.sha256 });
  } catch (error) {
    console.error(`fill-well-known: ${error.message}`);
    console.error("Usage: npm run well-known -- --team-id <TEAM_ID> --sha256 <FINGERPRINT> [--sha256 ...] [--out <dir>]");
    process.exitCode = 1;
    return;
  }
  if (!values.out) {
    for (const [name, text] of Object.entries(files)) process.stdout.write(`--- ${name}\n${text}`);
    return;
  }
  const out = resolve(values.out);
  mkdirSync(out, { recursive: true });
  for (const [name, text] of Object.entries(files)) writeFileSync(join(out, name), text);
  console.log(`Wrote ${AASA} and ${ASSETLINKS} to ${out}`);
  console.log("Serve both as Content-Type: application/json with no redirect, then check with: curl -I https://www.unspool.cc/.well-known/" + AASA);
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) main();

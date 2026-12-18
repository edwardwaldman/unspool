// Checks the universal-link / App Links templates and the script that fills them in.

import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import config from "../capacitor.config.ts";
import {
  AASA,
  ASSETLINKS,
  FINGERPRINT_PLACEHOLDER,
  TEAM_PLACEHOLDER,
  TEMPLATE_DIR,
  fill,
  normaliseFingerprint,
  normaliseTeamId,
} from "../scripts/fill-well-known.mjs";

const SCRIPT = fileURLToPath(new URL("../scripts/fill-well-known.mjs", import.meta.url));
const template = (name) => JSON.parse(readFileSync(join(TEMPLATE_DIR, name), "utf8"));
// Made-up values in the right shape, for tests only.
const TEAM = "AB12CD34EF";
const PRINT = Array.from({ length: 32 }, (_, i) => (i * 7 + 16).toString(16).toUpperCase().padStart(2, "0")).join(":");

/**
 * Apple's documented matching for applinks components, as a model: components are tried in order and the first
 * that matches decides; "*" is any run of characters, "?" one character; every query item named in "?" must be
 * present and match. Returns true when the link would open the app.
 */
function opensApp(components, link) {
  const url = new URL(link, "https://www.unspool.cc");
  const glob = (pattern) => new RegExp(`^${pattern.replace(/[.+^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*").replace(/\?/g, ".")}$`);
  for (const c of components) {
    if (c["/"] && !glob(c["/"]).test(url.pathname)) continue;
    const query = c["?"] ?? {};
    if (!Object.entries(query).every(([key, pattern]) => url.searchParams.has(key) && glob(pattern).test(url.searchParams.get(key)))) continue;
    return !c.exclude;
  }
  return false;
}

test("both templates are JSON with only the two placeholders, both for app id " + config.appId, () => {
  const aasa = template(AASA);
  const links = template(ASSETLINKS);
  const appIds = [...aasa.applinks.details.flatMap((d) => d.appIDs), ...aasa.webcredentials.apps];
  assert.ok(appIds.length >= 2);
  for (const id of appIds) assert.equal(id, `${TEAM_PLACEHOLDER}.${config.appId}`);
  assert.equal(links.length, 1);
  assert.equal(links[0].target.namespace, "android_app");
  assert.equal(links[0].target.package_name, config.appId);
  assert.deepEqual(links[0].target.sha256_cert_fingerprints, [FINGERPRINT_PLACEHOLDER]);
  assert.deepEqual(links[0].relation.sort(), ["delegate_permission/common.get_login_creds", "delegate_permission/common.handle_all_urls"]);
});

test("emailed links, reels, shares and app pages open the app; web sign-in returns and the rest of the site don't", () => {
  const { components } = template(AASA).applinks.details[0];
  const cases = {
    "/auth/callback?code=abc123&next=%2Fstudio": false,
    "/auth/callback?token_hash=abc&type=recovery": true,
    "/auth/callback?token_hash=abc&type=magiclink": true,
    "/auth/confirm": true,
    "/s/0b9c6d1e": true,
    "/r/cell-biology": true,
    "/app/start": true,
    "/": false,
    "/studio": false,
    "/pricing": false,
    "/profile": false,
    "/owner": false,
    "/api/checkout": false,
    "/.well-known/apple-app-site-association": false,
  };
  for (const [link, expected] of Object.entries(cases)) assert.equal(opensApp(components, link), expected, link);
});

test("fill() puts the owner's values in and leaves no placeholder", () => {
  const files = fill({ teamId: ` ${TEAM.toLowerCase()} `, fingerprints: [PRINT.toLowerCase(), PRINT.replace(/:/g, "")] });
  const aasa = JSON.parse(files[AASA]);
  assert.deepEqual(aasa.applinks.details[0].appIDs, [`${TEAM}.${config.appId}`]);
  assert.deepEqual(aasa.webcredentials.apps, [`${TEAM}.${config.appId}`]);
  // The same fingerprint written two ways counts once.
  assert.deepEqual(JSON.parse(files[ASSETLINKS])[0].target.sha256_cert_fingerprints, [PRINT]);
  for (const text of Object.values(files)) assert.doesNotMatch(text, /__[A-Z0-9_]+__/);
});

test("malformed values are refused", () => {
  for (const bad of ["", "ABC", "AB12CD34EF1", "AB12-D34EF", TEAM_PLACEHOLDER]) assert.throws(() => normaliseTeamId(bad), /Team ID/);
  for (const bad of ["", "AB:CD", PRINT.slice(3), `${PRINT}:00`, PRINT.replace("10", "ZZ"), FINGERPRINT_PLACEHOLDER]) {
    assert.throws(() => normaliseFingerprint(bad), /fingerprint/);
  }
  assert.throws(() => normaliseFingerprint("00".repeat(32)), /zeros/);
  assert.throws(() => fill({ teamId: TEAM, fingerprints: [] }), /fingerprint/);
});

test("the command writes both files with --out and refuses bad input without writing", () => {
  const dir = mkdtempSync(join(tmpdir(), "unspool-well-known-"));
  try {
    const ok = spawnSync(process.execPath, [SCRIPT, "--team-id", TEAM, "--sha256", PRINT, "--out", dir], { encoding: "utf8" });
    assert.equal(ok.status, 0, ok.stderr);
    assert.equal(JSON.parse(readFileSync(join(dir, AASA), "utf8")).webcredentials.apps[0], `${TEAM}.${config.appId}`);
    assert.equal(JSON.parse(readFileSync(join(dir, ASSETLINKS), "utf8"))[0].target.sha256_cert_fingerprints[0], PRINT);

    const empty = join(dir, "refused");
    const bad = spawnSync(process.execPath, [SCRIPT, "--team-id", "nope", "--sha256", PRINT, "--out", empty], { encoding: "utf8" });
    assert.equal(bad.status, 1);
    assert.match(bad.stderr, /Team ID/);
    assert.equal(existsSync(empty), false);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

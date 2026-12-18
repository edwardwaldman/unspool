// Small guards the rest relies on (lib/config.ts, lib/email.ts): the post-sign-in redirect only ever stays on this
// site, limits from the environment can't be switched off by a typo, accepted upload types, and the address check
// used before any email is sent.
import "./helpers/env.mts";
import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { envLimit, extensionOf, isAccepted, safeNextPath, siteUrl } from "../../src/lib/config.ts";
import { validEmail } from "../../src/lib/email.ts";

describe("safeNextPath (where sign-in sends you next)", () => {
  test("same-site paths are kept, with their query and hash", () => {
    assert.equal(safeNextPath("/studio"), "/studio");
    assert.equal(safeNextPath("/s/abc?reel=2#top"), "/s/abc?reel=2#top");
  });
  test("anything that leaves the site falls back", () => {
    for (const bad of ["https://evil.example", "//evil.example", "/\\evil.example", "/\t/evil.example", "\\\\evil.example", "javascript:alert(1)", "evil.example", "", null, undefined]) {
      assert.equal(safeNextPath(bad as string | null | undefined), "/", JSON.stringify(bad));
    }
    assert.equal(safeNextPath("//evil.example", "/studio"), "/studio", "the caller's fallback");
  });
});

describe("envLimit", () => {
  test("a whole number within bounds is used; typos, negatives and huge values fall back", () => {
    const name = "UNSPOOL_TEST_LIMIT";
    const cases: [string | undefined, number][] = [["7", 7], [" 12 ", 12], ["0", 0], [undefined, 3], ["", 3], ["abc", 3], ["5x", 3], ["-1", 3], ["2.5", 3], ["1e3", 3], ["101", 3]];
    for (const [raw, want] of cases) {
      if (raw === undefined) delete process.env[name];
      else process.env[name] = raw;
      assert.equal(envLimit(name, 3, 100), want, JSON.stringify(raw));
    }
    delete process.env[name];
  });
});

describe("uploads and addresses", () => {
  test("accepted file types", () => {
    for (const ok of ["notes.pdf", "Deck.PPTX", "a.docx", "photo.JPEG", "x.md"]) assert.ok(isAccepted(ok), ok);
    for (const bad of ["virus.exe", "notes.pdf.exe", "pdf", "archive.zip", "page.html"]) assert.ok(!isAccepted(bad), bad);
    assert.equal(extensionOf("a.b.PDF"), "pdf");
  });
  test("validEmail", () => {
    for (const ok of ["a@b.co", "first.last+tag@school.example.edu"]) assert.ok(validEmail(ok), ok);
    for (const bad of ["", "a@b", "a b@c.com", "a@b.c", "<a@b.com>", "a@b.com, c@d.com", `${"a".repeat(250)}@b.com`, 'a"@b.com']) assert.ok(!validEmail(bad), bad);
  });
  test("siteUrl is the configured site, without a trailing slash", () => {
    assert.equal(siteUrl(), "https://www.unspool.test");
    const saved = process.env.NEXT_PUBLIC_SITE_URL;
    process.env.NEXT_PUBLIC_SITE_URL = "https://example.test/";
    try {
      assert.equal(siteUrl(), "https://example.test");
    } finally {
      process.env.NEXT_PUBLIC_SITE_URL = saved;
    }
  });
});

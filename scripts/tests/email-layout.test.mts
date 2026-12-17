// The email layout every Unspool email goes through (lib/email-layout.ts letter() and compose()): small enough that
// Gmail never clips it (it cuts messages over ~102 KB, hiding the footer and its unsubscribe link), an unsubscribe
// link in the footer and the plain text whenever one is given, and anything a person typed escaped, never markup.
import "./helpers/env.mts";
import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { compose, letter } from "../../src/lib/email-layout.ts";
import { nudgeLetter } from "../../src/lib/checkout-nudge-letter.ts";
import { welcomeLetter } from "../../src/lib/welcome-email.ts";
import { changeThanks, subscriptionThanks, topupThanks } from "../../src/lib/thank-you.ts";

const KB = 1024;
const UNSUB = "https://www.unspool.test/api/unsubscribe?e=c3R1ZGVudEBleGFtcGxlLnRlc3Q&t=abc123";
const bytes = (s: string) => Buffer.byteLength(s, "utf8");
const HOSTILE = `<img src=x onerror="alert(1)"> & <script>alert('x')</script>`;

describe("size", () => {
  test("real emails stay far under Gmail's clipping limit (100 KB)", () => {
    const mails = {
      nudge: nudgeLetter("https://www.unspool.test/s/123", UNSUB),
      broadcast: compose("What's new at Unspool", Array.from({ length: 12 }, (_, i) => `Paragraph ${i + 1}: ${"Reels from your notes. ".repeat(12)}`).join("\n\n"), "You're getting this because you have an Unspool account.", { unsubscribe: UNSUB }),
      welcome: welcomeLetter(),
      thanksPlus: subscriptionThanks("plus", false, true),
      thanksUltraYearly: subscriptionThanks("ultra", true, false),
      planChange: changeThanks("pro", false),
      topup: topupThanks(400),
      everything: letter({ subject: "All parts", hero: "trial", headline: "Every part at once", body: ["One", "Two", "Three"], code: "123456", list: ["a", "b", "c", "d", "e"], button: { label: "Go", url: "https://www.unspool.test" }, after: ["After"], footer: "Footer", unsubscribe: UNSUB }),
    };
    for (const [name, m] of Object.entries(mails)) {
      assert.ok(bytes(m.html) < 100 * KB, `${name}: ${(bytes(m.html) / KB).toFixed(1)} KB of HTML`);
      assert.ok(bytes(m.text) < 100 * KB, `${name}: plain text size`);
    }
  });
});

describe("unsubscribe", () => {
  test("given a link: it is in the footer, in the plain text and on the Mail for the List-Unsubscribe header", () => {
    const m = letter({ subject: "News", headline: "News", body: ["Hello"], footer: "Footer text", unsubscribe: UNSUB });
    const href = UNSUB.replace(/&/g, "&amp;");
    assert.ok(m.html.includes(`href="${href}"`), "an <a href> to the link");
    assert.match(m.html, />Unsubscribe<\/a>/);
    assert.ok(m.text.endsWith(`Unsubscribe: ${UNSUB}`), "the last line of the plain text");
    assert.equal(m.unsubscribe, UNSUB);
  });
  test("the checkout nudge carries the recipient's link", () => {
    const m = nudgeLetter("https://www.unspool.test/studio", UNSUB);
    assert.equal(m.unsubscribe, UNSUB);
    assert.ok(m.text.includes(UNSUB));
  });
  test("no link given: no Unsubscribe line and no header", () => {
    const m = letter({ subject: "Your code", headline: "Your code", body: ["Use it soon"], footer: "Footer" });
    assert.ok(!/Unsubscribe/.test(m.html) && !/Unsubscribe/.test(m.text));
    assert.equal("unsubscribe" in m, false);
  });
});

describe("escaping", () => {
  test("headline, paragraphs, list, code, footer, preview and alt text are escaped", () => {
    const m = letter({ subject: HOSTILE, preview: HOSTILE, hero: "brand", heroAlt: HOSTILE, headline: HOSTILE, body: [HOSTILE], code: HOSTILE, list: [HOSTILE], button: { label: HOSTILE, url: `https://www.unspool.test/?q="><script>` }, after: [HOSTILE], footer: HOSTILE, unsubscribe: `${UNSUB}"><script>` });
    assert.ok(!m.html.includes("<script"), "no script tag");
    assert.ok(!/<img src=x/i.test(m.html), "no injected img");
    assert.ok(!m.html.includes('onerror="'), "no event handler attribute");
    assert.ok(m.html.includes("&lt;script&gt;alert(&#39;x&#39;)&lt;/script&gt;"), "shown as text");
    assert.ok(m.html.includes("<title>&lt;img src=x onerror=&quot;alert(1)&quot;&gt;"), "the subject in <title>");
    // Every attribute value stays one attribute: no raw quote from the input closes it early.
    for (const [, value] of m.html.matchAll(/(?:href|alt)="([^"]*)"/g)) assert.ok(!/[<>]/.test(value), `attribute value ${value.slice(0, 60)}`);
  });
  test("links found in typed text become links, but can't break out of their attribute", () => {
    const m = letter({ subject: "s", headline: "h", body: [`See https://example.test/a"onmouseover="alert(1) and mail me@example.test.`], footer: "f" });
    assert.ok(!m.html.includes('"onmouseover="'), "the quote stayed escaped inside the link");
    // The link ends before the ")" (trailing punctuation stays outside it) and the quotes are entities inside it.
    assert.match(m.html, /<a href="https:\/\/example\.test\/a&quot;onmouseover=&quot;alert\(1" style=/);
    assert.match(m.html, /<a href="mailto:me@example\.test"/);
  });
  test("an owner broadcast (compose) escapes the subject and message and keeps its paragraphs", () => {
    const m = compose(`Hi <b>all</b>`, `First <i>line</i>\n\nSecond & last`, "Footer");
    assert.ok(m.html.includes("Hi &lt;b&gt;all&lt;/b&gt;"));
    assert.ok(m.html.includes("First &lt;i&gt;line&lt;/i&gt;") && m.html.includes("Second &amp; last"));
    assert.ok(!m.html.includes("<b>all</b>") && !m.html.includes("<i>line</i>"));
    assert.equal(m.text.split("\n\n").slice(1, 3).join("|"), "First <i>line</i>|Second & last", "plain text keeps the words as typed");
  });
});

describe("layout", () => {
  test("plain text has the headline, body, button link and footer in order", () => {
    const m = letter({ subject: "S", headline: "Head", body: ["Body one", "Body two"], button: { label: "Open", url: "https://www.unspool.test/x" }, after: ["Later"], footer: "Foot" });
    assert.equal(m.text, "Head\n\nBody one\n\nBody two\n\nOpen: https://www.unspool.test/x\n\nLater\n\n--\nFoot");
    assert.equal(m.subject, "S");
  });
  test("the preview line is the first paragraph, one line, at most 140 characters", () => {
    const m = letter({ subject: "S", headline: "H", body: [`${"word ".repeat(60)}\nsecond line`], footer: "F" });
    const preview = /<div style="display:none[^>]*>([^&]*)/.exec(m.html)?.[1] ?? "";
    assert.ok(preview.length <= 140 && !preview.includes("\n"), `preview is ${preview.length} chars`);
  });
  test("images come from the live site, whatever deployment sends", () => {
    const m = letter({ subject: "S", hero: "ready", headline: "H", body: ["b"], footer: "F" });
    assert.match(m.html, /src="https:\/\/www\.unspool\.cc\/email\/ready\.gif"/);
    assert.match(m.html, /src="https:\/\/www\.unspool\.cc\/email-logo\.png"/);
  });
});

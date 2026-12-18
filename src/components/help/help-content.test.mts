// Checks that the help center says only what the code and the Terms say.
// Run: node --experimental-transform-types --no-warnings --import ./scripts/lib/ts-register.mjs src/components/help/help-content.test.mts
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { ACCEPTED_EXTENSIONS } from "@/lib/config";
import { TRIAL_PAGES_MESSAGE } from "@/lib/plans";
import { HELP_ARTICLES, TERMS_SECTIONS, faqJsonLd, fileTypeLines, said, type Block } from "./articles";
import { MIRRORED } from "./facts";
import { HELP_SLUGS } from "./slugs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
const read = (file: string) => readFileSync(path.join(ROOT, file), "utf8");
/** Source text with \uXXXX escapes decoded (pipeline.ts writes its curly quotes that way). */
const source = (file: string) => read(file).replace(/\\u([0-9a-fA-F]{4})/g, (_, h: string) => String.fromCharCode(parseInt(h, 16)));
const squash = (s: string) => s.replace(/\s+/g, " ").trim();

/** The Terms page as readable text: the contact address filled in, JSX tags and line breaks gone. */
function termsText() {
  return squash(
    read("src/app/terms/page.tsx")
      .replace(/<Mail to=\{CONTACT\} \/>/g, "hello@unspool.cc")
      .replace(/<See id="[^"]+" \/>/g, "§")
      .replace(/\{" "\}/g, " ")
      .replace(/<[^>]+>/g, ""),
  );
}

const blocks = () => HELP_ARTICLES.flatMap((a) => a.questions.flatMap((q) => q.a.map((b) => ({ a, q, b }))));
const textsOf = (b: Block): string[] => ("p" in b ? [b.p] : "steps" in b ? b.steps : "list" in b ? b.list : []);
const allText = () => HELP_ARTICLES.flatMap((a) => [a.intro, ...a.questions.flatMap((q) => q.a.flatMap(textsOf))]);

test("every quote from the Terms is word for word", () => {
  const terms = termsText();
  const quotes = blocks().filter(({ b }) => "quote" in b);
  assert.ok(quotes.length >= 10, "the refunds page quotes the Terms");
  for (const { a, b } of quotes) {
    const quote = (b as Extract<Block, { quote: string }>).quote;
    assert.ok(terms.includes(squash(quote)), `${a.slug}: not in the Terms word for word: ${quote.slice(0, 80)}…`);
  }
});

test("the Terms sections cited exist under those titles", () => {
  const src = read("src/app/terms/page.tsx");
  for (const [id, title] of Object.entries(TERMS_SECTIONS)) assert.ok(src.includes(`{ id: "${id}", title: "${title}" }`), `terms section ${id} "${title}"`);
});

test("every app message quoted is the app's own wording", () => {
  const says = blocks().filter(({ b }) => "says" in b);
  assert.ok(says.length >= 15);
  for (const { a, b } of says) {
    const { says: msg, src } = b as Extract<Block, { says: unknown }>;
    if (msg === TRIAL_PAGES_MESSAGE) continue; // imported from plans.ts itself
    const text = source(src);
    for (const part of Array.isArray(msg) ? msg : [msg]) assert.ok(text.includes(part), `${a.slug}: "${part}" not found in ${src}`);
  }
});

test("numbers mirrored from literals still match their source", () => {
  for (const [key, fact] of Object.entries(MIRRORED)) {
    assert.ok(read(fact.file).includes(fact.source), `${key}: ${fact.file} no longer has \`${fact.source}\``);
    // As a whole number: 9 mustn't pass against a source line that says 90.
    assert.ok(new RegExp(`\\b${fact.value}\\b`).test(fact.source), `${key}: the value isn't the one in its source line`);
  }
});

test("the buttons and rules the answers describe are in the code", () => {
  const claims: [string, string, string][] = [
    ["cancel step 1 (phone)", "src/components/studio/account-menu.tsx", "Manage account"],
    ["cancel step 1 (iPads get the phone layout, with the menu)", "src/components/ui/use-media.ts", 'hasAttribute("data-ipad") ? "desktop" : "mobile"'],
    ["cancel step 1 (computer)", "src/components/shell/app-shell.tsx", "onClick={openAccount}"],
    ["cancel step 2", "src/components/account/account-modal.tsx", '"Manage or cancel subscription"'],
    ["profile billing button", "src/app/profile/page.tsx", '"Manage subscription"'],
    ["trial emails link to the profile", "src/lib/trial-notice.ts", "/profile and tap Manage subscription"],
    ["cancel takes effect at period end", "src/lib/stripe.ts", 'subscription_cancel: { enabled: true, mode: "at_period_end"'],
    ["billing email can be changed", "src/lib/stripe.ts", 'allowed_updates: ["email" as const'],
    ["card needed for the trial", "src/app/api/checkout/route.ts", 'payment_method_collection: "always"'],
    ["$0 when the trial starts", "src/app/api/checkout/route.ts", "trial_period_days: TRIAL.days"],
    ["one trial per card", "src/lib/stripe.ts", '"second trial on this card"'],
    ["one trial per account", "src/app/api/checkout/route.ts", '"You\'ve already used your free trial. Upgrade to keep going."'],
    ["account delete refused while a plan can charge", "src/lib/account-delete.ts", 'code: "subscription_active"'],
    ["delete needs a sign-in from the last day", "src/app/api/account/route.ts", "> 24 * 3600"],
    ["delete asks for DELETE", "src/components/account/account-modal.tsx", "Type DELETE to confirm"],
    ["delete account row", "src/components/account/account-modal.tsx", 'title="Delete account"'],
    ["delete a document from Studio", "src/components/studio/studio.tsx", '{editing ? "Done" : "Edit"}'],
    ["delete a document from its menu", "src/components/reel/more-sheet.tsx", "Delete this document"],
    ["HEIC photos converted where the browser can", "src/components/upload/use-uploader.ts", "isHeic(picked.name, picked.type) ? await shrinkImage(picked) : picked"],
    ["trial uploads per day", "src/app/api/uploads/route.ts", "trialing ? LIMITS.trialUploadsPerDay"],
    ["trial reels", "src/lib/credits.ts", "Math.min(TRIAL.maxReels, PLANS[tier].credits)"],
    ["trial runs on the trial features' tier", "src/lib/credits.ts", "const tier: Tier = onTrial ? TRIAL.features : paidTier;"],
    ["page and word limits by tier", "src/lib/pipeline.ts", "maxWords: maxWordsFor(ent.tier),"],
    ["long trial documents turned down", "src/lib/pipeline.ts", "throw new ExtractionError(TRIAL_PAGES_MESSAGE)"],
    ["a shortened document says trimmed (desktop workbench)", "src/components/spool/workbench.tsx", 'spool?.truncated ? "trimmed" : null'],
    ["the operator can open a document's reels (Privacy Policy)", "src/app/privacy/page.tsx", "can open a document’s reels to help, fix or protect the Service"],
    ["…and doesn't browse documents otherwise (Privacy Policy)", "src/app/privacy/page.tsx", "We do not browse people’s documents for any other reason"],
  ];
  for (const [what, file, needle] of claims) assert.ok(read(file).includes(needle), `${what}: ${file} no longer has ${needle}`);
});

test("formats the files page says aren't read directly really aren't accepted", () => {
  for (const ext of ["doc", "ppt", "heic", "key", "pages"]) assert.ok(!(ACCEPTED_EXTENSIONS as readonly string[]).includes(ext), ext);
  const lines = fileTypeLines().join(" ");
  for (const ext of ACCEPTED_EXTENSIONS) assert.ok(lines.includes(`.${ext}`), `.${ext} missing from the file types list`);
  assert.ok(fileTypeLines(["pdf", "xyz"]).at(-1)?.includes(".xyz"), "an unknown new type is still listed");
});

test("every link goes somewhere real", () => {
  const sectionIds = (file: string) => new Set([...read(file).matchAll(/\{ id: "([a-z-]+)", title:/g)].map((m) => m[1]));
  const anchors: Record<string, Set<string>> = { "/terms": sectionIds("src/app/terms/page.tsx"), "/privacy": sectionIds("src/app/privacy/page.tsx") };
  for (const a of HELP_ARTICLES) anchors[`/help/${a.slug}`] = new Set(a.questions.map((q) => q.id));
  const links = allText().flatMap((t) => [...t.matchAll(/\]\(([^)\s]+)\)/g)].map((m) => m[1]));
  assert.ok(links.length > 20);
  for (const href of links) {
    if (href.startsWith("mailto:")) {
      assert.equal(href, "mailto:hello@unspool.cc");
      continue;
    }
    assert.ok(href.startsWith("/"), `external link: ${href}`);
    const [route, hash] = href.split("#");
    const page = route.startsWith("/help/") ? HELP_ARTICLES.some((a) => `/help/${a.slug}` === route) : existsSync(path.join(ROOT, "src/app", route, "page.tsx"));
    assert.ok(page, `no page for ${href}`);
    if (hash) assert.ok(anchors[route]?.has(hash), `no #${hash} on ${route}`);
  }
});

test("FAQPage structured data matches the visible questions, as plain text", () => {
  const slugs = new Set<string>();
  for (const a of HELP_ARTICLES) {
    assert.ok(!slugs.has(a.slug), `duplicate slug ${a.slug}`);
    slugs.add(a.slug);
    const ids = a.questions.map((q) => q.id);
    assert.equal(new Set(ids).size, ids.length, `${a.slug}: duplicate question ids`);
    const ld = faqJsonLd(a);
    assert.equal(ld.mainEntity.length, a.questions.length);
    for (const [i, item] of ld.mainEntity.entries()) {
      assert.equal(item.name, a.questions[i].q);
      const text = item.acceptedAnswer.text;
      assert.ok(text.length > 40, `${a.slug}#${a.questions[i].id}: answer too short`);
      assert.ok(!/\]\(|\*\*/.test(text), `${a.slug}#${a.questions[i].id}: markup left in the structured data`);
    }
    assert.ok(a.description.length >= 70 && a.description.length <= 170, `${a.slug}: description is ${a.description.length} characters`);
  }
});

test("the light slug list matches the articles", () => {
  assert.deepEqual(HELP_ARTICLES.map((a) => a.slug), [...HELP_SLUGS]);
});

test("privacy answers promise no more than the Privacy Policy", () => {
  // The policy's operator access (/privacy#operator-access): the person who runs Unspool can open a document's reels.
  const everything = allText().join(" ");
  assert.ok(!/\bonly you\b|\bnobody else\b|\bno one else\b/i.test(everything), "says no one else can see a document, but the operator can");
  assert.ok(everything.includes("(/privacy#operator-access)"), "the privacy answers point to the operator-access section");
});

test("no unreleased feature, no hard-coded price", () => {
  const everything = JSON.stringify(HELP_ARTICLES);
  assert.ok(!/ask a parent|parent link|\/pay\b/i.test(everything), "mentions the unreleased parent payment link");
  assert.ok(!/\$\d+\.\d\d/.test(everything), "prices belong on /pricing");
  assert.equal(said(["a ", " b"]), "a … b");
});

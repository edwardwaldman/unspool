// SEO check for the comparison and use-case pages (src/components/landing/seo/pages.ts) and public/llms.txt.
//
// Static checks (no server): title and description lengths, links between pages, FAQ lists, llms.txt facts.
// Page checks (needs a running server): the rendered <title> (at most 60 characters with the site suffix), meta
// description (at most 155), canonical and Open Graph URLs, the link-preview images (PNG, 1200x630), one <h1>, no
// noindex, internal links that answer 200, no prices and no "best"/"#1" wording, and the structured data:
// - valid schema.org: every @type and every property is checked against the vocabulary (below, or --vocab);
// - FAQPage only with questions that are visible on the page, and exactly the page's own question list;
// - a BreadcrumbList that ends at the page's canonical URL, with its names shown in the visible breadcrumb;
// - a WebApplication or SoftwareApplication with a $0 offer and no paid price.
//
//   next dev -p 3000   (or next start)
//   node --experimental-strip-types --no-warnings --import ./scripts/lib/ts-register.mjs scripts/seo-check.mts \
//     [http://localhost:3000] [--static] [--fetch-links] [--vocab node_modules/schema-dts/dist/schema.d.ts]
//
// --static runs only the checks that need no server. Links to the pages checked here are always fetched; links to
// the rest of the site are matched against the app's routes (src/app, and the /learn topics), because fetching them
// makes a dev server compile the whole site. --fetch-links fetches those too (use it against next start or a preview).
// A preview behind Vercel's deployment protection needs the project's protection bypass secret: set
// VERCEL_AUTOMATION_BYPASS_SECRET and every request sends it in the x-vercel-protection-bypass header.
// --vocab checks properties against the whole schema.org vocabulary as published in the schema-dts package's
// schema.d.ts, instead of the subset below.

import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { CHECKED, SEO_PAGES, type SeoPage } from "@/components/landing/seo/pages";
import { SEO_SITE } from "@/components/landing/seo/structured-data";
import { guideBySlug } from "@/lib/guides";
import { FREE_REEL_INTERVAL_MIN, FREE_REELS_PER_DAY, PLANS } from "@/lib/plans";
import { topicBySlug } from "@/lib/topics";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const flag = (name: string) => args.includes(name);
const option = (name: string) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
};
const BASE = (args.find((a, i) => /^https?:\/\//.test(a) && args[i - 1] !== "--vocab") ?? "http://localhost:3000").replace(/\/$/, "");
const TITLE_MAX = 60;
const DESCRIPTION_MAX = 155;
const SUFFIX = " - Unspool"; // the root layout's title template

const failures: string[] = [];
let passes = 0;
function check(ok: unknown, what: string) {
  if (ok) passes++;
  else failures.push(what);
}

// ---------- schema.org vocabulary ----------
// The types these pages (and the root layout's sitewide graph) use, each mapped to its properties. Generated on
// 17 Dec 2026 from schema-dts 2.1.0 (dist/schema.d.ts, built from the schema.org vocabulary): for every type, the
// interface its "Leaf" extends; for every interface, its parents and its own properties. A type missing here fails
// the check: add it from schema.org (or run with --vocab) rather than loosening the check.
const VOCAB_TYPES: Record<string, string> = {
  Thing: "ThingBase",
  CreativeWork: "CreativeWorkBase",
  WebPage: "WebPageBase",
  FAQPage: "WebPageBase",
  Question: "QuestionBase",
  Answer: "AnswerBase",
  Comment: "CommentBase",
  ItemList: "ItemListBase",
  BreadcrumbList: "ItemListBase",
  ListItem: "ListItemBase",
  SoftwareApplication: "SoftwareApplicationBase",
  WebApplication: "WebApplicationBase",
  Offer: "OfferBase",
  Organization: "OrganizationBase",
  WebSite: "WebSiteBase",
};
const VOCAB_BASES: Record<string, { parents: string[]; own: string }> = {
  ThingBase: { parents: [], own: "additionalType alternateName description disambiguatingDescription identifier image mainEntityOfPage name owner potentialAction sameAs subjectOf url" },
  CreativeWorkBase: { parents: ["ThingBase"], own: "about abstract accessibilityAPI accessibilityControl accessibilityFeature accessibilityHazard accessibilitySummary accessMode accessModeSufficient accountablePerson acquireLicensePage aggregateRating alternativeHeadline archivedAt assesses associatedMedia audience audio author award awards character citation comment commentCount conditionsOfAccess contentLocation contentRating contentReferenceTime contributor copyrightHolder copyrightNotice copyrightYear correction countryOfOrigin creativeWorkStatus creator creditText dateCreated dateModified datePublished digitalSourceType discussionUrl displayLocation editEIDR editor educationalAlignment educationalLevel educationalUse encoding encodingFormat encodings exampleOfWork expires fileFormat funder funding genre hasPart headline inLanguage interactionStatistic interactivityType interpretedAsClaim isAccessibleForFree isBasedOn isBasedOnUrl isFamilyFriendly isPartOf keywords learningResourceType license locationCreated mainEntity maintainer material materialExtent mentions offers pattern position producer provider publication publisher publisherImprint publishingPrinciples recordedAt releasedEvent review reviews schemaVersion sdDatePublished sdLicense sdPublisher size sourceOrganization spatial spatialCoverage sponsor teaches temporal temporalCoverage text thumbnail thumbnailUrl timeRequired translationOfWork translator typicalAgeRange usageInfo version video wordCount workExample workTranslation" },
  WebPageBase: { parents: ["CreativeWorkBase"], own: "breadcrumb lastReviewed mainContentOfPage primaryImageOfPage relatedLink reviewedBy significantLink significantLinks speakable specialty" },
  QuestionBase: { parents: ["CommentBase"], own: "acceptedAnswer answerCount eduQuestionType parentItem suggestedAnswer" },
  CommentBase: { parents: ["CreativeWorkBase"], own: "downvoteCount parentItem sharedContent upvoteCount" },
  AnswerBase: { parents: ["CommentBase"], own: "answerExplanation parentItem" },
  ItemListBase: { parents: ["ThingBase"], own: "aggregateElement itemListElement itemListOrder numberOfItems" },
  ListItemBase: { parents: ["ThingBase"], own: "item nextItem position previousItem" },
  SoftwareApplicationBase: { parents: ["CreativeWorkBase"], own: "applicationCategory applicationSubCategory applicationSuite availableOnDevice countriesNotSupported countriesSupported device downloadUrl featureList fileSize installUrl memoryRequirements operatingSystem permissions processorRequirements releaseNotes requirements runtimePlatform screenshot softwareAddOn softwareHelp softwareRequirements softwareVersion storageRequirements supportingData" },
  WebApplicationBase: { parents: ["SoftwareApplicationBase"], own: "browserRequirements" },
  OfferBase: { parents: ["ThingBase"], own: "acceptedPaymentMethod additionalProperty addOn advanceBookingRequirement aggregateRating areaServed asin availability availabilityEnds availabilityStarts availableAtOrFrom availableDeliveryMethod businessFunction category checkoutPageURLTemplate deliveryLeadTime eligibleCustomerType eligibleDuration eligibleQuantity eligibleRegion eligibleTransactionVolume gtin gtin12 gtin13 gtin14 gtin8 hasAdultConsideration hasDigitalProductPassport hasGS1DigitalLink hasMeasurement hasMerchantReturnPolicy includesObject ineligibleRegion inventoryLevel isFamilyFriendly itemCondition itemOffered itemPopularity leaseLength mobileUrl mpn offeredBy price priceCurrency priceSpecification priceValidUntil review reviews seller serialNumber shippingDetails sku validForMemberTier validFrom validThrough warranty" },
  OrganizationBase: { parents: ["ThingBase"], own: "acceptedPaymentMethod actionableFeedbackPolicy address agentInteractionStatistic aggregateRating alumni areaServed authorizedRepresentative award awards brand companyRegistration contactPoint contactPoints correctionsPolicy department dissolutionDate diversityPolicy diversityStaffingReport duns email employee employees ethicsPolicy event events faxNumber founder founders foundingDate foundingLocation funder funding globalLocationNumber hasCertification hasCredential hasGS1DigitalLink hasMemberProgram hasMerchantReturnPolicy hasOfferCatalog hasPOS hasProductReturnPolicy hasShippingService interactionStatistic isicV4 iso6523Code keywords knowsAbout knowsLanguage legalAddress legalName legalRepresentative leiCode location logo makesOffer member memberOf members naics nonprofitStatus numberOfEmployees ownershipFundingInfo owns parentOrganization publishingPrinciples review reviews seeks serviceArea skills slogan sponsor subOrganization taxID telephone unnamedSourcesPolicy vatID" },
  WebSiteBase: { parents: ["CreativeWorkBase"], own: "issn" },
};

type Vocab = { types: Map<string, string>; bases: Map<string, { parents: string[]; own: string[] }> };

function embeddedVocab(): Vocab {
  return {
    types: new Map(Object.entries(VOCAB_TYPES)),
    bases: new Map(Object.entries(VOCAB_BASES).map(([k, v]) => [k, { parents: v.parents, own: v.own.split(" ") }])),
  };
}

/** The same mapping, read from schema-dts's schema.d.ts (the whole vocabulary). */
function dtsVocab(file: string): Vocab {
  const dts = readFileSync(file, "utf8");
  const types = new Map<string, string>();
  for (const m of dts.matchAll(/export interface (\w+)Leaf extends (\w+) \{\s*"@type": "([^"]+)";/g)) types.set(m[3], m[2]);
  const bases = new Map<string, { parents: string[]; own: string[] }>();
  for (const m of dts.matchAll(/^interface (\w+Base) extends ([^{]+)\{([\s\S]*?)^\}/gm)) {
    const parents = m[2].split(",").map((s) => s.trim()).filter((s) => s.endsWith("Base"));
    bases.set(m[1], { parents, own: [...m[3].matchAll(/^\s+"([^"@][^"]*)"\?:/gm)].map((x) => x[1]) });
  }
  if (types.size < 100) throw new Error(`${file} doesn't look like schema-dts's schema.d.ts`);
  return { types, bases };
}

const vocabFile = option("--vocab");
const VOCAB = vocabFile ? dtsVocab(vocabFile) : embeddedVocab();

function propertiesOf(type: string): Set<string> | null {
  const base = VOCAB.types.get(type);
  if (!base) return null;
  const out = new Set<string>();
  const walk = (b: string, seen: Set<string>) => {
    if (seen.has(b)) return;
    seen.add(b);
    const def = VOCAB.bases.get(b);
    if (!def) return;
    def.own.forEach((p) => out.add(p));
    def.parents.forEach((p) => walk(p, seen));
  };
  walk(base, new Set());
  return out;
}

type Node = Record<string, unknown>;
const isNode = (v: unknown): v is Node => typeof v === "object" && v !== null && !Array.isArray(v);

/** Every typed object in a JSON-LD document, with the path to it. Also checks types, properties and empty values. */
function validateLd(doc: unknown, where: string): Node[] {
  const typed: Node[] = [];
  const visit = (v: unknown, at: string) => {
    if (Array.isArray(v)) return v.forEach((x, i) => visit(x, `${at}[${i}]`));
    if (!isNode(v)) {
      check(v !== undefined && v !== null && v !== "", `${where}: empty value at ${at}`);
      return;
    }
    const type = v["@type"];
    if (type !== undefined) {
      const types = Array.isArray(type) ? type : [type];
      const props = new Set<string>();
      for (const t of types) {
        const p = typeof t === "string" ? propertiesOf(t) : null;
        check(p, `${where}: unknown schema.org type ${JSON.stringify(t)} at ${at}`);
        p?.forEach((x) => props.add(x));
      }
      for (const key of Object.keys(v)) {
        if (key.startsWith("@")) continue;
        check(props.has(key), `${where}: "${key}" is not a schema.org property of ${types.join("/")} (at ${at})`);
      }
      typed.push(v);
    } else {
      // An untyped object is only allowed as a reference to a node by its @id.
      check(typeof v["@id"] === "string" && Object.keys(v).every((k) => k === "@id"), `${where}: object without @type at ${at}`);
    }
    for (const [key, x] of Object.entries(v)) if (key !== "@context") visit(x, `${at}.${key}`);
  };
  check(isNode(doc) && doc["@context"] === "https://schema.org", `${where}: @context must be "https://schema.org"`);
  if (isNode(doc) && Array.isArray(doc["@graph"])) doc["@graph"].forEach((n, i) => visit(n, `@graph[${i}]`));
  else visit(doc, "$");
  return typed;
}

// ---------- HTML helpers (regex parsing: the markup is Next's own output) ----------
function decode(s: string) {
  return s
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&");
}
const attrs = (tag: string) => Object.fromEntries([...tag.matchAll(/([\w:-]+)="([^"]*)"/g)].map((m) => [m[1].toLowerCase(), decode(m[2])]));
const tags = (html: string, name: string) => [...html.matchAll(new RegExp(`<${name}\\b[^>]*>`, "gi"))].map((m) => attrs(m[0]));
const meta = (html: string, key: string) => tags(html, "meta").find((a) => a.name === key || a.property === key)?.content;
/** The text a reader sees: no scripts, styles or tags, entities decoded, whitespace collapsed. */
const visibleText = (html: string) =>
  decode(html.replace(/<script\b[\s\S]*?<\/script>/gi, " ").replace(/<style\b[\s\S]*?<\/style>/gi, " ").replace(/<template\b[\s\S]*?<\/template>/gi, " ").replace(/<[^>]+>/g, " "))
    .replace(/\s+/g, " ")
    .trim();
const bodyOf = (html: string) => html.slice(html.search(/<body\b/i));
/** A URL on the canonical host, fetched from the server under test. */
const local = (u: string) => (u.startsWith(SEO_SITE) ? BASE + u.slice(SEO_SITE.length) : u.startsWith("/") ? BASE + u : u);

const BYPASS = process.env.VERCEL_AUTOMATION_BYPASS_SECRET;
const HEADERS: Record<string, string> = { "user-agent": "unspool-seo-check", ...(BYPASS ? { "x-vercel-protection-bypass": BYPASS } : {}) };

async function get(u: string) {
  const res = await fetch(local(u), { redirect: "follow", headers: HEADERS });
  return { status: res.status, type: res.headers.get("content-type") ?? "", body: Buffer.from(await res.arrayBuffer()) };
}

/** Width and height from a PNG's IHDR chunk. */
const pngSize = (b: Buffer) => (b.subarray(1, 4).toString() === "PNG" ? { w: b.readUInt32BE(16), h: b.readUInt32BE(20) } : null);

// ---------- static checks ----------
const slugs = new Set(SEO_PAGES.map((p) => p.slug));
check(slugs.size === SEO_PAGES.length, "two pages share a slug");
for (const p of SEO_PAGES) {
  const at = `/${p.slug}`;
  check((p.title + SUFFIX).length <= TITLE_MAX, `${at}: title "${p.title}${SUFFIX}" is ${(p.title + SUFFIX).length} characters (max ${TITLE_MAX})`);
  check(p.description.length <= DESCRIPTION_MAX, `${at}: description is ${p.description.length} characters (max ${DESCRIPTION_MAX})`);
  check(p.description.length >= 70, `${at}: description is under 70 characters`);
  check(p.faqs.length >= 3, `${at}: fewer than 3 questions`);
  check(new Set(p.faqs.map(([q]) => q)).size === p.faqs.length, `${at}: a question is repeated`);
  for (const r of p.related) check(slugs.has(r) || guideBySlug(r), `${at}: related page "${r}" doesn't exist`);
  if (p.kind === "use") for (const t of p.topics) check(topicBySlug(t), `${at}: topic "${t}" doesn't exist`);
  if (p.kind === "compare") {
    check(p.sources.length > 0 && p.sources.every((s) => s.url.startsWith("https://")), `${at}: needs https sources for ${p.rival}`);
    check(p.table.every((row) => row.length === 3 && row.every(Boolean)), `${at}: a comparison row is incomplete`);
  }
}
check(/\d{1,2} [A-Z][a-z]+ \d{4}/.test(CHECKED), "CHECKED must be a date like 17 December 2026");

const llms = readFileSync(path.join(ROOT, "public", "llms.txt"), "utf8");
check(llms.startsWith("# Unspool\n"), "llms.txt must start with '# Unspool'");
check(/^> \S/m.test(llms), "llms.txt needs a '> ' summary line");
for (const p of SEO_PAGES) check(llms.includes(`${SEO_SITE}/${p.slug})`), `llms.txt doesn't link /${p.slug}`);
check(llms.includes(`every ${FREE_REEL_INTERVAL_MIN} minutes`) && llms.includes(`up to ${FREE_REELS_PER_DAY} a day`), "llms.txt's free-reel numbers don't match src/lib/plans.ts");
check(llms.includes(`up to ${PLANS.free.maxPages} pages`), "llms.txt's free page limit doesn't match src/lib/plans.ts");
check(!/\$\s?\d/.test(llms), "llms.txt quotes a price");
const llmsLinks = [...llms.matchAll(/\]\((https?:\/\/[^)\s]+)\)/g)].map((m) => m[1]);
check(llmsLinks.length > 10 && llmsLinks.every((u) => u.startsWith(`${SEO_SITE}/`)), `llms.txt links must be absolute and on ${SEO_SITE}`);

// ---------- page checks ----------
/** Whether a path is a page of this app: a src/app folder with a page (dynamic [segments] match any value), a /learn
 * topic, or a file in public/. */
function routeExists(pathname: string): boolean {
  const parts = pathname.split("/").filter(Boolean).map(decodeURIComponent);
  if (parts[0] === "learn" && parts.length === 2) return !!topicBySlug(parts[1]);
  if (parts.length && existsSync(path.join(ROOT, "public", ...parts))) return true;
  let dir = path.join(ROOT, "src", "app");
  for (const part of parts) {
    const dirs = readdirSync(dir, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name);
    const next = dirs.find((d) => d === part) ?? dirs.find((d) => /^\[[^.\]]+\]$/.test(d));
    if (!next) return false;
    dir = path.join(dir, next);
  }
  return ["page.tsx", "page.ts", "route.ts"].some((f) => existsSync(path.join(dir, f)));
}

const ours = new Set(SEO_PAGES.map((p) => `/${p.slug}`));
const linkStatus = new Map<string, Promise<number>>();
/** 200 when a link works: fetched for the pages checked here (or with --fetch-links), else matched to a route. */
const status = (u: string) => {
  const pathname = new URL(u, SEO_SITE).pathname;
  if (!flag("--fetch-links") && !ours.has(pathname)) return Promise.resolve(routeExists(pathname) ? 200 : 404);
  if (!linkStatus.has(u)) linkStatus.set(u, get(u).then((r) => r.status, () => 0));
  return linkStatus.get(u)!;
};

async function checkPage(p: SeoPage) {
  const at = `/${p.slug}`;
  const url = `${SEO_SITE}/${p.slug}`;
  const res = await get(at);
  check(res.status === 200 && res.type.includes("text/html"), `${at}: answered ${res.status} ${res.type}`);
  if (res.status !== 200) return;
  const html = res.body.toString("utf8");
  const head = html.slice(0, html.search(/<body\b/i));
  const body = bodyOf(html);
  const text = visibleText(body);

  const title = decode(/<title>([^<]*)<\/title>/.exec(head)?.[1] ?? "");
  check(title === p.title + SUFFIX, `${at}: <title> is "${title}"`);
  check(title.length <= TITLE_MAX, `${at}: <title> is ${title.length} characters`);
  const description = meta(head, "description") ?? "";
  check(description === p.description && description.length <= DESCRIPTION_MAX, `${at}: meta description is "${description}"`);
  const canonical = tags(head, "link").find((a) => a.rel === "canonical")?.href;
  check(canonical === url, `${at}: canonical is ${canonical}`);
  check(!/noindex/i.test(meta(head, "robots") ?? ""), `${at}: robots meta says noindex`);
  check(meta(head, "og:url") === url, `${at}: og:url is ${meta(head, "og:url")}`);
  check(meta(head, "og:title") === p.title && meta(head, "og:description") === p.description, `${at}: og:title/og:description don't match the page`);
  check(meta(head, "og:image:width") === "1200" && meta(head, "og:image:height") === "630" && meta(head, "og:image:alt"), `${at}: og:image size or alt missing`);
  check(meta(head, "twitter:card") === "summary_large_image" && meta(head, "twitter:title") === p.title, `${at}: X card doesn't match the page`);
  for (const key of ["og:image", "twitter:image"]) {
    const img = meta(head, key) ?? "";
    // On the live site the image is on SEO_SITE. Next points it at the server itself in development and on Vercel
    // previews (so previews show their own image), so the server under test is accepted too.
    check([SEO_SITE, BASE].some((host) => img.startsWith(`${host}/${p.slug}/`)), `${at}: ${key} is ${img || "missing"}`);
    if (!img) continue;
    const r = await get(img);
    const size = pngSize(r.body);
    check(r.status === 200 && r.type.includes("image/png") && size?.w === 1200 && size?.h === 630, `${at}: ${key} answered ${r.status} ${r.type} ${JSON.stringify(size)}`);
  }

  const h1s = [...body.matchAll(/<h1\b[^>]*>([\s\S]*?)<\/h1>/gi)].map((m) => visibleText(m[1]));
  check(h1s.length === 1 && h1s[0] === p.h1, `${at}: expected one <h1> "${p.h1}", got ${JSON.stringify(h1s)}`);
  check(!/\$\s?\d/.test(text), `${at}: the page quotes a price`);
  check(!/\bthe best\b|#1\b|number one/i.test(text), `${at}: "best"/"#1" wording on the page`);

  // Structured data.
  const docs = [...html.matchAll(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
  check(docs.length >= 2, `${at}: expected the sitewide and the page's JSON-LD, found ${docs.length}`);
  const nodes: Node[] = [];
  docs.forEach((raw, i) => {
    let doc: unknown;
    try {
      doc = JSON.parse(raw);
    } catch {
      check(false, `${at}: JSON-LD block ${i + 1} isn't valid JSON`);
      return;
    }
    nodes.push(...validateLd(doc, `${at} JSON-LD ${i + 1}`));
  });
  const ofType = (t: string) => nodes.filter((n) => n["@type"] === t || (Array.isArray(n["@type"]) && n["@type"].includes(t)));
  // Every {"@id": …} reference must point at a node some JSON-LD block on the page defines.
  const defined = new Set(nodes.map((n) => n["@id"]).filter((id) => typeof id === "string"));
  for (const raw of docs) for (const m of raw.matchAll(/\{"@id":"([^"]+)"\}/g)) check(defined.has(m[1]), `${at}: JSON-LD refers to ${m[1]}, which no node on the page defines`);

  const faqs = ofType("FAQPage");
  check(faqs.length === 1, `${at}: expected one FAQPage, found ${faqs.length}`);
  const questions = faqs.flatMap((f) => (Array.isArray(f.mainEntity) ? f.mainEntity : [f.mainEntity])).filter(isNode);
  check(questions.length === p.faqs.length, `${at}: FAQPage has ${questions.length} questions, the page shows ${p.faqs.length}`);
  for (const q of questions) {
    const name = String(q.name ?? "");
    const answer = isNode(q.acceptedAnswer) ? String(q.acceptedAnswer.text ?? "") : "";
    check(q["@type"] === "Question" && isNode(q.acceptedAnswer) && q.acceptedAnswer["@type"] === "Answer", `${at}: FAQ "${name}" isn't a Question with an Answer`);
    check(name && text.includes(name), `${at}: FAQ question not visible on the page: "${name}"`);
    check(answer && text.includes(answer), `${at}: FAQ answer not visible on the page: "${answer.slice(0, 60)}…"`);
  }
  check(faqs.every((f) => f.url === url), `${at}: FAQPage url isn't the canonical URL`);

  const crumbs = ofType("BreadcrumbList");
  check(crumbs.length === 1, `${at}: expected one BreadcrumbList, found ${crumbs.length}`);
  const items = (crumbs[0]?.itemListElement as Node[] | undefined) ?? [];
  check(items.length >= 2 && items.every((it, i) => it["@type"] === "ListItem" && it.position === i + 1 && typeof it.name === "string"), `${at}: breadcrumb items must be ListItems numbered from 1`);
  check(items.every((it) => typeof it.item === "string" && it.item.startsWith(`${SEO_SITE}/`)), `${at}: breadcrumb items need absolute URLs on ${SEO_SITE}`);
  check(items.at(-1)?.item === url, `${at}: the breadcrumb doesn't end at the page`);
  const nav = /<nav[^>]*aria-label="Breadcrumb"[^>]*>([\s\S]*?)<\/nav>/i.exec(body);
  check(nav && items.every((it) => visibleText(nav[1]).includes(String(it.name))), `${at}: breadcrumb names aren't all in the visible breadcrumb`);

  const apps = [...ofType("WebApplication"), ...ofType("SoftwareApplication")].filter((n) => n.name === "Unspool");
  check(apps.length > 0, `${at}: no WebApplication/SoftwareApplication for Unspool`);
  for (const a of apps) {
    check(a.applicationCategory && a.operatingSystem, `${at}: application needs applicationCategory and operatingSystem`);
    const offers = (Array.isArray(a.offers) ? a.offers : [a.offers]).filter(isNode);
    check(offers.length > 0 && offers.every((o) => o["@type"] === "Offer" && o.price === "0" && o.priceCurrency === "USD"), `${at}: application offers must be a $0 Offer (no paid prices)`);
  }

  // Internal links.
  const hrefs = [...new Set(tags(body, "a").map((a) => a.href).filter((h) => h && h.startsWith("/") && !h.startsWith("//")))];
  check(hrefs.length >= 8, `${at}: only ${hrefs.length} internal links`);
  for (const h of hrefs) {
    const s = await status(h.split("#")[0]);
    check(s === 200, `${at}: link ${h} answered ${s}`);
  }
}

if (!flag("--static")) {
  try {
    await fetch(BASE, { method: "HEAD", headers: HEADERS });
  } catch {
    console.error(`No server at ${BASE}. Start one (next dev or next start), or pass --static.`);
    process.exit(2);
  }
  for (const p of SEO_PAGES) await checkPage(p);
  const res = await get("/llms.txt");
  check(res.status === 200 && res.type.startsWith("text/plain"), `/llms.txt answered ${res.status} ${res.type}`);
  for (const u of llmsLinks) {
    const s = await status(u);
    check(s === 200, `llms.txt link ${u} answered ${s}`);
  }
}

const mode = `${flag("--static") ? "static checks" : `static and page checks against ${BASE}`}, schema.org ${vocabFile ? `vocabulary from ${vocabFile}` : "subset"}`;
if (failures.length) {
  console.error(`seo-check: ${failures.length} failed, ${passes} passed (${mode})`);
  for (const f of failures) console.error(`  ✗ ${f}`);
  process.exit(1);
}
console.log(`seo-check: all ${passes} checks passed on ${SEO_PAGES.length} pages and llms.txt (${mode})`);

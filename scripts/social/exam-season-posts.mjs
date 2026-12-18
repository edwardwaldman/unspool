#!/usr/bin/env node
// Writes the posting plan for the January 2027 exam-season reels: social/exam-season/POSTS.md and posts.json.
// Nothing here posts, schedules or queues anything.
//
//   node scripts/social/exam-season-posts.mjs
//
// Reads each reel's social/exam-season/<slug>.json (written by scripts/social/exam-season.mjs) for its file and
// duration, so the plan only lists reels that exist and passed QA.

import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const DIR = path.join(ROOT, "social/exam-season");
const SITE = "https://www.unspool.cc/go";
const CAMPAIGN = "exam_jan27";
const cta = (platform) => `${SITE}?utm_source=${platform}&utm_campaign=${CAMPAIGN}`;

// Slot times: the posting session's own evening slots (TikTok 19:00, Instagram 19:30, YouTube 19:21, Facebook 16:30),
// on US Eastern time for US-themed reels and on UK time for UK-themed reels. In January the UK is on GMT (UTC+0) and
// the US East Coast on EST (UTC-5), so UK time = ET + 5 h.
const SLOTS = { tiktok: [19, 0], instagram: [19, 30], youtube: [19, 21], facebook: [16, 30] };
const PLATFORM_NAME = { tiktok: "TikTok", instagram: "Instagram Reels", youtube: "YouTube Shorts", facebook: "Facebook Reels" };

// Hashtags: social/tag-bank.json (checked 2026-12-06) plus the topical tags it lists but keeps out of the regular ads
// (gcse, alevel, midterms). Instagram's bank only has 4 tags; the extras on UK and AP posts are marked in POSTS.md.
const TAGS = {
  "UK January mocks": { tiktok: ["studytok", "gcse", "examprep", "studying"], instagram: ["studytips", "study", "gcse", "alevel"], youtube: ["revisiontips", "studytips", "examtips"] },
  "GCSE/A-level revision": { tiktok: ["studytok", "gcse", "alevel", "examprep"], instagram: ["studytips", "study", "gcse", "alevel"], youtube: ["revisiontips", "studytips", "exampreparation"] },
  "US midterms and finals": { tiktok: ["studytok", "midterms", "examprep", "studying"], instagram: ["studytips", "study", "college", "collegehacks"], youtube: ["studytips", "examtips", "finalsweek"] },
  "AP prep starting": { tiktok: ["studytok", "examprep", "studying", "school"], instagram: ["studytips", "study", "school", "examprep"], youtube: ["studytips", "examprep", "studyhacks"] },
};

// One entry per reel, in posting order. hook = the first words on screen. caption = the post text before the call to
// action. alt = a plain description of the reel for people who can't see it (posted as "Image description:" because
// TikTok, Instagram Reels and YouTube Shorts have no alt-text field for video).
const POSTS = [
  { slug: "mocks-bar", date: "2027-01-03", aud: "uk", fb: false,
    yt: "Stop the Bar Before Your Mocks Start ⏱️ | revision game",
    caption: "stop the bar on green before your mocks start ⏱️ one try each. comment your score.",
    alt: "A timing game on a dark green background. Big text: Stop the bar on green before your mocks start. A white marker slides along a coral bar with a small green zone, under a countdown, MOCKS START IN 0:10. The first STOP lands just short of the green (SO CLOSE); the second lands in the middle of it (NAILED IT, 0:03 TO SPARE). End card: Snap a page. Get study reels in a feed, with a quiz. First reel in about 13 seconds. unspool.cc. A cartoon student cheers." },
  { slug: "mocks-snap-biology", date: "2027-01-05", aud: "uk", fb: true,
    yt: "Turn your Biology notes into study reels | GCSE mock revision",
    caption: "biology mock on monday and my notes are chaos 😭 snap a page, swipe the reels, take the quiz. what's your first mock?",
    alt: "Text: Biology mock on Monday. My notes: chaos. A phone camera frames a printed page titled Osmosis and the shutter flashes. Text: First reel in about 13 seconds, while a progress bar fills and Reel 1 is ready. Text: Swipe your reels in a feed, over reels titled What osmosis is, Dilute to concentrated, and The potato practical. Then a quick quiz: Osmosis is the diffusion of glucose, water or salt? Water is ticked. End card: Snap a page. Get study reels in a feed, with a quiz. unspool.cc." },
  { slug: "midterm-tip-reread", date: "2027-01-06", aud: "us", fb: true,
    yt: "Rereading vs testing yourself: what you remember a week later | study tips",
    caption: "rereading feels like studying. in one classic study, students who studied a passage once and then recalled it 3 times remembered more of it a week later (61%) than students who studied it in 4 sessions (40%) 🧠 how do you study for midterms?",
    alt: "Text: Rereading your notes again? Watch this. A cartoon student looks up. Then: One classic study: how much of a passage students recalled a week later. Two bars grow: 4 study sessions, 40% (coral), and 1 study session plus 3 recall tests, 61% (lime). Text: Testing yourself beats rereading. End card: Let Unspool write the quiz. Snap a page. Get study reels in a feed, with a quiz. unspool.cc." },
  { slug: "mocks-tip-blurting", date: "2027-01-07", aud: "uk", fb: true,
    yt: "The blurting method, done properly | GCSE & A-level revision tips",
    caption: "blurting is retrieval practice: you pull it out of your head instead of rereading. it works best when you check what you missed and come back to it a few days later 🧠 which subject are you blurting first?",
    alt: "Text: Mocks soon? Try blurting, done properly. A cartoon student looks up. Then: The blurting method (it's retrieval practice), with four numbered steps: 1, read one page of your notes. 2, close it and write down all you remember. 3, check it and add what you missed in a new colour. 4, do it again a few days later. Text: Recall first. Then check. End card with unspool.cc." },
  { slug: "mocks-quiz-chemistry", date: "2027-01-10", aud: "uk", fb: false,
    yt: "GCSE Chemistry mock warm-up: 3 quick questions",
    caption: "chemistry mock warm-up 🧪 3 questions, beat the timer. comment your score out of 3.",
    alt: "Text: Chemistry mock warm-up: can you get 3/3? Three timed multiple-choice questions, the right answer ticked in lime each time. What is the pH of a neutral solution: 1, 7 or 14? 7. Which gas burns with a squeaky pop: oxygen, carbon dioxide or hydrogen? Hydrogen. What is the chemical symbol for sodium: Na, So or S? Na. End card: Get a quiz from your own notes. unspool.cc." },
  { slug: "midterm-bar", date: "2027-01-11", aud: "us", fb: false,
    yt: "Stop the Bar Before Your Midterm Starts ⏱️",
    caption: "stop the bar on green before your midterm starts ⏱️ how many tries did it take you?",
    alt: "A timing game. Big text: Stop the bar on green before your midterm starts. A white marker slides along a coral bar with a small green zone, under a countdown, MIDTERM STARTS IN 0:10. The first STOP lands just short of the green (SO CLOSE); the second lands in the middle (NAILED IT, 0:03 TO SPARE). End card: Snap a page. Get study reels in a feed, with a quiz. First reel in about 13 seconds. unspool.cc. A cartoon student cheers." },
  { slug: "mocks-snap-macbeth", date: "2027-01-12", aud: "uk", fb: true,
    yt: "Remember Macbeth quotes for your English Lit mock | GCSE revision",
    caption: "english lit mock and the quotes just won't stick 😩 snap your quote sheet, swipe the reels, take the quiz. which macbeth quote do you always forget?",
    alt: "Text: English Lit mock. Quotes just won't stick. A phone camera frames a page titled Macbeth quotes and the shutter flashes; first reel in about 13 seconds. A feed of reels: Vaulting ambition (Act 1, Scene 7), Out, damned spot! (Act 5, Scene 1), Guilt and blood (a motif). Quiz: Who says Out, damned spot? Macbeth, Banquo or Lady Macbeth. Lady Macbeth is ticked. End card with unspool.cc." },
  { slug: "midterm-snap-history", date: "2027-01-13", aud: "us", fb: true,
    yt: "Turn a history chapter into study reels | New Deal midterm review",
    caption: "history midterm friday and the chapter is still unopened 🙃 snap the pages, swipe the reels, take the quiz. what's your hardest midterm?",
    alt: "Text: History midterm on Friday. Chapter: unopened. A phone camera frames a page titled The New Deal and the shutter flashes; first reel in about 13 seconds. A feed of reels: Why the New Deal (the Great Depression); Relief, recovery, reform (the 3 Rs); Social Security (signed in 1935). Quiz: Which president launched the New Deal? Herbert Hoover, Franklin D. Roosevelt or Harry Truman. Franklin D. Roosevelt is ticked. End card with unspool.cc." },
  { slug: "gcse-bar-pens-down", date: "2027-01-14", aud: "uk", fb: false,
    yt: "Stop the Bar Before the Invigilator Says Pens Down ✍️",
    caption: "stop the bar on green before the invigilator says pens down ✍️ one try. go.",
    alt: "A timing game. Big text: Stop the bar on green before the invigilator says pens down. A white marker slides along a coral bar with a small green zone, under a countdown, PENS DOWN IN 0:10. The first STOP lands just past the green (SO CLOSE); the second lands in the middle (NAILED IT, 0:03 TO SPARE). End card: Snap a page. Get study reels in a feed, with a quiz. unspool.cc. A cartoon student cheers." },
  { slug: "gcse-tip-highlighting", date: "2027-01-17", aud: "uk", fb: true,
    yt: "Is highlighting a waste of time? What the research says | revision tips",
    caption: "highlighting feels like revising, but a 2013 review of 10 study techniques rated highlighting and rereading low utility, and practice testing and spacing it out high utility 🖍️ what's your go-to revision method?",
    alt: "Text: Highlighting feels like revising. Is it? A cartoon student looks up. Then: A 2013 review rated 10 study techniques. A HIGH UTILITY panel lists practice testing and spacing it out; a LOW UTILITY panel lists highlighting and rereading. Text: Swap the highlighter for a quiz. End card with unspool.cc." },
  { slug: "midterm-quiz-psych", date: "2027-01-18", aud: "us", fb: false,
    yt: "Psychology midterm warm-up: 3 quick questions",
    caption: "psych midterm warm-up 🧠 3 questions, beat the timer. comment your score out of 3.",
    alt: "Text: Psych midterm warm-up: can you get 3/3? Three timed multiple-choice questions, the right answer ticked each time. Which lobe mainly processes vision: frontal, occipital or temporal? Occipital. Pavlov's dogs show which kind of learning: classical, operant or observational? Classical conditioning. Who ran the 1960s obedience studies: Asch, Zimbardo or Milgram? Milgram. End card: Get a quiz from your own notes. unspool.cc." },
  { slug: "gcse-quiz-biology", date: "2027-01-19", aud: "uk", fb: false,
    yt: "GCSE Biology quick quiz: 3 questions",
    caption: "GCSE biology: can you get 3/3 before the timer? 🧬 comment your score.",
    alt: "Text: GCSE Biology: can you get 3/3 before the timer? Three timed multiple-choice questions, the right answer ticked each time. Where does aerobic respiration mostly happen: ribosomes, mitochondria or nucleus? Mitochondria. Which organelle does photosynthesis: chloroplast, vacuole or cell wall? Chloroplast. What do red blood cells carry: antibodies, hormones or oxygen? Oxygen. End card with unspool.cc." },
  { slug: "finals-bar-study-guide", date: "2027-01-20", aud: "us", fb: false,
    yt: "Stop the Bar Before the Study Guide Is Due 📚",
    caption: "stop the bar on green before the study guide is due 📚 be honest, have you started it?",
    alt: "A timing game. Big text: Stop the bar on green before the study guide is due. A white marker slides along a coral bar with a small green zone, under a countdown, STUDY GUIDE DUE IN 0:10. The first STOP lands just past the green (SO CLOSE); the second lands in the middle (NAILED IT, 0:03 TO SPARE). End card: Snap a page. Get study reels in a feed, with a quiz. unspool.cc. A cartoon student cheers." },
  { slug: "alevel-snap-psychology", date: "2027-01-21", aud: "uk", fb: true,
    yt: "Remember A-level Psychology studies faster | memory topic revision",
    caption: "A-level psych: so many studies, so little time 😵 snap your notes, swipe the reels, take the quiz. which study do you always mix up?",
    alt: "Text: A-level Psych: so many studies, so little time. A phone camera frames a page titled Memory models and the shutter flashes; first reel in about 13 seconds. A feed of reels: Multi-store model (sensory, STM, LTM); Working memory (Baddeley & Hitch); Eyewitness testimony (Loftus & Palmer). Quiz: Who proposed the multi-store model? Baddeley & Hitch, Atkinson & Shiffrin or Loftus & Palmer. Atkinson & Shiffrin is ticked. End card with unspool.cc." },
  { slug: "ap-bar-season", date: "2027-01-24", aud: "us", fb: false,
    yt: "Stop the Bar Before AP Season Starts ⏱️",
    caption: "stop the bar on green before AP season starts ⏱️ which AP are you taking?",
    alt: "A timing game. Big text: Stop the bar on green before AP season starts. A white marker slides along a coral bar with a small green zone, under a countdown, AP EXAMS IN 0:10. The first STOP lands just short of the green (SO CLOSE); the second lands in the middle (NAILED IT, 0:03 TO SPARE). End card: Snap a page. Get study reels in a feed, with a quiz. unspool.cc. A cartoon student cheers." },
  { slug: "ap-tip-spacing", date: "2027-01-25", aud: "us", fb: true,
    yt: "Cramming vs spacing: start AP exam prep now | study tips",
    caption: "same 3 hours, two ways: all in one go, or spread over three days. spread out, you remember more later (the spacing effect). AP exams are May 3-14, 2027 📅 when are you starting?",
    alt: "Text: Cramming for APs in April? Try this instead. A cartoon student looks up. Then: Same 3 hours, two ways. A CRAM row of seven day squares has one coral 3 h block on Sunday; a SPACED row has lime 1 h blocks on Monday, Wednesday and Friday. Text: Spread out, you remember more later. AP exams: May 3-14, 2027. End card with unspool.cc." },
  { slug: "gcse-tip-may-10", date: "2027-01-26", aud: "uk", fb: true,
    yt: "GCSEs and A-levels start 10 May 2027: the spacing trick | revision tips",
    caption: "GCSE and A-level exams start 10 May 2027 📅 the trick: revisit each topic on different days instead of all in one go. same hours, more remembered. which exam is your first?",
    alt: "Text: GCSE and A-level exams start 10 May 2027. A cartoon student looks up. Then: Revisit each topic on different days, over a calendar whose week squares for January to April light up on different weeks, and a coral square, May 10: exams start. Text: Same hours, more remembered. End card with unspool.cc." },
  { slug: "ap-snap-calculus", date: "2027-01-27", aud: "us", fb: true,
    yt: "AP Calculus: turn your notes into study reels | AP exam prep",
    caption: "AP exams start May 3. start the habit now: snap a page of calc notes, swipe the reels, take the quiz. which AP are you most worried about?",
    alt: "Text: AP exams start May 3. Start the habit now. A phone camera frames a page titled Derivatives and the shutter flashes; first reel in about 13 seconds. A feed of reels: The power rule (x^3 becomes 3x^2); The chain rule (outside, then inside); The product rule (f'g + fg'). Quiz: The derivative of sin x is cos x, -cos x or tan x? cos x is ticked. End card with unspool.cc." },
  { slug: "ap-quiz-biology", date: "2027-01-28", aud: "us", fb: false,
    yt: "AP Biology quick quiz: 3 questions to warm up",
    caption: "AP Bio is in May. warm up now: 3 questions, beat the timer 🧬 comment your score out of 3.",
    alt: "Text: AP Bio is in May. Warm up now: can you get 3/3? Three timed multiple-choice questions, the right answer ticked each time. Where is the Krebs cycle in eukaryotes: cytoplasm, mitochondrial matrix or thylakoid? Mitochondrial matrix. What holds the two DNA strands together: hydrogen, peptide or ionic bonds? Hydrogen bonds. Which enzyme builds new DNA strands: helicase, RNA polymerase or DNA polymerase? DNA polymerase. End card with unspool.cc." },
  { slug: "ap-quiz-us-history", date: "2027-01-31", aud: "us", fb: false,
    yt: "APUSH quick quiz: 3 questions",
    caption: "APUSH warm-up 🇺🇸 3 questions, beat the timer. comment your score out of 3.",
    alt: "Text: APUSH warm-up: 3 questions. Beat the timer. Three timed multiple-choice questions, the right answer ticked each time. Who sold the US the Louisiana Territory: Spain, France or Britain? France. Which amendment abolished slavery: 13th, 14th or 15th? 13th. Who wrote most of the Declaration of Independence: John Adams, Benjamin Franklin or Thomas Jefferson? Thomas Jefferson. End card with unspool.cc." },
];

// ---------- time ----------
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const pad = (n) => String(n).padStart(2, "0");
const dayLabel = (d) => `${DAYS[d.getUTCDay()]} ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`;
const hhmm = (d) => `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`;
// A slot: hh:mm on `date` in the audience's zone; returns both ET and UK labels. The month comes from the date
// itself: a US evening post on 31 Jan is after midnight on 1 Feb in the UK.
function slot(date, aud, [h, m]) {
  const [Y, M, D] = date.split("-").map(Number);
  const utc = Date.UTC(Y, M - 1, D, h + (aud === "us" ? 5 : 0), m); // EST = UTC-5; GMT = UTC+0
  const et = new Date(utc - 5 * 3600e3), uk = new Date(utc);
  return {
    utc: new Date(utc).toISOString().replace(".000", ""),
    et: `${dayLabel(et)} ${hhmm(et)}`,
    uk: `${dayLabel(uk)} ${hhmm(uk)}`,
    uk_next_day: uk.getUTCDate() !== et.getUTCDate(),
  };
}

// ---------- build ----------
const reels = [];
for (const p of POSTS) {
  const f = path.join(DIR, `${p.slug}.json`);
  if (!existsSync(f)) throw new Error(`missing ${f}: run scripts/social/exam-season.mjs first`);
  const info = JSON.parse(readFileSync(f, "utf8"));
  const tags = TAGS[info.theme];
  if (!tags) throw new Error(`no tags for theme ${info.theme}`);
  // The games stay off YouTube (its spam policy is the account's biggest risk, and short-video-growth.md puts the
  // stop-bar format on TikTok and Reels only); Facebook gets the tips and the product demos.
  const platforms = info.format === "bar" ? ["tiktok", "instagram"] : ["tiktok", "instagram", "youtube", ...(p.fb ? ["facebook"] : [])];
  const hash = (pl) => (pl === "facebook" ? tags.instagram : tags[pl]).map((t) => `#${t}`).join(" ");
  const desc = `Image description: ${p.alt}`;
  const posts = platforms.map((pl) => {
    const when = slot(p.date, p.aud, SLOTS[pl]);
    const link = cta(pl);
    let text;
    if (pl === "tiktok" || pl === "instagram") text = `${p.caption} make study reels from a photo of your notes: link in bio\n\n${desc}\n\n${hash(pl)}`;
    else if (pl === "youtube") text = `${p.caption}\n\nMake study reels from a photo of your notes: unspool.cc (the link is on the channel page)\n\n${desc}\n\n${hash(pl)}`;
    else text = `${p.caption}\n\nMake study reels from a photo of your notes: ${link}\n\n${desc}\n\n${hash(pl)}`;
    const where = pl === "tiktok" || pl === "instagram" ? "bio link" : pl === "youtube" ? "channel profile link (links in Shorts descriptions are not clickable)" : "in the post text";
    const settings = { tiktok: "Content disclosure: Your brand ON (promoting our own app). AI-generated content: OFF.", instagram: "AI label: none (not photorealistic, no realistic audio).",
      youtube: "Altered or synthetic (AI) content: No. Made for kids: No.", facebook: "AI label: none (not photorealistic, no realistic audio)." }[pl];
    return { platform: pl, ...when, ...(pl === "youtube" ? { title: p.yt } : {}), text, cta_link: link, cta_link_goes: where, settings, hashtags: (pl === "facebook" ? tags.instagram : tags[pl]) };
  });
  reels.push({ slug: p.slug, file: info.file, theme: info.theme, format: info.format, duration_s: info.duration_s, audience: p.aud === "uk" ? "UK" : "US",
    hook: info.on_screen_text[0], on_screen_text: info.on_screen_text, alt_text: p.alt, status: "not_queued", posts });
}
writeFileSync(path.join(DIR, "posts.json"), JSON.stringify({ campaign: CAMPAIGN, status: "not_queued", note: "Proposed only. Nothing is posted, scheduled or queued.", reels }, null, 1) + "\n");

// ---------- POSTS.md ----------
const esc = (s) => s.replace(/\|/g, "\\|");
const md = [];
md.push(readFileSync(path.join(ROOT, "scripts/social/exam-season-posts/head.md"), "utf8").trimEnd(), "");
md.push("## 4-week calendar, 2 to 31 January 2027", "");
md.push("One reel a day on 20 of the 30 days. Every reel goes to TikTok and Instagram Reels. YouTube Shorts gets the 15 that are not games: `short-video-growth.md` puts the stop-bar format on TikTok and Reels, and YouTube's mass-production policy is the account's biggest risk, so YouTube gets at most one exam-season Short a day, each a different topic. Facebook gets the 10 tips and product demos. UK-themed reels go out in the UK evening and US-themed reels in the US evening. The clock times are the posting session's own slots (TikTok 19:00, Instagram 19:30, YouTube 19:21, Facebook 16:30, from `social/stop-bar/QUEUE-PLAN.md` in PR #4), read on the audience's clock: US reels at those times ET, UK reels at those times UK time (14:00 to 14:30 ET, 11:30 ET on Facebook). The autoposter runs on America/New_York, so the UK slots are not ones it already uses; they have to be scheduled as owner-ordered posts (see decision 4). UK = ET + 5 h all month (GMT and EST; no clock change in January). A US evening slot is after midnight in the UK, so its UK date is the next day. Optional test from `short-video-growth.md`: once a week, move one TikTok post to 07:30 on the audience's clock and compare it with the 19:00 slot.", "");
const weeks = [["Week 1", "2027-01-02", "2027-01-10", "UK mocks back after the break; US semester review starts"], ["Week 2", "2027-01-11", "2027-01-17", "UK mocks; US midterms"], ["Week 3", "2027-01-18", "2027-01-24", "US midterms and semester finals; GCSE and A-level revision"], ["Week 4", "2027-01-25", "2027-01-31", "AP prep starts with the new semester; GCSE countdown to 10 May"]];
for (const [name, from, to, focus] of weeks) {
  md.push(`### ${name}: ${from.slice(8).replace(/^0/, "")} to ${to.slice(8).replace(/^0/, "")} Jan (${focus})`, "");
  md.push("| Date | Reel | Format | Audience | TikTok (ET / UK) | Instagram (ET / UK) | YouTube (ET / UK) | Facebook (ET / UK) |", "|---|---|---|---|---|---|---|---|");
  for (const r of reels.filter((x) => { const d = POSTS.find((p) => p.slug === x.slug).date; return d >= from && d <= to; })) {
    const d = POSTS.find((p) => p.slug === r.slug).date;
    const [Y, M, D] = d.split("-").map(Number);
    const day = dayLabel(new Date(Date.UTC(Y, M - 1, D)));
    const cell = (pl) => { const p = r.posts.find((x) => x.platform === pl); return p ? `${p.et.slice(-5)} / ${p.uk.slice(-5)}${p.uk_next_day ? " (+1)" : ""}` : "-"; };
    md.push(`| ${day} | \`${r.slug}\` | ${r.format} | ${r.audience} | ${cell("tiktok")} | ${cell("instagram")} | ${cell("youtube")} | ${cell("facebook")} |`);
  }
  md.push("");
}
md.push("(+1) = the next day in the UK. Days with no row have no exam-season post. Every cell **replaces** the regular ad the posting session would put in the nearest slot that day on that platform; the day's total per platform does not change (the rule from `social/stop-bar/QUEUE-PLAN.md` in PR #4).", "");
md.push("## The 20 posts", "");
md.push("Each reel's file, on-screen text and QA result are in `social/exam-season/<slug>.json` and `qa.json`; `posts.json` has everything below in machine-readable form. Captions are lower-case on purpose (the house style in PR #4's captions). Every caption carries the reel's alt text as an \"Image description:\", so the description travels with the post on every platform; if the app offers an alt-text or accessibility field when posting, paste the same alt text there too.", "");
reels.forEach((r, i) => {
  md.push(`### ${i + 1}. \`${r.slug}\` (${r.theme}, ${r.format}, ${r.audience})`, "");
  md.push(`- **File:** \`${r.file}\` (${r.duration_s} s)`);
  md.push(`- **Hook (first frame):** ${r.hook}`);
  md.push(`- **On-screen text, in order:** ${r.on_screen_text.slice(1).map((t) => esc(t)).join(" · ")}`);
  md.push(`- **Alt text:** ${r.alt_text}`, "");
  md.push("| Platform | When (ET) | When (UK) | CTA link (where it goes) |", "|---|---|---|---|");
  for (const p of r.posts) md.push(`| ${PLATFORM_NAME[p.platform]} | ${p.et} | ${p.uk} | ${p.cta_link} (${p.cta_link_goes}) |`);
  md.push("", `Settings when posting: ${r.posts.map((p) => `**${PLATFORM_NAME[p.platform]}:** ${p.settings}`).join(" ")}`);
  md.push("");
  for (const p of r.posts) {
    md.push(`**${PLATFORM_NAME[p.platform]}**${p.title ? ` (title: ${p.title})` : ""}`, "", "```text", p.text, "```", "");
  }
});
md.push(readFileSync(path.join(ROOT, "scripts/social/exam-season-posts/tail.md"), "utf8").trimEnd(), "");

// ---------- QA table, from qa.json ----------
const qa = JSON.parse(readFileSync(path.join(DIR, "qa.json"), "utf8"));
const total = qa.reels.reduce((n, r) => n + r.bytes, 0);
md.push("## How the reels were made and checked", "");
md.push(`Command: \`node scripts/social/exam-season.mjs --frames <dir>\` (${qa.ffmpeg.replace(/ Copyright.*$/, "")}). ${qa.reels.every((r) => r.pass) ? "Every reel passed every check" : "NOT every reel passed"}${qa.reels.every((r) => r.attempt === 1) ? " on its first render" : ""}${qa.dropped.length ? ` (${qa.dropped.length} dropped: ${qa.dropped.map((d) => d.slug).join(", ")})` : ""}; the full results are in \`qa.json\`. All ${qa.reels.length} files together: ${total.toLocaleString("en-US")} bytes (${(total / 1e6).toFixed(1)} MB).`, "");
md.push("| Reel | Bytes | Video | Duration | Audio mean / peak | Text box, all 420 frames (x / y) | Brightest pixel outside the safe area | Frames without text / blank |", "|---|---|---|---|---|---|---|---|");
for (const r of qa.reels) {
  const p = r.probe;
  md.push(`| \`${r.slug}\` | ${r.bytes.toLocaleString("en-US")} | ${p.width}x${p.height}, ${p.fps.replace("/1", "")} fps, ${p.video_codec} ${p.profile}, ${p.pix_fmt}, ${p.audio_codec} ${p.sample_rate} Hz | ${p.duration_s} s | ${r.audio.mean_db} / ${r.audio.max_db} dB | ${r.text.union.x1}-${r.text.union.x2} / ${r.text.union.y1}-${r.text.union.y2} | ${r.outside_safe_area.max_ymax} | ${r.text.frames_without_text} / ${r.blank.blank_frames} |`);
}
md.push("", ...[
  "What each check does:",
  "",
  "- **ffprobe:** 1080x1920, 30 fps, H.264 yuv420p, AAC, 12 to 15 s, and under 1,000,000 bytes.",
  "- **Text safe area:** the same filter graph is rendered with only the text, white on black, and the `bbox` filter measures every frame. All text must sit inside x 100..970, y 250..1480: below TikTok's and Instagram's top bar, left of their side buttons and above the caption area. Every frame must have text.",
  "- **Nothing outside the safe area:** on the encoded file, x 90..990, y 240..1490 is painted over with the background colour and `signalstats` reads the brightest pixel of every frame. It stays at the background level (about 37), so no shape or text is drawn under the app's buttons or caption.",
  "- **No blank frames:** the brightest pixel of every frame of the real file is far above the background.",
  "- **Audio:** `volumedetect` shows the synthesized track is not silent and does not clip.",
  "- **Visual check:** three frames per reel (the hook at 0.6 s, the key beat, the end card at 12.6 s) were extracted as PNGs and looked at; they are kept outside the repo to keep it small.",
  "",
]);
writeFileSync(path.join(DIR, "POSTS.md"), md.join("\n"));
console.log(`POSTS.md: ${reels.length} reels, ${reels.reduce((n, r) => n + r.posts.length, 0)} posts`);

import type { ReelScript } from "./schema";
import type { SpoolDTO } from "./spool-types";

// A hard-coded sample spool (AP Statistics: sampling & study design) used for the landing-page
// background, the /s/demo feed, and developing the viewer without any backend.
//
// Fact-checked 18 Dec 2026, every line that makes a claim, against these sources (read through web search that day):
// - Simple random sample: every possible sample of n has the same chance of being the one chosen. Each person having
//   the same chance is not enough: a systematic sample gives everyone the same chance and is not simple random.
//   (Penn State STAT 506, Lesson 1, Definition 1.5; Wolfram MathWorld, "Simple Random Sample".)
// - Cluster sample: pick whole clusters at random, then measure everyone in them (Carnegie Mellon 36-303 notes,
//   "Clustering 1": "we first take an SRS of ... clusters"). Strata are groups of similar people, sampled in each.
// - A sample's number varies from sample to sample: it estimates the population's, it doesn't equal it (Yale STAT 101,
//   "Sampling in Statistical Inference"). A random spoonful gives a fair estimate, not "everything".
// - 1936: the Literary Digest mailed about 10 million ballots, got almost 2.4 million back and picked Landon;
//   Roosevelt won 60.8% of the vote and 523 of 531 electoral votes (Lohr & Brick 2017, Statistics, Politics and
//   Policy 8(1); UCSB American Presidency Project, 1936; National Archives, 1936 Electoral College results).
// - Voluntary response: people choose to answer, and those with strong opinions answer more often, so the sample is
//   generally unrepresentative (Wolfram MathWorld, "Voluntary Response Sample"). Online is not the problem: opt-in
//   online samples averaged about 5.8 points of error, probability-based online panels about 2.6 (Pew Research
//   Center, "Comparing Two Types of Online Survey Samples", 7 Sep 2023).
// - Experiments: random assignment is what allows cause-and-effect conclusions; an observational study does not
//   (Penn State STAT 800, 3.4, and STAT 500, 1.1.3). What an experiment needs is a baseline to compare with: a control
//   group is one, a standard treatment is another (Wikipedia, "Design of experiments": comparisons between treatments,
//   often against "a scientific control or traditional treatment that acts as baseline").
// - Placebos "may make you feel better, but they will not cure you" (Harvard Health Publishing, "The power of the
//   placebo effect").
// Nothing in the imagined notes says what a test will ask, so no line, headline or tag here may say it either.

const reel1: ReelScript = {
  index: 1,
  title: "POPULATION vs SAMPLE",
  headline: "A chef never eats the whole pot. So how does she know the *soup* is salty?",
  summary: "Population vs sample: why statistics studies a small part to learn about the whole.",
  stats: [
    { label: "population", value: 2000, prefix: "", suffix: "", at_beat: 2 },
    { label: "sample", value: 50, prefix: "", suffix: "", at_beat: 3 },
  ],
  beats: [
    {
      say: "A chef never eats the #whole pot# to know if the soup is salty.",
      // The player already showed the title here: it swaps a tag that claims the exam for the reel's title.
      visual: { type: "hook", icon: "soup", tag: "POPULATION vs SAMPLE", color: "primary" },
    },
    {
      say: "She tastes *one spoonful.* That's statistics in one sentence.",
      visual: { type: "icons", items: [{ icon: "soup", label: "THE POT", color: "" }, { icon: "utensils", label: "ONE SPOONFUL", color: "" }], arrow: true },
    },
    {
      say: "The whole pot is the *population.* Everyone or everything you want to know about.",
      visual: { type: "bigword", word: "POPULATION", sub: "the entire group you care about", color: "primary" },
    },
    {
      say: "The spoonful is the *sample.* The part you actually measure.",
      visual: { type: "crowd", total_label: "POPULATION", highlight_label: "SAMPLE", ratio: 0.05 },
    },
    {
      say: "Say a school has two thousand students. You survey fifty. The fifty are your ~sample.~",
      visual: { type: "split", mode: "vs", left: { icon: "school", title: "2,000", sub: "every student" }, right: { icon: "clipboard", title: "50", sub: "the ones you asked" } },
    },
    {
      // Was "the sample only works if it's mixed well": what has to be random is how the sample is picked.
      say: "Pick the sample at *random,* or it can #mislead you.# Stir the pot first.",
      visual: { type: "flow", steps: [{ icon: "utensils", title: "STIR", sub: "randomize" }, { icon: "search", title: "TASTE", sub: "measure the sample" }, { icon: "check", title: "CONCLUDE", sub: "about the population" }] },
    },
    {
      say: "Memory hack: *P*opulation is the *P*ot. *S*ample is the *S*poon.",
      visual: { type: "bigword", word: "POT · SPOON", sub: "population · sample", color: "yellow" },
    },
  ],
  quiz: {
    question: "You poll 400 voters to learn about ALL voters in a state. The 400 are the…",
    options: ["Population", "Sample", "Parameter"],
    answer: 1,
    explain: "*Sample.* They're the spoonful; all voters are the pot.",
  },
  outro: { next_title: "PARAMETER vs STATISTIC", say: "Next: parameter versus statistic. Keep scrolling." },
};

const reel2: ReelScript = {
  index: 2,
  title: "PARAMETER vs STATISTIC",
  headline: "One is the #truth#, the other your estimate of it. Here's how to never confuse *parameter* and *statistic*.",
  summary: "A parameter describes a population; a statistic describes a sample.",
  stats: [
    { label: "true mean", value: 7.2, prefix: "", suffix: " hrs", at_beat: 2 },
    { label: "sample mean", value: 6.8, prefix: "", suffix: " hrs", at_beat: 3 },
  ],
  beats: [
    {
      // Was "Mix these two up and you lose points. Every single test.": a stake nothing in the notes backs.
      say: "One number is the #truth.# The other is your estimate of it.",
      visual: { type: "hook", icon: "alert", tag: "COMMON TRAP", color: "warn" },
    },
    {
      say: "A *parameter* is a number that describes the whole *population.*",
      visual: { type: "bigword", word: "PARAMETER", sub: "describes the population", color: "primary" },
    },
    {
      say: "Like the true average sleep of every teen in the country. Usually unknown.",
      visual: { type: "stat", value: "7.2 HRS", label: "TRUE AVERAGE (UNKNOWN)", color: "primary" },
    },
    {
      say: "A ~statistic~ describes a ~sample.~ The average from the teens you actually asked.",
      visual: { type: "stat", value: "6.8 HRS", label: "SAMPLE AVERAGE", color: "cyan" },
    },
    {
      say: "We use the statistic to *estimate* the parameter.",
      visual: { type: "split", mode: "to", left: { icon: "clipboard", title: "STATISTIC", sub: "what you measured" }, right: { icon: "globe", title: "PARAMETER", sub: "what you want" } },
    },
    {
      say: "Memory hack: *P*arameter goes with *P*opulation. *S*tatistic goes with *S*ample.",
      visual: { type: "list", title: "MATCH THE LETTERS", items: [{ icon: "users", label: "Parameter → Population", color: "" }, { icon: "user", label: "Statistic → Sample", color: "" }] },
    },
  ],
  quiz: {
    question: "The true proportion of ALL voters who support a law is a…",
    options: ["Statistic", "Parameter", "Sample"],
    answer: 1,
    explain: "*Parameter.* It describes the whole population.",
  },
  outro: { next_title: "4 SAMPLING METHODS", say: "Next: four sampling methods. Keep scrolling." },
};

const reel3: ReelScript = {
  index: 3,
  title: "4 SAMPLING METHODS",
  headline: "Four ways to pick a random sample, and only one is *simple random*. Know them all.",
  summary: "Simple random, stratified, cluster and systematic sampling, and how to tell them apart.",
  stats: [{ label: "methods", value: 4, prefix: "", suffix: "", at_beat: 1 }],
  beats: [
    {
      // Was "Four ways to pick a sample. The test will ask you to name one.": all four are random designs (convenience
      // and voluntary samples are ways too), and nothing backs the test claim. The tag was swapped for the title anyway.
      say: "Four ways to pick a random sample. Only one is #simple# random.",
      visual: { type: "hook", icon: "target", tag: "4 SAMPLING METHODS", color: "primary" },
    },
    {
      say: "Here they are.",
      visual: { type: "list", title: "SAMPLING METHODS", items: [{ icon: "dice", label: "Simple random (S R S)", color: "" }, { icon: "layers", label: "Stratified", color: "" }, { icon: "house", label: "Cluster", color: "" }, { icon: "ruler", label: "Systematic", color: "" }] },
    },
    {
      say: "*Simple random:* every group of that size has an equal chance. Names in a hat.",
      visual: { type: "icons", items: [{ icon: "shuffle", label: "ALL NAMES", color: "" }, { icon: "dice", label: "RANDOM DRAW", color: "" }], arrow: true },
    },
    {
      // "Similar groups" read as groups alike to each other, which is a cluster: the people inside a stratum are alike.
      say: "*Stratified:* split into groups of similar people, like grades, then sample from #every# group.",
      visual: { type: "flow", steps: [{ icon: "layers", title: "SPLIT", sub: "into similar strata" }, { icon: "dice", title: "SAMPLE", sub: "from each stratum" }] },
    },
    {
      // The clusters are picked at random: three hand-picked homerooms would be a convenience sample.
      say: "*Cluster:* split into groups, then randomly pick a few #whole# groups. Like three entire homerooms.",
      visual: { type: "crowd", total_label: "ALL HOMEROOMS", highlight_label: "PICKED CLUSTERS", ratio: 0.2 },
    },
    {
      say: "*Systematic:* pick a random start, then every ^tenth^ person.",
      visual: { type: "bigword", word: "EVERY 10TH", sub: "after a random start", color: "yellow" },
    },
    {
      say: "Trap: stratified samples from #all# groups. Cluster takes #some# whole groups.",
      visual: { type: "split", mode: "vs", left: { icon: "layers", title: "STRATIFIED", sub: "some from every group" }, right: { icon: "house", title: "CLUSTER", sub: "all from some groups" } },
    },
  ],
  quiz: {
    question: "A school randomly picks 3 homerooms and surveys every student in them. That's…",
    options: ["Stratified", "Cluster", "Systematic"],
    answer: 1,
    explain: "*Cluster.* Whole groups were picked, not some from each group.",
  },
  outro: { next_title: "BIAS IN SAMPLING", say: "Next: the biases that ruin a sample. Keep scrolling." },
};

// Each hook is on the landing page's phone mock-ups, the /s/demo reel list and reel 3's "Up next" card, so it keeps to
// about the old line's length (the mock-ups have room for ~6 short lines). Corrected 18 Dec 2026, sources above: the
// 1936 poll missed by roughly 18-20 points, not "by two million ballots"; online panels can be accurate, opt-in polls
// are the problem; experiments show cause and effect, statisticians don't say "prove"; what an experiment needs is a
// comparison group; placebos ease symptoms, they don't cure.
const lockedTitles: [string, string][] = [
  ["BIAS IN SAMPLING", "Over 2 million ballots, and the 1936 poll still picked the wrong president."],
  ["VOLUNTARY RESPONSE", "Why a poll anyone can answer isn't a fair sample, and how to explain it."],
  ["OBSERVATIONAL vs EXPERIMENT", "Only one of these can show cause and effect."],
  ["CONTROL GROUPS", "No group to compare with? Then you can't trust the result. Here's why."],
  ["BLINDING & PLACEBOS", "Sugar pills can make people feel better. That's exactly the problem."],
  ["CONFOUNDING", "Ice cream doesn't cause shark attacks. Something else does both."],
  ["FREE RESPONSE TIPS", "The exact words graders look for on sampling questions."],
];

export const SAMPLE_SPOOL: SpoolDTO = {
  id: "demo",
  fileName: "AP Stats — Unit 3 notes.pdf",
  fileType: "pdf",
  title: "AP Stats: Sampling & Studies",
  docType: "study",
  sensitive: false,
  status: "scripting",
  error: null,
  unlocked: false,
  totalReels: 10,
  freeReels: 3,
  nextFreeUnlockAt: null,
  pageCount: 18,
  wordCount: 6400,
  truncated: false,
  createdAt: "2026-10-01T00:00:00.000Z",
  demo: true,
  reels: [
    ...[reel1, reel2, reel3].map((script) => ({
      id: `demo-${script.index}`,
      index: script.index,
      title: script.title,
      hook: script.beats[0].say.replace(/[*#^~]/g, ""),
      status: "ready" as const,
      locked: false,
      script,
    })),
    ...lockedTitles.map(([title, hook], i) => ({
      id: `demo-${i + 4}`,
      index: i + 4,
      title,
      hook,
      status: "pending" as const,
      locked: true,
    })),
  ],
};

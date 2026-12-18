import { FREE_REEL_INTERVAL_MIN, FREE_REELS_PER_DAY, PLANS } from "@/lib/plans";

// Comparison and use-case pages for what students search for and ask AI assistants ("Quizlet alternative",
// "NotebookLM video overview", "lecture slides to video"…). Rules for this file:
// - Unspool claims describe what the product does today (checked against the code: src/lib/plans.ts,
//   src/components/upload/use-uploader.ts FILE_ACCEPT, src/lib/home-faq.ts, src/components/auth/social-sign-in.tsx).
// - Facts about other products come only from their own pages, opened on the date in the comment next to them,
//   or from the 17 Dec 2026 competitor research. Be fair: say what they do well. No ratings, no "best", no
//   numbers we can't source, and no prices (plans change, and Unspool's own prices are being tested): link to
//   /pricing instead.
// - Every FAQ here is shown on its page; the FAQPage structured data is built from the same list.

export type Source = { label: string; url: string };

type PageBase = {
  slug: string;
  /** The <title> before the site template adds " - Unspool": at most 50 characters, so the full title fits in 60. */
  title: string;
  /** Meta description: at most 155 characters. */
  description: string;
  h1: string;
  /** Small label above the heading. */
  label: string;
  intro: string[];
  faqs: [string, string][];
  /** Slugs of other pages to link to (these pages or the existing guides). */
  related: string[];
};

export type ComparePage = PageBase & {
  kind: "compare";
  rival: string;
  /** The other product's home page, when checked. */
  rivalUrl?: string;
  /** [what is compared, Unspool, the other product] */
  table: [string, string, string][];
  rivalGood: string[];
  unspoolDiff: string[];
  /** [pick Unspool if…, pick the other product if…] */
  pick: [string, string];
  /** The other product's own pages the facts were checked against, shown on the page. */
  sources: Source[];
};

export type UsePage = PageBase & {
  kind: "use";
  steps: [string, string][];
  tips: { heading: string; items: [string, string][] };
  /** /learn topic slugs to link to. */
  topics: string[];
  /** Small print under the questions (for example a trademark note). */
  note?: string;
};

export type SeoPage = ComparePage | UsePage;

/** When the other products' pages were last checked. Shown on the comparison pages. */
export const CHECKED = "17 December 2026";

const FREE = `Yes, to start. The free plan needs no card: the first reel of every document is free, then another free reel unlocks every ${FREE_REEL_INTERVAL_MIN} minutes, up to ${FREE_REELS_PER_DAY} a day. Paid plans add more reels and longer documents; the pricing page has the current plans.`;
const FILES = "PDF, Word (.docx), PowerPoint (.pptx), plain text or Markdown, and photos of pages (PNG, JPG or WebP). You can also type a topic and Unspool researches it.";
const PAGES = `Up to ${PLANS.free.maxPages} pages on the free plan. Paid plans take longer documents.`;
const ACCURACY = "Reels are written from your document, so they stick to what your class covers. They're still AI summaries, so check anything high-stakes against the original.";
const PRIVATE = "Only you. Your files are private, never public and never used to train AI. Delete a document and its files go with it.";

/** What Unspool does, in one line, for the comparison tables. */
const U_INPUT = "Your PDF, slides, Word doc, notes or a photo of a page, or a typed topic";
const U_OUTPUT = "Short narrated videos, one per key idea, with captions and a visual for each point";

export const SEO_PAGES: SeoPage[] = [
  // Quizlet, checked 17 Dec 2026:
  // - https://quizlet.com/features ("seven different study modes", study sets, tools for teachers and classes)
  // - https://quizlet.com/ ("Discover, create, and master your study material", "Record Lecture")
  // - research/ai-study-competitors.md (17 Dec 2026), from https://screensdesign.com/apps/quizlet-study-with-flashcards/:
  //   flashcards, Learn mode, practice tests, games (Match, Blast, Blocks), lecture recording, an AI tutor.
  {
    kind: "compare",
    slug: "unspool-vs-quizlet",
    title: "Unspool vs Quizlet: study videos or flashcards?",
    description: "Quizlet is built around flashcards and study modes. Unspool turns your own notes and PDFs into short narrated videos with a quiz. Here's how they compare.",
    h1: "Unspool vs Quizlet",
    label: "Compare",
    rival: "Quizlet",
    rivalUrl: "https://quizlet.com",
    intro: [
      "Quizlet and Unspool both help you get ready for a test, but they start from different places. Quizlet is built around study sets: flashcards you make or find, and study modes that drill them. Unspool starts from your own material, like a PDF, lecture slides or a photo of your notes, and turns it into short narrated videos, one per key idea, each ending with a quiz question.",
      "So it's less either-or than it looks: you can use Unspool to get through a chapter you haven't read yet, then flashcards to drill the terms.",
    ],
    table: [
      ["Starts from", U_INPUT, "Study sets: flashcards you make, or sets other people shared"],
      ["You study with", U_OUTPUT, "Flashcards, Learn mode, practice tests and games like Match"],
      ["Testing yourself", "A quiz question at the end of every reel", "Study modes built for repeated practice"],
      ["Works best for", "Understanding a chapter or a slide deck quickly", "Memorizing terms, definitions and vocabulary"],
      ["Cost", "Free to start, no card", "Free to start, with paid plans"],
    ],
    rivalGood: [
      "Drilling. Quizlet has several study modes, including flashcards, Learn, practice tests and games like Match, built for going over terms until you know them.",
      "A very large library of study sets shared by other students and teachers, so for a common course someone has often made a set already.",
      "Tools for teachers and classes, so a whole class can study the same material together.",
      "It also records lectures, so you can study from what was said in class.",
    ],
    unspoolDiff: [
      "It starts from your material. Upload the chapter, the slides or a photo of your notes, and Unspool writes the reels from them. There's no set to build first.",
      "It explains as well as tests. Each reel walks through one idea with a voiceover, word-by-word captions and a visual for each point, which helps with material you haven't learned yet.",
      "Every reel ends with a question, so you check yourself as you go, not only at the end.",
      "It plays like a feed: one key idea per reel, in the order of your document, so you can get through a chapter a few minutes at a time.",
    ],
    pick: [
      "you have a chapter, a slide deck or notes to get through and want them explained in short videos you can swipe through.",
      "you already know what you need to memorize and want flashcards and drills, or a set someone else has made.",
    ],
    faqs: [
      ["Is Unspool a Quizlet alternative?", "For some jobs. If you want to understand a chapter or a lecture deck, Unspool turns it into short narrated videos with a quiz in each one. If you want to drill flashcards, Quizlet is built for that, and you can use both."],
      ["Does Unspool make flashcards?", "No. Unspool makes short study videos, each ending with a quiz question. It doesn't make flashcard sets."],
      ["Is Unspool free?", FREE],
      ["What can I upload?", FILES],
    ],
    sources: [
      { label: "About Quizlet", url: "https://quizlet.com/features" },
      { label: "Quizlet home page", url: "https://quizlet.com/" },
    ],
    related: ["unspool-vs-knowt", "unspool-vs-gemini-notebook", "lecture-slides-to-video", "ap-exam-review-videos"],
  },

  // Knowt, checked 17 Dec 2026:
  // - https://help.knowt.com/en/articles/16905163-what-s-included-in-the-free-plan-for-students (dated 27 Oct 2026):
  //   free plan = unlimited flashcard sets and notes, live collaboration, storage; millions of public sets, notes and
  //   exam resources; study modes Learn, Practice Test, Spaced Repetition, Match, Flashcards, Call Kai, Knowt Play;
  //   classes (AI on teacher-shared materials free for students); limits: 1 AI summary a month, 1 free mock exam for
  //   AP, SAT and ACT, 5 practice sessions. Ultra adds AI PDF, video, image and PowerPoint summaries, lecture
  //   recording summaries, an AI podcast generator, the AI voice tutor and full AP, SAT and ACT prep.
  // - https://knowt.com/plans (same Ultra feature list).
  {
    kind: "compare",
    slug: "unspool-vs-knowt",
    title: "Unspool vs Knowt: which fits how you study?",
    description: "Knowt is built around flashcards, notes and practice tests, with AP, SAT and ACT prep. Unspool turns your notes into short study videos with a quiz.",
    h1: "Unspool vs Knowt",
    label: "Compare",
    rival: "Knowt",
    rivalUrl: "https://knowt.com",
    intro: [
      "Knowt is a study platform built around flashcards and notes. You can make unlimited sets for free and study them in modes like Learn, Practice Test and Spaced Repetition, and its paid plan, Ultra, lifts the limits on AI summaries of PDFs, slides and lectures and adds a podcast generator and full AP, SAT and ACT prep.",
      "Unspool does one thing: it turns your own material into short narrated videos, one per key idea, each ending with a quiz question. Unspool helps most with material you haven't learned yet; Knowt's modes help you drill what you've already got.",
    ],
    table: [
      ["Starts from", U_INPUT, "Flashcard sets and notes you make or find, and AI summaries of files and lectures"],
      ["You study with", U_OUTPUT, "Flashcards in modes like Learn, Practice Test, Spaced Repetition and Match"],
      ["Testing yourself", "A quiz question at the end of every reel", "Practice tests, plus AP, SAT and ACT mock exams"],
      ["Free plan", "The first reel of every document, then more through the day", "Unlimited sets and notes, and 1 AI summary a month"],
    ],
    rivalGood: [
      "A generous free plan for flashcards: unlimited sets and notes, live collaboration, and every study mode on your own sets.",
      "Many ways to drill: Learn, Practice Test, Spaced Repetition, Match, Flashcards and the Knowt Play game.",
      "Exam prep for AP, SAT and ACT, including a free full-length mock exam, with more on the paid plan.",
      "Millions of public flashcard sets, notes and exam resources to study from.",
      "Classes: teachers can assign material, and AI features on teacher-shared materials are free for students.",
    ],
    unspoolDiff: [
      "Video first. Each key idea becomes a short reel with a voiceover, word-by-word captions and a visual for each point, so it explains the material, not only tests it.",
      "Nothing to build. Upload the chapter or snap your notes, and Unspool plans the reels in the order of your material.",
      "A question in every reel, so recall happens while you watch, not later.",
      "The first reel of every document is free, with no card.",
    ],
    pick: [
      "you need to understand a chapter, a slide deck or your notes quickly, in short videos.",
      "you want flashcards, spaced repetition and practice tests, or ready-made AP, SAT and ACT prep.",
    ],
    faqs: [
      ["Is Unspool like Knowt?", "Partly. Both are AI study tools that can work from your own material. Knowt is built around flashcards, notes and practice tests; Unspool turns your material into short narrated study videos, each ending with a quiz question."],
      ["Does Unspool have AP, SAT or ACT prep?", "Not as ready-made courses. Unspool makes review videos from the material you upload, like your class notes or a review packet, or from a topic you type. Its Learn pages also have free explainers with a quiz for common topics."],
      ["Is Unspool free?", FREE],
      ["Who can see my files?", PRIVATE],
    ],
    sources: [
      { label: "What's included in Knowt's free plan", url: "https://help.knowt.com/en/articles/16905163-what-s-included-in-the-free-plan-for-students" },
      { label: "Knowt plans", url: "https://knowt.com/plans" },
    ],
    related: ["unspool-vs-quizlet", "unspool-vs-turbo-ai", "ap-exam-review-videos", "biology-study-videos"],
  },

  // Gemini Notebook (formerly NotebookLM), checked 17 Dec 2026:
  // - https://blog.google/innovation-and-ai/products/gemini-notebook/notebooklm-gemini-notebook/ (16 Jul 2026):
  //   "We're renaming NotebookLM to Gemini Notebook… the same standalone product"; students convert notes into audio
  //   and video summaries.
  // - https://support.google.com/gemininotebook/answer/16454555?hl=en: Video Overviews "transform the sources in your
  //   notebook into an engaging video"; formats Cinematic (18+, English only), Explainer, and Short ("~60 second
  //   videos"); narration language; visual styles; optional steering prompt; "producer notes" you can review before
  //   it renders; share by link or download. Google notes videos "may contain inaccuracies or audio glitches".
  // - research/ai-study-competitors.md (17 Dec 2026): Audio Overviews, flashcards, quizzes, reports, mind maps;
  //   free with usage limits, more through Google AI plans; needs a Google account
  //   (https://support.google.com/gemininotebook/answer/16213268?hl=en).
  // - Corroborated 18 Dec 2026 (research/teardown-gemini-notebook.md, 17 Dec, and press coverage such as
  //   https://www.androidauthority.com/notebooklm-vertical-video-3683044/): a Short is a vertical video of about 60
  //   seconds made for phones, with captions in Google's samples. So "vertical, made for a phone, with captions" is not
  //   a difference to claim here. One video per request, and quizzes as a separate item, still are.
  // Deliberately not used (per the 17 Dec fact-check): generation time and the free-plan watermark. Unspool's own
  // free reels carry a watermark too (PLANS.free.watermark).
  {
    kind: "compare",
    slug: "unspool-vs-gemini-notebook",
    title: "Unspool vs Gemini Notebook (NotebookLM) videos",
    description: "Gemini Notebook, formerly NotebookLM, makes Video Overviews from your sources. Unspool makes a feed of short study reels with a quiz. How they compare.",
    h1: "Unspool vs Gemini Notebook video overviews",
    label: "Compare",
    rival: "Gemini Notebook",
    intro: [
      "Google renamed NotebookLM to Gemini Notebook in July 2026. It's a research and study tool: you add sources to a notebook, chat with them, and have it make things from them, including Video Overviews in an Explainer, Short (a vertical video of about 60 seconds) or Cinematic format.",
      "Unspool is narrower. It turns one document into a set of short study reels, one per key idea, in order, each ending with a quiz question, and plays them like a feed.",
    ],
    table: [
      ["Starts from", U_INPUT, "Sources you add to a notebook"],
      ["You get", "A series of short reels, one per key idea, each ending with a quiz question", "A Video Overview in the format you pick, plus audio overviews, flashcards, quizzes and reports"],
      ["Control", "Unspool plans the reels for you", "Format, narration language, visual style and an optional focus topic"],
      ["Sign-in", "Email, Google or Apple", "A Google account"],
      ["Cost", "Free to start, no card", "Free with usage limits, more with Google's paid AI plans"],
    ],
    rivalGood: [
      "It does far more than video: you can chat with your sources, and make audio overviews, flashcards, quizzes, reports and mind maps from them.",
      "Lots of control over a video: the format, the narration language from a long list, a visual style and a topic to focus on. You can also review the video's plan, which Google calls producer notes, before it's made.",
      "It's free to start with a Google account, and videos can be shared with a link or downloaded.",
    ],
    unspoolDiff: [
      "A feed, not a single video. Unspool splits a document into its key ideas and makes one short reel for each, in the document's order, so a whole chapter becomes something you can swipe through.",
      "A quiz in every reel. Each one ends with a question, so you test yourself as you go.",
      "No Google account needed: sign in with email, Google or Apple.",
    ],
    pick: [
      "you want a whole chapter turned into short reels with a question after each one, ready to swipe through.",
      "you want one place to research your sources, ask questions about them, and make a video, an audio overview or a report from them.",
    ],
    faqs: [
      ["Is Gemini Notebook the same as NotebookLM?", "Yes. Google renamed NotebookLM to Gemini Notebook on 16 July 2026, and says it's the same product."],
      ["How is Unspool different from a Video Overview?", "A Video Overview is one video made from your notebook's sources, in a format you choose. Unspool turns a document into a series of short reels, one per key idea, each ending with a quiz question, and plays them in order like a feed."],
      ["Do I need a Google account for Unspool?", "No. You can sign in with email, Google or Apple."],
      ["Is Unspool free?", FREE],
    ],
    sources: [
      { label: "Google: NotebookLM is now Gemini Notebook", url: "https://blog.google/innovation-and-ai/products/gemini-notebook/notebooklm-gemini-notebook/" },
      { label: "Gemini Notebook Help: Video Overviews", url: "https://support.google.com/gemininotebook/answer/16454555?hl=en" },
    ],
    related: ["unspool-vs-studyfetch", "unspool-vs-quizlet", "pdf-to-video", "notes-to-video"],
  },

  // StudyFetch, checked 17 Dec 2026:
  // - https://www.studyfetch.com/docs/product-docs/6a5639aff5c9d6009d358912: Explainer Video types Classic, Animated
  //   (experimental) and Animated Conversation (experimental); presentation styles Professional, Teacher, Quick Guide,
  //   Storyteller, Comedy, Deep Dive; lengths Short (~3 min), Medium (~3-8 min), Long (~8-12 min), Extended (18-20 min);
  //   visual themes; narration language; "an option to try another study feature while you wait".
  // - research/ai-study-competitors.md (17 Dec 2026), from https://apps.apple.com/us/app/studyfetch-ai-tutor/id6663574866:
  //   flashcards, quizzes, notes, live lecture recording, a study plan and an AI tutor.
  {
    kind: "compare",
    slug: "unspool-vs-studyfetch",
    title: "Unspool vs StudyFetch: short reels or explainers?",
    description: "StudyFetch makes explainer videos from about 3 to 20 minutes, plus flashcards and a tutor. Unspool makes short reels, one per key idea, each with a quiz.",
    h1: "Unspool vs StudyFetch",
    label: "Compare",
    rival: "StudyFetch",
    rivalUrl: "https://www.studyfetch.com",
    intro: [
      "StudyFetch is an all-in-one study app: flashcards, quizzes, notes, lecture recording, a study plan and an AI tutor. It also makes Explainer videos from your material, where you pick the type, the presentation style and a length from about 3 minutes up to 18 to 20 minutes.",
      "Unspool makes something shorter: one reel per key idea, each a short narrated video with captions and a quiz question at the end, played in order like a feed.",
    ],
    table: [
      ["Starts from", U_INPUT, "Your uploaded study material"],
      ["Video length", "Short reels, one per key idea", "You choose, from about 3 minutes to 18-20 minutes"],
      ["Video style", "Voiceover, word-by-word captions and a visual for each point", "Classic, animated or a two-character conversation, in styles from Teacher to Comedy"],
      ["Testing yourself", "A quiz question at the end of every reel", "Separate flashcards and quizzes"],
      ["Also includes", "Free topic explainers with quizzes on its Learn pages", "Notes, lecture recording, a study plan and an AI tutor"],
    ],
    rivalGood: [
      "Lots of tools in one app: flashcards, quizzes, notes, live lecture recording, a study plan and an AI tutor.",
      "Long, customizable explainers: choose the video type, a presentation style such as Teacher, Storyteller or Comedy, the length, a visual theme and the narration language.",
      "While a video is being made, you can use another study feature instead of waiting.",
    ],
    unspoolDiff: [
      "Short by design. Each reel covers one idea, so you can watch a few between classes.",
      "A question in every reel, straight after the explanation it tests.",
      "Nothing to configure. Unspool plans the reels from your document, in its order.",
    ],
    pick: [
      "you want short, swipeable reels with a quiz in each one, made from your own material.",
      "you want longer explainer videos you can customize, or flashcards, a tutor and a study plan in the same app.",
    ],
    faqs: [
      ["Is Unspool a StudyFetch alternative?", "If what you want from StudyFetch is its videos, Unspool is a short-form alternative: it turns your material into reels, one per key idea, each ending with a quiz question. It doesn't have StudyFetch's tutor, flashcards or study plan."],
      ["Can Unspool make one long video instead?", "No. Unspool makes short reels, one per key idea (some paid plans make each reel a little longer), because short videos are easier to start and to review in a spare few minutes."],
      ["Is Unspool free?", FREE],
      ["What can I upload?", FILES],
    ],
    sources: [{ label: "StudyFetch: choose and customize an Explainer Video", url: "https://www.studyfetch.com/docs/product-docs/6a5639aff5c9d6009d358912" }],
    related: ["unspool-vs-turbo-ai", "unspool-vs-gemini-notebook", "textbook-to-video", "lecture-slides-to-video"],
  },

  // Turbolearn (called Turbo AI until 16 Nov 2026), checked 17 Dec 2026:
  // - https://www.turbo.ai/ (page title "Turbolearn - Fastest Way to Learn"): turns study materials (PDFs, videos,
  //   recordings, docs) into interactive activities; an AI notetaker that listens to lectures; practice questions
  //   (multiple choice, fill-in-the-blank, short answer shown); "a huge library of pre-made AP study guides and books";
  //   synced website and mobile app; live doc collaboration; FAQ: free tier with note generation, flashcards and
  //   quizzes; a Google Docs style editor for notes; says it handles math formulas, chemical equations and diagrams.
  // - research/ai-study-competitors.md (17 Dec 2026), from the App Store listing: also podcasts, summaries and a chat
  //   that answers from your uploads.
  // - https://www.turbo.ai/blog/turbo-ai-is-now-turbolearn (16 Nov 2026): the name went back from Turbo AI to
  //   Turbolearn; accounts, notes, flashcards, quizzes and podcasts carry on, and the website is still turbo.ai.
  // - https://apps.apple.com/us/app/turbo-ai-notetaker/id6502794561: turns what you upload into "bite-sized lessons,
  //   quizzes, flashcards, podcasts, and summaries"; no generated video is listed (research/teardown-coconote-turbo.md,
  //   17 Dec: card-based lessons with audio, not video). Both corroborated again by web search on 18 Dec 2026. The
  //   lessons are its closest feature to Unspool's reels, so the page names them instead of notes and flashcards only.
  {
    kind: "compare",
    slug: "unspool-vs-turbo-ai",
    title: "Unspool vs Turbolearn (Turbo AI): how they differ",
    description: "Turbolearn, formerly Turbo AI, turns lectures and files into lessons, notes and quizzes. Unspool turns your notes into short study videos with a quiz.",
    h1: "Unspool vs Turbolearn (Turbo AI)",
    label: "Compare",
    rival: "Turbolearn",
    rivalUrl: "https://www.turbo.ai",
    intro: [
      "Turbolearn, which was called Turbo AI until November 2026, listens to your lectures and turns them and your files into bite-sized lessons, notes, flashcards, quizzes and podcasts. It also has a library of ready-made AP study guides, and works on the web and in its mobile app.",
      "Unspool turns your material into short narrated videos instead: one per key idea, each ending with a quiz question, played in order like a feed.",
    ],
    table: [
      ["Starts from", U_INPUT, "PDFs, docs, videos and recordings, or a lecture it records"],
      ["You study with", U_OUTPUT, "Bite-sized lessons, notes, flashcards, quizzes and podcasts"],
      ["Testing yourself", "A quiz question at the end of every reel", "Quizzes, and practice questions in several formats"],
      ["Ready-made material", "Free topic explainers with quizzes on its Learn pages", "A library of pre-made AP study guides and books"],
    ],
    rivalGood: [
      "Bite-sized lessons: it turns what you upload into short lessons, not only notes.",
      "Lecture notes: it can listen to a lecture and write organized notes you can review afterwards.",
      "Practice questions in several formats, like multiple choice, fill in the blank and short answer.",
      "Notes you can edit, and docs you can share and work on with classmates.",
      "Pre-made AP study guides, podcasts made from your material, and an app that syncs with the website.",
    ],
    unspoolDiff: [
      "Videos. Each key idea becomes a short reel with a voiceover, word-by-word captions and a visual for each point.",
      "A quiz in every reel, right after the idea it tests.",
      "It plays like a feed, in the order of your document, so you can review a chapter a few reels at a time.",
    ],
    pick: [
      "you'd rather watch short videos of your material than read or tap through it.",
      "you want your lectures recorded and turned into notes or bite-sized lessons, with flashcards, practice questions and podcasts to go with them.",
    ],
    faqs: [
      ["Is Turbo AI the same as Turbolearn?", "Yes. The app was called Turbo AI for a time and went back to the name Turbolearn in November 2026. Its website is still turbo.ai."],
      ["Can Unspool record my lecture?", "No. Unspool works from documents and photos: the lecture slides, a PDF, your notes or a photo of a page. If you recorded a lecture, its slides or your notes from it work well."],
      ["Is Unspool free?", FREE],
      ["What can I upload?", FILES],
    ],
    sources: [
      { label: "Turbolearn home page", url: "https://www.turbo.ai/" },
      { label: "Turbo AI is now Turbolearn", url: "https://www.turbo.ai/blog/turbo-ai-is-now-turbolearn" },
      { label: "Turbolearn on the App Store", url: "https://apps.apple.com/us/app/turbo-ai-notetaker/id6502794561" },
    ],
    related: ["unspool-vs-studyfetch", "unspool-vs-knowt", "lecture-slides-to-video", "notes-to-video"],
  },

  {
    kind: "use",
    slug: "lecture-slides-to-video",
    title: "Turn lecture slides into study videos",
    description: "Upload your lecture slides as PowerPoint or PDF and Unspool turns them into short narrated videos, one per key idea, with captions and a quiz in each.",
    h1: "Turn lecture slides into study videos",
    label: "Slides to video",
    intro: [
      "Lecture slides are written to be talked over. On their own they're bullet points and half-sentences, which is why rereading them the night before a test doesn't do much. Unspool fills in the talking: it turns a slide deck into short narrated videos, one per key idea, each ending with a quiz question.",
      "Upload the deck as a PowerPoint (.pptx) or a PDF, including Google Slides downloaded as either.",
    ],
    steps: [
      ["Get the deck", "Use the .pptx or PDF your lecturer posted. From Google Slides, use File, then Download, and pick PowerPoint or PDF."],
      ["Upload it", "Unspool reads the slides and plans one reel per key idea, in the order of the deck."],
      ["Watch and answer", "Each reel explains the idea in full sentences, with a voiceover, captions and a visual, then asks you a question about it."],
    ],
    tips: {
      heading: "Getting the most from a slide deck",
      items: [
        ["One lecture at a time", "A set of reels per lecture keeps each review short, and follows the order the course is taught in."],
        ["Add your own notes", "If you took notes in the lecture, upload them too. They often hold the explanations the slides leave out."],
        ["Review it twice", "Watch the reels a day or two after the lecture, then again before the test. Spaced reviews beat one long session the night before."],
        ["Use the misses", "When you get a question wrong, rewatch that reel the next day, then answer it again."],
      ],
    },
    topics: ["forgetting-curve", "cellular-respiration", "supply-and-demand", "the-cold-war"],
    faqs: [
      ["Can I upload Google Slides?", "Yes. Download the deck from Google Slides as PowerPoint (.pptx) or PDF, then upload that file."],
      ["How long can the deck be?", PAGES],
      ["Is it free?", FREE],
      ["Is it accurate?", ACCURACY],
    ],
    related: ["pdf-to-video", "notes-to-video", "unspool-vs-studyfetch", "ap-exam-review-videos"],
  },

  {
    kind: "use",
    slug: "biology-study-videos",
    title: "Biology study videos from your own notes",
    description: "Turn biology notes, a textbook chapter or lecture slides into short study videos with captions and a quiz, one per process or concept. Free to start.",
    h1: "Biology study videos, made from your notes",
    label: "Biology",
    intro: [
      "Biology is a lot of processes and a lot of vocabulary: photosynthesis, cellular respiration, mitosis, the immune response, each with steps and terms you have to know in order. Unspool turns your biology notes, a textbook chapter or lecture slides into short narrated videos, one per process or concept, each ending with a quiz question.",
      "It works for any level, from a high school class to AP Biology or a college course, because the reels follow the material you upload.",
    ],
    steps: [
      ["Upload your biology material", "A chapter PDF, the lecture slides, a study guide or a photo of your notes."],
      ["Get a reel per idea", "Unspool follows the order of your material, with one short reel for each process or concept."],
      ["Quiz yourself as you go", "Every reel ends with a question, so you find the steps you don't know yet."],
    ],
    tips: {
      heading: "How to study biology with reels",
      items: [
        ["Say the steps from memory", "For anything with stages, like mitosis or the light reactions, pause after the reel and list the stages in order without looking."],
        ["Learn terms inside the process", "Terms are easier to remember when you meet them in the process they belong to. After a reel, explain it out loud using the new terms."],
        ["Sketch it afterwards", "Drawing a cell, a cycle or a pathway from memory after a reel is another way to test yourself, and shows what you missed."],
        ["Space it out", "Rewatch a unit's reels on a few different days before the test instead of all at once."],
      ],
    },
    topics: ["photosynthesis", "cellular-respiration", "mitosis", "meiosis", "dna-replication", "natural-selection"],
    faqs: [
      ["Does it work for AP Biology or college biology?", "Yes. The reels are made from the notes, chapter or slides you upload, so they match the level of your course."],
      ["Can I use a photo of my notes?", "Yes. Take a clear, well-lit photo of the page and upload it (PNG, JPG or WebP). Neat handwriting works best."],
      ["Is it free?", FREE],
      ["Is it accurate?", ACCURACY],
    ],
    related: ["ap-exam-review-videos", "textbook-to-video", "photo-to-study-video", "history-study-videos"],
  },

  {
    kind: "use",
    slug: "history-study-videos",
    title: "History study videos from your notes",
    description: "Turn history notes, readings or slides into short study videos with a voiceover, captions and a quiz. Causes, events and people, one reel at a time.",
    h1: "History study videos, made from your notes",
    label: "History",
    intro: [
      "History tests ask you to connect things: causes to events, events to what came next, people to what they did. Unspool turns your history notes, a reading or lecture slides into short narrated videos, one per key idea, in the order of your material, each ending with a quiz question.",
      "It works for world history, US history and AP history courses alike, because the reels come from the material you upload.",
    ],
    steps: [
      ["Upload a unit", "Your notes, the assigned reading, the chapter or the lecture slides."],
      ["Get a reel per idea", "Each event, cause or turning point gets its own short reel, in your material's order."],
      ["Answer as you go", "Every reel ends with a question, so you know what stuck before the test."],
    ],
    tips: {
      heading: "How to study history with reels",
      items: [
        ["Ask why, not only when", "After each reel, explain why it happened and what it led to. Tests and essays reward cause and effect more than dates on their own."],
        ["Rebuild the timeline", "After a unit's reels, write the main events in order without looking, then check."],
        ["Use the misses", "Note any question you get wrong and rewatch that reel the next day."],
        ["Practice the long answer", "For essay questions, use the reels to review the evidence, then write a short argument from memory."],
      ],
    },
    topics: ["causes-of-world-war-1", "world-war-2", "the-cold-war", "french-revolution", "american-revolution", "civil-rights-movement"],
    faqs: [
      ["Does it work for AP US History or AP World History?", "Yes. Upload your class notes, the chapter or the review packet for a unit, and the reels follow that material."],
      ["Can I just type a topic?", "Yes. Type a topic, like \"the causes of World War I\", and Unspool researches it and makes the reels. Your own notes keep the reels closest to your class."],
      ["Is it free?", FREE],
      ["Is it accurate?", ACCURACY],
    ],
    related: ["ap-exam-review-videos", "how-to-study-a-textbook-fast", "notes-to-video", "biology-study-videos"],
  },

  {
    kind: "use",
    slug: "ap-exam-review-videos",
    title: "AP exam review videos from your own notes",
    description: "Turn your AP class notes, review packets and textbook chapters into short review videos with a quiz in each, and review a unit a few minutes at a time.",
    h1: "AP exam review videos from your own notes",
    label: "AP review",
    intro: [
      "An AP exam covers a whole year of material. Unspool turns what you already have, like your class notes, your teacher's review packets, textbook chapters and unit slides, into short narrated review videos, one per key idea, each ending with a quiz question.",
      "Because the reels come from your own course material, they review what your class actually covered.",
    ],
    steps: [
      ["Pick a unit", "Gather the notes, the review packet or the chapter for one unit."],
      ["Upload it", "Unspool makes one short reel per key idea, in order."],
      ["Review a few a day", "Watch a few reels at a time and answer the question at the end of each one."],
    ],
    tips: {
      heading: "A simple AP review plan",
      items: [
        ["Start early, one unit at a time", "Turn each unit into reels and review a few a day in the weeks before the exam, instead of everything in the last week."],
        ["Mix units as the exam gets closer", "Switching between units in one session is harder than doing one at a time, and research on this (called interleaving) suggests it helps you tell similar ideas apart."],
        ["Rewatch what you miss", "Keep a list of the questions you get wrong and rewatch those reels a day or two later."],
        ["Practice the exam format too", "Reels help you learn and review the content. Also practice with past exam questions, so the format isn't a surprise on the day."],
      ],
    },
    topics: ["transcription-and-translation", "the-cold-war", "supply-and-demand", "classical-conditioning", "newtons-laws", "derivatives"],
    faqs: [
      ["Which AP classes does it work for?", "Any class where you have notes or reading to review, like AP Biology, AP US History, AP Psychology or AP Macroeconomics. Classes that are mostly problem solving, like AP Calculus, still need practice problems on top."],
      ["Does Unspool have official AP content?", "No. Unspool isn't connected to the College Board and doesn't sell AP courses. It makes review videos from the material you upload, and its Learn pages have free explainers for common topics."],
      ["Is it free?", FREE],
      ["What can I upload?", FILES],
    ],
    note: "AP is a trademark registered by the College Board, which is not affiliated with, and does not endorse, Unspool.",
    related: ["biology-study-videos", "history-study-videos", "unspool-vs-knowt", "how-to-study-a-textbook-fast"],
  },
];

export const seoPageBySlug = (slug: string) => SEO_PAGES.find((p) => p.slug === slug);

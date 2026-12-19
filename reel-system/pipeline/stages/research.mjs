// Stage 1: research the topic on the web (Claude + server-side web search/fetch) -> research.md
import fs from "node:fs";
import { ask, WEB_TOOLS } from "../lib/claude.mjs";

export async function research(topic, P) {
  const user = `Research this topic for a 25-35 second explainer short: "${topic}".

Use web search and web fetch. Prefer primary sources (the original paper, a journal page, a university page) over blogs; open the source and read the number in context before you use it.

Write research.md in Markdown with exactly these sections:
# Research: <topic>
## Key facts
A numbered list of 8 to 15 facts. Each fact: one sentence with the exact number/claim as the source states it, then the measure and conditions in brackets if they matter (e.g. "[savings method, one subject, nonsense syllables]"), then the source number(s) like [S1].
## Surprising angles
3 to 6 bullets: what would make a viewer stop scrolling, each tied to a fact number.
## Cautions
Bullets: popular versions of these facts that the sources do NOT support, and how to phrase the claim accurately.
## Sources
[S1] Authors (year). Title. Publication. URL - one line on what you verified there.

Only include facts you verified in a source you opened. Output only the Markdown document.`;
  const { text } = await ask({ user, tools: WEB_TOOLS, effort: "high", label: "research" });
  const md = text.trim().replace(/^```(?:markdown)?\n|```$/g, "");
  fs.writeFileSync(P.research, md + "\n");
  return md;
}

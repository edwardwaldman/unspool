// Claude API helper for the research, script, shots, QA-vision and feedback stages.
// - Model: claude-opus-5-5 (override with CLAUDE_MODEL), adaptive thinking, explicit effort.
// - Streaming + finalMessage() so long outputs never hit HTTP timeouts.
// - Prompt caching: the rules folder is one frozen system block with cache_control, identical across stages,
//   so research -> script -> shots -> QA reuse the cached prefix. Volatile content goes in the user turn.
// - Server-side refusal fallback (fallbacks: "default") is enabled.
// - Server tools (web search / web fetch): pause_turn is resumed by re-sending the assistant turn unchanged.
import fs from "node:fs";
import path from "node:path";
import Anthropic from "@anthropic-ai/sdk";
import { RULES, ROOT } from "./paths.mjs";
import { key, setting } from "./env.mjs";

export const MODEL = setting("CLAUDE_MODEL", "claude-opus-5-5");

export const hasClaude = () => !!(key("ANTHROPIC_API_KEY") || key("ANTHROPIC_AUTH_TOKEN"));

let _client;
function client() {
  if (!_client) _client = new Anthropic(); // reads ANTHROPIC_API_KEY (process env first, then .env via env.mjs)
  return _client;
}

const RULE_FILES = ["hook.md", "script.md", "timing.md", "visuals.md", "sound.md", "qa.md"];

// Frozen, deterministic system prompt: role + every rules file + the style file + scene docs.
export function systemBlocks() {
  const parts = [
    "You are the production brain of a reel system that turns a topic into a finished 9:16 short (1080x1920, 30 fps, 25-60 s, usually 25-35 s) with no filming and no manual editing.",
    "You work as a senior motion designer and science writer. Follow the rules below exactly; they are the house rules for every video. Never invent facts or numbers: every claim must come from a source you found.",
  ];
  for (const f of RULE_FILES) parts.push(`\n<rules file="rules/${f}">\n${fs.readFileSync(path.join(RULES, f), "utf8").trim()}\n</rules>`);
  parts.push(`\n<style file="rules/style-default.json">\n${fs.readFileSync(path.join(RULES, "style-default.json"), "utf8").trim()}\n</style>`);
  parts.push(`\n<scenes file="remotion/scenes/README.md">\n${fs.readFileSync(path.join(ROOT, "remotion", "scenes", "README.md"), "utf8").trim()}\n</scenes>`);
  return [{ type: "text", text: parts.join("\n"), cache_control: { type: "ephemeral" } }];
}

export const WEB_TOOLS = [
  { type: "web_search_20260318", name: "web_search", max_uses: 12 },
  { type: "web_fetch_20260318", name: "web_fetch", max_uses: 10 },
];

/**
 * One stage call. Returns { text, json, message }.
 * opts: { user (string | content blocks), tools, schema (JSON schema for structured output), effort, maxTokens, label }
 */
export async function ask({ user, tools, schema, effort = "high", maxTokens = 64000, label = "claude" }) {
  const c = client();
  const messages = [{ role: "user", content: user }];
  const base = {
    model: MODEL,
    max_tokens: maxTokens,
    system: systemBlocks(),
    thinking: { type: "adaptive" },
    output_config: { effort, ...(schema ? { format: { type: "json_schema", schema } } : {}) },
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    ...(tools ? { tools } : {}),
  };
  let msg, container;
  for (let round = 0; round < 8; round++) {
    const stream = c.beta.messages.stream({ ...base, messages, ...(container ? { container } : {}) });
    msg = await stream.finalMessage();
    if (msg.container?.id) container = msg.container.id;
    const u = msg.usage || {};
    console.log(`  [${label}] ${msg.model} stop=${msg.stop_reason} in=${u.input_tokens} cache_read=${u.cache_read_input_tokens ?? 0} cache_write=${u.cache_creation_input_tokens ?? 0} out=${u.output_tokens}`);
    if (msg.stop_reason !== "pause_turn") break;
    messages.push({ role: "assistant", content: msg.content }); // resume the server-tool loop, unchanged
  }
  if (msg.stop_reason === "pause_turn") throw new Error(`${label}: turn still paused after 8 resumes`);
  if (msg.stop_reason === "refusal") throw new Error(`${label}: the model declined (${msg.stop_details?.category ?? "no category"}): ${msg.stop_details?.explanation ?? ""}`);
  if (msg.stop_reason === "max_tokens") throw new Error(`${label}: output hit max_tokens (${maxTokens}); raise it`);
  const text = msg.content.filter((b) => b.type === "text").map((b) => b.text).join("");
  let json = null;
  if (schema) {
    try { json = JSON.parse(text); } catch (e) { throw new Error(`${label}: structured output did not parse as JSON: ${e.message}`); }
  }
  return { text, json, message: msg };
}

export const imageBlock = (file, mediaType = "image/jpeg") => ({
  type: "image",
  source: { type: "base64", media_type: mediaType, data: fs.readFileSync(file).toString("base64") },
});

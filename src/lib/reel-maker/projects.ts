import "server-only";
import { randomUUID } from "node:crypto";
import { adminClient } from "@/lib/supabase/admin";
import type { ChatTurn, ClipInfo, ReelSpec } from "./spec";

// What the reel maker keeps on the server, so a download, a render or a chat answer finishes and is saved even after
// the owner leaves the page or locks the phone. JSON in the private `documents` bucket (the `videos` bucket takes MP4
// only), under owner-reel-maker/<clip id>/: project.json (the clip, the edit, the chat) and jobs/<job id>.json (one per
// render). The daily orphan sweep only looks at document-id folders, so it leaves this one alone. No database change.

const BUCKET = "documents";
const ROOT = "owner-reel-maker";

export type ProjectState = "fetching" | "ready" | "failed";

export type StoredProject = {
  id: string;
  state: ProjectState;
  /** Why it failed, in words for the owner. */
  error?: string;
  /** What it came from: the pasted link, or the uploaded file's name. */
  from: string;
  title?: string | null;
  clip?: ClipInfo;
  spec?: ReelSpec;
  chat: ChatTurn[];
  createdAt: string;
  updatedAt: string;
};

export type JobState = "rendering" | "done" | "failed";

export type StoredJob = {
  id: string;
  clipId: string;
  state: JobState;
  spec: ReelSpec;
  startedAt: string;
  finishedAt?: string;
  /** The MP4 in the videos bucket, once done. */
  videoPath?: string;
  ms?: number;
  error?: string;
};

/** A render still "rendering" after this long died with its function (they stop at 300 s). */
const STALE_MS = 6 * 60e3;

const projectPath = (id: string) => `${ROOT}/${id}/project.json`;
const jobPath = (clipId: string, jobId: string) => `${ROOT}/${clipId}/jobs/${jobId}.json`;

async function writeJson(path: string, value: unknown) {
  const body = new Blob([JSON.stringify(value)], { type: "application/json" });
  const { error } = await adminClient().storage.from(BUCKET).upload(path, body, { contentType: "application/json", upsert: true, cacheControl: "0" });
  if (error) throw new Error(`Couldn't save ${path}: ${error.message}`);
}

async function readJson<T>(path: string): Promise<T | null> {
  const { data, error } = await adminClient().storage.from(BUCKET).download(path);
  if (error || !data) return null;
  return parse<T>(await data.text());
}
function parse<T>(text: string): T | null {
  try {
    return JSON.parse(text) as T;
  } catch {
    return null;
  }
}

export const readProject = (id: string) => readJson<StoredProject>(projectPath(id));

export async function writeProject(p: StoredProject) {
  await writeJson(projectPath(p.id), { ...p, updatedAt: new Date().toISOString() });
}

/** Changes a stored project, read fresh first so a change made elsewhere in the meantime isn't lost. */
export async function updateProject(id: string, change: (p: StoredProject) => StoredProject) {
  const cur = await readProject(id);
  if (!cur) throw new Error("That clip is gone.");
  const next = change(cur);
  await writeProject(next);
  return next;
}

export const newJobId = () => randomUUID();

export const writeJob = (j: StoredJob) => writeJson(jobPath(j.clipId, j.id), j);

/** A job as stored, with one left "rendering" too long marked as failed. */
export async function readJob(clipId: string, jobId: string): Promise<StoredJob | null> {
  const j = await readJson<StoredJob>(jobPath(clipId, jobId));
  return j ? settle(j) : null;
}

function settle(j: StoredJob): StoredJob {
  if (j.state === "rendering" && Date.now() - Date.parse(j.startedAt) > STALE_MS) return { ...j, state: "failed", error: "The render stopped before it finished. Make the video again." };
  return j;
}

/** A clip's renders, newest first. */
export async function listJobs(clipId: string, limit = 10): Promise<StoredJob[]> {
  const { data, error } = await adminClient().storage.from(BUCKET).list(`${ROOT}/${clipId}/jobs`, { limit: 100, sortBy: { column: "created_at", order: "desc" } });
  if (error || !data) return [];
  const ids = data.filter((f) => f.name.endsWith(".json")).slice(0, limit).map((f) => f.name.replace(/\.json$/, ""));
  const jobs = (await Promise.all(ids.map((id) => readJob(clipId, id)))).filter((j): j is StoredJob => !!j);
  return jobs.sort((a, b) => b.startedAt.localeCompare(a.startedAt));
}

/** The stored projects, newest first (for the list of recent clips on any device). */
export async function listProjects(limit = 20): Promise<StoredProject[]> {
  const { data, error } = await adminClient().storage.from(BUCKET).list(ROOT, { limit: 200, sortBy: { column: "name", order: "asc" } });
  if (error || !data) return [];
  const ids = data.map((f) => f.name).filter((n) => /^[0-9a-f-]{36}$/.test(n));
  const all = (await Promise.all(ids.map((id) => readProject(id)))).filter((p): p is StoredProject => !!p);
  return all.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, limit);
}

/** A stored project stuck "fetching" past the function limit failed. */
export function settleProject(p: StoredProject): StoredProject {
  if (p.state === "fetching" && Date.now() - Date.parse(p.updatedAt) > STALE_MS) return { ...p, state: "failed", error: "Getting the clip stopped before it finished. Try the link again." };
  return p;
}

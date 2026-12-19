import { after } from "next/server";
import { supabaseConfigured } from "@/lib/config";
import { error, json, notConfigured } from "@/lib/http";
import { ownerNeedsUnlock } from "@/lib/owner-passkey";
import { linkKind } from "@/lib/reel-maker/fetch-link";
import { MediaError } from "@/lib/reel-maker/media";
import { listJobs, listProjects, newJobId, readJob, readProject, settleProject, updateProject, writeJob, writeProject, type StoredJob } from "@/lib/reel-maker/projects";
import { runAnalyze, runLink, runRender } from "@/lib/reel-maker/runs";
import { cleanSpec, type ChatTurn } from "@/lib/reel-maker/spec";
import { isClipId, newClipId, sourceLink, sourceUploadLink, videoLinks } from "@/lib/reel-maker/store";
import { getViewer } from "@/lib/viewer";

export const dynamic = "force-dynamic";
// Downloads, reads and renders run in this function after it answers (a 15 s clip renders in well under a minute).
export const maxDuration = 300;

/**
 * Owner-only: the before/after reel maker (/owner/reel-maker). One POST with an action. The slow ones (link, analyze,
 * render) answer at once and keep running on the server, saving their result, so leaving the page doesn't stop them.
 * - link {url, spec?}: download a TikTok or Instagram video, read it and make a first edit → {id}
 * - upload {}: a one-time link to upload a file to (when a link can't be downloaded) → {id, path, token}
 * - analyze {id, name, spec?}: read that uploaded file and make a first edit → {id}
 * - open {id}: the saved clip, edit, chat and renders
 * - list {}: the saved clips, newest first
 * - save {id, spec, chat, title?}: keep the edit and the chat
 * - render {id, spec}: make the MP4 → {job}
 * - job {id, jobId}: one render's state, with its links once done
 * Anyone but the owner gets a 404, as if it didn't exist.
 */
export async function POST(req: Request) {
  if (!supabaseConfigured) return notConfigured();
  const viewer = await getViewer();
  if (!viewer.isOwner || !viewer.realUserId) return error(404, "Not found");
  if (await ownerNeedsUnlock(viewer.realUserId)) return error(403, "Unlock the owner panel with Face ID.", { code: "locked" });
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body || typeof body.action !== "string") return error(400, "Missing action");
  const now = () => new Date().toISOString();
  try {
    switch (body.action) {
      case "link": {
        if (typeof body.url !== "string" || body.url.length > 2000 || !linkKind(body.url)) return error(400, "Paste a TikTok or Instagram link (https://…).");
        const id = newClipId();
        await writeProject({ id, state: "fetching", from: body.url.trim(), chat: [], createdAt: now(), updatedAt: now() });
        const url = body.url;
        const start = startSpec(body.spec);
        after(() => runLink(id, url, start));
        return json({ id });
      }
      case "upload": {
        const id = newClipId();
        return json({ id, ...(await sourceUploadLink(id)) });
      }
      case "analyze": {
        if (!isClipId(body.id)) return error(400, "Unknown clip");
        const id = body.id;
        const name = typeof body.name === "string" ? body.name.slice(0, 120) : "Uploaded file";
        await writeProject({ id, state: "fetching", from: name, title: name, chat: [], createdAt: now(), updatedAt: now() });
        const start = startSpec(body.spec);
        after(() => runAnalyze(id, start));
        return json({ id });
      }
      case "open": {
        if (!isClipId(body.id)) return error(400, "Unknown clip");
        const p = await readProject(body.id);
        if (!p) return error(404, "That clip is gone.");
        const project = settleProject(p);
        const [sourceUrl, jobs] = project.state === "ready" ? await Promise.all([sourceLink(body.id), listJobs(body.id)]) : [null, []];
        return json({ project, sourceUrl, jobs: await withLinks(jobs) });
      }
      case "list": {
        const all = await listProjects(20);
        return json({ projects: all.map((p) => ({ id: p.id, state: settleProject(p).state, title: p.title ?? null, from: p.from, duration: p.clip?.duration ?? null, updatedAt: p.updatedAt })) });
      }
      case "save": {
        if (!isClipId(body.id)) return error(400, "Unknown clip");
        const p = await updateProject(body.id, (cur) => (cur.state !== "ready" || !cur.clip ? cur : { ...cur, spec: cleanSpec(body.spec, cur.clip.duration), chat: cleanChat(body.chat) ?? cur.chat, title: typeof body.title === "string" ? body.title.slice(0, 80) : cur.title }));
        return json({ updatedAt: p.updatedAt });
      }
      case "render": {
        if (!isClipId(body.id)) return error(400, "Unknown clip");
        const p = await readProject(body.id);
        if (!p?.clip || p.state !== "ready") return error(409, "That clip isn't ready yet.");
        const spec = cleanSpec(body.spec, p.clip.duration);
        const job: StoredJob = { id: newJobId(), clipId: body.id, state: "rendering", spec, startedAt: now() };
        await writeJob(job);
        await updateProject(body.id, (cur) => ({ ...cur, spec })).catch(() => undefined);
        after(() => runRender(job));
        return json({ job });
      }
      case "job": {
        if (!isClipId(body.id) || !isClipId(body.jobId)) return error(400, "Unknown render");
        const job = await readJob(body.id, body.jobId);
        if (!job) return error(404, "That render is gone.");
        return json({ job: (await withLinks([job]))[0] });
      }
      default:
        return error(400, "Unknown action");
    }
  } catch (err) {
    if (err instanceof MediaError) return error(422, err.message);
    console.error("[reel-maker]", body.action, err);
    return error(500, "Something went wrong on the server. Try again.");
  }
}

async function withLinks(jobs: StoredJob[]) {
  return Promise.all(jobs.map(async (j) => ({ ...j, ...(j.state === "done" && j.videoPath ? ((await videoLinks(j.videoPath)) ?? {}) : {}) })));
}

/** The caption texts to start from (the last ones used), so a new clip keeps them. */
function startSpec(raw: unknown) {
  if (!raw || typeof raw !== "object") return {};
  const s = raw as Record<string, unknown>;
  const out: { before?: string; after?: string; textSize?: number } = {};
  if (typeof s.before === "string") out.before = s.before.slice(0, 200);
  if (typeof s.after === "string") out.after = s.after.slice(0, 200);
  if (typeof s.textSize === "number" && s.textSize >= 20 && s.textSize <= 110) out.textSize = Math.round(s.textSize);
  return out;
}

function cleanChat(raw: unknown): ChatTurn[] | null {
  if (!Array.isArray(raw)) return null;
  return raw
    .filter((t): t is ChatTurn => !!t && typeof t === "object" && (t.role === "user" || t.role === "assistant") && typeof t.text === "string")
    .map((t) => ({ role: t.role, text: t.text.slice(0, 2000) }))
    .slice(-60);
}


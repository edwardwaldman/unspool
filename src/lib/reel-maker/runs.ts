import "server-only";
import { fetchLinkVideo, LinkError } from "./fetch-link";
import { MediaError } from "./media";
import { updateProject, writeJob, type StoredJob } from "./projects";
import type { ReelSpec } from "./spec";
import { analyzeClip, renderClip, saveSource } from "./store";

// The reel maker's slow steps, run after the request has been answered (next/server after()), so they finish and
// save their result even when the owner leaves the page: the page only starts them and then reads the saved state.

const say = (err: unknown, fallback: string) => (err instanceof LinkError || err instanceof MediaError ? err.message : fallback);

/** Download a pasted link, store it, read it and save a first edit (or why it failed). */
export async function runLink(id: string, url: string, start: Partial<ReelSpec>) {
  try {
    const got = await fetchLinkVideo(url);
    await saveSource(id, got.mp4);
    const { clip, spec } = await analyzeClip(id, { source: got.kind, sourceUrl: got.finalUrl }, start);
    const title = got.title?.trim() ? got.title.trim().slice(0, 80) : got.author ? `@${got.author}` : null;
    await updateProject(id, (p) => ({ ...p, state: "ready", error: undefined, clip, spec, title: p.title ?? title }));
  } catch (err) {
    if (!(err instanceof LinkError || err instanceof MediaError)) console.error("[reel-maker] link failed", err);
    await updateProject(id, (p) => ({ ...p, state: "failed", error: say(err, "Something went wrong getting that clip. Try again.") })).catch(() => undefined);
  }
}

/** Read an uploaded clip and save a first edit. */
export async function runAnalyze(id: string, start: Partial<ReelSpec>) {
  try {
    const { clip, spec } = await analyzeClip(id, { source: "upload" }, start);
    await updateProject(id, (p) => ({ ...p, state: "ready", error: undefined, clip, spec }));
  } catch (err) {
    if (!(err instanceof MediaError)) console.error("[reel-maker] analyze failed", err);
    await updateProject(id, (p) => ({ ...p, state: "failed", error: say(err, "Something went wrong reading that file. Try again.") })).catch(() => undefined);
  }
}

/** Render an edit and save the job as done (with its video) or failed. */
export async function runRender(job: StoredJob) {
  try {
    const r = await renderClip(job.clipId, job.spec);
    await writeJob({ ...job, state: "done", videoPath: r.videoPath, ms: r.ms, finishedAt: new Date().toISOString() });
  } catch (err) {
    if (!(err instanceof MediaError)) console.error("[reel-maker] render failed", err);
    await writeJob({ ...job, state: "failed", error: say(err, "The render failed. Try again."), finishedAt: new Date().toISOString() }).catch(() => undefined);
  }
}

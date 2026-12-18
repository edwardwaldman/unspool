import { after } from "next/server";
import { loadDocument } from "@/lib/access";
import { MAX_FILE_BYTES, supabaseConfigured } from "@/lib/config";
import { error, json, notConfigured } from "@/lib/http";
import { dispatch } from "@/lib/jobs";
import { limitPaidWork } from "@/lib/rate-guard";
import { pipelineFlags } from "@/lib/settings";
import { adminClient } from "@/lib/supabase/admin";
import { clientIpHash, getViewer } from "@/lib/viewer";

export const dynamic = "force-dynamic";
// Pipeline flag inline_process_start: the document is processed after this response, with the job route's time.
export const maxDuration = 300;

/**
 * A warm-up from the uploader (warmUploads in upload-store.ts), while the file is still being chosen. Nothing is read.
 * After answering, the processing code and the PDF and photo readers are loaded, so the start that follows (which
 * processes the file in this route: inline_process_start) doesn't load them on reel 1's path when it lands here.
 */
export function GET() {
  after(() =>
    import("@/lib/extract")
      .then((m) => Promise.all([import("@/lib/pipeline"), m.warmReader("warm.pdf"), m.warmReader("warm.jpg")]))
      .catch(() => undefined),
  );
  return new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });
}

/** Called by the browser once the file is in storage: start unspooling. */
export async function POST(_req: Request, ctx: RouteContext<"/api/documents/[id]/start">) {
  if (!supabaseConfigured) return notConfigured();
  const received = Date.now();
  const { id } = await ctx.params;
  const db = adminClient();
  // What arrived in storage, asked for while the viewer and the document are read (it's only used once they pass).
  const listing = /^[0-9a-f-]{36}$/i.test(id) ? db.storage.from("documents").list(id).catch(() => ({ data: null })) : null;
  const flagsRead = pipelineFlags();
  const viewer = await getViewer();
  // Checked alongside the document's read (no extra wait on reel 1's path). Only the first start of an upload does any
  // work; a check that can't be made lets it through (the upload itself was limited when it was made).
  const [doc, limit] = await Promise.all([loadDocument(id, viewer), limitPaidWork("start", viewer, await clientIpHash(), { failOpen: true })]);
  if (!doc) return error(404, "Not found");
  if (!limit.ok) return error(limit.status, limit.message, { code: "slow_down" });
  if (doc.status !== "uploading") return json({ ok: true });

  const folder = (await listing) ?? { data: null };
  const stored = folder.data?.find((f) => `${id}/${f.name}` === doc.file_path);
  if (!stored) return error(400, "Upload not found. Try again.");
  // The signed upload slot doesn't know the size that was declared: check what actually arrived.
  const size = Number((stored.metadata as { size?: number } | null)?.size ?? 0);
  if (size > MAX_FILE_BYTES) {
    await db.storage.from("documents").remove([doc.file_path!]);
    await db.from("documents").update({ status: "failed", error: "Files must be under 50 MB.", no_retry: true }).eq("id", id);
    return error(400, "Files must be under 50 MB.");
  }
  // The arrived size is saved with the status change below (one round trip instead of two).
  const sized = size ? { file_size: size } : {};

  // A queued upload (free account past its free document) waits its turn instead of starting (src/lib/queue.ts).
  if (doc.queued) {
    await db.from("documents").update({ status: "queued", ...sized }).eq("id", id).eq("status", "uploading");
    return json({ ok: true, queued: true });
  }
  await db.from("documents").update({ status: "uploaded", ...sized }).eq("id", id).eq("status", "uploading");
  // Reel 1's "start" stage split in two: from the document's row to this request (the browser shrinking and sending the
  // file), and this request's own checks (route=).
  const created = Date.parse(doc.created_at);
  if (Number.isFinite(created)) {
    const route = Date.now() - received;
    // Loaded as the processing loads it (not at this route's start-up), and kept alive until it's written.
    after(() => import("@/lib/pipeline").then((m) => (m.recordTiming(id, "uploaded", received - created, `route=${route}ms size=${size}`), m.flushTimings())).catch(() => undefined));
  }
  await dispatch({ name: "process", documentId: id }, { inline: (await flagsRead).inline_process_start === true });
  return json({ ok: true });
}

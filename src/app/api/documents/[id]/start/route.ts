import { loadDocument } from "@/lib/access";
import { MAX_FILE_BYTES, supabaseConfigured } from "@/lib/config";
import { error, json, notConfigured } from "@/lib/http";
import { dispatch } from "@/lib/jobs";
import { adminClient } from "@/lib/supabase/admin";
import { getViewer } from "@/lib/viewer";

export const dynamic = "force-dynamic";

/** Called by the browser once the file is in storage: start unspooling. */
export async function POST(_req: Request, ctx: RouteContext<"/api/documents/[id]/start">) {
  if (!supabaseConfigured) return notConfigured();
  const { id } = await ctx.params;
  const viewer = await getViewer();
  const doc = await loadDocument(id, viewer);
  if (!doc) return error(404, "Not found");
  if (doc.status !== "uploading") return json({ ok: true });

  const db = adminClient();
  const folder = await db.storage.from("documents").list(id);
  const stored = folder.data?.find((f) => `${id}/${f.name}` === doc.file_path);
  if (!stored) return error(400, "Upload not found. Try again.");
  // The signed upload slot doesn't know the size that was declared: check what actually arrived.
  const size = Number((stored.metadata as { size?: number } | null)?.size ?? 0);
  if (size > MAX_FILE_BYTES) {
    await db.storage.from("documents").remove([doc.file_path!]);
    await db.from("documents").update({ status: "failed", error: "Files must be under 50 MB.", no_retry: true }).eq("id", id);
    return error(400, "Files must be under 50 MB.");
  }
  if (size) await db.from("documents").update({ file_size: size }).eq("id", id);

  // A queued upload (free account past its free document) waits its turn instead of starting (src/lib/queue.ts).
  if (doc.queued) {
    await db.from("documents").update({ status: "queued" }).eq("id", id).eq("status", "uploading");
    return json({ ok: true, queued: true });
  }
  await db.from("documents").update({ status: "uploaded" }).eq("id", id).eq("status", "uploading");
  await dispatch({ name: "process", documentId: id });
  return json({ ok: true });
}

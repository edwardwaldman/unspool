import { viewerDTO } from "@/lib/credits";
import { supabaseConfigured } from "@/lib/config";
import { error, json, notConfigured } from "@/lib/http";
import { DOCUMENT_COLUMNS, type DocumentRow } from "@/lib/db-types";
import { buildSpool } from "@/lib/spool";
import { adminClient } from "@/lib/supabase/admin";
import { teamCanWatch } from "@/lib/teams";
import { getViewer } from "@/lib/viewer";

export const dynamic = "force-dynamic";
// Can start a reel or a document (src/lib/jobs.ts dispatch); when the job route can't be reached, the job runs after
// this response, in this function: given the job route's time, so it isn't cut off part way and left stuck.
export const maxDuration = 300;

/** Read-only: a team's training spool for one of its members (the same reels the manager can play). */
export async function GET(_req: Request, ctx: RouteContext<"/api/teams/[id]/watch/[docId]">) {
  if (!supabaseConfigured) return notConfigured();
  const { id, docId } = await ctx.params;
  const viewer = await getViewer();
  if (!viewer.userId) return error(401, "Sign in first.", { code: "auth" });
  if (!/^[0-9a-f-]{36}$/i.test(docId) || !(await teamCanWatch(viewer.userId, docId, id))) return error(404, "Not found");
  const { data: doc } = await adminClient().from("documents").select(DOCUMENT_COLUMNS).eq("id", docId).maybeSingle<DocumentRow>();
  if (!doc) return error(404, "Not found");
  const built = await buildSpool(doc, viewer);
  // A member sees the training, not the manager's file: no original file name, page or word counts, and the date it
  // was added to the team rather than when the manager uploaded it.
  const mine = doc.user_id === viewer.userId;
  const { data: shared } = await adminClient().from("team_spools").select("added_at").eq("team_id", id).eq("document_id", docId).maybeSingle<{ added_at: string }>();
  const spool = mine ? built : { ...built, fileName: built.title ?? "Training", pageCount: null, wordCount: null, createdAt: shared?.added_at ?? built.createdAt, readOnly: true };
  return json({ spool, viewer: await viewerDTO(viewer) });
}

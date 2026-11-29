import { viewerDTO } from "@/lib/credits";
import { supabaseConfigured } from "@/lib/config";
import { error, json, notConfigured } from "@/lib/http";
import { DOCUMENT_COLUMNS, type DocumentRow } from "@/lib/db-types";
import { buildSpool } from "@/lib/spool";
import { adminClient } from "@/lib/supabase/admin";
import { teamCanWatch } from "@/lib/teams";
import { getViewer } from "@/lib/viewer";

export const dynamic = "force-dynamic";

/** Read-only: a team's training spool for one of its members (the same reels the manager can play). */
export async function GET(_req: Request, ctx: RouteContext<"/api/teams/[id]/watch/[docId]">) {
  if (!supabaseConfigured) return notConfigured();
  const { id, docId } = await ctx.params;
  const viewer = await getViewer();
  if (!viewer.userId) return error(401, "Sign in first.", { code: "auth" });
  if (!/^[0-9a-f-]{36}$/i.test(docId) || !(await teamCanWatch(viewer.userId, docId, id))) return error(404, "Not found");
  const { data: doc } = await adminClient().from("documents").select(DOCUMENT_COLUMNS).eq("id", docId).maybeSingle<DocumentRow>();
  if (!doc) return error(404, "Not found");
  const spool = await buildSpool(doc, viewer);
  return json({ spool, viewer: await viewerDTO(viewer) });
}

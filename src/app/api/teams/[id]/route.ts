import { supabaseConfigured } from "@/lib/config";
import { error, json, notConfigured } from "@/lib/http";
import { adminClient } from "@/lib/supabase/admin";
import { chunked, cleanName, maskEmail, readAll, roleIn, rotateJoinCode } from "@/lib/teams";
import { getViewer } from "@/lib/viewer";

export const dynamic = "force-dynamic";

type Progress = { user_id: string; reel_id: string; document_id: string; quiz_correct: boolean | null; quiz_answer: number | null };
type Reel = { id: string; document_id: string; status: string; index: number };
type Doc = { id: string; title: string | null; file_name: string; reel_count: number | null; status: string };

/** Ids per `in.(...)` filter: 150 members plus 100 documents keep a request near 10 KB (the gateway refuses 16 KB). */
const MEMBERS_PER_READ = 150;
const DOCS_PER_READ = 100;

/**
 * One team. Members get the training list and their own progress. Managers also get the invite code, everyone's
 * progress (reels watched, quizzes right) and their own spools that could be added.
 *
 * Every read is paged and its id lists cut into pieces: progress came back as one request capped at 1,000 rows (40
 * people through 30 reels already passes that, and people who had finished showed as not started), and from about
 * 410 members the list of ids made the URL too long for the gateway, which failed and showed everyone at 0. A failed
 * read is now an error, never a page of zeros.
 */
export async function GET(_req: Request, ctx: RouteContext<"/api/teams/[id]">) {
  if (!supabaseConfigured) return notConfigured();
  const { id } = await ctx.params;
  const viewer = await getViewer();
  if (!viewer.userId) return error(401, "Sign in first.", { code: "auth" });
  const role = await roleIn(id, viewer.userId);
  if (!role) return error(404, "Not found");
  const db = adminClient();
  const manager = role === "manager";

  const [{ data: team }, { data: shared }, { data: memberRows }] = await Promise.all([
    db.from("teams").select("id,name,join_code,owner_id").eq("id", id).single(),
    db.from("team_spools").select("document_id,added_at").eq("team_id", id).order("added_at", { ascending: true }),
    db.from("team_members").select("user_id,role,joined_at").eq("team_id", id).order("joined_at", { ascending: true }),
  ]);
  if (!team) return error(404, "Not found");
  const docIds = (shared ?? []).map((s) => s.document_id as string);
  const memberIds = (memberRows ?? []).map((m) => m.user_id as string);
  const whose = manager ? memberIds : [viewer.userId];

  const docChunks = chunked(docIds, DOCS_PER_READ);
  const [docParts, reelParts, progressParts] = await Promise.all([
    Promise.all(docChunks.map((ids) => readAll<Doc>((from, to) => db.from("documents").select("id,title,file_name,reel_count,status", { count: "exact" }).in("id", ids).order("id").range(from, to)))),
    Promise.all(docChunks.map((ids) => readAll<Reel>((from, to) => db.from("reels").select("id,document_id,status,index", { count: "exact" }).in("document_id", ids).order("id").range(from, to)))),
    Promise.all(
      docChunks.flatMap((ids) =>
        chunked(whose, MEMBERS_PER_READ).map((users) =>
          readAll<Progress>((from, to) =>
            db.from("reel_progress").select("user_id,reel_id,document_id,quiz_correct,quiz_answer", { count: "exact" }).in("document_id", ids).in("user_id", users).order("user_id").order("reel_id").range(from, to),
          ),
        ),
      ),
    ),
  ]);
  if ([...docParts, ...reelParts, ...progressParts].some((p) => p === null)) return error(503, "Couldn't load the team's progress. Try again in a minute.");
  const docs = docParts.flatMap((p) => p!);
  const reels = reelParts.flatMap((p) => p!);
  const progress = progressParts.flatMap((p) => p!);

  const readyByDoc = new Map<string, Reel[]>();
  for (const r of reels) if (r.status === "ready") readyByDoc.set(r.document_id, [...(readyByDoc.get(r.document_id) ?? []), r]);
  const spools = docIds.flatMap((docId) => {
    const d = docs.find((x) => x.id === docId);
    if (!d) return [];
    const ready = readyByDoc.get(docId)?.length ?? 0;
    // Members see the planner's title, never the manager's raw file name.
    return [{ id: d.id, name: (d.title ?? (manager ? d.file_name : "Training")).trim(), reels: ready, total: d.reel_count ?? ready }];
  });
  // Progress rows by person, then document. Each person's reel once: a row saved while the pages were being read moves
  // the rows after it down one place, and the next page then repeats the last row of the one before.
  const byUser = new Map<string, Map<string, Progress[]>>();
  const counted = new Set<string>();
  for (const p of progress) {
    if (counted.has(`${p.user_id}:${p.reel_id}`)) continue;
    counted.add(`${p.user_id}:${p.reel_id}`);
    const mine = byUser.get(p.user_id) ?? new Map<string, Progress[]>();
    mine.set(p.document_id, [...(mine.get(p.document_id) ?? []), p]);
    byUser.set(p.user_id, mine);
  }
  const statsFor = (userId: string) =>
    Object.fromEntries(
      spools.map((s) => {
        const mine = byUser.get(userId)?.get(s.id) ?? [];
        const answered = mine.filter((p) => p.quiz_answer !== null);
        return [s.id, { watched: mine.length, answered: answered.length, correct: answered.filter((p) => p.quiz_correct).length }];
      }),
    );
  // "Keep watching" opens at the viewer's first ready reel not watched yet (reel 1 again once every reel is watched).
  const nextFor = (userId: string) =>
    Object.fromEntries(
      spools.map((s) => {
        const seen = new Set((byUser.get(userId)?.get(s.id) ?? []).map((p) => p.reel_id));
        const next = [...(readyByDoc.get(s.id) ?? [])].sort((a, b) => a.index - b.index).find((r) => !seen.has(r.id));
        return [s.id, next?.index ?? null];
      }),
    );

  let members: { id: string; name: string; email: string; role: string; you: boolean; progress: ReturnType<typeof statsFor> }[] = [];
  let mySpools: { id: string; name: string }[] = [];
  if (manager) {
    members = await Promise.all(
      (memberRows ?? []).map(async (m) => {
        const { data: u } = await db.auth.admin.getUserById(m.user_id as string);
        // Names come from user_metadata, which members can set to anything (another member's name, direction-flipping
        // characters, 100k characters): cleaned, and always shown next to the masked email so two people can't look alike.
        const meta = (u?.user?.user_metadata ?? {}) as { display_name?: unknown; full_name?: unknown; name?: unknown };
        const first = cleanName(meta.display_name) || cleanName(meta.full_name) || cleanName(meta.name);
        const email = maskEmail(u?.user?.email);
        return { id: m.user_id as string, name: first || email, email, role: m.role as string, you: m.user_id === viewer.userId, progress: statsFor(m.user_id as string) };
      }),
    );
    // The documents not on the team yet are picked before the limit: taking the 50 newest first and then dropping the
    // ones already added left nothing to pick once those 50 were on the team.
    let own = db.from("documents").select("id,title,file_name").eq("user_id", viewer.userId).eq("status", "ready");
    if (docIds.length) own = own.not("id", "in", `(${docIds.join(",")})`);
    const { data: ownDocs } = await own.order("created_at", { ascending: false }).limit(200);
    mySpools = (ownDocs ?? []).filter((d) => !docIds.includes(d.id)).map((d) => ({ id: d.id, name: (d.title ?? d.file_name).trim() }));
  }

  const mineStats = statsFor(viewer.userId);
  const next = nextFor(viewer.userId);
  return json({
    team: { id: team.id, name: team.name, role, joinCode: manager ? team.join_code : null, memberCount: memberIds.length, owner: team.owner_id === viewer.userId },
    spools,
    mine: Object.fromEntries(Object.entries(mineStats).map(([k, v]) => [k, { ...v, next: next[k] ?? null }])),
    members,
    mySpools,
  });
}

/** Managers: `{ action: "new_code" }` gives the team a fresh invite code and link (the old ones stop working). */
export async function PATCH(req: Request, ctx: RouteContext<"/api/teams/[id]">) {
  if (!supabaseConfigured) return notConfigured();
  const { id } = await ctx.params;
  const viewer = await getViewer();
  if (!viewer.userId) return error(401, "Sign in first.", { code: "auth" });
  const role = await roleIn(id, viewer.userId);
  if (!role) return error(404, "Not found");
  if (role !== "manager") return error(403, "Only managers can change the invite link.");
  const body = (await req.json().catch(() => null)) as { action?: unknown } | null;
  if (body?.action !== "new_code") return error(400, "Unknown change.");
  if (!(await rotateJoinCode(id))) return error(500, "Couldn't make a new link. Try again.");
  return json({ ok: true });
}

/**
 * The team's owner deletes the team, sent with `{ confirm: "delete" }` after the page asks first. Its member list,
 * invite code and training list go with it (they cascade from the team row). The documents, their reels and each
 * person's own progress on them stay, as the DPA describes: progress goes when the reels, the document or the
 * person's account is deleted. Without this a team could never be removed, so the 5-team limit was permanent.
 */
export async function DELETE(req: Request, ctx: RouteContext<"/api/teams/[id]">) {
  if (!supabaseConfigured) return notConfigured();
  const { id } = await ctx.params;
  const viewer = await getViewer();
  if (!viewer.userId) return error(401, "Sign in first.", { code: "auth" });
  const role = await roleIn(id, viewer.userId);
  if (!role) return error(404, "Not found");
  const db = adminClient();
  const { data: team } = await db.from("teams").select("owner_id").eq("id", id).maybeSingle<{ owner_id: string }>();
  if (!team) return error(404, "Not found");
  if (role !== "manager" || team.owner_id !== viewer.userId) return error(403, "Only the team's owner can delete it.");
  const body = (await req.json().catch(() => null)) as { confirm?: unknown } | null;
  if (body?.confirm !== "delete") return error(400, "Confirm first: this deletes the team for everyone in it.");
  const { error: err } = await db.from("teams").delete().eq("id", id).eq("owner_id", viewer.userId);
  if (err) return error(500, "Couldn't delete the team. Try again.");
  return json({ ok: true });
}

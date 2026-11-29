import { supabaseConfigured } from "@/lib/config";
import { error, json, notConfigured } from "@/lib/http";
import { adminClient } from "@/lib/supabase/admin";
import { maskEmail, roleIn } from "@/lib/teams";
import { getViewer } from "@/lib/viewer";

export const dynamic = "force-dynamic";

type Progress = { user_id: string; document_id: string; quiz_correct: boolean | null; quiz_answer: number | null };

/**
 * One team. Members get the training list and their own progress. Managers also get the invite code, everyone's
 * progress (reels watched, quizzes right) and their own spools that could be added.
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
  const docIds = (shared ?? []).map((s) => s.document_id as string);
  const memberIds = (memberRows ?? []).map((m) => m.user_id as string);

  const [{ data: docs }, { data: reels }, { data: progress }] = await Promise.all([
    docIds.length ? db.from("documents").select("id,title,file_name,reel_count,status").in("id", docIds) : Promise.resolve({ data: [] as { id: string; title: string | null; file_name: string; reel_count: number | null; status: string }[] }),
    docIds.length ? db.from("reels").select("id,document_id,status").in("document_id", docIds) : Promise.resolve({ data: [] as { id: string; document_id: string; status: string }[] }),
    docIds.length
      ? db.from("reel_progress").select("user_id,document_id,quiz_correct,quiz_answer").in("document_id", docIds).in("user_id", manager ? memberIds : [viewer.userId])
      : Promise.resolve({ data: [] as Progress[] }),
  ]);

  const spools = docIds.flatMap((docId) => {
    const d = (docs ?? []).find((x) => x.id === docId);
    if (!d) return [];
    const ready = (reels ?? []).filter((r) => r.document_id === docId && r.status === "ready").length;
    return [{ id: d.id, name: (d.title ?? d.file_name).trim(), reels: ready, total: d.reel_count ?? ready }];
  });
  const statsFor = (userId: string) =>
    Object.fromEntries(
      spools.map((s) => {
        const mine = ((progress ?? []) as Progress[]).filter((p) => p.user_id === userId && p.document_id === s.id);
        const answered = mine.filter((p) => p.quiz_answer !== null);
        return [s.id, { watched: mine.length, answered: answered.length, correct: answered.filter((p) => p.quiz_correct).length }];
      }),
    );

  let members: { id: string; name: string; role: string; you: boolean; progress: ReturnType<typeof statsFor> }[] = [];
  let mySpools: { id: string; name: string }[] = [];
  if (manager) {
    members = await Promise.all(
      (memberRows ?? []).map(async (m) => {
        const { data: u } = await db.auth.admin.getUserById(m.user_id as string);
        const meta = (u?.user?.user_metadata ?? {}) as { display_name?: string; full_name?: string; name?: string };
        const first = (meta.display_name ?? meta.full_name ?? meta.name ?? "").trim();
        return { id: m.user_id as string, name: first || maskEmail(u?.user?.email), role: m.role as string, you: m.user_id === viewer.userId, progress: statsFor(m.user_id as string) };
      }),
    );
    const { data: own } = await db.from("documents").select("id,title,file_name").eq("user_id", viewer.userId).eq("status", "ready").order("created_at", { ascending: false }).limit(50);
    mySpools = (own ?? []).filter((d) => !docIds.includes(d.id)).map((d) => ({ id: d.id, name: (d.title ?? d.file_name).trim() }));
  }

  return json({
    team: { id: team!.id, name: team!.name, role, joinCode: manager ? team!.join_code : null, memberCount: memberIds.length },
    spools,
    mine: statsFor(viewer.userId),
    members,
    mySpools,
  });
}

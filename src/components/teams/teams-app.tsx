"use client";

import { Check, ChevronLeft, Copy, Plus, RefreshCw, Share2, X } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { toast } from "../ui/toast";
import { Wordmark } from "../ui/icons";

type TeamSummary = { id: string; name: string; role: "manager" | "member"; joinCode: string | null; members: number };
type Stat = { watched: number; answered: number; correct: number; /** Your first ready reel not watched yet. */ next?: number | null };
type Detail = {
  team: { id: string; name: string; role: "manager" | "member"; joinCode: string | null; memberCount: number; /** You made this team (only you can delete it). */ owner?: boolean };
  spools: { id: string; name: string; reels: number; total: number }[];
  mine: Record<string, Stat>;
  members: { id: string; name: string; email?: string; role: string; you: boolean; progress: Record<string, Stat> }[];
  mySpools: { id: string; name: string }[];
};

const card = "rounded-[20px] border border-line bg-surface p-4";
const label = "text-[12px] font-semibold uppercase tracking-[0.12em] text-muted";

async function api<T>(url: string, init?: RequestInit): Promise<{ ok: boolean; data: T & { error?: string } }> {
  const res = await fetch(url, { ...init, headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) } }).catch(() => null);
  const data = res ? await res.json().catch(() => ({})) : { error: "Couldn't reach the server." };
  return { ok: Boolean(res?.ok), data };
}

function Bar({ value, max }: { value: number; max: number }) {
  const pct = max ? Math.min(100, Math.round((value / max) * 100)) : 0;
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-paper" aria-hidden>
      <div className="h-full rounded-full bg-thread transition-all" style={{ width: `${pct}%` }} />
    </div>
  );
}

/** Unspool for Teams: start or pick a team, invite people, assign training spools, see who's done them. */
export function TeamsApp({ canCreate = false }: { /** Enterprise accounts and the owner can start teams. */ canCreate?: boolean }) {
  const router = useRouter();
  const params = useSearchParams();
  const [teams, setTeams] = useState<TeamSummary[] | null>(null);
  const [activeId, setActiveId] = useState<string | null>(params.get("team"));
  const [detail, setDetail] = useState<Detail | null>(null);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);

  const loadTeams = useCallback(async () => {
    const { ok, data } = await api<{ teams: TeamSummary[] }>("/api/teams");
    if (!ok) return toast(data.error ?? "Couldn't load your teams.", 4000);
    setTeams(data.teams);
    setActiveId((cur) => (cur && data.teams.some((t) => t.id === cur) ? cur : data.teams[0]?.id ?? null));
  }, []);
  const loadDetail = useCallback(async (id: string) => {
    const { ok, data } = await api<Detail>(`/api/teams/${id}`);
    if (ok) setDetail(data);
    else toast(data.error ?? "Couldn't load the team.", 4000);
  }, []);

  useEffect(() => {
    const t = window.setTimeout(() => void loadTeams(), 0);
    return () => window.clearTimeout(t);
  }, [loadTeams]);
  useEffect(() => {
    if (!activeId) return;
    const t = window.setTimeout(() => void loadDetail(activeId), 0);
    return () => window.clearTimeout(t);
  }, [activeId, loadDetail]);

  const create = async () => {
    if (!name.trim()) return;
    setBusy(true);
    const { ok, data } = await api<{ id: string }>("/api/teams", { method: "POST", body: JSON.stringify({ name }) });
    setBusy(false);
    if (!ok) return toast(data.error ?? "Couldn't make the team.", 4000);
    setName("");
    setActiveId(data.id);
    await loadTeams();
  };

  return (
    <div className="safe-bottom min-h-full w-full bg-paper" data-testid="teams-app">
      <div className="sticky top-0 z-20 flex h-14 items-center gap-2 border-b border-line bg-paper/95 px-3 backdrop-blur">
        <Link href="/studio" aria-label="Back to Studio" className="flex h-10 w-10 items-center justify-center rounded-full text-muted hover:text-ink">
          <ChevronLeft size={22} strokeWidth={2.2} aria-hidden />
        </Link>
        <span className="inline-flex items-baseline gap-[6px]">
          <Wordmark size={20} />
          <span className="font-sans text-[19px] font-semibold leading-none text-thread">Teams</span>
        </span>
      </div>

      <div className="mx-auto w-full max-w-[640px] space-y-5 px-4 pb-12 pt-5">
        {teams === null ? (
          <p className="py-10 text-center text-[14px] text-muted">Loading your teams</p>
        ) : (
          <>
            {teams.length > 1 && (
              <div className="flex flex-wrap gap-2" role="tablist" aria-label="Your teams">
                {teams.map((t) => (
                  <button key={t.id} type="button" role="tab" aria-selected={t.id === activeId} onClick={() => setActiveId(t.id)} className={`rounded-full border px-3.5 py-1.5 text-[13.5px] ${t.id === activeId ? "border-thread bg-thread/10 text-ink" : "border-line text-muted"}`}>
                    {t.name}
                  </button>
                ))}
              </div>
            )}

            {activeId && detail && detail.team.id === activeId ? (
              <TeamView detail={detail} reload={() => loadDetail(activeId)} onLeft={async () => (setDetail(null), setActiveId(null), await loadTeams())} />
            ) : activeId ? (
              <p className="py-10 text-center text-[14px] text-muted">Loading the team</p>
            ) : null}

            {/* Start a team: enterprise accounts only (everyone else joins with an invite link) */}
            {canCreate && (
            <section className={card} data-testid="start-team">
              <div className="flex items-center gap-2.5 text-[16px] font-semibold text-ink">
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-thread text-paper" aria-hidden>
                  <Plus size={16} strokeWidth={2.6} />
                </span>
                {teams.length ? "Start another team" : "Start your team"}
              </div>
              <p className="mt-1 text-[13px] leading-snug text-muted">Turn your training docs into reels, invite your team with a link, and see who has watched them and passed the quizzes.</p>
              <form className="mt-3 flex gap-2" onSubmit={(e) => (e.preventDefault(), void create())}>
                <input value={name} onChange={(e) => setName(e.target.value)} maxLength={80} placeholder="Team name, e.g. Front of house" className="field min-w-0 flex-1 rounded-[12px] border border-line bg-paper px-3.5 py-2.5 text-[15px] text-ink" aria-label="Team name" />
                <button type="submit" disabled={busy || !name.trim()} className="shrink-0 rounded-full bg-thread px-4 text-[14.5px] font-semibold text-paper disabled:opacity-50" data-testid="create-team">
                  {busy ? "Making..." : "Create"}
                </button>
              </form>
              {!teams.length && <p className="mt-3 text-[12.5px] text-muted">Got an invite link from your manager? Just open it and you&apos;ll join.</p>}
            </section>
            )}
            <button type="button" onClick={() => router.push("/teams")} className="w-full text-center text-[13px] text-muted underline underline-offset-4 hover:text-ink">
              What is Unspool for Teams?
            </button>
          </>
        )}
      </div>
    </div>
  );
}

function TeamView({ detail, reload, onLeft }: { detail: Detail; reload: () => void; onLeft: () => void }) {
  const { team, spools, mine, members, mySpools } = detail;
  const manager = team.role === "manager";
  const [adding, setAdding] = useState("");
  const [copied, setCopied] = useState(false);
  const invite = team.joinCode ? `${window.location.origin}/teams/join/${team.joinCode}` : "";

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(invite);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      toast("Couldn't copy it. Long-press the link instead.");
    }
  };
  const share = async () => {
    try {
      if (navigator.share) return void (await navigator.share({ title: `Join ${team.name} on Unspool`, text: `Join ${team.name} on Unspool to watch our training as short reels.`, url: invite }));
    } catch (e) {
      if ((e as Error).name === "AbortError") return;
    }
    void copy();
  };
  const add = async () => {
    if (!adding) return;
    const { ok, data } = await api(`/api/teams/${team.id}/spools`, { method: "POST", body: JSON.stringify({ documentId: adding }) });
    if (!ok) return toast(data.error ?? "Couldn't add it.", 4000);
    setAdding("");
    toast("Added to the team's training");
    reload();
  };
  const removeSpool = async (id: string) => {
    if (!window.confirm("Take this off the team's training? Everyone's progress is kept.")) return;
    await api(`/api/teams/${team.id}/spools`, { method: "DELETE", body: JSON.stringify({ documentId: id }) });
    reload();
  };
  const removeMember = async (userId: string | null) => {
    if (!window.confirm(userId ? "Remove this person from the team? The invite link changes too, so they can't rejoin with the old one." : "Leave this team?")) return;
    const { ok, data } = await api<{ newCode?: boolean; warning?: string }>(`/api/teams/${team.id}/members`, { method: "DELETE", body: JSON.stringify(userId ? { userId } : {}) });
    if (!ok) return toast(data.error ?? "Couldn't do that.", 4000);
    if (userId) {
      // Only when the code really changed: otherwise the old link still lets them back in.
      if (data.newCode) toast("Removed. The team has a new invite link.");
      else toast(data.warning ?? "Removed, but the invite link didn't change. Press “Make a new link” so they can't rejoin with the old one.", 7000);
      reload();
    } else onLeft();
  };
  const deleteTeam = async () => {
    if (!window.confirm(`Delete ${team.name}? Everyone is taken out of it, its invite link stops working and its training list goes. Your spools and their reels stay in your Studio. This can't be undone.`)) return;
    const { ok, data } = await api(`/api/teams/${team.id}`, { method: "DELETE", body: JSON.stringify({ confirm: "delete" }) });
    if (!ok) return toast(data.error ?? "Couldn't delete the team.", 4000);
    toast("Team deleted");
    onLeft();
  };
  const newCode = async () => {
    if (!window.confirm("Make a new invite link? The current link and code stop working.")) return;
    const { ok, data } = await api(`/api/teams/${team.id}`, { method: "PATCH", body: JSON.stringify({ action: "new_code" }) });
    if (!ok) return toast(data.error ?? "Couldn't do that.", 4000);
    toast("New invite link ready");
    reload();
  };
  const shownCode = team.joinCode && team.joinCode.length === 10 ? `${team.joinCode.slice(0, 5)}-${team.joinCode.slice(5)}` : team.joinCode;
  const totalReels = spools.reduce((n, s) => n + s.reels, 0);

  return (
    <div className="space-y-5" data-testid="team-view">
      <div>
        <div className="text-[13px] text-muted">{manager ? "You manage this team" : "Your team"}</div>
        <h1 className="mt-0.5 font-display text-[28px] leading-[1.1] text-ink">{team.name}</h1>
        <div className="mt-1 text-[13px] text-muted">
          {team.memberCount} {team.memberCount === 1 ? "person" : "people"}, {spools.length} training {spools.length === 1 ? "spool" : "spools"}
        </div>
      </div>

      {manager && invite && (
        <section className={card} data-testid="invite">
          <div className={label}>Invite your team</div>
          <p className="mt-1.5 text-[13px] text-muted">Share the link, or have people type the code at unspool.cc/teams.</p>
          <div className="mt-3 text-center font-mono text-[28px] font-bold tracking-[0.12em] text-ink" data-testid="team-join-code">{shownCode}</div>
          <div className="mt-2 truncate rounded-[12px] bg-paper px-3.5 py-2.5 font-mono text-[13px] text-muted">{invite}</div>
          <div className="mt-2.5 flex gap-2">
            <button type="button" onClick={share} className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-2 rounded-full bg-thread text-[14.5px] font-semibold text-paper">
              <Share2 size={16} strokeWidth={2.2} aria-hidden /> Share invite
            </button>
            <button type="button" onClick={copy} className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-full border border-line px-4 text-[14.5px] font-semibold text-ink">
              {copied ? <Check size={16} strokeWidth={2.4} aria-hidden /> : <Copy size={16} strokeWidth={2.2} aria-hidden />} {copied ? "Copied" : "Copy"}
            </button>
          </div>
          <button type="button" onClick={newCode} className="mt-2 inline-flex min-h-[36px] items-center gap-1.5 text-[13px] font-semibold text-muted hover:text-ink" data-testid="new-code">
            <RefreshCw size={14} strokeWidth={2.2} aria-hidden /> Make a new link (stops the old one)
          </button>
        </section>
      )}

      <section data-testid="training">
        <div className={`${label} mb-2`}>Training</div>
        {spools.length === 0 ? (
          <div className={`${card} text-[13.5px] text-muted`}>{manager ? "No training yet. Add one of your spools below." : "Your manager hasn't added any training yet."}</div>
        ) : (
          <ul className="space-y-2">
            {spools.map((s) => {
              const st = mine[s.id] ?? { watched: 0, answered: 0, correct: 0 };
              return (
                <li key={s.id} className={card}>
                  <div className="flex items-start gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="line-clamp-2 text-[16px] font-semibold leading-snug text-ink">{s.name}</div>
                      <div className="mt-1 text-[12.5px] text-muted">
                        {s.reels} {s.reels === 1 ? "reel" : "reels"}
                        {!manager && `, you've watched ${Math.min(st.watched, s.reels)}${st.answered ? ` and got ${st.correct} of ${st.answered} quizzes right` : ""}`}
                      </div>
                    </div>
                    {manager && (
                      <button type="button" onClick={() => removeSpool(s.id)} aria-label={`Take ${s.name} off the training`} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line text-muted hover:border-coral hover:text-coral">
                        <X size={16} strokeWidth={2} aria-hidden />
                      </button>
                    )}
                  </div>
                  {!manager && (
                    <div className="mt-2.5">
                      <Bar value={st.watched} max={s.reels} />
                    </div>
                  )}
                  {/* Keep watching picks up at the first reel not watched yet (it always opened at reel 1). */}
                  <Link href={`/teams/app/watch/${team.id}/${s.id}${!manager && st.watched && st.next && st.next > 1 ? `?reel=${st.next}` : ""}`} className="mt-3 inline-flex min-h-[40px] items-center rounded-full bg-ink px-4 text-[14px] font-semibold text-paper" data-testid="watch-spool">
                    {manager ? "Preview" : st.watched ? "Keep watching" : "Start watching"}
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
        {manager && (
          <div className={`${card} mt-2`}>
            <div className="flex items-center gap-2 text-[14.5px] font-semibold text-ink">
              <Plus size={17} strokeWidth={2.2} className="text-thread" aria-hidden /> Add training
            </div>
            {mySpools.length ? (
              <div className="mt-2.5 flex gap-2">
                <select value={adding} onChange={(e) => setAdding(e.target.value)} className="min-w-0 flex-1 appearance-none rounded-[12px] border border-line bg-paper px-3.5 py-2.5 text-[14.5px] text-ink" aria-label="Pick one of your spools">
                  <option value="">Pick one of your spools</option>
                  {mySpools.map((s) => (
                    <option key={s.id} value={s.id}>{s.name}</option>
                  ))}
                </select>
                <button type="button" onClick={add} disabled={!adding} className="shrink-0 rounded-full bg-thread px-4 text-[14.5px] font-semibold text-paper disabled:opacity-50" data-testid="add-spool">
                  Add
                </button>
              </div>
            ) : (
              <p className="mt-1.5 text-[13px] text-muted">
                Make a spool first: upload a handbook, SOP or policy in the <Link href="/studio" className="text-ink underline underline-offset-4">Studio</Link>, then add it here.
              </p>
            )}
          </div>
        )}
      </section>

      {manager && (
        <section data-testid="progress">
          <div className={`${label} mb-2`}>Progress</div>
          <ul className="space-y-2">
            {members.map((m) => {
              const watched = spools.reduce((n, s) => n + Math.min(m.progress[s.id]?.watched ?? 0, s.reels), 0);
              const answered = spools.reduce((n, s) => n + (m.progress[s.id]?.answered ?? 0), 0);
              const correct = spools.reduce((n, s) => n + (m.progress[s.id]?.correct ?? 0), 0);
              return (
                <li key={m.id} className={card}>
                  <div className="flex items-center gap-3">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-paper font-semibold text-ink" aria-hidden>{m.name.charAt(0).toUpperCase()}</span>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[15px] font-semibold text-ink">
                        {m.name} {m.you && <span className="font-normal text-muted">(you)</span>}
                        {m.role === "manager" && <span className="ml-1.5 rounded-full bg-thread px-2 py-[1px] text-[11px] font-semibold text-[#08110e]">Manager</span>}
                      </div>
                      {m.email && m.email !== m.name && <div className="truncate text-[12px] text-muted">{m.email}</div>}
                      <div className="text-[12.5px] text-muted">
                        {watched} of {totalReels} reels watched{answered ? `, ${correct} of ${answered} quizzes right` : ""}
                      </div>
                    </div>
                    {!m.you && (
                      <button type="button" onClick={() => removeMember(m.id)} aria-label={`Remove ${m.name}`} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-muted hover:text-coral">
                        <X size={16} strokeWidth={2} aria-hidden />
                      </button>
                    )}
                  </div>
                  <div className="mt-2.5">
                    <Bar value={watched} max={totalReels} />
                  </div>
                  {spools.length > 1 && (
                    <ul className="mt-2.5 space-y-1">
                      {spools.map((s) => {
                        const st = m.progress[s.id] ?? { watched: 0, answered: 0, correct: 0 };
                        return (
                          <li key={s.id} className="flex items-center justify-between gap-3 text-[12.5px]">
                            <span className="min-w-0 truncate text-muted">{s.name}</span>
                            <span className="shrink-0 font-mono text-ink">{Math.min(st.watched, s.reels)}/{s.reels}</span>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {!manager && (
        <button type="button" onClick={() => removeMember(null)} className="w-full rounded-full border border-line py-3 text-[14px] font-semibold text-coral hover:border-coral">
          Leave this team
        </button>
      )}
      {manager && team.owner && (
        <button type="button" onClick={deleteTeam} className="w-full rounded-full border border-line py-3 text-[14px] font-semibold text-coral hover:border-coral" data-testid="delete-team">
          Delete this team
        </button>
      )}
    </div>
  );
}

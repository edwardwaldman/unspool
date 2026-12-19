"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { cleanSpec, DEFAULT_SPEC, OUT_H, OUT_W, videoRect, type Box, type ChatTurn, type ClipInfo, type ReelSpec } from "@/lib/reel-maker/spec";
import { supabaseBrowser } from "../auth/supabase-browser";
import { toast } from "../ui/toast";

// The owner's before/after reel maker (/owner/reel-maker): paste a TikTok or Instagram link (or upload the file), get
// the clip back with a dark plate over its caption and a "before" / "after" caption that swaps on the drop, adjust it
// by hand or by asking in the chat, and export the MP4. The current edit is kept in this browser, so a reload picks
// up where it was; the clips and exports live on the server for a day's worth of links.

const card = "rounded-[20px] border border-line bg-surface p-5";
const SAVE_KEY = "unspool_reel_maker";
const RECENT_KEY = "unspool_reel_maker_recent";

type Exported = { downloadUrl: string; viewUrl: string; at: string };
type Project = { clip: ClipInfo; spec: ReelSpec; chat: ChatTurn[]; exported: Exported | null; title?: string | null };
type Recent = { id: string; title: string; at: string; project: Project };

async function call<T>(body: Record<string, unknown>, path = "/api/owner/reel-maker"): Promise<T> {
  const res = await fetch(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).catch(() => null);
  if (!res) throw new Error("No connection. Check the internet and try again.");
  const b = (await res.json().catch(() => ({}))) as T & { error?: string; code?: string };
  if (res.status === 403 && b.code === "locked") {
    window.location.replace("/owner/unlock");
    throw new Error("Locked");
  }
  if (!res.ok) throw new Error(b.error ?? `Something went wrong (${res.status}).`);
  return b;
}

const fmt = (t: number) => `${t.toFixed(2).replace(/\.?0+$/, "")} s`;

function load<T>(key: string): T | null {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}
function store(key: string, value: unknown) {
  try {
    if (value === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // storage full or blocked: the edit just won't survive a reload
  }
}

export function ReelMaker() {
  const [project, setProject] = useState<Project | null>(null);
  const [sourceUrl, setSourceUrl] = useState<string | null>(null);
  const [link, setLink] = useState("");
  const [busy, setBusy] = useState<null | "link" | "upload" | "render" | "open">(null);
  const [err, setErr] = useState<string | null>(null);
  const [recent, setRecent] = useState<Recent[]>([]);
  const fileInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (project) store(SAVE_KEY, project);
  }, [project]);

  const remember = useCallback((p: Project) => {
    setRecent((list) => {
      const title = p.title?.trim() || `${p.clip.source === "upload" ? "Upload" : p.clip.source === "tiktok" ? "TikTok" : "Instagram"} · ${fmt(p.clip.duration)}`;
      const next = [{ id: p.clip.id, title: title.slice(0, 80), at: new Date().toISOString(), project: p }, ...list.filter((r) => r.id !== p.clip.id)].slice(0, 8);
      store(RECENT_KEY, next);
      return next;
    });
  }, []);

  const reopen = async (p: Project) => {
    setBusy("open");
    setErr(null);
    try {
      const { sourceUrl: url } = await call<{ sourceUrl: string }>({ action: "open", id: p.clip.id });
      setProject({ ...p, spec: cleanSpec(p.spec, p.clip.duration) });
      setSourceUrl(url);
    } catch (e) {
      setErr((e as Error).message);
      store(SAVE_KEY, null);
    } finally {
      setBusy(null);
    }
  };

  // pick up the edit from last time
  useEffect(() => {
    const saved = load<Project>(SAVE_KEY);
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setRecent(load<Recent[]>(RECENT_KEY) ?? []);
    if (saved?.clip?.id) void reopen(saved);
  }, []);

  const start = (got: { clip: ClipInfo; spec: ReelSpec; sourceUrl: string; title?: string | null }) => {
    const p: Project = { clip: got.clip, spec: got.spec, chat: [], exported: null, title: got.title ?? null };
    setProject(p);
    setSourceUrl(got.sourceUrl);
    remember(p);
  };

  const fromLink = async () => {
    if (!link.trim()) return;
    setBusy("link");
    setErr(null);
    try {
      start(await call({ action: "link", url: link.trim(), spec: project?.spec }));
      setLink("");
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  const fromFile = async (file: File) => {
    if (file.size > 50 * 1024 * 1024) return setErr("That file is over 50 MB.");
    setBusy("upload");
    setErr(null);
    try {
      const up = await call<{ id: string; path: string; token: string }>({ action: "upload" });
      const supabase = await supabaseBrowser();
      // the bucket takes MP4 only; ffmpeg reads a .mov or .webm sent under that type just the same
      const { error } = await supabase.storage.from("videos").uploadToSignedUrl(up.path, up.token, file, { contentType: "video/mp4" });
      if (error) throw new Error(`The upload failed: ${error.message}`);
      start({ ...(await call<{ clip: ClipInfo; spec: ReelSpec; sourceUrl: string }>({ action: "analyze", id: up.id, spec: project?.spec })), title: file.name });
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  const setSpec = useCallback((next: ReelSpec | ((s: ReelSpec) => ReelSpec)) => {
    setProject((p) => (p ? { ...p, spec: cleanSpec(typeof next === "function" ? next(p.spec) : next, p.clip.duration), exported: p.exported } : p));
  }, []);

  const render = useCallback(async () => {
    if (!project) return;
    setBusy("render");
    setErr(null);
    try {
      const r = await call<{ downloadUrl: string; viewUrl: string }>({ action: "render", id: project.clip.id, spec: project.spec });
      setProject((p) => (p ? { ...p, exported: { downloadUrl: r.downloadUrl, viewUrl: r.viewUrl, at: new Date().toISOString() } } : p));
      toast("Video ready");
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(null);
    }
  }, [project]);

  return (
    <div className="mx-auto w-full max-w-[1100px] space-y-5 px-5 py-10">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <div>
          <Link href="/owner" className="text-[13px] text-muted hover:text-ink">
            ← Owner
          </Link>
          <h1 className="mt-1 font-display text-[34px] leading-none">Reel maker</h1>
        </div>
        {project && (
          <button type="button" className="btn-secondary px-4 py-2 text-[14px]" onClick={() => { setProject(null); setSourceUrl(null); store(SAVE_KEY, null); }}>
            New clip
          </button>
        )}
      </div>

      <section className={card}>
        <p className="text-[14px] text-muted">Paste a TikTok or Instagram link. It keeps the clip and its sound, covers its caption and puts your before / after text on the drop.</p>
        <form
          className="mt-3 flex flex-col gap-2 sm:flex-row"
          onSubmit={(e) => {
            e.preventDefault();
            void fromLink();
          }}
        >
          <input value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://www.tiktok.com/…" inputMode="url" className="field min-w-0 flex-1 px-3 py-2.5 text-[15px]" data-testid="reel-link" />
          <button type="submit" disabled={busy !== null || !link.trim()} className="btn-primary px-5 py-2.5 text-[15px]">
            {busy === "link" ? "Getting it…" : "Make it"}
          </button>
          <button type="button" disabled={busy !== null} onClick={() => fileInput.current?.click()} className="btn-secondary px-4 py-2.5 text-[15px]">
            {busy === "upload" ? "Uploading…" : "Upload a file"}
          </button>
          <input
            ref={fileInput}
            type="file"
            accept="video/mp4,video/quicktime,video/webm,.mp4,.mov,.webm"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = "";
              if (f) void fromFile(f);
            }}
          />
        </form>
        {busy === "link" && <p className="mt-2 text-[13px] text-muted">Downloading and reading the clip (about 10 to 20 seconds)…</p>}
        {err && <p className="mt-2 text-[14px] text-coral">{err}</p>}
        {!project && recent.length > 0 && (
          <div className="mt-4">
            <p className="text-[12px] uppercase tracking-wide text-muted">Recent</p>
            <ul className="mt-1 divide-y divide-line">
              {recent.map((r) => (
                <li key={r.id} className="flex items-center justify-between gap-3 py-2 text-[14px]">
                  <button type="button" className="min-w-0 truncate text-left hover:text-thread" onClick={() => void reopen(r.project)}>
                    {r.title}
                  </button>
                  <span className="shrink-0 text-[12px] text-muted">{new Date(r.at).toLocaleString([], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      {project && sourceUrl && (
        <div className="grid gap-5 lg:grid-cols-[380px_minmax(0,1fr)]">
          <Preview clip={project.clip} spec={project.spec} src={sourceUrl} onMove={(box) => setSpec((s) => ({ ...s, box }))} />
          <div className="space-y-5">
            <Editor clip={project.clip} spec={project.spec} setSpec={setSpec} />
            <section className={card}>
              <div className="flex flex-wrap items-center gap-3">
                <button type="button" onClick={() => void render()} disabled={busy !== null} className="btn-primary px-5 py-2.5 text-[15px]" data-testid="reel-render">
                  {busy === "render" ? <Elapsed label="Making the video" /> : "Make the video"}
                </button>
                {project.exported && (
                  <a href={project.exported.downloadUrl} className="btn-secondary px-4 py-2.5 text-[15px]">
                    Download MP4
                  </a>
                )}
              </div>
              {project.exported && (
                <div className="mt-4">
                  <video src={project.exported.viewUrl} controls playsInline className="mx-auto max-h-[520px] rounded-[14px] bg-black" />
                  <p className="mt-2 text-[12px] text-muted">Made {new Date(project.exported.at).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}. The links work for a day.</p>
                </div>
              )}
            </section>
            <Chat project={project} setProject={setProject} onRender={render} />
          </div>
        </div>
      )}
    </div>
  );
}

function Elapsed({ label }: { label: string }) {
  const [s, setS] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setS((x) => x + 1), 1000);
    return () => clearInterval(t);
  }, []);
  return (
    <span>
      {label}… {s} s
    </span>
  );
}

/** The clip in a 9:16 frame with the plate and caption drawn on top, as the export will look. Drag the plate. */
function Preview({ clip, spec, src, onMove }: { clip: ClipInfo; spec: ReelSpec; src: string; onMove: (b: Box) => void }) {
  const frame = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const [width, setWidth] = useState(360);
  const [t, setT] = useState(0);
  const [playing, setPlaying] = useState(false);
  const drag = useRef<{ dx: number; dy: number } | null>(null);
  const rect = videoRect(clip.width, clip.height);

  useEffect(() => {
    const el = frame.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setWidth(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  useEffect(() => {
    let raf = 0;
    const tick = () => {
      if (video.current) setT(video.current.currentTime);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  const k = width / OUT_W;
  const caption = t >= spec.switchAt ? spec.after : spec.before;
  const seek = (to: number) => {
    if (video.current) video.current.currentTime = Math.max(0, Math.min(clip.duration, to));
  };
  const toggle = () => {
    const v = video.current;
    if (!v) return;
    if (v.paused) void v.play();
    else v.pause();
  };
  const down = (e: ReactPointerEvent<HTMLDivElement>) => {
    const f = frame.current?.getBoundingClientRect();
    if (!f) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { dx: (e.clientX - f.left) / f.width - spec.box.x, dy: (e.clientY - f.top) / f.height - spec.box.y };
  };
  const move = (e: ReactPointerEvent<HTMLDivElement>) => {
    const f = frame.current?.getBoundingClientRect();
    if (!drag.current || !f) return;
    onMove({ ...spec.box, x: (e.clientX - f.left) / f.width - drag.current.dx, y: (e.clientY - f.top) / f.height - drag.current.dy });
  };

  return (
    <section className={card}>
      <div ref={frame} className="relative mx-auto w-full max-w-[340px] overflow-hidden rounded-[14px] bg-black" style={{ aspectRatio: `${OUT_W} / ${OUT_H}` }}>
        <video
          ref={video}
          src={src}
          playsInline
          loop
          preload="auto"
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          onClick={toggle}
          className="absolute object-fill"
          style={{ left: `${rect.x * 100}%`, top: `${rect.y * 100}%`, width: `${rect.w * 100}%`, height: `${rect.h * 100}%` }}
        />
        <div
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={() => (drag.current = null)}
          onPointerCancel={() => (drag.current = null)}
          className="absolute flex cursor-move touch-none select-none items-center justify-center text-center text-white"
          style={{
            left: `${spec.box.x * 100}%`,
            top: `${spec.box.y * 100}%`,
            width: `${spec.box.w * 100}%`,
            height: `${spec.box.h * 100}%`,
            borderRadius: 26 * k,
            background: `rgba(12,12,12,${spec.opacity})`,
            backdropFilter: spec.hideUnder ? "blur(6px)" : undefined,
            WebkitBackdropFilter: spec.hideUnder ? "blur(6px)" : undefined,
            fontSize: spec.textSize * k,
            fontWeight: 600,
            lineHeight: 1.22,
            whiteSpace: "pre",
          }}
          data-testid="reel-plate"
        >
          {caption}
        </div>
      </div>
      <div className="mt-3 flex items-center gap-2">
        <button type="button" onClick={toggle} className="btn-secondary w-[72px] px-3 py-1.5 text-[13px]">
          {playing ? "Pause" : "Play"}
        </button>
        <input type="range" min={0} max={clip.duration} step={1 / clip.fps} value={t} onChange={(e) => seek(Number(e.target.value))} className="min-w-0 flex-1" aria-label="Time" />
        <span className="w-[54px] text-right font-mono text-[12px] text-muted">{t.toFixed(2)}</span>
      </div>
      <div className="mt-2 flex flex-wrap gap-2 text-[13px]">
        <button type="button" className="btn-secondary px-3 py-1.5" onClick={() => seek(spec.switchAt - 1)}>
          1 s before the switch
        </button>
        <button type="button" className="btn-secondary px-3 py-1.5" onClick={() => seek(spec.switchAt)}>
          At the switch
        </button>
      </div>
      <p className="mt-2 text-[12px] text-muted">Drag the dark box to move it. Tap the video to play or pause.</p>
    </section>
  );
}

function Editor({ clip, spec, setSpec }: { clip: ClipInfo; spec: ReelSpec; setSpec: (f: (s: ReelSpec) => ReelSpec) => void }) {
  const slider = (label: string, value: number, min: number, max: number, step: number, set: (v: number) => void, shown: string) => (
    <label className="block text-[13px]">
      <span className="flex justify-between text-muted">
        <span>{label}</span>
        <span className="font-mono">{shown}</span>
      </span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => set(Number(e.target.value))} className="mt-1 w-full" />
    </label>
  );
  const box = spec.box;
  return (
    <section className={`${card} space-y-4`}>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block text-[13px] text-muted">
          Before the switch
          <textarea value={spec.before} onChange={(e) => setSpec((s) => ({ ...s, before: e.target.value }))} rows={2} className="field mt-1 w-full resize-y px-3 py-2 text-[15px] text-ink" data-testid="reel-before" />
        </label>
        <label className="block text-[13px] text-muted">
          After the switch
          <textarea value={spec.after} onChange={(e) => setSpec((s) => ({ ...s, after: e.target.value }))} rows={2} className="field mt-1 w-full resize-y px-3 py-2 text-[15px] text-ink" data-testid="reel-after" />
        </label>
      </div>
      <div>
        <div className="flex flex-wrap items-center gap-2 text-[13px]">
          <span className="text-muted">Switch at</span>
          <input
            type="number"
            min={0}
            max={clip.duration}
            step={0.01}
            value={Number(spec.switchAt.toFixed(3))}
            onChange={(e) => setSpec((s) => ({ ...s, switchAt: Number(e.target.value) }))}
            className="field w-[90px] px-2 py-1 font-mono text-[14px]"
            data-testid="reel-switch"
          />
          <span className="text-muted">s</span>
          {Math.abs(spec.switchAt - clip.suggestedSwitch) > 0.005 && (
            <button type="button" className="text-thread hover:underline" onClick={() => setSpec((s) => ({ ...s, switchAt: clip.suggestedSwitch }))}>
              Back to {fmt(clip.suggestedSwitch)}
            </button>
          )}
        </div>
        <p className="mt-1 text-[12px] text-muted">
          Suggested {fmt(clip.suggestedSwitch)}: {clip.switchWhy}.
        </p>
        {clip.cuts.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-1.5">
            {clip.cuts.slice(0, 30).map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setSpec((s) => ({ ...s, switchAt: c }))}
                className={`rounded-full border px-2.5 py-1 font-mono text-[12px] ${Math.abs(c - spec.switchAt) < 0.005 ? "border-thread text-thread" : "border-line text-muted hover:text-ink"}`}
                title="A scene cut"
              >
                {c.toFixed(2)}
              </button>
            ))}
          </div>
        )}
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {slider("Box width", box.w, 0.1, 1, 0.005, (w) => setSpec((s) => ({ ...s, box: { ...s.box, w, x: Math.min(s.box.x + (s.box.w - w) / 2, 1 - w) } })), `${Math.round(box.w * OUT_W)} px`)}
        {slider("Box height", box.h, 0.02, 0.4, 0.002, (h) => setSpec((s) => ({ ...s, box: { ...s.box, h, y: Math.min(s.box.y + (s.box.h - h) / 2, 1 - h) } })), `${Math.round(box.h * OUT_H)} px`)}
        {slider("Text size", spec.textSize, 20, 110, 1, (textSize) => setSpec((s) => ({ ...s, textSize })), `${spec.textSize} px`)}
        {slider("Box darkness", spec.opacity, 0, 1, 0.01, (opacity) => setSpec((s) => ({ ...s, opacity })), `${Math.round(spec.opacity * 100)}%`)}
      </div>
      <div className="flex flex-wrap items-center gap-4 text-[13px]">
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={spec.hideUnder} onChange={(e) => setSpec((s) => ({ ...s, hideUnder: e.target.checked }))} />
          Smudge out the old caption under the box
        </label>
        <button type="button" className="text-thread hover:underline" onClick={() => setSpec((s) => ({ ...s, box: { ...s.box, x: (1 - s.box.w) / 2 } }))}>
          Center the box
        </button>
        <button type="button" className="text-muted hover:text-ink" onClick={() => setSpec(() => ({ ...DEFAULT_SPEC, switchAt: clip.suggestedSwitch, box: spec.box }))}>
          Reset texts
        </button>
      </div>
    </section>
  );
}

function Chat({ project, setProject, onRender }: { project: Project; setProject: (f: (p: Project | null) => Project | null) => void; onRender: () => Promise<void> }) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [wantRender, setWantRender] = useState(false);
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => {
    end.current?.scrollIntoView({ block: "nearest" });
  }, [project.chat.length]);
  // a "make it" from the chat renders once the new edit is in place
  useEffect(() => {
    if (!wantRender) return;
    setWantRender(false);
    void onRender();
  }, [wantRender, onRender]);

  const send = async () => {
    const ask = text.trim();
    if (!ask || busy) return;
    const turns: ChatTurn[] = [...project.chat, { role: "user", text: ask }];
    setProject((p) => (p ? { ...p, chat: turns } : p));
    setText("");
    setBusy(true);
    try {
      const r = await call<{ reply: string; spec: ReelSpec; render: boolean }>({ turns, spec: project.spec, clip: project.clip }, "/api/owner/reel-maker/chat");
      setProject((p) => (p ? { ...p, spec: cleanSpec(r.spec, p.clip.duration), chat: [...turns, { role: "assistant", text: r.reply }] } : p));
      if (r.render) setWantRender(true);
    } catch (e) {
      setProject((p) => (p ? { ...p, chat: [...turns, { role: "assistant", text: `(${(e as Error).message})` }] } : p));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className={card}>
      <h2 className="font-display text-[20px]">Chat</h2>
      <p className="mt-1 text-[13px] text-muted">Ask for changes in plain words: &ldquo;make the after say 10 reels and done&rdquo;, &ldquo;switch at 6 s&rdquo;, &ldquo;move the box up a bit&rdquo;, &ldquo;make it&rdquo;.</p>
      <div className="mt-3 max-h-[320px] space-y-2 overflow-y-auto">
        {project.chat.map((m, i) => (
          <div key={i} className={`max-w-[85%] whitespace-pre-wrap rounded-[14px] px-3 py-2 text-[14px] ${m.role === "user" ? "ml-auto bg-thread/15 text-ink" : "border border-line text-ink"}`}>
            {m.text}
          </div>
        ))}
        {busy && <div className="w-fit rounded-[14px] border border-line px-3 py-2 text-[14px] text-muted">Thinking…</div>}
        <div ref={end} />
      </div>
      <form
        className="mt-3 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          void send();
        }}
      >
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Ask for a change…" className="field min-w-0 flex-1 px-3 py-2.5 text-[15px]" data-testid="reel-chat" />
        <button type="submit" disabled={busy || !text.trim()} className="btn-primary px-4 py-2.5 text-[15px]">
          Send
        </button>
      </form>
    </section>
  );
}

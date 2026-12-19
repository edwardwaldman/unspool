import { spawnSync, spawn } from "node:child_process";

export function run(cmd, args, opts = {}) {
  const r = spawnSync(cmd, args, { encoding: opts.binary ? "buffer" : "utf8", maxBuffer: 1 << 30, ...opts });
  if (r.error) throw r.error;
  if (r.status !== 0 && !opts.allowFail) {
    const err = (opts.binary ? r.stderr?.toString() : r.stderr) || "";
    throw new Error(`${cmd} ${args.slice(0, 6).join(" ")} ... failed (${r.status}):\n${err.slice(-2500)}`);
  }
  return r;
}

export const ffmpeg = (args, opts) => run("ffmpeg", ["-hide_banner", "-loglevel", "error", "-y", ...args], opts);

export function probe(file) {
  const r = run("ffprobe", ["-v", "error", "-show_streams", "-show_format", "-of", "json", file]);
  return JSON.parse(r.stdout);
}

export function duration(file) {
  return Number(probe(file).format.duration);
}

// EBU R128 integrated loudness / true peak of a file (or of a filtergraph applied to it).
export function loudness(file, pre = "") {
  const af = `${pre ? pre + "," : ""}loudnorm=I=-14:TP=-1.5:LRA=11:print_format=json`;
  const r = run("ffmpeg", ["-hide_banner", "-nostats", "-i", file, "-af", af, "-f", "null", "-"]);
  const m = r.stderr.match(/\{[\s\S]*?"input_i"[\s\S]*?\}/);
  if (!m) throw new Error("loudnorm output not found for " + file);
  const j = JSON.parse(m[0]);
  return { I: Number(j.input_i), TP: Number(j.input_tp), LRA: Number(j.input_lra), thresh: Number(j.input_thresh), raw: j };
}

export function hasFilter(name) {
  const r = run("ffmpeg", ["-hide_banner", "-filters"], { allowFail: true });
  return new RegExp(`\\s${name}\\s`).test(r.stdout || "");
}

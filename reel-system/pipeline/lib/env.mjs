// Keys: the real process environment wins (e.g. cloud environment settings); reel-system/.env is the fallback.
// dotenv never overrides a variable that is already set. Keys are never printed or logged.
import fs from "node:fs";
import path from "node:path";
import dotenv from "dotenv";
import { ROOT } from "./paths.mjs";

const envFile = path.join(ROOT, ".env");
if (fs.existsSync(envFile)) dotenv.config({ path: envFile, override: false, quiet: true });

export function key(name) {
  const v = process.env[name];
  return v && v.trim() ? v.trim() : null;
}
export function need(name, why) {
  const v = key(name);
  if (!v) {
    throw new Error(`${name} is not set (${why}). Set it in the environment or in reel-system/.env (see .env.example).`);
  }
  return v;
}
export const setting = (name, dflt) => key(name) ?? dflt;

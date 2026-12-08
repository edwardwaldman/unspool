// Module hooks that let a plain-node test (node --experimental-strip-types) import app modules written for Next.js:
// extensionless relative imports and "@/..." paths resolve to their .ts / .tsx files, "server-only" is a no-op, and
// "next/server" is a stub whose after() collects the callbacks (globalThis.__afterCallbacks) for the test to await.
// Register with `node --import ./scripts/lib/ts-register.mjs ...`.
import { existsSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const SRC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../src");
const STUBS = {
  "server-only": "export {};",
  "next/server": "export function after(cb) { (globalThis.__afterCallbacks ??= []).push(cb); }",
};

function asFile(base) {
  for (const cand of [base, `${base}.ts`, `${base}.tsx`, path.join(base, "index.ts")]) {
    if (existsSync(cand) && statSync(cand).isFile()) return cand;
  }
  return null;
}

export async function resolve(specifier, context, next) {
  if (specifier in STUBS) return { url: `data:text/javascript,${encodeURIComponent(STUBS[specifier])}`, shortCircuit: true };
  let base = null;
  if (specifier.startsWith("@/")) base = path.join(SRC, specifier.slice(2));
  else if ((specifier.startsWith("./") || specifier.startsWith("../")) && context.parentURL?.startsWith("file:")) base = path.resolve(path.dirname(fileURLToPath(context.parentURL)), specifier);
  if (base && !path.extname(base).match(/^\.(ts|tsx|mts|js|mjs|json)$/)) {
    const file = asFile(base);
    if (file) return { url: pathToFileURL(file).href, shortCircuit: true };
  }
  return next(specifier, context);
}

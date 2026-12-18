"use client";

import { useEffect, useSyncExternalStore } from "react";
import type { Assignments, ExperimentKey, Variant } from "@/lib/experiments-shared";
import { track } from "./track";

// This visitor's A/B test arms in the browser (from /api/exp, which the server decides). Display only: the checkout
// reads the price arm on the server. Until the answer arrives the value is null, so a page never shows one price and
// then another (price spots stay invisible until it's known).

export type ExpState = { variants: Assignments; plusWeekCents: number };

let state: ExpState | null = null;
let inflight: Promise<void> | null = null;
/** Asked at least once on this page load (a stored answer from earlier in the tab is shown meanwhile). */
let fetched = false;
const listeners = new Set<() => void>();
const exposed = new Set<ExperimentKey>();
const KEY = "unspool_exp";

function set(next: ExpState) {
  state = next;
  try {
    sessionStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // private mode: fine, it's refetched
  }
  listeners.forEach((l) => l());
}

async function load(record: ExperimentKey[]): Promise<boolean> {
  const res = await fetch("/api/exp", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ keys: record }), cache: "no-store" }).catch(() => null);
  const body = res?.ok ? ((await res.json().catch(() => null)) as (ExpState & { fresh?: { key: ExperimentKey; variant: Variant }[] }) | null) : null;
  if (!body?.variants) return false;
  // The visit log's exposure event, once per visitor (the server says which are new).
  for (const f of body.fresh ?? []) track("exp", `${f.key}:${f.variant}`);
  set({ variants: body.variants, plusWeekCents: body.plusWeekCents });
  return true;
}

/** Waits before asking again after an unanswered ask; then it waits for the connection to come back. */
const RETRY_MS = [1_500, 4_000, 10_000];
let retries = 0;

/**
 * The ask went unanswered (a dropped request, a 5xx): those tests count as not asked, and it's asked again shortly.
 * It used to count as asked, so after one failed request the prices waiting on it (Plus's on /pricing) stayed blank
 * until a reload. No price is guessed meanwhile: the arm, and so the price, is the server's to say.
 */
function unanswered(record: ExperimentKey[]) {
  record.forEach((k) => exposed.delete(k));
  if (!state) fetched = false;
  const wait = RETRY_MS[retries++];
  if (wait !== undefined) window.setTimeout(() => ensure(record), wait);
  else
    window.addEventListener(
      "online",
      () => {
        retries = 0;
        ensure(record);
      },
      { once: true },
    );
}

/** Ask the server (once per page load, plus once more for tests not yet logged as seen). */
function ensure(record: ExperimentKey[]) {
  const todo = record.filter((k) => !exposed.has(k));
  todo.forEach((k) => exposed.add(k));
  if (fetched && !todo.length) return;
  fetched = true;
  const p = (inflight ?? Promise.resolve())
    .then(() => load(todo))
    .then((ok) => {
      if (ok) retries = 0;
      else unanswered(todo);
    });
  inflight = p.finally(() => {
    if (inflight === p) inflight = null;
  });
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}
function snapshot() {
  if (!state) {
    try {
      const raw = sessionStorage.getItem(KEY);
      if (raw) state = JSON.parse(raw) as ExpState;
    } catch {
      // nothing stored
    }
  }
  return state;
}

/** This visitor's arms, or null until known. `expose`: the tests this screen shows (logged once as seen). */
export function useExperiments(expose: ExperimentKey[] = []): ExpState | null {
  const value = useSyncExternalStore(subscribe, snapshot, () => null);
  const k = expose.join(",");
  useEffect(() => {
    ensure(k ? (k.split(",") as ExperimentKey[]) : []);
  }, [k]);
  return value;
}

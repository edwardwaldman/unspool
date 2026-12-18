"use client";

import { useEffect, useState } from "react";

// The owner panel's "Credit purchases" card and the terminal view's box: every top-up bought, newest first.

/** refundedCents: what a refund or dispute of it gave back. */
export type Purchase = { at: string; cents: number; refundedCents?: number; currency: string; credits: number | null; email: string | null; tier: string | null; test: boolean };
/** cents: what was kept (refunds and disputes taken off); today is the Eastern calendar day. */
type Totals = Record<"today" | "week" | "all", { count: number; cents: number; refundedCents?: number }>;

const money = (c: number) => `$${(c / 100).toFixed(2)}`;
const when = (iso: string) => new Date(iso).toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

export function usePurchases(tick = 0) {
  const [d, setD] = useState<{ purchases: Purchase[]; totals: Totals } | null>(null);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    let off = false;
    void fetch("/api/owner/purchases", { cache: "no-store" })
      .then(async (r) => {
        const body = await r.json().catch(() => ({}));
        if (off) return;
        if (!r.ok) setErr(body.error ?? "Couldn't read purchases");
        else {
          setErr(null);
          setD(body);
        }
      })
      .catch(() => {
        if (!off) setErr("Couldn't read purchases");
      });
    return () => {
      off = true;
    };
  }, [tick]);
  return { d, err };
}

export function PurchasesCard() {
  const { d, err } = usePurchases();
  const [all, setAll] = useState(false);
  const list = d ? (all ? d.purchases : d.purchases.slice(0, 8)) : [];
  return (
    <section className="rounded-[20px] border border-line bg-surface p-5" data-testid="purchases-card">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div className="label">Credit purchases (top-ups)</div>
        {d && (
          <div className="text-[12.5px] text-muted">
            today (ET) {d.totals.today.count} · {money(d.totals.today.cents)} · 7 days {d.totals.week.count} · {money(d.totals.week.cents)} · all {d.totals.all.count} · {money(d.totals.all.cents)}
            {d.totals.all.refundedCents ? ` (after ${money(d.totals.all.refundedCents)} refunded)` : ""}
          </div>
        )}
      </div>
      {err && <p className="mt-3 text-[13px] text-coral">{err}</p>}
      {d && !d.purchases.length && <p className="mt-3 text-[13px] text-muted">No top-ups bought yet.</p>}
      <ul className="mt-3 divide-y divide-line">
        {list.map((p, i) => (
          <li key={i} className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 py-2 text-[13.5px]">
            <span className="font-mono text-[12.5px] text-muted">{when(p.at)}</span>
            <span className="font-semibold text-ink">
              {p.credits ? `${p.credits.toLocaleString("en-US")} credits` : "Credits"} · {money(p.cents)}
            </span>
            <span className="min-w-0 basis-full truncate text-[12.5px] text-muted sm:basis-auto">
              {p.email ?? "unknown account"}
              {p.tier && p.tier !== "free" ? ` · ${p.tier}` : ""}
              {p.test ? " · test" : ""}
              {p.refundedCents ? ` · refunded ${money(p.refundedCents)}` : ""}
            </span>
          </li>
        ))}
      </ul>
      {d && d.purchases.length > 8 && (
        <button type="button" onClick={() => setAll((v) => !v)} className="mt-2 text-[12.5px] text-muted underline underline-offset-4 hover:text-ink">
          {all ? "Show fewer" : `Show all ${d.purchases.length}`}
        </button>
      )}
    </section>
  );
}

/** The terminal view's lines. */
export function PurchasesLines({ tick }: { tick: number }) {
  const { d, err } = usePurchases(tick);
  if (err) return <div className="text-[#ff7a6a]">{err}</div>;
  if (!d) return <div className="text-[#3d8a52]">loading</div>;
  if (!d.purchases.length) return <div className="text-[#3d8a52]">no top-ups yet</div>;
  return (
    <>
      {d.purchases.slice(0, 6).map((p, i) => (
        <div key={i} className="flex gap-2 whitespace-nowrap">
          <span className="text-[#3d8a52]">{when(p.at)}</span>
          <span className="text-[#e9ff70]">{money(p.cents)}</span>
          <span className="text-[#c8ffd4]">{p.credits ?? "?"} cr</span>
          <span className="truncate text-[#6fae80]">
            {p.email ?? "?"}
            {p.test ? " (test)" : ""}
          </span>
        </div>
      ))}
    </>
  );
}

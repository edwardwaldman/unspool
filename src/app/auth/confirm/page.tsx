import type { Metadata } from "next";
import Link from "next/link";
import { safeNextPath } from "@/lib/config";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Continue signing in", robots: { index: false } };

/**
 * An email link opened in a browser that didn't ask for it (another device, an in-app browser, or a link someone
 * else sent): ask before signing in, so a link can't log a visitor into somebody else's account without them knowing.
 */
export default async function ConfirmPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const q = await searchParams;
  const one = (v: string | string[] | undefined) => (typeof v === "string" ? v : "");
  const tokenHash = one(q.token_hash).slice(0, 200);
  const type = one(q.type).slice(0, 20);
  const next = safeNextPath(one(q.next) || null);
  const what = type === "recovery" ? "reset your password" : type === "email_change" ? "confirm your new email" : "sign in";
  return (
    <main className="flex min-h-[100dvh] w-full flex-col items-center justify-center bg-paper px-6 text-center">
      <div className="font-display text-[26px] leading-tight text-ink">Continue to {what}?</div>
      <p className="mt-3 max-w-[340px] text-[14px] text-muted">
        This link signs this browser in to the Unspool account it was sent to. Only continue if you asked for it just now.
      </p>
      <form method="post" action="/auth/callback" className="mt-6 flex gap-2">
        <input type="hidden" name="token_hash" value={tokenHash} />
        <input type="hidden" name="type" value={type} />
        <input type="hidden" name="next" value={next} />
        <Link href="/" className="rounded-full border border-line px-5 py-2.5 text-[15px] font-semibold text-ink">Cancel</Link>
        <button type="submit" className="rounded-full bg-thread px-5 py-2.5 text-[15px] font-semibold text-paper" data-testid="confirm-link">
          Continue
        </button>
      </form>
    </main>
  );
}

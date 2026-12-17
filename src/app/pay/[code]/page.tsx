import type { Metadata } from "next";
import { ParentPayPage } from "@/components/billing/ask-parent-page";
import { supabaseConfigured } from "@/lib/config";
import { parentView, type ParentView } from "@/lib/parent-pay";
import { clientIpHash } from "@/lib/viewer";

export const dynamic = "force-dynamic";
// Someone's own payment link: never indexed, and the address (with its code) is never sent on to another site.
export const metadata: Metadata = { title: "Pay for Unspool Plus", robots: { index: false, follow: false }, referrer: "no-referrer" };

/** "Ask a parent to pay" (lib/parent-pay.ts): what a student's parent, or whoever they sent it to, sees. */
export default async function PayPage({ params }: PageProps<"/pay/[code]">) {
  const { code } = await params;
  const view: ParentView = supabaseConfigured ? await parentView(code, await clientIpHash()) : { state: "off" };
  return <ParentPayPage code={code} view={view} />;
}

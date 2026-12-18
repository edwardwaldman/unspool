import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { InviteLanding } from "@/components/referral/invite-landing";
import { supabaseConfigured } from "@/lib/config";
import { referralsOpen, referrerOf } from "@/lib/referral";
import { REFERRAL_CODE } from "@/lib/referral-code";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "You're invited",
  description: "Turn your notes, slides or any topic into short study reels.",
  robots: { index: false, follow: false },
};

/**
 * Someone's invite link. While referrals are on (the master switch and the referrals A/B test) and the code is real, it notes the invite in this browser (a signed
 * cookie, see /api/referral/open) and goes on to the normal start. Otherwise straight to the start.
 */
export default async function InvitePage({ params }: PageProps<"/i/[code]">) {
  const { code } = await params;
  if (!supabaseConfigured || !REFERRAL_CODE.test(code)) redirect("/");
  const { open, settings } = await referralsOpen();
  if (!open || !(await referrerOf(code))) redirect("/");
  return <InviteLanding code={code} reward={settings.reward} />;
}

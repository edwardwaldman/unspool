import type { Metadata } from "next";
import { ResetPasswordForm } from "@/components/account/reset-password-form";
import { AppShell } from "@/components/shell/app-shell";
import { supabaseConfigured } from "@/lib/config";
import { fromResetLink } from "@/lib/recovery-session";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Set a new password", robots: { index: false } };

/** Whether this browser's session came from a reset link (lib/recovery-session.ts), read on the server: its clock and
 * Supabase's are both right, a phone's may not be. */
async function cameFromResetLink(): Promise<boolean> {
  if (!supabaseConfigured) return false;
  try {
    const supabase = await createClient();
    const { data: auth } = await supabase.auth.getUser();
    if (!auth.user) return false;
    const { data } = await supabase.auth.getClaims();
    const amr = (data?.claims as { amr?: { method?: string; timestamp?: number }[] } | undefined)?.amr;
    return fromResetLink(amr, auth.user.recovery_sent_at, Date.now() / 1000);
  } catch {
    return false;
  }
}

/** Landing for password-reset links (via /auth/callback, which signs the recovery session in). */
export default async function ResetPage() {
  const fromLink = await cameFromResetLink();
  return (
    <AppShell active="none">
      <div className="mx-auto max-w-[440px] px-5 pt-10 pb-16">
        <div className="label">Account</div>
        <h1 className="mt-2 font-display text-[35px] leading-none">Set a new password</h1>
        <ResetPasswordForm fromLink={fromLink} />
      </div>
    </AppShell>
  );
}

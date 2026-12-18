import { MIN_EXPOSED_FOR } from "@/lib/experiments-shared";

// Mirrors lib/experiment-results.ts (server only) for the owner UI's wording.
export const MIN_EXPOSED_UI = 100;
export const MIN_TRIALS_UI = 10;
/** The referrals test (card 14) is called at 50 accounts per arm, the owner's rule (lib/experiments-shared.ts MIN_EXPOSED_FOR). */
export const MIN_REFERRAL_UI = MIN_EXPOSED_FOR.referrals;

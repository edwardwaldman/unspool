/**
 * Numbers the help center states that exist in the code only as literals (no exported constant to import yet). Each
 * one names the file and the exact source text it mirrors; src/components/help/help-content.test.mts fails as soon
 * as that text changes, so a help page can't quietly drift from what the app does.
 */
export const MIRRORED = {
  /** The trial reminder is sent this many hours before a short (≤ 36 h) trial ends. */
  shortTrialReminderHours: { value: 3, file: "src/lib/trial-notice.ts", source: "const SHORT_REMIND_MS = 3 * 60 * 60 * 1000;" },
  /** …and this many hours before a longer one. */
  longTrialReminderHours: { value: 24, file: "src/lib/trial-notice.ts", source: "const REMIND_BEFORE_MS = 24 * 60 * 60 * 1000;" },
  /** A trial counts as short up to this many hours. */
  shortTrialHours: { value: 36, file: "src/lib/trial-notice.ts", source: "<= 36 * 3_600_000 ? SHORT_REMIND_MS : REMIND_BEFORE_MS" },
  /** The most pages of a scanned PDF that are read (on top of the plan's own page limit). */
  scanMaxPages: { value: 100, file: "src/lib/extract.ts", source: "const ocrPages = Math.min(maxPages, 100);" },
  /** The largest scanned PDF that is read, in MB. */
  scanMaxMb: { value: 30, file: "src/lib/extract.ts", source: "if (buf.length > 30 * 1024 * 1024 || pdf.pageCount > ocrPages) {" },
  /** The visit log is deleted after this many days (daily cleanup). */
  visitLogDays: { value: 90, file: "src/app/api/cron/cleanup/route.ts", source: 'from("visits").delete().lt("started_at", new Date(Date.now() - 90 * 864e5)' },
} as const;

export const SHORT_TRIAL_REMINDER_HOURS = MIRRORED.shortTrialReminderHours.value;
export const LONG_TRIAL_REMINDER_HOURS = MIRRORED.longTrialReminderHours.value;
export const SHORT_TRIAL_HOURS = MIRRORED.shortTrialHours.value;
export const SCAN_MAX_PAGES = MIRRORED.scanMaxPages.value;
export const SCAN_MAX_MB = MIRRORED.scanMaxMb.value;
export const VISIT_LOG_DAYS = MIRRORED.visitLogDays.value;

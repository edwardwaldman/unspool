// Pipeline flag content_check_alongside: the content check runs while the plan and reel 1 are made, and every step that
// saves, shows, pays for or voices anything waits for it. Self-contained (no imports) so it runs in a plain-node test.

/** True once `p` has resolved, false if it rejected. Never throws. */
export const passed = (p: Promise<unknown>) => p.then(() => true, () => false);

/**
 * `work` ran while the content check (`checked`) was still going. The check failing is what's thrown (its own handler
 * has already cut the work short), whatever the work did meanwhile; otherwise the work's own result or error. A check
 * that already passed (or wasn't run alongside) changes nothing.
 */
export async function afterCheck<T>(checked: Promise<unknown>, work: Promise<T>): Promise<T> {
  const done = await work.then((value) => ({ value }), (error: unknown) => ({ error }));
  await checked;
  if ("error" in done) throw done.error;
  return done.value;
}

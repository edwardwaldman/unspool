// No test may reach a real service: the global fetch refuses every request, and the refused URLs are kept so a test
// can assert that nothing tried. Supabase is answered by helpers/fake-supabase.mts through supabase-js's own fetch
// option, Stripe and Resend are module mocks, so nothing legitimate ever lands here.

export const refused: string[] = [];

globalThis.fetch = (async (input: RequestInfo | URL) => {
  const url = input instanceof Request ? input.url : String(input);
  refused.push(url);
  throw new Error(`network is off in tests (refused ${new URL(url).host})`);
}) as typeof fetch;

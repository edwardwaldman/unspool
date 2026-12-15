# Reel 1 speed: ideas, ranked

Goal: reel 1 playable (the `playable` stage in `pipeline_timings`, note `reel=1`) at a mean of 7 s or less over the
last 24 h of real uploads, for every input type. Owner and `owner-test-*` accounts are left out.

## Where we are (measured 2026-12-13, real uploads)

| Kind | Last 24 h: n | Mean (s) | 7-day p50 (s) | 7-day min (s) |
|---|---|---|---|---|
| paste | 3 | 6.5 | 8.0 | 6.0 |
| md / txt | 2 / 0 | 9.0 / – | 9.0 / 11.1 | 9.0 / 11.1 |
| photo (jpg/png) | 9 | ~14.5 | 18.0 | 8.9 |
| pptx | 2 | 11.8 | 13.4 | 10.2 |
| typed topic | 2 | 11.5 | 18.5 | 9.7 |
| pdf | 10 | 27.3 | 13.1 | 7.2 |
| docx | 0 | – | 14.2 | 10.6 |
| **all** | 28 | **17.4** | 15.6 | 6.0 |

Paste is the only kind already under 7 s. The PDF mean comes from scanned PDFs: one OCR call took 122 s, while the
p50 is 9 s.

Mean stage times, last 48 h (durations in seconds; the ones that set when reel 1 is ready are in bold):

- **write (reel 1)**: 3.6–4.1 s on every kind. `in≈14.6k out≈900` tokens, `cache_read=0`. Almost all of it is output
  (~4.5 ms a token).
- **voice / tts_request**: 1.2–2.7 s (prevoice already starts it while the script is written).
- **photo `start`**: 5.0 s mean (2.9 p50). This is time before the pipeline starts (upload plus first request).
- **photo `extract` / `call_ocr`**: 3.9 / 3.4 s.
- **pdf `extract`**: 10.5 s mean, 1.0 s p50 (scanned PDFs).
- **typed topic `research_quick`**: 6.5 s, and reel 1 commits at 12.5 s.
- plan: 5–11 s, but reel 1 no longer waits for it (one_shot_reel_one / early_reel_one).

Writer prompt caching today: the cached prefix is `SYSTEM` plus the document (one breakpoint after the document). The
writer's fixed ~14k-token instructions and schema come after the document in the user turn, so a new document never
gets a cache hit: reel 1 always shows `cache_read=0`.

## Hard audit, 7 days to 2026-12-14 (real uploads, outliers over 3 min left out)

| Kind | n (7 d) | Mean (s) | p50 (s) | n / mean last 24 h | Critical path for reel 1 (mean s) |
|---|---|---|---|---|---|
| pdf | 38 | 20.6 | 13.2 | 12 / 26.4 | start 3.5 + extract 7.5 (p50 0.9; scans' OCR 50 s) + header 1.9 + write 4.5 + voice 2.6 |
| photo | 32 | 19.0 | 18.2 | 9 / ~14.6 | start 5.2 + extract 5.3 (OCR 4.8) + header 1.6 + write 4.2 + voice 2.8 |
| typed topic | 22 | 20.2 | 18.3 | 3 / 11.0 | notes 3 (known) or 7 (web) + check 0.6 + plan_quick 2.1 + write 4.0 + voice 2.2 |
| paste | 9 | 9.3 | 8.0 | 4 / 6.4 | header 1.5 + write 4.1 + voice 2.3 |
| pptx | 5 | 13.1 | 10.6 | 4 / 10.8 | start 3.6 + extract 0.7 + write 3.6 + voice 1.5 |
| docx | 3 | 17.7 | 17.8 | 0 / – | start 4.7 + extract 1.0 + write 4.1 + voice 1.4 |
| md / txt | 2 / 1 | 9.0 / 11.1 | | 2 / 9.0 | start 1.9 + header 2.0 + write 5.9 + voice 2.1 |

Findings:
- The writer's `in=` is ~14.6k tokens on every reel 1 whatever the document's size: that is the fixed rules and
  schema, sent uncached after the document. The document itself is the cache write (1k to 20k+ tokens). Idea 6
  (rules first, cached across documents) would turn those 14.6k into cache reads on every upload.
- Typed topics with `from=known` notes are already ~9.5 s; the slow ones are `known=not_a_topic` / `need_search`,
  which wait for the web pass (7 s). The known-notes call writes ~550 tokens (3 s) before reel 1 is planned and
  written: capping those notes at ~250 words, or writing reel 1 straight from the topic, saves 1.5-3 s.
- Photos: `start` (5.2 s) is the browser shrinking and sending the photo plus /api/uploads and /start. A new
  `uploaded` timing row splits it (only 1 row so far): measure before changing the client.
- Reel 1 is written in one shot (header 1.5-2 s, then the rest): the header is on the critical path because voice
  waits for the language it decides.

New, built and off: **text_first_words** (true = 1500 words): a long text file's one-shot reel 1 is written from its
opening words only (cut at a paragraph or sentence end, told it is the opening of a longer document); the plan and
later reels read everything. Saves prefill on big documents (an 8.5k-word PDF is ~20k tokens of document before the
first word). Needs the reel-lab A/B (cut-off sentences, reel 2 repeating reel 1, facts) before it is switched on.

## Ideas, ranked by expected saving on reel 1 and by risk

| # | Idea | Saves (reel 1) | Risk | Notes |
|---|---|---|---|---|
| 1 | **Typed topics: reel 1 doesn't wait for quick research.** Write reel 1 from what the model already knows (`quick_notes_from_knowledge` path, ~1.7 s), and let research feed reel 2 onwards. For paid topics, charge as today once reel 1 is saved. | 5–6 s on topics | Med (facts) | A/B for factual errors against the researched version. |
| 2 | **Scanned PDFs: OCR only the first pages for reel 1.** | 10+ s mean on pdf | Low | Another session is building this (flag `scan_first_pages`). Not duplicated here. |
| 3 | **Photo: start sooner.** Shrink in a Web Worker (OffscreenCanvas) to about 1600 px long edge, JPEG q≈0.8, and upload the moment the file is picked (before "Make reels"). | 2–3 s on photos | Low | Client-only change. The upload is today's biggest photo cost (`start` 5 s). |
| 4 | **Photo OCR: smaller model, no thinking, smaller image.** OCR is on `sonnet` with thinking on (`ocr_no_thinking=false`). Try Haiku with no thinking, using `scripts/reel-lab/ocr-compare.ts`. | 1–2 s on photos | Med (misreads) | Compare word-level accuracy on the test photos. |
| 5 | **Shorter reel-1 output.** Output is ~900 tokens at ~4.5 ms each. Drop fields reel 1 doesn't show yet (`reel_one_lean_fields`, built and off), tighten beat count and quiz explanation length. | 0.5–1.5 s on all | Med (quality) | Every 100 tokens is ~0.45 s. A/B needed. |
| 6 | **Writer prompt caching across documents.** Move the fixed writer rules and JSON schema into the system prompt *before* the document, with a breakpoint after them and another after the document. Every reel 1 then reads ~14k tokens from cache. | 0.3–0.8 s on all (prefill), plus ~85% cheaper input | Low–Med | Changes where the instructions sit, so it needs an A/B. The plan call should share the first block, or get its own. |
| 7 | **Stream voice earlier.** Today prevoice starts on the first beats. Start TTS per beat as each beat's line closes in the stream (`voice_split_take` already splits takes). Mark the reel playable once beat 1's audio exists and the rest is in flight. | 1–2 s on all | Med (player must handle late audio) | Player change in `src/components/reel/*`. |
| 8 | **Planner retries don't escalate to the strong model** for a reel-count miss. Repair the count in code or retry on the script model. | 0 on reel 1 (it no longer waits), but helps reel 2 and cost | Low | `plan_retry_keeps_reel_one` already protects reel 1. |
| 9 | **Paid docs: fund reel 1 before the full plan finishes.** | ~0 now (reel 1 no longer waits for the plan); check paid paths | High (charges) | Only if timings show paid docs still wait. Keep the charge-on-save invariant. |
| 10 | **Cold starts.** Warm the job route when the upload page opens (the writer and voice connections are already opened early). Trim the job route's bundle (lazy-load pdf/pptx/docx readers, which is partly done). | 0.3–1 s on the first upload after idle | Low | Measure `start` on the first upload after 10+ minutes idle compared with others. |
| 11 | **Speculative work while the user picks a file.** Prewarm the OCR/writer connection on the file dialog's focus and start extracting on `change`, before submit. | 0.5–1 s | Low | Most of it overlaps with #3. |
| 12 | **Regional placement.** Pin Vercel functions to the region nearest Supabase and the Anthropic API (check `vercel.json` `regions`). | 0.1–0.3 s a round trip, times several | Low | Check the current region first. |
| 13 | **Parallel chunked OCR** for multi-page scans (pages in parallel, reel 1 from the first chunk). | Large on scans | Low | Overlaps with #2. |
| 14 | **Faster model for reel 1.** It is already on the smallest script model with low effort and no thinking. Nothing smaller is available. | – | – | Revisit when a faster model ships. |
| 15 | **Skip the content check for reel 1's critical path** (`content_check_alongside` already runs it in parallel). | – | – | Done. |

## Order of work

1. #1 (topics) and #3/#4 (photos): the two kinds furthest from 7 s apart from scans, which #2 covers.
2. #5 and #6: small wins on every kind, both needing a writer A/B.
3. #7: the biggest remaining all-kinds win once writing is ~3 s, but it touches the player.

A/B runs (`scripts/reel-lab/ab.ts`) need an `ANTHROPIC_API_KEY` in the session. Flags change in
`app_settings.pipeline_flags` only after the blind A/B says quality holds.

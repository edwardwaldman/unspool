"use client";

/** If the board can't draw the last snapshot, say so and offer a retry instead of a blank page. */
export default function OpsError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <div className="mx-auto max-w-[900px] px-4 py-8">
      <p role="alert" className="text-[13px] text-coral">
        The board couldn&apos;t show the last snapshot.
      </p>
      <button type="button" onClick={() => retry()} className="btn-secondary mt-3 px-4 py-2 text-[14px]">
        Try again
      </button>
    </div>
  );
}

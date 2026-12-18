"use client";

import { catchError, type ErrorInfo } from "next/error";

// One error boundary per panel of the Agents board's Advanced and Terminal views: if one part of a snapshot can't be
// drawn, that panel says so and the rest of the board stays up. The page's own error.tsx is the last resort.

function PanelError({ name, terminal }: { name: string; terminal?: boolean }, { retry }: ErrorInfo) {
  return (
    <div role="alert" className={terminal ? "border border-[#1d3b25] bg-[#060b08] px-2 py-1 font-mono text-[11.5px] text-[#ff7a6a]" : "rounded-[20px] border border-line bg-surface px-4 py-3 text-[13px] text-coral"}>
      {terminal ? `[ ${name} ] couldn't draw this part of the snapshot ` : `Couldn't show ${name} from the last snapshot. `}
      <button type="button" onClick={() => retry()} className={terminal ? "text-[#7ad7ff] hover:underline" : "underline underline-offset-4"}>
        {terminal ? "[retry]" : "Try again"}
      </button>
    </div>
  );
}

export const OpsGuard = catchError(PanelError);

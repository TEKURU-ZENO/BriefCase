"use client";

import { useEffect } from "react";

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // Surface the error in the console without logging any request text.
    console.error("BriefReady hit an unexpected error", error.digest ?? error.message);
  }, [error]);

  return (
    <main className="error-screen" role="alert">
      <div className="error-card">
        <p className="error-kind">Something went wrong</p>
        <h1 className="error-title">The page ran into an unexpected error</h1>
        <p className="error-body">
          Your request text was not stored, so nothing was lost. You can try again, and if
          it keeps happening, reload the page.
        </p>
        <div className="error-actions">
          <button type="button" className="error-retry" onClick={() => reset()}>
            Try again
          </button>
        </div>
      </div>
    </main>
  );
}

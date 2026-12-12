'use client';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const setupIssue = /RESTAURANT_SLUG|DATABASE_URL|SESSION_SECRET/.test(
    error.message,
  );

  return (
    <div className="mx-auto flex min-h-dvh max-w-app flex-col items-center justify-center gap-3 px-6 text-center">
      <h1 className="text-lg font-bold">
        {setupIssue ? 'Setup is not finished' : 'Something went wrong'}
      </h1>
      <p className="text-[14px] text-muted">
        {setupIssue
          ? error.message
          : 'We hit an unexpected problem. Please try again, or ask a steward.'}
      </p>
      <button onClick={reset} className="btn-primary mt-2">
        Try again
      </button>
    </div>
  );
}

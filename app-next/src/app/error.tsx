'use client';

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="flex flex-col items-center justify-center min-h-screen p-xl text-center gap-md">
      <div className="w-12 h-12 bg-error/10 rounded-full flex items-center justify-center">
        <span className="text-error text-xl font-bold">!</span>
      </div>
      <h1 className="font-display-lg text-ink tracking-tight">Something went wrong</h1>
      <p className="font-body-md text-body max-w-md">
        {error.message || 'An unexpected error occurred. Please try again.'}
      </p>
      <button
        onClick={reset}
        className="h-10 px-lg bg-primary text-on-primary font-body-sm-strong rounded-pill hover:opacity-90 transition-opacity"
      >
        Try again
      </button>
    </div>
  );
}

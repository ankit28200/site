'use client';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html>
      <body>
        <div className="flex flex-col items-center justify-center min-h-screen p-xl text-center gap-md">
          <div className="w-12 h-12 bg-error/10 rounded-full flex items-center justify-center">
            <span className="text-error text-xl font-bold">!</span>
          </div>
          <h1 className="text-2xl font-bold text-gray-900">Critical error</h1>
          <p className="text-gray-600 max-w-md">
            {error.message || 'A critical error occurred. Please refresh the page.'}
          </p>
          <button
            onClick={reset}
            className="h-10 px-6 bg-blue-600 text-white font-medium rounded-full hover:bg-blue-700 transition-colors"
          >
            Refresh page
          </button>
        </div>
      </body>
    </html>
  );
}

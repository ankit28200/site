import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="flex flex-col items-center justify-center min-h-screen p-xl text-center gap-md">
      <div className="w-12 h-12 bg-canvas-soft rounded-full flex items-center justify-center">
        <span className="text-body text-xl font-bold">404</span>
      </div>
      <h1 className="font-display-lg text-ink tracking-tight">Page not found</h1>
      <p className="font-body-md text-body max-w-md">
        The page you&apos;re looking for doesn&apos;t exist or has been moved.
      </p>
      <Link
        href="/"
        className="h-10 px-lg bg-primary text-on-primary font-body-sm-strong rounded-pill flex items-center hover:opacity-90 transition-opacity"
      >
        Go home
      </Link>
    </div>
  );
}

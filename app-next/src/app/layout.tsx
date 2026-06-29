import { ClerkProvider } from '@clerk/nextjs';
import '../../../config/global.css';

export const metadata = {
  title: 'SiteGPT - AI Visibility & Agent Distribution Platform',
  description: 'Optimize your brand for AI search. Run GEO diagnostics, deploy AI agents to ChatGPT, Perplexity & Gemini.',
  openGraph: {
    title: 'SiteGPT - AI Visibility & Agent Distribution Platform',
    description: 'Optimize your brand for AI search. Run GEO diagnostics, deploy AI agents to ChatGPT, Perplexity & Gemini.',
    type: 'website',
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <ClerkProvider
      signInUrl="/login"
      signUpUrl="/signup"
      signInFallbackRedirectUrl="/dashboard"
      signUpFallbackRedirectUrl="/dashboard"
    >
      <html lang="en">
        <head>
          <link rel="preconnect" href="https://fonts.googleapis.com" />
          <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
          <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet" />
        </head>
        <body className="bg-canvas-soft text-ink font-body-md min-h-screen" style={{ fontFamily: "'Inter', system-ui, -apple-system, sans-serif" }}>
          {children}
        </body>
      </html>
    </ClerkProvider>
  );
}

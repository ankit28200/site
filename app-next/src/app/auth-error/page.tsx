'use client';

import React, { Suspense } from 'react';
import { AlertTriangle, ArrowLeft } from 'lucide-react';
import { useSearchParams } from 'next/navigation';

function AuthErrorContent() {
  const searchParams = useSearchParams();
  const error = searchParams.get('error');
  const clerkError = searchParams.get('clerk_error');

  const errorMessages: Record<string, string> = {
    'session_missing': 'Your session has expired or is missing. Please sign in again.',
    'access_denied': 'You do not have permission to access this resource.',
    'oauth_account_unlinked': 'This social account is not linked to any existing account.',
    'sign_in_required': 'Please sign in to continue.',
    'verification_expired': 'The verification link has expired. Please try again.',
  };

  const displayMessage = errorMessages[error || clerkError || '']
    || (error ? `Authentication error: ${error.replace(/_/g, ' ')}` : null)
    || 'Something went wrong while signing you in. This could be due to an expired or invalid session link.';

  return (
    <div className="min-h-screen bg-canvas-soft flex items-center justify-center p-md">
      <div className="bg-canvas border border-hairline w-full max-w-md p-xl rounded-lg shadow-large flex flex-col gap-lg items-center text-center">
        <div className="w-12 h-12 bg-error/10 rounded-full flex items-center justify-center">
          <AlertTriangle className="w-6 h-6 text-error" />
        </div>
        <h2 className="font-display-sm text-ink font-semibold">Authentication error</h2>
        <p className="font-body-sm text-body">{displayMessage}</p>
        <div className="flex flex-col gap-sm w-full">
          <a
            href="/login"
            className="h-10 w-full bg-primary text-on-primary font-body-sm-strong rounded-pill flex items-center justify-center gap-xs hover:opacity-90 transition-opacity"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to sign in
          </a>
          <a
            href="/signup"
            className="font-body-sm text-link hover:text-link-deep underline"
          >
            Create a new account
          </a>
        </div>
      </div>
    </div>
  );
}

export default function AuthErrorPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-canvas-soft flex items-center justify-center p-md">
        <div className="font-body-sm text-body">Loading...</div>
      </div>
    }>
      <AuthErrorContent />
    </Suspense>
  );
}

'use client';

import { useClerk } from '@clerk/nextjs';

export function LogoutButton({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  const { signOut } = useClerk();

  return (
    <button
      type="button"
      className={className}
      onClick={() => {
        if (confirm('Are you sure you want to sign out?')) {
          signOut({ redirectUrl: '/login' });
        }
      }}
    >
      {children}
    </button>
  );
}

import { auth as clerkAuth, currentUser } from '@clerk/nextjs/server';
import { getUserSubscription } from 'shared/lib/userStore';

export async function auth() {
  const clerkSession = await clerkAuth();
  if (!clerkSession?.userId) return null;

  const user = await currentUser();
  if (!user) return null;

  const primaryEmail = (
    user.emailAddresses?.find(e => e.id === user.primaryEmailAddressId)?.emailAddress
    || user.emailAddresses?.[0]?.emailAddress
    || ''
  );

  const sub = await getUserSubscription(primaryEmail);

  return {
    user: {
      id: user.id,
      email: primaryEmail,
      name: user.fullName || user.username || primaryEmail.split('@')[0],
      image: user.imageUrl,
      role: sub.role || 'free_tier',
      subscription: sub,
    },
  };
}

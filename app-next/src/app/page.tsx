import { auth } from '@clerk/nextjs/server';
import { redirect } from 'next/navigation';

export default async function IndexPage() {
  const { userId } = await auth();
  if (userId) {
    redirect('/dashboard');
  } else {
    redirect('/login');
  }
}

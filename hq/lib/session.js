import { auth, currentUser } from '@clerk/nextjs/server';
import { redirect } from 'next/navigation';
import { db } from './db.js';
import { signIn, AccessError } from './access.js';
import { missingConfig } from './config.js';

/* The signed-in staff member. Redirects to sign-in; throws AccessError when the person may not enter. */
export async function requireStaff() {
  if (missingConfig().length) throw new AccessError('Not configured');
  const { userId, factorVerificationAge } = await auth();
  if (!userId) redirect('/sign-in');
  const user = await currentUser();
  const primary = user?.primaryEmailAddress;
  return signIn(db(), {
    authId: userId,
    email: primary?.verification?.status === 'verified' ? primary.emailAddress : null,
    // enrolled AND actually verified in this session (-1 means the second factor was never checked)
    secondFactor: Boolean(user?.twoFactorEnabled) && (factorVerificationAge?.[1] ?? -1) !== -1,
  });
}

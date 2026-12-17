import { SignIn } from '@clerk/nextjs';
import { redirect } from 'next/navigation';
import { missingConfig } from '../../../lib/config.js';

export default function SignInPage() {
  if (missingConfig().length) redirect('/');
  return <SignIn />;
}

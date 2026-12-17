import { UserProfile, SignOutButton } from '@clerk/nextjs';
import { requireStaff } from './session.js';
import { AccessError } from './access.js';
import { missingConfig } from './config.js';

/* Every page starts here: returns { staff } or { screen } explaining why not. */
export async function enter() {
  const missing = missingConfig();
  if (missing.length) {
    return { screen: <><h1>Not configured</h1><p>Set these environment variables, then restart:</p><ul>{missing.map(name => <li key={name}><code>{name}</code></li>)}</ul></> };
  }
  try {
    return { staff: await requireStaff() };
  } catch (error) {
    if (!(error instanceof AccessError)) throw error;
    const needs2fa = error.message.startsWith('Two-factor');
    return { screen: <>
      <h1>{error.message}</h1>
      <p>{needs2fa ? 'Turn on two-step verification below, then sign out and sign in again.' : 'Ask the owner to add your email.'}</p>
      <SignOutButton><button type="button">Sign out</button></SignOutButton>
      {needs2fa && <UserProfile routing="hash" appearance={{ elements: { rootBox: { width: "100%" }, cardBox: { width: "100%" } } }} />}
    </> };
  }
}

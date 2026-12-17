import { redirect } from 'next/navigation';
import { requireStaff } from './session.js';
import { AccessError } from './access.js';

/* Runs a change as the signed-in person, then returns to `back`, showing any rule that refused it. */
export async function act(back, change) {
  let problem, next;
  try {
    next = await change((await requireStaff()).id);
  } catch (error) {
    if (!(error instanceof AccessError)) throw error;
    problem = error.message;
  }
  redirect(problem ? `${back}${back.includes("?") ? "&" : "?"}error=${encodeURIComponent(problem)}` : (next ?? back));
}
export const money = paise => `₹${(Number(paise) / 100).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`;

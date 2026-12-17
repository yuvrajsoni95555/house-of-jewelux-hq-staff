'use server';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { db } from '../../lib/db.js';
import { requireStaff } from '../../lib/session.js';
import { addStaff, setRoles, setDisabled, AccessError } from '../../lib/access.js';

const UUID = /^[0-9a-f-]{36}$/;
async function run(change) {
  let problem;
  try {
    await change((await requireStaff()).id);
  } catch (error) {
    if (!(error instanceof AccessError)) throw error;
    problem = error.message;
  }
  if (problem) redirect(`/staff?error=${encodeURIComponent(problem)}`);
  revalidatePath('/staff');
  redirect('/staff');
}
const id = form => {
  const value = String(form.get('id'));
  if (!UUID.test(value)) throw new AccessError('Staff member not found');
  return value;
};

export async function add(form) {
  await run(actor => addStaff(db(), actor, form.get('email'), form.getAll('role')));
}
export async function update(form) {
  await run(actor => setRoles(db(), actor, id(form), form.getAll('role')));
}
export async function toggle(form) {
  await run(actor => setDisabled(db(), actor, id(form), form.get('disable') === 'yes'));
}

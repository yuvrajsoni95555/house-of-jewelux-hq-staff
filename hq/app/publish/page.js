import { enter } from '../../lib/page.js';
import { db } from '../../lib/db.js';
import { AccessError, can } from '../../lib/access.js';
import { act } from '../../lib/action.js';
import { canWrite } from '../../lib/github.js';
import { preview, publish } from '../../lib/publish.js';

async function go(key) {
  'use server';
  await act('/publish', async actor => {
    await publish(db(), actor, String(key));
    return '/publish?done=1';
  });
}

export default async function Publish({ searchParams }) {
  const { staff, screen } = await enter();
  if (screen) return screen;
  if (!can(staff, 'cms:read')) return <h1>No permission</h1>;
  const { error, done } = await searchParams;
  let plan, problem;
  try {
    plan = await preview(db(), staff.id);
  } catch (e) {
    if (!(e instanceof AccessError) && !e.github && e.name !== 'TimeoutError') throw e;
    problem = e.message;
  }
  return <>
    <h1>Publish to website</h1>
    {error && <p className="error" role="alert">{error}</p>}
    {done && <p role="status">Published. The website updates in a minute or two.</p>}
    {problem && <p className="error" role="alert">{problem}</p>}
    {plan && !plan.changes.length && <p>The website already matches your products.</p>}
    {plan && plan.changes.length > 0 && <>
      <div className="scroll"><table>
        <thead><tr><th>Product</th><th>What changes</th><th>On website now</th><th>After publishing</th></tr></thead>
        <tbody>{plan.changes.map((c, i) => <tr key={i}><td>{c.name}</td><td>{c.field}</td><td>{c.from || '—'}</td><td>{c.to || '—'}</td></tr>)}</tbody>
      </table></div>
      {!can(staff, 'cms:approve') ? <p>Only the owner can publish.</p>
        : !canWrite() ? <p>Publishing is not configured: <code>GITHUB_PUBLISH_TOKEN</code> is missing.</p>
        : <form action={go.bind(null, plan.key)}><button>Publish to live website</button></form>}
    </>}
  </>;
}

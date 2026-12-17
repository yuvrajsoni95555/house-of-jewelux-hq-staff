import { enter } from '../../lib/page.js';
import { db } from '../../lib/db.js';
import { can, listRoles, listStaff } from '../../lib/access.js';
import { add, update, toggle } from './actions.js';

const RoleBoxes = ({ roles, selected = [] }) => roles.map(role => (
  <label key={role.key}><input type="checkbox" name="role" value={role.key} defaultChecked={selected.includes(role.key)} /> {role.name}</label>
));

export default async function Staff({ searchParams }) {
  const { staff, screen } = await enter();
  if (screen) return screen;
  if (!can(staff, 'users:read')) return <h1>No permission</h1>;
  const [people, roles, { error }] = await Promise.all([listStaff(db(), staff.id), listRoles(db(), staff.id), searchParams]);
  const write = can(staff, 'users:write');
  return <>
    <h1>Staff</h1>
    {error && <p className="error" role="alert">{error}</p>}
    {write && <form action={add}>
      <input type="email" name="email" placeholder="Email" aria-label="Email" required />
      <RoleBoxes roles={roles} />
      <button>Add staff</button>
    </form>}
    <div className="scroll"><table>
      <thead><tr><th>Email</th><th>Roles</th><th>Status</th></tr></thead>
      <tbody>{people.map(person => <tr key={person.id}>
        <td>{person.email}</td>
        <td>{write
          ? <form action={update}><input type="hidden" name="id" value={person.id} /><RoleBoxes roles={roles} selected={person.roles} /><button>Save roles</button></form>
          : person.roles.join(', ')}</td>
        <td>{person.disabled_at ? 'Disabled' : 'Active'}
          {write && person.id !== staff.id && <form action={toggle}>
            <input type="hidden" name="id" value={person.id} />
            <input type="hidden" name="disable" value={person.disabled_at ? 'no' : 'yes'} />
            <button>{person.disabled_at ? 'Enable' : 'Disable'}</button>
          </form>}</td>
      </tr>)}</tbody>
    </table></div>
  </>;
}

/* Staff identity and permissions. Every function that reads or changes staff data checks permission itself,
   so no page or server action can skip the check. */
export class AccessError extends Error {}
const deny = message => { throw new AccessError(message); };
const PRIVILEGED = ['owner', 'administrator']; // only an owner may grant, remove or manage these

const STAFF = `SELECT u.id, u.email, u.disabled_at,
  ARRAY(SELECT role_key FROM user_roles WHERE user_id = u.id ORDER BY role_key) AS roles,
  ARRAY(SELECT DISTINCT permission_key FROM role_permissions rp JOIN user_roles ur ON ur.role_key = rp.role_key WHERE ur.user_id = u.id) AS permissions
  FROM users u`;
const findStaff = async (db, column, value) => (await db.query(`${STAFF} WHERE u.${column} = $1`, [value])).rows[0];
const active = user => (user && !user.disabled_at && user.roles.length ? user : deny('No staff access'));
export const can = (user, permission) => user.permissions.includes(permission);

const audit = (db, actorId, action, entityId, metadata) =>
  db.query('INSERT INTO audit_logs (actor_id, action, entity_type, entity_id, metadata) VALUES ($1,$2,$3,$4,$5)', [actorId, action, 'user', entityId, JSON.stringify(metadata)]);

/* identity comes from the auth provider: { authId, email (verified only), secondFactor } */
export async function signIn(db, { authId, email, secondFactor }) {
  if (!authId) deny('Sign in required');
  if (!secondFactor) deny('Two-factor authentication required');
  const known = await findStaff(db, 'auth_id', authId);
  if (known) return active(known);
  if (!email) deny('A verified email is required');
  // First sign-in of an invited person: bind the account to this login once.
  return db.tx(async t => {
    const { rows } = await t.query('UPDATE users SET auth_id = $1, updated_at = now() WHERE email = $2 AND auth_id IS NULL RETURNING id', [authId, email]);
    if (!rows.length) deny('No staff access');
    const user = active(await findStaff(t, 'id', rows[0].id));
    await audit(t, user.id, 'staff.linked', user.id, { email });
    return user;
  });
}

export async function authorize(db, actorId, permission) {
  const actor = active(await findStaff(db, 'id', actorId));
  if (!can(actor, permission)) deny('You do not have permission for this');
  return actor;
}

/* Serialises staff changes so two requests cannot, for example, remove the last owner between them. */
const changeStaff = (db, actorId, fn) => db.tx(async t => {
  await t.query("SELECT key FROM roles WHERE key = 'owner' FOR UPDATE");
  return fn(t, await authorize(t, actorId, 'users:write'));
});

async function checkRoles(t, actor, roles, current) {
  const wanted = [...new Set(roles)];
  if (!wanted.length) deny('Choose at least one role');
  const { rows } = await t.query('SELECT key FROM roles WHERE key = ANY($1)', [wanted]);
  if (rows.length !== wanted.length) deny('Unknown role');
  if (!actor.roles.includes('owner') && [...wanted, ...current].some(r => PRIVILEGED.includes(r))) deny('Only the owner can manage owners and administrators');
  return wanted;
}

const writeRoles = (t, userId, roles) => t.query('INSERT INTO user_roles (user_id, role_key) SELECT $1, unnest($2::text[])', [userId, roles]);

async function keepAnOwner(t) {
  const { rows } = await t.query("SELECT 1 FROM user_roles ur JOIN users u ON u.id = ur.user_id WHERE ur.role_key = 'owner' AND u.disabled_at IS NULL LIMIT 1");
  if (!rows.length) deny('At least one active owner is required');
}

export const addStaff = (db, actorId, email, roles) => changeStaff(db, actorId, async (t, actor) => {
  email = String(email || '').trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) deny('Enter a valid email');
  const existing = await findStaff(t, 'email', email);
  if (existing?.roles.length) deny('This person is already staff');
  const wanted = await checkRoles(t, actor, roles, []);
  const id = existing?.id ?? (await t.query('INSERT INTO users (email) VALUES ($1) RETURNING id', [email])).rows[0].id;
  await writeRoles(t, id, wanted);
  await audit(t, actor.id, 'staff.added', id, { email, roles: wanted });
  return id;
});

export const setRoles = (db, actorId, userId, roles) => changeStaff(db, actorId, async (t, actor) => {
  const target = (await findStaff(t, 'id', userId)) ?? deny('Staff member not found');
  const wanted = await checkRoles(t, actor, roles, target.roles);
  await t.query('DELETE FROM user_roles WHERE user_id = $1', [userId]);
  await writeRoles(t, userId, wanted);
  await keepAnOwner(t);
  await audit(t, actor.id, 'staff.roles_changed', userId, { from: target.roles, to: wanted });
});

export const setDisabled = (db, actorId, userId, disabled) => changeStaff(db, actorId, async (t, actor) => {
  const target = (await findStaff(t, 'id', userId)) ?? deny('Staff member not found');
  if (target.id === actor.id) deny('You cannot disable yourself');
  await checkRoles(t, actor, target.roles, target.roles);
  await t.query('UPDATE users SET disabled_at = CASE WHEN $2 THEN now() END, updated_at = now() WHERE id = $1', [userId, disabled]);
  await keepAnOwner(t);
  await audit(t, actor.id, disabled ? 'staff.disabled' : 'staff.enabled', userId, {});
});

export async function listStaff(db, actorId) {
  await authorize(db, actorId, 'users:read');
  return (await db.query(`${STAFF} WHERE EXISTS (SELECT 1 FROM user_roles WHERE user_id = u.id) ORDER BY u.email`)).rows;
}
export async function listRoles(db, actorId) {
  await authorize(db, actorId, 'users:read');
  return (await db.query('SELECT key, name FROM roles ORDER BY name')).rows;
}
export async function listAudit(db, actorId, page = 1) {
  await authorize(db, actorId, 'audit:read');
  const offset = (Math.max(1, Math.trunc(page) || 1) - 1) * 50;
  return (await db.query('SELECT a.created_at, a.action, a.metadata, u.email AS actor FROM audit_logs a LEFT JOIN users u ON u.id = a.actor_id ORDER BY a.created_at DESC, a.id LIMIT 50 OFFSET $1', [offset])).rows;
}

/* Run once by whoever controls the database; there is deliberately no web route for this. */
export const createOwner = (db, email) => db.tx(async t => {
  const { rows: owners } = await t.query("SELECT 1 FROM user_roles WHERE role_key = 'owner'");
  if (owners.length) return false;
  const { rows } = await t.query('INSERT INTO users (email) VALUES ($1) ON CONFLICT (email) DO UPDATE SET updated_at = now() RETURNING id', [email.trim().toLowerCase()]);
  await writeRoles(t, rows[0].id, ['owner']);
  await audit(t, null, 'owner.created', rows[0].id, { email });
  return true;
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { PGlite } from '@electric-sql/pglite';
import { citext } from '@electric-sql/pglite/contrib/citext';
import { migrate } from '../lib/migrate.js';
import * as access from '../lib/access.js';

const wrap = c => ({ query: (sql, params) => c.query(sql, params), exec: sql => c.exec(sql) });

async function setup() {
  const lite = new PGlite({ extensions: { citext } });
  const db = { ...wrap(lite), tx: fn => lite.transaction(t => fn(wrap(t))) };
  await migrate(db);
  await access.createOwner(db, 'Owner@Example.com');
  const owner = await access.signIn(db, { authId: 'a-owner', email: 'owner@example.com', secondFactor: true });
  const staff = async role => {
    await access.addStaff(db, owner.id, `${role}@example.com`, [role]);
    return access.signIn(db, { authId: `a-${role}`, email: `${role}@example.com`, secondFactor: true });
  };
  return { db, owner, staff };
}

test('migrations run once and seed 12 roles', async () => {
  const { db } = await setup();
  assert.deepEqual(await migrate(db), []);
  assert.equal((await db.query('SELECT count(*)::int AS n FROM roles')).rows[0].n, 12);
  assert.equal(await access.createOwner(db, 'intruder@example.com'), false);
});

test('sign-in needs 2FA, an invitation and an active account', async () => {
  const { db, owner, staff } = await setup();
  await assert.rejects(access.signIn(db, { authId: 'a-owner', email: 'owner@example.com', secondFactor: false }), /Two-factor/);
  await assert.rejects(access.signIn(db, { authId: 'x', email: 'stranger@example.com', secondFactor: true }), /No staff access/);
  // a second login cannot take over an already linked email
  await assert.rejects(access.signIn(db, { authId: 'other', email: 'owner@example.com', secondFactor: true }), /No staff access/);
  const viewer = await staff('viewer');
  await access.setDisabled(db, owner.id, viewer.id, true);
  await assert.rejects(access.signIn(db, { authId: 'a-viewer', email: viewer.email, secondFactor: true }), /No staff access/);
});

test('every role other than owner and administrator is blocked from staff and audit data', async () => {
  const { db, owner, staff } = await setup();
  const { rows } = await db.query("SELECT key FROM roles WHERE key NOT IN ('owner','administrator')");
  for (const { key } of rows) {
    const user = await staff(key);
    assert.ok(access.can(user, 'dashboard:read'), key);
    assert.ok(!access.can(user, 'users:read') && !access.can(user, 'audit:read'), key);
    await assert.rejects(access.listStaff(db, user.id), access.AccessError, key);
    await assert.rejects(access.listAudit(db, user.id), access.AccessError, key);
    await assert.rejects(access.addStaff(db, user.id, 'new@example.com', ['viewer']), access.AccessError, key);
    await assert.rejects(access.setRoles(db, user.id, user.id, ['owner']), access.AccessError, key);
    await assert.rejects(access.setDisabled(db, user.id, owner.id, true), access.AccessError, key);
  }
});

test('only the owner manages owners and administrators, and one owner always remains', async () => {
  const { db, owner, staff } = await setup();
  const admin = await staff('administrator');
  const viewer = await staff('viewer');
  assert.ok(!access.can(admin, 'finance:approve'));
  await assert.rejects(access.setRoles(db, admin.id, admin.id, ['owner']), /Only the owner/);
  await assert.rejects(access.setRoles(db, admin.id, owner.id, ['viewer']), /Only the owner/);
  await assert.rejects(access.setDisabled(db, admin.id, owner.id, true), /Only the owner/);
  await assert.rejects(access.addStaff(db, admin.id, 'x@example.com', ['administrator']), /Only the owner/);
  await assert.rejects(access.setRoles(db, owner.id, owner.id, ['viewer']), /active owner/);
  await assert.rejects(access.setRoles(db, owner.id, viewer.id, ['root']), /Unknown role/);
  await access.setRoles(db, admin.id, viewer.id, ['order_manager']);
  assert.ok((await access.listAudit(db, owner.id)).some(row => row.action === 'staff.roles_changed'));
});

test('audit log cannot be changed or erased', async () => {
  const { db } = await setup();
  for (const sql of ['DELETE FROM audit_logs', "UPDATE audit_logs SET action = 'x'", 'TRUNCATE audit_logs']) {
    await assert.rejects(db.exec(sql), /insert-only/);
  }
});

/* Shared by every data module: permission check and audit record. */
import { AccessError, can, authorize } from './access.js';

export { AccessError, can };
export const deny = message => { throw new AccessError(message); };
export const allow = authorize;
export const record = (db, actorId, action, type, id, metadata = {}) =>
  db.query('INSERT INTO audit_logs (actor_id, action, entity_type, entity_id, metadata) VALUES ($1,$2,$3,$4,$5)', [actorId, action, type, id, JSON.stringify(metadata)]);
export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const uuid = value => (UUID.test(String(value)) ? String(value) : deny('Record not found'));

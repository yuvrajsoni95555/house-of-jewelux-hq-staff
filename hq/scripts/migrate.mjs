// Usage: DATABASE_URL=... node scripts/migrate.mjs [owner-email]
import { createDb } from '../lib/db.js';
import { migrate } from '../lib/migrate.js';
import { createOwner } from '../lib/access.js';

if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is not set');
const db = createDb(process.env.DATABASE_URL);
try {
  console.log('Applied:', (await migrate(db)).join(', ') || 'nothing new');
  const email = process.argv[2];
  if (email) console.log((await createOwner(db, email)) ? 'Owner created' : 'An owner already exists; nothing changed');
} finally {
  await db.end();
}

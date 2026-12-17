// Copies the storefront's current products into HQ once. Usage: DATABASE_URL=... node scripts/import-content.mjs
import { readFile } from 'node:fs/promises';
import { createDb } from '../lib/db.js';
import { importContent } from '../lib/import.js';

if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is not set');
const content = JSON.parse(await readFile(new URL('../../data/content.json', import.meta.url), 'utf8'));
const db = createDb(process.env.DATABASE_URL);
try {
  console.log('Imported products:', await importContent(db, content));
} finally {
  await db.end();
}

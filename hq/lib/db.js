import pg from 'pg';

/* One small interface { query, exec, tx } so tests can run the same code on PGlite. */
export function createDb(connectionString) {
  const pool = new pg.Pool({ connectionString, max: 5 });
  const wrap = c => ({ query: (sql, params) => c.query(sql, params), exec: sql => c.query(sql) });
  return {
    ...wrap(pool),
    async tx(fn) {
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        const result = await fn(wrap(client));
        await client.query('COMMIT');
        return result;
      } catch (error) {
        await client.query('ROLLBACK');
        throw error;
      } finally {
        client.release();
      }
    },
    end: () => pool.end(),
  };
}

let shared;
export const db = () => (shared ??= createDb(process.env.DATABASE_URL));

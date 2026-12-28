import { neon } from '@neondatabase/serverless';

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).end();
  if (!process.env.APP_KEY || req.headers['x-app-key'] !== process.env.APP_KEY)
    return res.status(401).json({ error: 'unauthorized' });
  try {
    const sql = neon(process.env.DATABASE_URL);
    const changes = req.body?.changes ?? [];
    if (changes.length) {
      await sql`
        INSERT INTO transactions (id, date, type, amount, purpose, updated_at, deleted)
        SELECT * FROM jsonb_to_recordset(${JSON.stringify(changes)}::jsonb)
          AS x(id text, date date, type text, amount numeric, purpose text, updated_at bigint, deleted boolean)
        ON CONFLICT (id) DO UPDATE SET
          date = EXCLUDED.date, type = EXCLUDED.type, amount = EXCLUDED.amount,
          purpose = EXCLUDED.purpose, updated_at = EXCLUDED.updated_at, deleted = EXCLUDED.deleted
        WHERE EXCLUDED.updated_at > transactions.updated_at`;
    }
    const rows = await sql`
      SELECT id, date::text AS date, type, amount::float8 AS amount, purpose,
             updated_at::float8 AS updated_at, deleted
      FROM transactions`;
    res.status(200).json(rows);
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'database error' });
  }
}

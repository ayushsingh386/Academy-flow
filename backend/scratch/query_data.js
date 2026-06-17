const { Client } = require('pg');
const dotenv = require('dotenv');
const path = require('path');

dotenv.config({ path: path.join(__dirname, '../.env') });

async function query() {
  const client = new Client({
    connectionString: process.env.DATABASE_URL || process.env.SUPABASE_DB_URL,
    ssl: { rejectUnauthorized: false }
  });
  await client.connect();

  console.log('--- LEVELS ---');
  const levels = await client.query('SELECT * FROM levels;');
  console.log(levels.rows);

  console.log('--- BATCHES ---');
  const batches = await client.query('SELECT id, name, level, coach_id, days, time_slot FROM batches;');
  console.log(batches.rows);

  console.log('--- ATTENDANCE SESSIONS ---');
  const sessions = await client.query('SELECT id, batch_id, coach_id, topic, status, started_at, expires_at FROM attendance_sessions LIMIT 10;');
  console.log(sessions.rows);

  await client.end();
}

query().catch(console.error);

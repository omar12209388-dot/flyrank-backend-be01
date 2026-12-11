// Every line that talks to the database lives here. Routes never write SQL.
const { Pool } = require('pg');

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  console.error('DATABASE_URL is not set. Copy .env.example to .env, or let docker compose pass it in.');
  process.exit(1);
}

const pool = new Pool({ connectionString });

const EXAMPLE_TASKS = [
  ['Read the FlyRank week 2 brief', true],
  ['Build the first CRUD endpoint', false],
  ['Push the repo and submit', false],
];

// Create the table if missing, then seed only when it is empty, all-or-nothing.
async function init() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS tasks (
      id    serial PRIMARY KEY,
      title text    NOT NULL,
      done  boolean NOT NULL DEFAULT false
    )
  `);

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const { rows } = await client.query('SELECT COUNT(*)::int AS count FROM tasks');
    if (rows[0].count === 0) {
      for (const [title, done] of EXAMPLE_TASKS) {
        await client.query('INSERT INTO tasks (title, done) VALUES ($1, $2)', [title, done]);
      }
    }
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

async function listTasks({ done, search } = {}) {
  const where = [];
  const params = [];

  if (done === 'true' || done === 'false') {
    params.push(done === 'true');
    where.push(`done = $${params.length}`);
  }
  if (typeof search === 'string' && search.trim() !== '') {
    params.push(`%${search.trim()}%`);
    where.push(`title ILIKE $${params.length}`);
  }

  const sql = `SELECT id, title, done FROM tasks ${where.length ? `WHERE ${where.join(' AND ')}` : ''} ORDER BY id`;
  const { rows } = await pool.query(sql, params);
  return rows;
}

async function getTask(id) {
  const { rows } = await pool.query('SELECT id, title, done FROM tasks WHERE id = $1', [id]);
  return rows[0] || null;
}

async function createTask(title) {
  const { rows } = await pool.query(
    'INSERT INTO tasks (title, done) VALUES ($1, $2) RETURNING id, title, done',
    [title, false],
  );
  return rows[0];
}

async function updateTask(id, changes) {
  const { rows } = await pool.query(
    'UPDATE tasks SET title = $1, done = $2 WHERE id = $3 RETURNING id, title, done',
    [changes.title, changes.done, id],
  );
  return rows[0] || null;
}

async function deleteTask(id) {
  const { rowCount } = await pool.query('DELETE FROM tasks WHERE id = $1', [id]);
  return rowCount > 0;
}

async function stats() {
  const { rows } = await pool.query(
    'SELECT COUNT(*)::int AS total, COUNT(*) FILTER (WHERE done)::int AS done FROM tasks',
  );
  const { total, done } = rows[0];
  return { total, done, open: total - done };
}

async function reset() {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('DELETE FROM tasks');
    for (const [title, done] of EXAMPLE_TASKS) {
      await client.query('INSERT INTO tasks (title, done) VALUES ($1, $2)', [title, done]);
    }
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
  return listTasks();
}

async function ping() {
  await pool.query('SELECT 1');
}

module.exports = { init, listTasks, getTask, createTask, updateTask, deleteTask, stats, reset, ping, pool };

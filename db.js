// Superseded: this is the A2 (BE-02) SQLite storage module. In A3 (BE-04) storage moved to
// PostgreSQL and the live module is repository.js. Nothing imports this file any more; it is kept
// as the record of the SQLite stage, and better-sqlite3 is no longer a dependency.
// Storage layer: everything that touches SQLite lives here.
const path = require('path');
const Database = require('better-sqlite3');

const DB_PATH = process.env.DB_PATH || path.join(__dirname, 'tasks.db');

// Opening a file that does not exist yet creates it.
const db = new Database(DB_PATH);

db.exec(`
  CREATE TABLE IF NOT EXISTS tasks (
    id    INTEGER PRIMARY KEY,
    title TEXT    NOT NULL,
    done  INTEGER NOT NULL DEFAULT 0
  );
`);

// The search extra filters on title, so give that column an index.
db.exec('CREATE INDEX IF NOT EXISTS idx_tasks_title ON tasks(title)');

const EXAMPLE_TASKS = [
  ['Read the FlyRank week 2 brief', 1],
  ['Build the first CRUD endpoint', 0],
  ['Push the repo and submit', 0],
];

// Seed only when the table is empty, all-or-nothing.
const seedIfEmpty = db.transaction(() => {
  const { count } = db.prepare('SELECT COUNT(*) AS count FROM tasks').get();
  if (count > 0) return 0;
  const insert = db.prepare('INSERT INTO tasks (title, done) VALUES (?, ?)');
  for (const [title, done] of EXAMPLE_TASKS) insert.run(title, done);
  return EXAMPLE_TASKS.length;
});

const seeded = seedIfEmpty();

module.exports = { db, DB_PATH, seeded };

const express = require('express');
const swaggerUi = require('swagger-ui-express');
const openapi = require('./openapi.json');
const { db, DB_PATH, seeded } = require('./db');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use('/docs', swaggerUi.serve, swaggerUi.setup(openapi));

// SQLite stores done as 0/1; the API keeps returning true/false.
const toTask = (row) => (row ? { id: row.id, title: row.title, done: row.done === 1 } : null);
const isBlank = (v) => typeof v !== 'string' || v.trim() === '';
const asId = (raw) => {
  const id = Number(raw);
  return Number.isInteger(id) && id > 0 ? id : null;
};

const statements = {
  all: db.prepare('SELECT * FROM tasks ORDER BY id'),
  byId: db.prepare('SELECT * FROM tasks WHERE id = ?'),
  insert: db.prepare('INSERT INTO tasks (title, done) VALUES (?, ?)'),
  update: db.prepare('UPDATE tasks SET title = ?, done = ? WHERE id = ?'),
  remove: db.prepare('DELETE FROM tasks WHERE id = ?'),
  stats: db.prepare('SELECT COUNT(*) AS total, COALESCE(SUM(done), 0) AS done FROM tasks'),
  clear: db.prepare('DELETE FROM tasks'),
};

// Stage 1: front door + health
app.get('/', (req, res) => {
  res.json({
    name: 'Task API',
    version: '1.0',
    endpoints: ['/tasks', '/tasks/:id', '/stats', '/reset', '/docs'],
  });
});

app.get('/health', (req, res) => {
  res.json({ status: 'ok', uptimeSeconds: Math.round(process.uptime()) });
});

// Stage 1: read from the database
app.get('/tasks', (req, res) => {
  const { done, search } = req.query;
  const where = [];
  const params = {};

  if (done === 'true' || done === 'false') {
    where.push('done = @done');
    params.done = done === 'true' ? 1 : 0;
  }
  if (typeof search === 'string' && search.trim() !== '') {
    where.push('title LIKE @needle');
    params.needle = `%${search.trim()}%`;
  }

  const sql = `SELECT * FROM tasks ${where.length ? `WHERE ${where.join(' AND ')}` : ''} ORDER BY id`;
  res.json(db.prepare(sql).all(params).map(toTask));
});

app.get('/tasks/:id', (req, res) => {
  const id = asId(req.params.id);
  const row = id === null ? null : statements.byId.get(id);
  if (!row) return res.status(404).json({ error: `Task ${req.params.id} not found` });
  res.json(toTask(row));
});

// Stage 2: insert into the database
app.post('/tasks', (req, res) => {
  const { title } = req.body || {};
  if (isBlank(title)) {
    return res.status(400).json({ error: 'title is required and must be a non-empty string' });
  }

  const info = statements.insert.run(title.trim(), 0);
  res.status(201).json(toTask(statements.byId.get(info.lastInsertRowid)));
});

// Stage 3: update + delete with SQL
app.put('/tasks/:id', (req, res) => {
  const id = asId(req.params.id);
  const row = id === null ? null : statements.byId.get(id);
  if (!row) return res.status(404).json({ error: `Task ${req.params.id} not found` });

  const { title, done } = req.body || {};
  const hasTitle = title !== undefined;
  const hasDone = done !== undefined;

  if (!hasTitle && !hasDone) {
    return res.status(400).json({ error: 'send at least one of title or done' });
  }
  if (hasTitle && isBlank(title)) {
    return res.status(400).json({ error: 'title must be a non-empty string' });
  }
  if (hasDone && typeof done !== 'boolean') {
    return res.status(400).json({ error: 'done must be true or false' });
  }

  statements.update.run(
    hasTitle ? title.trim() : row.title,
    hasDone ? (done ? 1 : 0) : row.done,
    id,
  );
  res.json(toTask(statements.byId.get(id)));
});

app.delete('/tasks/:id', (req, res) => {
  const id = asId(req.params.id);
  if (id === null) return res.status(404).json({ error: `Task ${req.params.id} not found` });

  const info = statements.remove.run(id);
  if (info.changes === 0) return res.status(404).json({ error: `Task ${req.params.id} not found` });
  res.status(204).send();
});

// Optional extras, now computed by the database
app.get('/stats', (req, res) => {
  const { total, done } = statements.stats.get();
  res.json({ total, done, open: total - done });
});

app.post('/reset', (req, res) => {
  const reset = db.transaction(() => {
    statements.clear.run();
    const insert = statements.insert;
    for (const [title, done] of [
      ['Read the FlyRank week 2 brief', 1],
      ['Build the first CRUD endpoint', 0],
      ['Push the repo and submit', 0],
    ]) insert.run(title, done);
  });
  reset();
  res.json(statements.all.all().map(toTask));
});

app.use((req, res) => {
  res.status(404).json({ error: `No route for ${req.method} ${req.path}` });
});

app.listen(PORT, () => {
  console.log(`Task API listening on http://localhost:${PORT} (docs at /docs)`);
  console.log(`SQLite file: ${DB_PATH}${seeded ? ` (seeded ${seeded} example tasks)` : ''}`);
});

module.exports = app;

const express = require('express');
const swaggerUi = require('swagger-ui-express');
const openapi = require('./openapi.json');
const { db, DB_PATH } = require('./db');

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
};

// Create writes to SQLite now. Update, delete and the extras are still the Assignment 1
// in-memory code; stage 3 moves them over.
const seed = () => [
  { id: 1, title: 'Read the FlyRank week 2 brief', done: true },
  { id: 2, title: 'Build the first CRUD endpoint', done: false },
  { id: 3, title: 'Push the repo and submit', done: false },
];
let tasks = seed();

const findTask = (id) => tasks.find((t) => t.id === id);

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
  res.json(statements.all.all().map(toTask));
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

app.put('/tasks/:id', (req, res) => {
  const id = Number(req.params.id);
  const task = findTask(id);
  if (!task) return res.status(404).json({ error: `Task ${req.params.id} not found` });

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

  if (hasTitle) task.title = title.trim();
  if (hasDone) task.done = done;
  res.json(task);
});

app.delete('/tasks/:id', (req, res) => {
  const id = Number(req.params.id);
  const index = tasks.findIndex((t) => t.id === id);
  if (index === -1) return res.status(404).json({ error: `Task ${req.params.id} not found` });

  tasks.splice(index, 1);
  res.status(204).send();
});

app.get('/stats', (req, res) => {
  const done = tasks.filter((t) => t.done).length;
  res.json({ total: tasks.length, done, open: tasks.length - done });
});

app.post('/reset', (req, res) => {
  tasks = seed();
  res.json(tasks);
});

app.use((req, res) => {
  res.status(404).json({ error: `No route for ${req.method} ${req.path}` });
});

app.listen(PORT, () => {
  console.log(`Task API listening on http://localhost:${PORT} (docs at /docs)`);
  console.log(`SQLite file: ${DB_PATH}`);
});

module.exports = app;

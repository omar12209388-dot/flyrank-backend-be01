const express = require('express');
const swaggerUi = require('swagger-ui-express');
const openapi = require('./openapi.json');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use('/docs', swaggerUi.serve, swaggerUi.setup(openapi));

// In-memory "database". It lives only while the process runs.
const seed = () => [
  { id: 1, title: 'Read the FlyRank week 2 brief', done: true },
  { id: 2, title: 'Build the first CRUD endpoint', done: false },
  { id: 3, title: 'Push the repo and submit', done: false },
];
let tasks = seed();
let nextId = 4;

const findTask = (id) => tasks.find((t) => t.id === id);
const isBlank = (v) => typeof v !== 'string' || v.trim() === '';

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

// Stage 2: read
app.get('/tasks', (req, res) => {
  const { done, search } = req.query;
  let result = tasks;

  if (done === 'true' || done === 'false') {
    const wanted = done === 'true';
    result = result.filter((t) => t.done === wanted);
  }

  if (typeof search === 'string' && search.trim() !== '') {
    const needle = search.trim().toLowerCase();
    result = result.filter((t) => t.title.toLowerCase().includes(needle));
  }

  res.json(result);
});

app.get('/tasks/:id', (req, res) => {
  const id = Number(req.params.id);
  const task = findTask(id);
  if (!task) return res.status(404).json({ error: `Task ${req.params.id} not found` });
  res.json(task);
});

// Stage 3: create
app.post('/tasks', (req, res) => {
  const { title } = req.body || {};
  if (isBlank(title)) {
    return res.status(400).json({ error: 'title is required and must be a non-empty string' });
  }

  const task = { id: nextId++, title: title.trim(), done: false };
  tasks.push(task);
  res.status(201).json(task);
});

// Stage 4: update + delete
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

// Optional extras: stats and reset
app.get('/stats', (req, res) => {
  const done = tasks.filter((t) => t.done).length;
  res.json({ total: tasks.length, done, open: tasks.length - done });
});

app.post('/reset', (req, res) => {
  tasks = seed();
  nextId = 4;
  res.json(tasks);
});

app.use((req, res) => {
  res.status(404).json({ error: `No route for ${req.method} ${req.path}` });
});

app.listen(PORT, () => {
  console.log(`Task API listening on http://localhost:${PORT} (docs at /docs)`);
});

module.exports = app;

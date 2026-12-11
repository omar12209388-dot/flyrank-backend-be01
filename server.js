const express = require('express');
const swaggerUi = require('swagger-ui-express');
const openapi = require('./openapi.json');
const repo = require('./repository');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use('/docs', swaggerUi.serve, swaggerUi.setup(openapi));

const isBlank = (v) => typeof v !== 'string' || v.trim() === '';
const asId = (raw) => {
  const id = Number(raw);
  return Number.isInteger(id) && id > 0 ? id : null;
};
const fail = (res, err) => {
  console.error(err);
  res.status(500).json({ error: 'Internal server error' });
};

// Front door + health
app.get('/', (req, res) => {
  res.json({
    name: 'Task API',
    version: '1.0',
    endpoints: ['/tasks', '/tasks/:id', '/stats', '/reset', '/docs'],
  });
});

app.get('/health', async (req, res) => {
  const body = { status: 'ok', uptimeSeconds: Math.round(process.uptime()) };
  try {
    await repo.ping();
    body.db = 'ok';
    res.json(body);
  } catch (err) {
    body.status = 'degraded';
    body.db = 'unreachable';
    res.status(503).json(body);
  }
});

// Stage 2: read from Postgres
app.get('/tasks', async (req, res) => {
  try {
    const { done, search } = req.query;
    res.json(await repo.listTasks({ done, search }));
  } catch (err) {
    fail(res, err);
  }
});

app.get('/tasks/:id', async (req, res) => {
  const id = asId(req.params.id);
  try {
    const task = id === null ? null : await repo.getTask(id);
    if (!task) return res.status(404).json({ error: `Task ${req.params.id} not found` });
    res.json(task);
  } catch (err) {
    fail(res, err);
  }
});

// Stage 3: create, update, delete on Postgres
app.post('/tasks', async (req, res) => {
  const { title } = req.body || {};
  if (isBlank(title)) {
    return res.status(400).json({ error: 'title is required and must be a non-empty string' });
  }
  try {
    res.status(201).json(await repo.createTask(title.trim()));
  } catch (err) {
    fail(res, err);
  }
});

app.put('/tasks/:id', async (req, res) => {
  const id = asId(req.params.id);
  try {
    const existing = id === null ? null : await repo.getTask(id);
    if (!existing) return res.status(404).json({ error: `Task ${req.params.id} not found` });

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

    const updated = await repo.updateTask(id, {
      title: hasTitle ? title.trim() : existing.title,
      done: hasDone ? done : existing.done,
    });
    res.json(updated);
  } catch (err) {
    fail(res, err);
  }
});

app.delete('/tasks/:id', async (req, res) => {
  const id = asId(req.params.id);
  if (id === null) return res.status(404).json({ error: `Task ${req.params.id} not found` });
  try {
    const removed = await repo.deleteTask(id);
    if (!removed) return res.status(404).json({ error: `Task ${req.params.id} not found` });
    res.status(204).send();
  } catch (err) {
    fail(res, err);
  }
});

// Extras: stats and reset, both computed by the database
app.get('/stats', async (req, res) => {
  try {
    res.json(await repo.stats());
  } catch (err) {
    fail(res, err);
  }
});

app.post('/reset', async (req, res) => {
  try {
    res.json(await repo.reset());
  } catch (err) {
    fail(res, err);
  }
});

app.use((req, res) => {
  res.status(404).json({ error: `No route for ${req.method} ${req.path}` });
});

repo
  .init()
  .then(() => {
    app.listen(PORT, () => {
      console.log(`Task API listening on http://localhost:${PORT} (docs at /docs)`);
    });
  })
  .catch((err) => {
    console.error('Could not start: database not reachable.', err.message);
    process.exit(1);
  });

module.exports = app;

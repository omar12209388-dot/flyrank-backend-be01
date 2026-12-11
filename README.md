# Task API — FlyRank Backend AI Engineering

A to-do list API built with Node.js and Express. The same five endpoints have now survived three storage swaps:

| Assignment | Where the tasks live | What runs the database |
| --- | --- | --- |
| BE-01 (W2 A1) | a JavaScript array | the app itself |
| BE-02 (W3 A2) | `tasks.db` | SQLite, a file on disk |
| BE-04 (W3 A3) | rows in PostgreSQL | a Postgres container, started by Docker Compose |

This version runs the API against a real PostgreSQL server and starts the whole stack with one command. The routes did not change: only the storage module and the new infrastructure files are new.

## Run the whole stack

```bash
cp .env.example .env
docker compose up
```

That is it: Postgres starts, the API builds and starts, the `tasks` table is created, three example tasks are seeded on the very first run, and <http://localhost:3000/tasks> answers. Swagger UI is at <http://localhost:3000/docs>.

`docker compose down` stops both containers. The database keeps its rows in the named volume `taskdata`, so `docker compose up` again brings the same tasks back.

## Environment variables

`.env.example` holds the keys; `.env` is git-ignored and never committed.

| Variable | What it is |
| --- | --- |
| `DATABASE_URL` | the Postgres connection string. Inside compose the API reaches the database by service name, `postgres://postgres:dev@db:5432/tasks`, not `localhost` |
| `POSTGRES_PASSWORD` | the password the `db` service is created with; compose reads it from `.env` too, defaulting to `dev` |
| `PORT` | the port the API listens on (default 3000) |

## Endpoints

| Method | Path | What it does | Success | Errors |
| --- | --- | --- | --- | --- |
| GET | `/` | Describes the API: name, version, endpoint list | 200 | — |
| GET | `/health` | Status, uptime, and a real `SELECT 1` reported as `db: "ok"` | 200 | 503 when the database is unreachable |
| GET | `/tasks` | Lists tasks. Optional `?done=true|false` and `?search=` filters, both applied in SQL | 200 | — |
| GET | `/tasks/:id` | One task by id, `WHERE id = $1` | 200 | 404 unknown id |
| POST | `/tasks` | Creates a task from `{ "title": "..." }`, `INSERT ... RETURNING *` | 201 | 400 missing/empty title |
| PUT | `/tasks/:id` | Updates `title` and/or `done`, `UPDATE ... WHERE id = $3 RETURNING *` | 200 | 400 empty or invalid body, 404 unknown id |
| DELETE | `/tasks/:id` | Removes a task, `DELETE ... WHERE id = $1` | 204 | 404 unknown id |
| GET | `/stats` | `{ total, done, open }`, counted by Postgres | 200 | — |
| POST | `/reset` | Clears the table and re-seeds the three examples, in one transaction | 200 | — |

Every error is JSON, for example `{ "error": "Task 99 not found" }`. Every value is passed as a `$1` placeholder; no user input is glued into a SQL string. All SQL lives in `repository.js`, so the routes contain none.

## One real `curl -i` exchange

```
$ curl -i -X POST http://localhost:3000/tasks -H "Content-Type: application/json" -d '{"title":"Docker and Postgres"}'
HTTP/1.1 201 Created
X-Powered-By: Express
Content-Type: application/json; charset=utf-8
Content-Length: 52
ETag: W/"34-..."
Date: Fri, 11 Dec 2026 10:33:25 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"id":4,"title":"Docker and Postgres","done":false}
```

The validation path, for contrast:

```
$ curl -i -X POST http://localhost:3000/tasks -H "Content-Type: application/json" -d '{}'
HTTP/1.1 400 Bad Request
...
{"error":"title is required and must be a non-empty string"}
```

## The data, straight from Postgres

```
$ psql "$DATABASE_URL" -c "\dt" -c "SELECT * FROM tasks;"
         List of relations
 Schema | Name  | Type  |  Owner
--------+-------+-------+----------
 public | tasks | table | postgres
(1 row)

 id |             title             | done
----+-------------------------------+------
  1 | Read the FlyRank week 2 brief | t
  2 | Build the first CRUD endpoint | f
  3 | Push the repo and submit      | f
(3 rows)
```

Restarting the API three times still shows three rows: the seed runs only when the table is empty, inside a transaction.

## The files that make it a stack

- `repository.js` — the only module with SQL in it: the pool, the table creation, the seed, and one function per endpoint.
- `server.js` — routes and validation. It awaits the repository and returns the same shapes as before.
- `Dockerfile` — `node:22-alpine`, `npm ci --omit=dev`, then `node server.js`.
- `compose.yaml` — two services, `api` built from the Dockerfile and `db` from the official `postgres` image, a named volume for the data, and a `pg_isready` healthcheck so the API waits for a database that is actually accepting connections.
- `.env.example` — the keys, with placeholder values. `.env` itself is git-ignored.

## How it was built

| Stage | Commit | What changed |
| --- | --- | --- |
| 0 | `Stage 0: Postgres in Docker + gitignore` | `.gitignore` covers `.env`; `compose.yaml` and the Postgres service definition |
| 1 | `Stage 1: connect via .env and create table` | `repository.js` opens the pool from `DATABASE_URL`, creates the table, seeds once, in a transaction; `.env.example` |
| 2-3 | `Stage 2-3: read and full CRUD on Postgres` | the routes call the repository: `SELECT` with `$1` placeholders, `INSERT ... RETURNING`, `UPDATE ... RETURNING`, `DELETE`; 400/404/204 unchanged. Stages 2 and 3 land in one commit because they are one file |
| 4 | `Stage 4: docker-compose the whole stack` | `Dockerfile` and the two-service `compose.yaml` with a volume and healthcheck |
| 5 | `Stage 5: one-command stack + docs` | this README |

Extras from the optional list that are in: `GET /health` runs `SELECT 1` and reports `db: "ok"` (503 when the database is down), `?search=` and `?done=` filters done in SQL, and `/stats` counted by Postgres.

Not built: the optional Stage 6 "AI rematch" — there is no `ai-version/` in this repo.

## What was run, and what was not

- The API was run against a real PostgreSQL 19 server and every endpoint was checked with `curl`: 200/201/204 on the happy paths, 400 on an empty title, 404 on unknown ids, three rows seeded once across three restarts, `psql` showing the same rows.
- Docker itself was not available on the machine this was written on, so `docker compose up` was not executed here. The Dockerfile and compose file follow the standard shapes for this stack; the API process they start is the one that was tested.
- Built with AI assistance for the code and these notes; every checkpoint above was run before its commit.

# Task API — FlyRank Backend AI Engineering

A to-do list API built with Node.js and Express. Tasks live in a **SQLite database** (`tasks.db`) instead of memory, so they survive a restart. The full CRUD cycle is exposed over HTTP, and the same API is documented as an interactive page in Swagger UI at `/docs`.

- Week 2 assignment **BE-01 — Build your first CRUD API** (in-memory version).
- Week 3 assignment **BE-02 — Connecting your CRUD to the database** (this version: the same endpoints, with storage moved from an array to SQLite).

## Run it

```bash
npm install && npm start
```

That is the whole setup. Node 18+ is required. On first start the server creates `tasks.db`, creates the `tasks` table, and seeds three example tasks; every later start reuses the same file and seeds nothing.

Then open <http://localhost:3000> for the API index and <http://localhost:3000/docs> for Swagger UI.

## Why SQLite

SQLite is a single file with no server to install or run, so the whole database travels with the project and a clean clone works with one command. It also writes to disk on every change, so data survives a restart — which is exactly the limitation the in-memory version had. If this API ever needed several servers writing at once, or users and permissions inside the database, that is when Postgres earns its extra setup; nothing in this project needs that yet.

## Where the database lives

`tasks.db`, in the project root, created automatically the first time the server starts. It is listed in `.gitignore`, so each clone starts fresh with its own three seeded tasks rather than inheriting someone else's rows. `DB_PATH` can override the location.

## Endpoints

The API is unchanged from BE-01. Only the storage layer moved.

| Method | Path | What it does | Success | Errors |
| --- | --- | --- | --- | --- |
| GET | `/` | Describes the API: name, version, endpoint list | 200 | — |
| GET | `/health` | Status and process uptime | 200 | — |
| GET | `/tasks` | Lists tasks from SQLite. Optional `?done=true|false` and `?search=` filters, both applied in SQL | 200 | — |
| GET | `/tasks/:id` | One task by id, `SELECT ... WHERE id = ?` | 200 | 404 unknown id |
| POST | `/tasks` | Creates a task from `{ "title": "..." }`, `INSERT INTO tasks` | 201 | 400 missing/empty title |
| PUT | `/tasks/:id` | Updates `title` and/or `done`, `UPDATE tasks SET ... WHERE id = ?` | 200 | 400 empty or invalid body, 404 unknown id |
| DELETE | `/tasks/:id` | Removes a task, `DELETE FROM tasks WHERE id = ?` | 204 | 404 unknown id |
| GET | `/stats` | `{ total, done, open }`, counted with `SELECT COUNT(*)` | 200 | — |
| POST | `/reset` | Clears the table and re-seeds the three examples, in one transaction | 200 | — |

Every error is JSON, for example `{ "error": "Task 99 not found" }`.

All statements are prepared once and every value is passed as a `?` placeholder. No user input is ever glued into a SQL string.

## Persistence, shown two ways

Create a task, stop the server, start it again:

```
$ curl -s -X POST http://localhost:3000/tasks -H "Content-Type: application/json" -d '{"title":"Survive the restart"}'
{"id":4,"title":"Survive the restart","done":false}

# stop the server, start it again

$ curl -s http://localhost:3000/tasks
[{"id":1,"title":"Read the FlyRank week 2 brief","done":true},
 {"id":2,"title":"Build the first CRUD endpoint","done":false},
 {"id":3,"title":"Push the repo and submit","done":false},
 {"id":4,"title":"Survive the restart","done":false}]
```

Restarting a third time still shows four rows, not seven: the seed only runs when the table is empty, and it runs inside a transaction.

The second way is to open the file itself. The screenshot below is `tasks.db` opened in a browser-based SQLite viewer (the desktop DB Browser for SQLite was not available on the machine this was built on), showing the `tasks` table and the rows the API serves:

![tasks.db open in a SQLite browser, with SELECT * FROM tasks; returning three rows](db-browser.svg)

## One SQL query I ran by hand (Stage 4)

With the server stopped, straight against the file:

```
$ sqlite3 -header -column tasks.db "SELECT * FROM tasks WHERE done = 1;"
id  title                          done
--  -----------------------------  ----
1   Read the FlyRank week 2 brief  1
```

Only the finished task comes back. Then `UPDATE tasks SET done = 1 WHERE id = 2;` reported `1` row changed, and `GET /tasks` reflected it immediately with no server restart, because the API and the SQL shell are reading the same file. There is no syncing step and one source of truth.

## How it was built

One commit per stage, in order:

| Stage | Commit | What changed |
| --- | --- | --- |
| 0 | `Stage 0: create SQLite database` | `db.js` opens `tasks.db`, creates the `tasks` table if missing, seeds three tasks only when the table is empty, in a transaction |
| 1 | `Stage 1: database read endpoints` | `GET /tasks` and `GET /tasks/:id` run `SELECT` queries; unknown ids still 404 |
| 2 | `Stage 2: insert into database` | `POST /tasks` runs `INSERT` and returns the id the database assigned |
| 3 | `Stage 3: update and delete with SQL` | `PUT` runs `UPDATE`, `DELETE` runs `DELETE`; 400/404/204 unchanged |
| 4 | `Stage 4: explored SQLite` | ran the queries above by hand against the file and recorded the result here |
| 5 | `Stage 5: database documentation` | this README, the `.gitignore` entry, and the database screenshot (`db-browser.svg`) |

Extras from the optional list that are in: `?search=` and `?done=` filtering done with SQL (`LIKE`, `WHERE done = ?`), `/stats` counted by SQL, an index on `tasks.title` for the search filter (an index is a sorted lookup structure, so the database finds matching titles without scanning every row), and the seed wrapped in a transaction so it either inserts all three tasks or none.

Not built: the optional Stage 6 "AI rematch". The `ai-version/` comparison is not in this repo.

## Notes on the build

- Only the storage layer changed; the routes and their status codes are the same as BE-01, which is the point of the assignment. The OpenAPI file was not touched.
- Built stage by stage with AI assistance for the code and these notes; every checkpoint (curl against each endpoint, the restart, and the SQL above) was run before its commit.
- The screenshot is stored as `db-browser.svg`, which wraps the PNG, because GitHub's web upload refused the binary image file from this machine. The full-size PNG is attached to the assignment submission.

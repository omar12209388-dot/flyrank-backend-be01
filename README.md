# Task API — FlyRank Backend AI Engineering, BE-01

A small to-do list API built with Node.js and Express. Tasks live in memory only (no database), the full CRUD cycle is exposed over HTTP, and the same API is documented as an interactive page in Swagger UI at `/docs`.

Built for week 2 assignment **BE-01 — Build your first CRUD API** in the FlyRank AI Internship, Backend AI Engineering track.

## Run it

```bash
npm install && npm start
```

Then open <http://localhost:3000> for the API index and <http://localhost:3000/docs> for Swagger UI. Node 18+ is required.

## Endpoints

| Method | Path | What it does | Success | Errors |
| --- | --- | --- | --- | --- |
| GET | `/` | Describes the API: name, version, endpoint list | 200 | — |
| GET | `/health` | Status and process uptime | 200 | — |
| GET | `/tasks` | Lists tasks. Optional `?done=true|false` filter and `?search=` title match | 200 | — |
| GET | `/tasks/:id` | One task by id | 200 | 404 unknown id |
| POST | `/tasks` | Creates a task from `{ "title": "..." }` | 201 | 400 missing/empty title |
| PUT | `/tasks/:id` | Updates `title` and/or `done` | 200 | 400 empty or invalid body, 404 unknown id |
| DELETE | `/tasks/:id` | Removes a task | 204 | 404 unknown id |
| GET | `/stats` | `{ total, done, open }` counts | 200 | — |
| POST | `/reset` | Restores the three example tasks | 200 | — |

Every error is JSON, for example `{ "error": "Task 99 not found" }`.

## One real `curl -i` exchange

```
$ curl -i -X POST http://localhost:3000/tasks -H "Content-Type: application/json" -d '{"title":"Buy milk"}'
HTTP/1.1 201 Created
X-Powered-By: Express
Content-Type: application/json; charset=utf-8
Content-Length: 40
ETag: W/"28-PpSBYV7i68cXyGc7AhjVpkZkY5Q"
Date: Thu, 10 Dec 2026 07:38:36 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"id":4,"title":"Buy milk","done":false}
```

The validation path, for contrast:

```
$ curl -i -X POST http://localhost:3000/tasks -H "Content-Type: application/json" -d '{}'
HTTP/1.1 400 Bad Request
...
{"error":"title is required and must be a non-empty string"}
```

## Swagger UI

![Swagger UI listing every endpoint](docs-swagger.png)

All nine endpoints appear at `/docs`, and the full CRUD cycle works through "Try it out".

## What happens when the server restarts

Tasks are stored in a plain JavaScript array, so they exist only while the process runs. Create a task, stop the server, start it again, and `GET /tasks` returns just the three seeded examples: the new task is gone. Nothing was saved to disk, so there is nothing to reload. That is the reason week 3 introduces a real database.

## Notes on the build

- Stage order: server and health endpoints, then read with 404s, then create with validation, then update and delete, then Swagger UI, then this README.
- The OpenAPI description is a hand-written `openapi.json`, served by `swagger-ui-express`.
- Extras from the optional list: `?done=` filtering, `?search=`, `/stats`, and `/reset`.
- The `ai-version/` comparison from the optional stage 7 was not built; the code here is hand-written stage by stage.

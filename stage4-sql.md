# Stage 4 — SQL by hand against `tasks.db`

Run against the same file the API serves, with the server stopped. DB Browser for SQLite is a desktop app and this project was built on a machine without one, so the queries ran in the `sqlite3` shell; the screenshot in the README shows the same file open in a browser-based SQLite viewer.

## The five queries

```
sqlite> SELECT * FROM tasks;
id  title                          done
--  -----------------------------  ----
1   Read the FlyRank week 2 brief  1
2   Build the first CRUD endpoint  0
3   Push the repo and submit       0
4   Survive the restart            0
5   Buy milk and bread             0

sqlite> SELECT * FROM tasks WHERE done = 1;
id  title                          done
--  -----------------------------  ----
1   Read the FlyRank week 2 brief  1

sqlite> SELECT COUNT(*) AS total FROM tasks;
total
-----
5

sqlite> UPDATE tasks SET done = 1 WHERE id = 2;
1 row changed

sqlite> DELETE FROM tasks WHERE id = 4;
1 row changed
```

## What I noticed

- `SELECT * FROM tasks WHERE done = 1;` returned only the finished task, and `SELECT COUNT(*)` returned a single number instead of a list of rows: the same table answers two very different questions.
- After `UPDATE tasks SET done = 1 WHERE id = 2;` changed one row, `GET /tasks` showed task 2 as done immediately, with no restart. The API and this shell were reading the exact same file, so there was nothing to sync.
- The `WHERE` clause is what keeps `UPDATE` and `DELETE` from hitting every row. Without it, `DELETE FROM tasks;` empties the table.
- `done` is stored as `0`/`1`, not `true`/`false`. The API converts it back to a boolean so clients never see the difference.

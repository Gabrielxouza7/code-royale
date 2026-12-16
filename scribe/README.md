# Code Royale scribe

The data service. The backend and the lsp service only publish what
happened, as events, to NATS JetStream; the scribe consumes them,
validates each one and writes Postgres. It owns all of Code Royale's
data: today the metrics, later maybe logs and ETLs. Its FastAPI app
serves the health check now, and queries later.

Nothing waits on it: while the scribe or Postgres are down, the events
wait in the stream, for a week. The stream is the broker's, created by the
deploy's `nats-init`; the scribe only adds its consumer, and refuses to
start without it.

Stack: Python 3.13, FastAPI, pydantic, nats-py, SQLAlchemy (async,
asyncpg), Alembic, uv, ruff, mypy, pytest.

## Running it

```bash
# NATS, its streams and Postgres on 127.0.0.1, see ../deploy/README.md
cd ../deploy && docker compose -f docker-compose.yaml -f docker-compose-dev.yaml up -d nats nats-init postgres

cd ../scribe
cp .env.example .env
uv sync
./scripts/migrate      # the tables
./scripts/dev          # http://localhost:8000/system/health
```

| Script | What it does |
|---|---|
| `scripts/dev` | server with reload on save |
| `scripts/init` | the server, as the image runs it |
| `scripts/migrate` | apply the migrations |
| `scripts/schemas` | write the events' JSON Schemas to `../schemas/events` |
| `scripts/test` | ruff, mypy and every test |

The tests need NATS and Postgres, on `NATS_URL` and `TEST_DATABASE_URL`
or the dev compose's empty `scribe_test` database. They refuse a
database whose name does not end in `_test`, and use streams of their
own.

After changing a model, write its migration with
`uv run alembic revision --autogenerate -m "what changed"` and commit
it from `migrations/versions/`. In Docker, `scribe-migrate` applies the
migrations before the scribe starts.

## Settings

Read from the env or `.env`.

| Env var | Default | What it does |
|---|---|---|
| `NATS_URL` | required | where the events come from, e.g. `nats://localhost:4222` |
| `DATABASE_URL` | required | its own database, e.g. `postgresql+asyncpg://scribe:goodpassword@localhost:5432/scribe` |
| `LOG_LEVEL` | `INFO` | lowest level logged |
| `VERSION` / `COMMIT` | `dev` / `unknown` | set by the image build; logged on every line |

## How an event is kept

```mermaid
flowchart LR
  nats[("NATS<br/>ROYALE_EVENTS")]
  parse["parse<br/>envelope, then data"]
  keep["one transaction<br/>events row, then its handler"]
  ack["ack"]
  retry["retry later"]
  dead["dead_events"]

  nats --> parse --> keep --> ack
  keep -- "Postgres down, or a row not there yet" --> retry --> nats
  parse -- "invalid or unknown" --> dead
  keep -- "bad data, a bug, or tried 10 times" --> dead
```

- **Once:** each event is first inserted in `events` by its id; one
  already there is a duplicate, acked and skipped. The handler writes in
  the same transaction, so an event is kept whole or not at all.
- **In any order:** an event that ends a row not written yet, e.g. a
  `player.left` before its `player.joined`, is tried again later.
- **On its own:** the tables point at each other by id, without foreign
  keys, so an event whose room or player was lost is still kept.
- **Retries:** after 1 s, 5 s, 15 s, 30 s, 1, 2, 5, 10 and 15 min, about
  34 minutes in all. Past that, or for what no retry can fix, the event
  goes to `dead_events` with the error, and is never lost silently.

Adding an event is a pydantic model in `src/schemas/`, a function in
`src/handlers/` and one entry in `HANDLERS`; then `scripts/schemas`.

## Events

Every event comes in the same envelope, built by the publisher:

```json
{ "id": "uuid", "name": "round.finished", "version": 1,
  "source": "backend", "occurred_at": "2026-11-08T12:00:00.000Z",
  "data": {} }
```

| Event | From | Writes |
|---|---|---|
| `room.created` | backend | a `rooms` row |
| `player.joined` | backend | a `room_players` row |
| `player.left` | backend | `left_at`, `leave_reason`; wins over the room's closing |
| `room.closed` | backend | `closed_at`, `close_reason`; open stays and rounds end as `room_closed` |
| `round.started` | backend | a `rounds` row |
| `examples.ran` | backend | an `example_runs` row |
| `round.finished` | backend | `ended_at`, `end_reason`, and the `round_results` |
| `lsp.session.ended` | lsp | an `lsp_sessions` row |

Their JSON Schemas, made from the pydantic models, are in
[schemas/events](../schemas/events/); a test fails when they drift.

## Tables

| Table | What it holds |
|---|---|
| `events` | every event as it came, by id: the raw log, and what makes them once |
| `dead_events` | events that could not be kept, with the error and attempts |
| `rooms`, `room_players` | rooms and who was in them |
| `rounds`, `round_results`, `example_runs` | rounds, how everyone did, each run of the examples |
| `lsp_sessions` | each connection to the lsp service that had a valid ticket |

No names, code or IPs: players are told apart across rooms by
`visitor_id`, a random id the browser keeps.

## Logs

JSON on stdout, one line per event, each with `event`, `level`, `time`,
`service`, `version` and `commit`.

| Event | When | Key fields |
|---|---|---|
| `started` / `stopped` | the service starts / stops | |
| `event` | an event was handled | `event_name`, `event_id`, `attempt`, `outcome` (`kept`, `duplicate`, `retry`, `dead`), `duration_ms`, `error` |
| `event_bug` | a handler raised what it should not; the event is dead | `event_name`, `event_id`, `stack` |

## Code

```
src/
├── main.py, app.py, startup.py, config.py
├── routers/, dependencies/, system.py   # /system/health and /system/info
├── clients/
│   ├── broker.py      # NATS JetStream: the stream, the consumer
│   └── database.py    # the engine, sessions, error translation
├── services/intake.py # takes each event: parse, keep, retry or dead
├── schemas/           # the envelope and each event's data
├── handlers/          # what each event writes; HANDLERS maps them
├── storage/base.py    # generic add, upsert and fill on any model
├── models/            # the tables
├── err/               # errors, and whether a retry can fix them
└── utils/             # json logs, the schema export
migrations/            # alembic
```

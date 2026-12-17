# Code Royale backend

The game server. It keeps the rooms in Redis, runs rounds, sends player
code to [Piston](https://github.com/engineer-man/piston) and ranks the
results. Browsers talk to it over http and Socket.IO, all under `/api`.

Every instance shares the same Redis, so you can run as many as you
need behind a load balancer. No sticky sessions: the frontend only
uses websockets.

What happens in the game is published as events to NATS, for the
[scribe](../scribe/) to keep. The game never waits on them, see
[Events](#events).

Stack: Node 24, TypeScript, Fastify, Socket.IO, Redis, NATS, Zod, Vitest.

## Running it

```bash
# Piston, Redis and NATS on 127.0.0.1, see ../deploy/README.md
cd ../deploy && docker compose -f docker-compose.yaml -f docker-compose-dev.yaml up -d

cd ../backend
cp .env.example .env
npm install
npm run dev          # http://localhost:3000/api/health
```

| Script | What it does |
|---|---|
| `npm run dev` | server with reload on save |
| `npm run build` | compile to `dist/` |
| `npm start` | run `dist/` |
| `npm run typecheck` | typecheck the app and the tests |
| `npm test` | unit and integration tests |

The tests need Redis and NATS, on `REDIS_URL` and `NATS_URL` or the dev
compose's. Each test uses keys and a stream of its own and deletes them
after.
`PISTON_URL=http://localhost:2000 npm test` also runs every language
against a real Piston.

## Settings

Read from the env or `.env`. Only `REDIS_URL` is required.

| Env var | Default | What it does |
|---|---|---|
| `REDIS_URL` | required | rooms, rounds and timers, e.g. `redis://localhost:6379` |
| `REDIS_KEY_PREFIX` | `code-royale:` | put before every key and channel |
| `NATS_URL` | unset | where events are published, e.g. `nats://localhost:4222`; unset turns them off |
| `PORT` / `HOST` | `3000` / `0.0.0.0` | where it listens |
| `CORS_ORIGIN` | `http://localhost:5173` | frontend origins, comma separated |
| `PISTON_URL` | `http://localhost:2000` | the code runner |
| `CHALLENGES_DIR` | `./challenges` | where the challenges are read from |
| `ENABLED_LANGUAGES` | all | language ids players can pick |
| `LSP_SECRET` | unset | shared with the lsp service; unset turns autocomplete off |
| `MAX_PLAYERS_PER_ROOM` / `MAX_ROOMS` | `20` / `1000` | room limits |
| `MAX_CODE_LENGTH` | `64000` | characters per program |
| `MAX_CONCURRENT_RUNS` | `16` | example runs at once, across all rooms and instances |
| `EMPTY_ROOM_TTL_SECONDS` | `60` | how long an empty room lives |
| `RECONNECT_GRACE_SECONDS` | `60` | how long a dropped player keeps their seat |
| `LOG_LEVEL` | `debug` | lowest level logged; `info` hides draft saves |

## Logs

JSON on stdout, one line per event, each with `event` (its name, also in
`msg`), `service`, `version` and `commit`. Filter on `event`; follow a
room by `room_code` and a player by `player_id`.

| Event | When | Key fields |
|---|---|---|
| `started` / `stopped` | the server is up / stops | settings / `signal` |
| `request` | an http request is answered, the health check aside | `route`, `status` |
| `command` | a socket command is answered | `command`, `socket_id` |
| `socket_connected` | a player's socket is accepted | `replaced_socket_id` |
| `socket` | a socket closes | `reason`, `closed_by`, `commands`, `limited` |
| `socket_refused` | a socket fails its handshake | `error` |
| `rate_limited` | a socket goes over its rate, once per flood | `command` |
| `room_created` / `room_deleted` | a room starts / goes | `reason`, `age_ms`, `rounds` |
| `player_joined` / `player_left` | a player comes / goes | `reason`, `players` |
| `host_changed` | the host left | `from`, `to` |
| `round_started` / `round_finished` | a round starts / ends | `challenge_id`, `reason`, how many submitted |
| `round_restarted` | the host goes back to the lobby | |
| `examples_run` / `submission_judged` | code ran against the examples / the tests | `language`, `statuses`, `executor_ms` |
| `ticket_issued` | a player gets an lsp ticket | `ticket_id`, also in the lsp logs |
| `timer_failed` / `round_finish_failed` | background work failed | `kind`, `error` |
| `redis_down` / `redis_up` | a connection to Redis is lost / back | `client`, `error` |
| `event_publish_failed` | an event could not be published; it is lost, the game goes on | `event_name`, `error` |

Work that takes time carries `duration_ms` and `outcome` (`ok` or
`error`); failures add `error` (a slug) and `details`, or `err` with the
stack for a bug. Tokens, tickets and player code never reach the logs.

Levels: `ERROR` when something broke (Piston or Redis down, a bug); `WARN` when a
client did something it should not (a bad token, a full room, a flood);
`INFO` otherwise; `DEBUG` for draft saves, sent while players type.

## State

Everything lives in Redis, under `REDIS_KEY_PREFIX`:

| Key | What it holds |
|---|---|
| `room:<code>` | the room as json; its round keeps the challenge id |
| `rooms` | every room code, to count them for `MAX_ROOMS` |
| `drafts:<code>:<round start>` | each player's latest code, a hash |
| `schedule` | timers: round end, empty room, reconnect grace |
| `runs` | example and creator runs going on, for `MAX_CONCURRENT_RUNS` |
| `lock:run:<player>` / `lock:finish:<code>` | one run per player, one instance closing a round |

A room changes only through a compare and set, retried when two
instances change it at once. Every saved change bumps its `version`, so
clients drop states that arrive late.

Timers are polled by every instance and run by whichever claims them
first. A claimed timer whose instance dies runs again elsewhere after a
few minutes. When a round ends, submissions still not judged, because
their instance died, are judged again from the stored code.

Keys expire 24 hours after their last change, in case nothing deletes
them. Removing a challenge file breaks the rooms playing it.

## Events

Services only tell what happened; what to keep, and how, is the
[scribe](../scribe/)'s business. Each event is one call:

```ts
this.events.publish('round.finished', roundFinished(room, round, reason));
```

`publish` never waits and never throws. The `EventPublisher` interface
in `src/shared/events/` hides the broker: `NatsEventPublisher` sends to
NATS JetStream, and with `NATS_URL` unset `NoEventPublisher` drops
everything. Another broker only needs another class.

Each event goes to `royale.events.<name>` wrapped in an envelope:

```json
{ "id": "uuid", "name": "round.finished", "version": 1,
  "source": "backend", "occurred_at": "2026-11-08T12:00:00.000Z",
  "data": { "round_id": "...", "results": [] } }
```

The id also goes as `Nats-Msg-Id`, so a repeated publish is dropped. A
publish that fails, or takes over 2 seconds, is logged as
`event_publish_failed` and lost.

| Event | When |
|---|---|
| `room.created` | a room is created |
| `player.joined` | someone creates or joins a room |
| `player.left` | someone leaves, or their grace runs out |
| `room.closed` | the last player leaves, or nobody comes back |
| `round.started` | the host starts a round |
| `examples.ran` | the executor answers a player's run of the examples |
| `round.finished` | a round ends, with everyone's results |

The data of each is built in the module's `*.events.ts`, and its JSON
Schema is in [schemas/events](../schemas/events/). No names, code or
IPs: players are told apart across rooms by `visitor_id`, a random id
the browser keeps.

## Challenges

One json file per challenge in `challenges/`, loaded on boot. A broken
file stops the server, and the error names it.

```json
{
  "id": "sum",
  "title": "Sum of two numbers",
  "description": "Read A and B and print A + B.\n\nConstraints: |A|, |B| <= 10^9",
  "difficulty": "easy",
  "timeLimitSeconds": 300,
  "examples": [{ "input": "2 5", "output": "7" }],
  "tests": [{ "input": "-5 2", "output": "-3" }],
  "author": "octocat",
  "solution": {
    "language": "python",
    "code": "a, b = map(int, input().split())\nprint(a + b)"
  }
}
```

Players see the examples. The tests stay on the server and decide the
score. `author` and `solution` are optional: the author is a GitHub
username, credited under the title in the game, and the solution is the
reference one, for reviewers only. Neither the tests nor the solution
ever reach players. Outputs are compared after trimming trailing spaces
and newlines.
Keep each test's input under about 30 KB: Piston refuses bigger requests.

Most new challenges come from the creator page (`/create` on the
frontend). It runs the person's solution through `POST /api/creator/runs`,
which answers what it printed for each input, so the outputs are written
by a program, not by hand. Those runs take the same slots as the
players' example runs. The page then opens a pull request on GitHub with
the file.

Size the tests for a straightforward solution, not only the best one:
one that skips the key optimization, such as trial division up to √N
instead of a sieve, must pass in Python in well under the 5 second run
limit. Only a brute force, such as trying every subset, may run out of
time.

## Code

```
src/
├── server.ts, app.ts, socket.ts, config.ts
├── shared/              # errors, logging, ids, validation, scheduler
│   ├── events/          # the event publishers
│   └── redis/           # connections, locks, slots
└── modules/
    ├── room/            # create, join, presence, host hand-over, store
    ├── game/            # rounds, timer, ranking
    ├── challenge/       # loads and picks challenges
    ├── creator/         # runs the solution of a challenge being written
    ├── submission/      # example runs, drafts, judging
    ├── executor/        # the Piston client
    ├── language/        # the language catalog
    ├── lsp/             # tickets for the lsp service
    └── system/          # health check
tests/                   # unit, integration (on Redis), piston
```

Code style: [docs/code-guidelines.md](../docs/code-guidelines.md).

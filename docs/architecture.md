# Architecture

How the pieces of Code Royale fit together, from the browser to the
database. Each part's README has the details: [frontend](../frontend/),
[backend](../backend/), [lsp](../lsp/), [scribe](../scribe/) and
[deploy](../deploy/).

## The services

```mermaid
flowchart LR
  browser["Browser<br/>React, Monaco"]

  subgraph app["Code Royale"]
    frontend["frontend<br/>nginx :8080"]
    backend["backend<br/>Fastify + Socket.IO :3000"]
    lsp["lsp service<br/>Go :3001"]
    scribe["scribe<br/>Python :8000"]
    migrate["scribe-migrate<br/>runs once"]
    natsinit["nats-init<br/>runs once"]
  end

  subgraph data["Data"]
    redis[("Redis<br/>state")]
    nats[("NATS JetStream<br/>events")]
    postgres[("Postgres<br/>scribe's database")]
  end

  piston["Piston<br/>runs player code"]

  browser -- "pages" --> frontend
  browser -- "/api: http, Socket.IO" --> backend
  browser -- "/lsp/ws: websocket" --> lsp
  backend -- "runs and judges code" --> piston
  backend -- "rooms, rounds, timers, broadcasts" --> redis
  lsp -- "spent tickets, sessions per player" --> redis
  backend -- "publishes events" --> nats
  lsp -- "publishes events" --> nats
  scribe -- "consumes" --> nats
  scribe -- "writes" --> postgres
  migrate -- "creates the tables" --> postgres
  natsinit -- "creates the streams" --> nats
```

| Service | What it does | Keeps state in |
|---|---|---|
| frontend | serves the pages | nothing |
| backend | rooms, rounds, judging; publishes what happens | Redis |
| lsp | one language server per editor, for autocomplete | Redis |
| scribe | consumes the events and keeps them | Postgres |
| scribe-migrate | brings the scribe's database up to date, then exits | Postgres |
| NATS | holds the events until the scribe takes them | its disk |
| Piston | runs player code in a sandbox | nothing |

Each service has a database of its own; only the scribe has one today.
None of them keeps anything in memory that another instance needs, so
every one of them scales by adding instances.

## A round, from start to results

Everything a player does goes through the backend over Socket.IO. The
backend changes the room in Redis and broadcasts the new state to the
whole room, whichever instance each player is connected to.

```mermaid
sequenceDiagram
  autonumber
  actor host as Host
  actor player as Player
  participant backend as backend
  participant redis as Redis
  participant piston as Piston

  host->>backend: game:start
  backend->>redis: room to PLAYING, schedule the round's end
  backend-->>host: room:state
  backend-->>player: room:state, through the Redis adapter

  loop while the clock runs
    player->>backend: submission:draft, while typing
    backend->>redis: keep the draft
    player->>backend: submission:run
    backend->>piston: the code against the examples
    piston-->>backend: outputs
    backend-->>player: each example's result
  end

  player->>backend: submission:submit
  backend->>redis: lock it as submitted
  backend->>piston: the code against the hidden tests
  piston-->>backend: outputs
  backend->>redis: the score
  backend-->>host: room:state, the ranking so far
  backend-->>player: room:state

  Note over backend,redis: the clock runs out, or everyone was judged
  backend->>piston: the drafts never submitted, against the hidden tests
  piston-->>backend: outputs
  backend->>redis: their scores, room to FINISHED
  backend-->>host: room:state, the results
  backend-->>player: room:state, the results
```

## A room's life

```mermaid
stateDiagram-v2
  [*] --> LOBBY: a player creates the room
  LOBBY --> PLAYING: the host starts a round
  PLAYING --> FINISHED: time is up, or everyone was judged
  FINISHED --> LOBBY: the host plays again
  LOBBY --> [*]: the last player leaves, or nobody comes back
  FINISHED --> [*]: the last player leaves, or nobody comes back
```

Players who drop keep their seat for a grace period, and a room with
nobody connected waits for a while before it goes. Those timers live in
Redis too, so they still fire when the instance that set them is gone.

## Autocomplete

The lsp service never calls the backend. The backend signs a short
ticket, and the lsp service checks it with the secret they share.

```mermaid
sequenceDiagram
  autonumber
  participant editor as Editor
  participant backend as backend
  participant lsp as lsp service
  participant redis as Redis

  editor->>backend: lsp:ticket, for a language
  backend-->>editor: a ticket signed with LSP_SECRET, valid 60 s
  editor->>lsp: /lsp/ws?ticket=...
  lsp->>lsp: check the signature and the round's end
  lsp->>redis: spend the ticket, take a player's lease
  lsp-->>editor: completions, hovers, signatures
  Note over lsp: the session ends with the round, when idle, or on leave
```

## Events

The backend and the lsp service never write data. Where something
happens, they publish it as an event and move on; the scribe keeps it.
`publish(name, data)` never waits and never throws, and the interface
behind it hides NATS, so another broker only needs another publisher.

```mermaid
sequenceDiagram
  autonumber
  participant game as backend, lsp
  participant nats as NATS JetStream
  participant scribe as scribe
  participant db as Postgres

  game->>nats: royale.events.round.finished, without waiting
  Note right of game: an event that cannot be published is logged and lost
  nats->>scribe: the event, kept a week until acked
  scribe->>db: events row, then its tables, in one transaction
  alt Postgres down, or a row not written yet
    db--xscribe: error
    scribe->>nats: try again later, for about 34 minutes
  else invalid, or tried too often
    scribe->>db: dead_events, with the error
  else kept
    scribe->>nats: ack
  end
```

The `events` table keeps every event by its id: a repeated delivery is
skipped, so each is written once whatever happens. Each event's JSON
Schema is in [schemas/events](../schemas/events/).

What the scribe writes, and how the tables relate:

```mermaid
erDiagram
  rooms ||--o{ room_players : "had"
  rooms ||--o{ rounds : "played"
  rounds ||--o{ round_results : "ranked"
  rounds ||--o{ example_runs : "ran"
  room_players ||--o{ round_results : "scored"
  room_players ||--o{ example_runs : "ran"

  rooms {
    uuid id PK
    text code
    timestamptz created_at
    timestamptz closed_at
    text close_reason
  }

  room_players {
    uuid id PK
    uuid room_id
    uuid visitor_id
    text joined_as
    timestamptz joined_at
    timestamptz left_at
    text leave_reason
  }

  rounds {
    uuid id PK
    uuid room_id
    int number
    text challenge_id
    text difficulty
    int players
    timestamptz started_at
    timestamptz ended_at
    text end_reason
  }

  round_results {
    uuid id PK
    uuid round_id
    uuid player_id
    text language
    timestamptz submitted_at
    bool auto_submitted
    int passed
    int total
    int position
    int code_length
  }

  example_runs {
    uuid id PK
    uuid round_id
    uuid player_id
    text language
    timestamptz ran_at
  }

  lsp_sessions {
    text id PK
    uuid player_id
    text language
    text outcome
    text reason
    timestamptz started_at
    int setup_ms
    int first_reply_ms
  }
```

The ids point at each other without foreign keys: each event is kept on
its own, so one that was lost never takes the others with it. A room
that goes away mid round ends its open round as `room_closed`.
`events` and `dead_events` sit beside them. `visitor_id` is a random id
the browser keeps. It tells people apart across rooms without knowing
who they are: no names, code or IPs are stored.

## Running several instances

Every instance reads and writes the same Redis, so a load balancer can
send any player to any backend, with no sticky sessions: the frontend
only uses websockets.

```mermaid
flowchart TB
  lb["Load balancer<br/>/api, /lsp"]

  subgraph backends["backend instances"]
    b1["backend 1"]
    b2["backend 2"]
    bn["backend n"]
  end

  subgraph lsps["lsp instances"]
    l1["lsp 1"]
    ln["lsp n"]
  end

  subgraph scribes["scribe instances"]
    s1["scribe 1"]
    sn["scribe n"]
  end

  redis[("Redis")]
  nats[("NATS")]
  postgres[("Postgres")]
  piston["Piston replicas"]

  lb --> b1 & b2 & bn
  lb --> l1 & ln
  b1 & b2 & bn <--> redis
  b1 & b2 & bn --> piston
  l1 & ln <--> redis
  b1 & b2 & bn --> nats
  l1 & ln --> nats
  s1 & sn <--> nats
  s1 & sn --> postgres
```

What makes that safe:

| Concern | How |
|---|---|
| A broadcast reaches players on other instances | the Socket.IO Redis adapter |
| Two instances change one room at once | a compare and set in Lua, retried on a race |
| A timer outlives the instance that set it | timers in a Redis sorted set, claimed with a lease |
| One run per player, one instance closing a round | locks in Redis, with a token and a timeout |
| A cap on runs across all instances | a semaphore in Redis whose slots expire |
| A ticket opening two lsp sessions | spent tickets kept in Redis |
| An event published or delivered twice | its id: `Nats-Msg-Id` in the stream, the `events` table in the scribe |
| Several scribes reading one stream | one durable consumer, which hands each event to one of them |

## Networks in Docker Compose

Each service only reaches what it needs. Only the `edge` network has
published ports; every line below is labeled with the network it uses.

```mermaid
flowchart LR
  host(("host, browser"))

  subgraph edge["edge: published ports"]
    frontend
    backend
    lsp
  end

  piston["Piston"]
  redis[("Redis")]
  nats[("NATS")]
  postgres[("Postgres")]
  scribe
  migrate["scribe-migrate"]

  host --> frontend
  host --> backend
  host --> lsp
  backend -- "internal" --- piston
  backend -- "state" --- redis
  lsp -- "state" --- redis
  backend -- "events" --- nats
  lsp -- "events" --- nats
  scribe -- "events" --- nats
  scribe -- "database" --- postgres
  migrate -- "database" --- postgres
```

Postgres and Piston are never reachable from the lsp service, and
nothing but the scribe and its migrations reaches Postgres.

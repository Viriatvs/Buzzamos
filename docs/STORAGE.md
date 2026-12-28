# Running and recovering Buzz’a-mos

## Local laptop

For a TV and phones on home Wi-Fi, run `npm ci` once with Node.js 22.13 or later and then `npm run play` from the project directory. Keep the process running. The TV can open the printed network address, or a connected laptop can open the local address. Connect phones to the same network and scan the lobby QR. No database service or Docker installation is necessary for this path.

The local process creates `.buzzamos/data.db` through Node's built-in SQLite driver. Node 22 may show an experimental SQLite notice. The file holds room checkpoints, completed results and imported questions. Stop the server before copying the whole `.buzzamos` directory as a backup. Keep that folder private.

The standalone server reads process environment variables. Set them in the shell that starts it. Docker Compose reads `.env` automatically for the separate container setup below.

| Variable | Behavior |
|---|---|
| `PORT` | HTTP and Socket.IO use port 3000 by default. In Compose, this changes the published host port. |
| `NODE_ENV` | Set to `production` on a deployed server to disable local administration. The Docker image sets this automatically. |
| `PUBLIC_URL` | Optional browser origin, e.g. `http://192.168.1.25:3000`. Use the address reachable from the phones. Set this explicitly for a reverse proxy or multiple network adapters. |
| `BUZZ_DB` | Optional standalone SQLite file path, taking priority over PostgreSQL. `:memory:` discards everything on exit and is for tests. |
| `DATABASE_URL` | Selects PostgreSQL when `BUZZ_DB` is absent. Compose constructs this value using the private service name. |
| `REDIS_URL` | With PostgreSQL, mirrors committed rooms to Redis with a 24-hour expiry. The server still recovers from PostgreSQL. |
| `BUZZ_RECOVERY` | `name` allows matching a player's name in an active room. `token` requires the existing controller credential. |
| `BUZZ_FAST` | `1` shortens clocks and transitions for automated tests. Leave unset for real games. |

## Server capacity

Open **Admin → Server capacity** locally. Online, `/admin` redirects to `/admin/capacity/` and exposes only the monitor. The page, its script, statistics and room limit control require the username `admin` and the password in `BUZZ_ADMIN_PASSWORD`. Generate a unique random password of at least 16 characters and store it as a server secret. A missing or shorter password disables remote access. The browser may remember HTTP Basic credentials until you close it. Use a private window on shared machines.

For online access set `NODE_ENV=production` and `PUBLIC_URL` to the exact public HTTPS origin, including any nonstandard port. Terminate TLS at a trusted reverse proxy, preserve the public Host, overwrite `X-Forwarded-Proto` with `https` for HTTPS traffic and block direct public access to the application port. Redirect HTTP to HTTPS at the proxy. The game server speaks HTTP internally. Keep the local editing bundle outside public static directories. A monitor password grants no access to the other tools. See [HTTP authentication and HTTPS](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/Authentication).

| Setting | Default | Effect |
|---|---|---|
| `BUZZ_MAX_ROOMS` | 100 | All rooms including solo and debug. Admin can change this until restart. Lowering it keeps current games alive. |
| `BUZZ_CPU_PERCENT` | 90 | Process CPU as a percentage of one core |
| `BUZZ_MEMORY_MB` | 85% of detected memory limit or system RAM | Process resident memory in MiB. Set a budget explicitly for shared hosts. |
| `BUZZ_LOOP_MS` | 200 | Event loop delay at the 99th percentile |
| `BUZZ_RESPONSE_MS` | 1000 | 95th percentile server processing time for commands excluding room creation |
| `BUZZ_ABSENT_SECONDS` | 600 | Grace period after the display disconnects or a checkpoint is restored on restart |
| `BUZZ_IDLE_SECONDS` | 1800 | Idle lobby, paused game, results, exhausted game or introduction with no controllers |

The monitor samples every two seconds and keeps ten minutes of history in memory. Occupancy shows Busy at 80%, Near capacity at 95% and Full at 100%. Memory pressure pauses admissions immediately on sampling. Other thresholds require three consecutive high samples. Three healthy samples release the pause. The cap applies even after recovery. Cleanup checks at most 15 seconds apart and releases slots after closing the room in storage.

Up to 1,000 connected hosts can wait in arrival order. Disconnecting, refreshing or restarting the server clears affected queue entries. Existing rooms remain available for joins and recovery. The queue is local to one server process. Per-IP request limits still apply, including when many clients share a reverse proxy address.

## Render

Use the repository Dockerfile, one web service instance and the default Docker command. Set the health check path to `/health`. Remove any separate Prisma pre-deploy or start command. Render supplies `PORT` and `RENDER_EXTERNAL_URL`. Set `PUBLIC_URL` to enable the online monitor or override the join link, for example with your own HTTPS domain.

For durable room and match data, set `DATABASE_URL` in the web service environment to the internal connection URL of a Render Postgres database in the same region and leave `BUZZ_DB` unset. Startup runs migrations and stops on migration failure. Redis is optional.

Without a database URL the container starts with SQLite under `/app/.buzzamos`. Render's default filesystem is temporary. Restarts and redeploys can erase rooms and scores. For persistent SQLite, mount a writable persistent disk at `/app/.buzzamos`. The image reads committed content from `data/library/`, `data/host.json` and `data/gabriel/`. Use [Admin](http://localhost:3000/admin) on your local PC to edit these files, then commit and push them. The Docker build omits the admin bundle and Creator ZIP. Production blocks the editor routes and editing APIs.

## PostgreSQL and Redis with Docker Compose

This deployment runs one game process, PostgreSQL 16 and Redis 7. Only the game service publishes a host port. The other services are on a private Compose network. Use a Docker engine with Linux containers. Build and initial image downloads require internet access.

1. In PowerShell, create a local configuration file once. This command preserves an existing `.env`. If one already exists, add any missing variables from [the example](../.env.example). Keep `POSTGRES_PASSWORD` private and use letters and digits so the value is safe inside a URL.

   ~~~powershell
   if (!(Test-Path -LiteralPath .env)) {
     $password = [guid]::NewGuid().ToString("N")
     (Get-Content -Raw .env.example).Replace("POSTGRES_PASSWORD=", "POSTGRES_PASSWORD=$password") |
       Set-Content -Encoding ascii .env
   }
   ~~~

2. Set `PUBLIC_URL` to the laptop's actual LAN URL in `.env`, or leave it empty and open the display **using the LAN address**. A container cannot infer the host's Wi-Fi address from localhost. For example, with `PORT=3000` and laptop address `192.168.1.25`, use `http://192.168.1.25:3000` on both laptop and TV.
3. Validate the configuration, build, and check startup.

   ~~~powershell
   docker compose config --quiet
   docker compose up --build -d
   docker compose ps
   docker compose logs --tail 60 game
   Invoke-RestMethod http://localhost:3000/health
   ~~~

4. Open the LAN URL on the TV. If phones cannot connect, check that the host allows inbound connections to the published port on the private network, and that guest Wi-Fi does not isolate devices. For a hosted HTTPS deployment, forward WebSocket upgrades and keep the game and Socket.IO on the same origin. Use `BUZZ_RECOVERY=token` where guests cannot trust one another.
5. Use `docker compose stop` between sessions and `docker compose start` to return. The named volume `game_data` stores PostgreSQL. Retain the same password and Compose project name. Deleting the volume deletes the stored games. Changes to `POSTGRES_PASSWORD` after the volume was initialized do not rotate an existing database password.

### Schema and questions

The Docker build installs locked dependencies, generates Prisma Client, validates questions and builds the display. On startup the game waits for both database health checks and runs `prisma migrate deploy`. The migration creates room checkpoints, archived match transcripts and a bilingual question table. For a manually managed PostgreSQL instance, set `DATABASE_URL` and optionally `REDIS_URL` in the shell, leave `BUZZ_DB` unset, then run the following.

~~~powershell
npm ci
npx prisma generate
npx prisma migrate deploy
npm run validate
npm run play
~~~

Both storage paths validate and upsert the versioned question file by ID on startup. Running the import again leaves game history intact. Change the JSON source and rerun validation before restarting. For Compose, rebuild the game image after changing the file. The active game pool is selected from the current file, so edits made only to database rows are not used in play. Avoid removing IDs during an unfinished game. Each recorded challenge includes its presented text and shuffled options.

### Checkpoints and recovery

- Every room has one ordered command queue. The game commits a room snapshot before broadcasting a change. The snapshot includes the current prompt, option order, phase, timer anchors, answer locks, players, used question IDs, score changes and eliminations. Completed games also have an immutable history record keyed by game ID.
- A phone refresh restores its original participant using the browser's saved credential. During an active game in convenience mode, a person who knows the code and name can take control of that contestant. This invalidates the previous credential. Controller recovery never grants host rights.
- Keep the original display browser and room URL. A display disconnect has a five-second grace period after the server detects it. If the screen stays disconnected, the server pauses the active match. When a server restarts, active games resume from the **last committed checkpoint**, initially paused. Reopen or refresh the display and phones, then select Resume. The interval after the last saved action may be replayed. A normal phone disconnect alone does not pause clocks.
- Clearing browser data or switching from localhost to a LAN URL loses access to credentials stored for the original origin. The host can see the latest 50 completed games within 90 days under the original credential. Replay retains the room's used-question set. Closing a room deletes its live checkpoint and retains completed game history.
- Rooms without connected devices expire after about 24 hours of inactivity. Startup also removes old checkpoints and history older than 90 days. The local database and the Compose deployment have separate histories.
- Use one server process per database. Redis mirrors live state and does not provide writer election or multiple-replica coordination in this release. The health endpoint confirms the HTTP process is responding. If a durable write fails, the server rejects the command and retries due timed transitions. Check database health and game logs before resuming play.

### PostgreSQL backup

Keep backups outside the project directory. With Compose running, these PowerShell commands create and copy out a timestamped custom-format dump without streaming binary data through PowerShell text redirection.

~~~powershell
$file = "buzzamos-$(Get-Date -Format yyyyMMdd-HHmmss).dump"
docker compose exec -T postgres pg_dump -U buzzamos -d buzzamos -Fc -f "/tmp/$file"
docker compose cp "postgres:/tmp/$file" (Join-Path $HOME $file)
~~~

Before a restore, stop the game process and verify the dump in a separate empty PostgreSQL database using `pg_restore`. Point the game at the recovered database only after checking schema and room history. Avoid overwriting a running database.


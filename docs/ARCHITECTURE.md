# Architecture

Guardian watches the streams on a Plex server and stops the ones that break your rules.

## One container, two processes

| Process | Code | Port | Role |
|---------|------|------|------|
| Web | `frontend/` (Next.js) | 3000, published | Serves the UI and forwards `/api/pg/*` to the API |
| API | `backend/` (NestJS) | 3001, internal | Rules, Plex calls, database |

`docker-entrypoint.sh` starts both and stops the container if either one exits.

The browser only talks to port 3000. `frontend/web-server/start.ts` adds the caller's address to `X-Forwarded-For` before Next.js forwards the request, so rate limits see the real client. `TRUST_PROXY_HOPS` is the number of reverse proxies in front of Guardian.

## The main loop

Everything Guardian enforces happens in one polling loop, every 10 seconds by default (`PLEXGUARD_REFRESH_INTERVAL`, minimum 5).

```
SchedulerService
  └─ PlexService.updateActiveSessions      asks Plex who is playing
       └─ SessionOrchestratorService
            1. DeviceTrackingService       create or update devices
            2. ActiveSessionService        write session history
            3. SessionTerminationService   stop streams that break a rule
```

A failure in one step is logged and the next step still runs. The order matters: history rows point to devices, so devices are written first.

### Which streams are stopped

`ConcurrentLimitService` runs first and stops the newest streams above a user's limit. `SessionPolicyService` then checks each remaining stream, in this order:

1. Plexamp is always allowed.
2. Temporary access with policy bypass allows the stream.
3. Network rules: LAN or WAN only, and the allowed address list.
4. Time rules.
5. Temporary access allows the stream.
6. A pending device is stopped if the user's default, or the app default, is to block.
7. A rejected device is stopped.

If a check throws an error, the stream is **allowed**. A Guardian fault should not cut off playback.

## Events and notifications

Device tracking and termination raise events: new device, location change and stream blocked. `backend/src/main.ts` connects them to `NotificationOrchestratorService`, which creates the in-app notification and sends email and Apprise messages according to the settings.

The UI receives live updates over Server-Sent Events at `/api/pg/live`. When that connection drops, it polls instead.

## Backend layout

| Folder in `backend/src` | Contents |
|-------------------------|----------|
| `modules/plex` | Plex client, media proxy, limits and policies |
| `modules/devices` | Devices, approval, temporary access |
| `modules/users` | User preferences and time rules |
| `modules/sessions` | Session history |
| `modules/auth` | Admin and Plex sign-in, sessions, password reset |
| `modules/config` | Settings, email, Apprise, export and import |
| `modules/notifications` | In-app notifications and dispatch |
| `modules/dashboard`, `modules/events`, `modules/health` | Dashboard data, live updates, health check |
| `modules/user-portal` | What a Plex user sees about their own devices |
| `services` | Scheduler and session orchestrator |
| `entities`, `migrations`, `database` | Database schema and startup |
| `scripts` | Recovery commands, see [TROUBLESHOOTING.md](TROUBLESHOOTING.md) |

Settings are stored in the database. `modules/config/settings.catalog.ts` lists every key and its default. [CONFIGURATION.md](CONFIGURATION.md) explains them.

## Frontend layout

| Folder in `frontend` | Contents |
|----------------------|----------|
| `app` | Pages: dashboard, settings, portal, login, setup, password reset |
| `components` | UI, grouped by feature |
| `hooks` | Data loading and actions (React Query) |
| `contexts` | Sign-in state |
| `lib` | API client and helpers |

`frontend/lib/ipUtils.ts` repeats the backend's address checks so the form can validate early. `ipUtils.parity.test.ts` keeps the two in step. The backend decides.

## Database

One SQLite file, `/app/data/plex-guard.db`, opened with `better-sqlite3`.

| Table | Holds |
|-------|-------|
| `user_devices` | One row per user and device, with its approval status |
| `user_preferences` | Per-user rules |
| `user_time_rules` | Blocked time windows |
| `session_history` | Every stream seen |
| `notifications` | In-app notifications |
| `app_settings` | Settings |
| `admin_users`, `sessions`, `password_reset_tokens` | Sign-in |

Migrations run at startup. Before applying a new one to an existing database, Guardian saves a copy of it next to the original.

Existing installs must keep working after an update, so every schema change needs a migration. Migrations use `queryRunner.query` with parameters, never entities or the query builder.

## Tests and releases

The commands to run before a change are in [AGENTS.md](../AGENTS.md). CI (`.github/workflows/ci.yml`) runs them, builds the image and smoke tests it. Publishing is described in [RELEASING.md](RELEASING.md).

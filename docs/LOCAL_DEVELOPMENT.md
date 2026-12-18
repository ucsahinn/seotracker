# Local Development

## Prerequisites

- Node.js 22.12+ (the Cloudflare runtime tooling requires Node.js 22 or newer)
- [Corepack](https://nodejs.org/api/corepack.html) (bundled through Node.js 24; install it separately on Node.js 25+)

## Local Development Workflow

```sh
# Activates the exact pnpm version declared in package.json.
corepack enable
pnpm install --frozen-lockfile

# Run once per fresh local DB
pnpm run db:migrate:local
```

Verify that `pnpm --version` reports the version declared by the
`packageManager` field in `package.json`. An older global pnpm may reject
the repository's lockfile as incompatible.

Create `.env.local`:

```sh
echo AUTH_MODE=local_noauth > .env.local
```

`AUTH_MODE=local_noauth` is **required**, not optional. Unset, `getAuthMode`
falls back to `cloudflare_access` on purpose, and with no `TEAM_DOMAIN` /
`POLICY_AUD` every request then fails with a configuration error. Docker does
not hit this because `compose.yaml` sets the variable itself.

Two more, both genuinely optional:

- `PAGESPEED_API_KEY` for the speed phase of an audit. Everything else works
  without it. See [`PAGESPEED_API_KEY.md`](./PAGESPEED_API_KEY.md).
- `PORT` if 3001 is taken.

There is no `.env.example`: the upstream one described DataForSEO, hosted
auth and Postgres, none of which exist here, and telling people not to copy a
file is not as good as not shipping it. [`ENVIRONMENT.md`](./ENVIRONMENT.md)
is the full list.

The Google OAuth client is not an environment variable: enter it in the app
under **Ayarlar → Google bağlantısı**. See
[`SELF_HOSTING_GOOGLE_SEARCH_CONSOLE.md`](./SELF_HOSTING_GOOGLE_SEARCH_CONSOLE.md).

Run locally:

```sh
# Option 1
pnpm run dev

# Option 2 (Recommended)
# This log file makes it easier for your coding agent to debug.
mkdir .logs
touch .logs/dev-server.log

# This command uses portless, which is great for worktrees. It also pipes logs to that fixed file, which is helpful for agent debugging output.
pnpm dev:agents
```

`pnpm dev:agents` runs through [portless](https://github.com/vercel-labs/portless) at `http://seotracker.localhost:1355` by default.

When using a git worktree, [portless](https://github.com/vercel-labs/portless) prefixes the branch name, for example `http://feature-name.seotracker.localhost:1355`.

## Running the checks

Run `pnpm run ci:check` and `pnpm test` from the repository root. The site
updater tests run the embedded preflight with Python 3 (`python` on Windows,
`python3` elsewhere) and the rollback logic with Bash. Both must be on PATH.

If PowerShell reports `spawnSync bash ENOENT` and Git for Windows is installed
in its default location, add its Bash directory for the current session and
rerun the affected tests.

```powershell
$env:Path += ";$env:ProgramFiles\Git\bin"
pnpm.cmd exec vitest run scripts/site-updater.test.ts
```

## BadSEO

The audit test site (`badseo/`) is a separate pnpm project with its own
lockfile. The root install does not install its dependencies:

```sh
pnpm --dir badseo install --frozen-lockfile
pnpm --dir badseo run dev
# Validate BadSEO changes
pnpm --dir badseo run build
```

Run its audit harness from another terminal while the dev server is running,
pointing at whatever port Vite reported:

```sh
pnpm --dir badseo run audit http://127.0.0.1:8787
```

The harness crawls every fixture and asserts the exact set of issues each page
is engineered to produce, so it is the end-to-end check for anything that
touches the crawler, the page analyzer or the issue registry. Expect it to
take a few minutes: two fixtures answer 429 on purpose, and the crawler backs
off globally when they do.

Use the root formatter for BadSEO:

```sh
# From the repository root
pnpm exec prettier --write "badseo/**/*.{ts,tsx,json,jsonc,md}"
```

See [BadSEO's README](../badseo/README.md) for fixture and audit instructions.

## Database Commands

Generate migration:

```sh
pnpm run db:generate
```

> **Read the output before keeping it.** Migrations `0048` and up are
> hand-written and have no drizzle snapshot, so drizzle's newest snapshot is
> `0047`. `db:generate` diffs the schema against `0047`, not against the
> database, and will happily re-emit eight migrations' worth of changes that
> are already applied. Keep only the statements for the change you just made.

Migrate local DB:

```sh
pnpm run db:migrate:local
```

## Database backend

D1 (SQLite) is the only backend. The Postgres option was removed with the
rest of the multi-tenant surface, so there is no second dialect to keep in
sync.

## Auth Modes

There are two, and only two (`src/lib/auth-mode.ts`):

- `AUTH_MODE=local_noauth`: trusted local mode, no auth check, injects
  `admin@localhost`. This is what Docker uses and what local development
  needs.
- `AUTH_MODE=cloudflare_access` (the fail-closed default when unset):
  validates Cloudflare Access JWTs (`cf-access-jwt-assertion`) using
  `TEAM_DOMAIN` + `POLICY_AUD`. It exists for operators who put the container
  behind Cloudflare Access; without both variables it refuses every request
  rather than letting anyone in.

A set-but-unrecognized value logs an error and falls back to
`cloudflare_access`. `AUTH_MODE=hosted` used to exist upstream and does not
here.

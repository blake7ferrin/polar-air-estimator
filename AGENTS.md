# AGENTS.md

## Cursor Cloud specific instructions

### Overview
Polar Air Estimator is a full-stack TypeScript HVAC estimate builder (React + Express + tRPC + MySQL). Single `package.json`, not a monorepo. Uses pnpm 10.4.1 as package manager.

### Services

| Service | Command | Notes |
|---------|---------|-------|
| Dev server (frontend + backend) | `DATABASE_URL="mysql://polar:polar123@localhost:3306/polar_air" JWT_SECRET="dev-secret-key-for-local-testing" VITE_APP_ID="polar-air-estimator" pnpm dev` | Starts Express + Vite on port 3000 |
| MySQL | `sudo mysqld --user=mysql &` | Must be running before dev server; verify with `sudo mysqladmin ping` |

### Starting MySQL

MySQL needs to be started manually in the Cloud VM:
```bash
sudo mkdir -p /var/run/mysqld && sudo chown mysql:mysql /var/run/mysqld
sudo mysqld --user=mysql &
sleep 3
sudo chmod 755 /var/run/mysqld
```

The database `polar_air` and user `polar`/`polar123` are already created. If the database doesn't exist yet:
```bash
sudo mysql -e "CREATE DATABASE IF NOT EXISTS polar_air; CREATE USER IF NOT EXISTS 'polar'@'localhost' IDENTIFIED BY 'polar123'; GRANT ALL PRIVILEGES ON polar_air.* TO 'polar'@'localhost'; FLUSH PRIVILEGES;"
```

Run migrations with:
```bash
DATABASE_URL="mysql://polar:polar123@localhost:3306/polar_air" pnpm db:push
```

### Key commands

See `package.json` scripts:
- **Type check**: `pnpm check`
- **Tests**: `pnpm test` (Vitest, server-side only — 320+ tests)
- **Lint/format**: `pnpm format` (Prettier)
- **Build**: `pnpm build` (Vite frontend + esbuild backend)

### Gotchas

- The `openai-key.test.ts` test always fails without `OPENAI_API_KEY` set — this is expected and can be ignored.
- The blueprint pipeline tests require the Python `fpdf` package (`pip3 install fpdf`).
- The LLM chat feature works with either `OPENAI_API_KEY` (uses GPT-4o) or `BUILT_IN_FORGE_API_KEY`+`BUILT_IN_FORGE_API_URL` (uses Gemini 2.5 Flash via Forge proxy). Forge is preferred when both are set. File uploads/storage still require Forge credentials.
- Vision LLM calls (photo analysis) prefer `OPENAI_API_KEY` and fall back to Forge.
- `pnpm install` shows a warning about ignored build scripts for `@tailwindcss/oxide` and `esbuild`. The `onlyBuiltDependencies` field in `package.json` handles this — only `sharp` needs native builds.
- The app gracefully degrades without a database — `getDb()` returns null, and many operations just skip DB writes.
- `poppler-utils` (system package) is needed for the Blueprint Analyzer PDF-to-image pipeline.

### Railway deployment

A `railway.json` is included. To deploy:
1. Create a Railway project and add a **MySQL** plugin (provides `DATABASE_URL` automatically).
2. Link this repo — Railway auto-detects the config.
3. Set these environment variables in the Railway service:
   - `OPENAI_API_KEY` (required for AI chat)
   - `JWT_SECRET` (any random string for cookie signing)
   - `DATABASE_URL` (auto-set by MySQL plugin)
4. Railway runs `pnpm build` then `pnpm start` on port 3000.

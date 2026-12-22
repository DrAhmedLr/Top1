# TOP1.Fit

TOP1.Fit is a clean-room fitness benchmark, adaptive training coach, and private workout logger built around one loop: **Test → Train → Retest → Advance**. Check a single benchmark in under 60 seconds, run your Day-1 session as a guest, log confirmed sets with inline previous-session history, and track comparable retests over time.

## Architecture

| Stack | Surface | API | Database | Auth | Email |
| --- | --- | --- | --- | --- | --- |
| **Main App (Unified 3-Tab)** | Expo SPA (`apps/mobile/app`) served at `/` (`Today` · `Train` · `Progress` + `ProfileSettings`) & native iOS/Android | tRPC (`/api/trpc`) | libSQL / Turso (`TOP1_MOBILE_DATABASE_URL`) | Custom scrypt + JWT sessions | Resend (`RESEND_API_KEY`) |
| **Retired / Historical** | `/classic` (200 OK sunset page), legacy `/admin` Supabase tabs, historical `/share/<username>` | Next.js REST routes | Supabase Postgres | Supabase Auth | Supabase |

- Privacy defaults: workouts, training notes, and anonymous funnel analytics are **off / private by default**. Social feeds, private duels, and shareable cards are inactive in the current UI.
- Clean-room assets: zero third-party extracted assets or mascots; see [docs/ASSET_CREDITS.md](docs/ASSET_CREDITS.md) and [docs/MEDIA_PROVENANCE_AUDIT.md](docs/MEDIA_PROVENANCE_AUDIT.md).
- Scientific honesty: the benchmark lab focuses on **13 competitive challenge metrics + 3 published adult cohort references** (`vo2_max`, `grip_strength`, `cmj`). Adult cohort norms are never applied to ages `<18`.

## Quick Start

```bash
# Install root (Next.js) and mobile workspace dependencies
pnpm install --frozen-lockfile
npm --prefix apps/mobile ci

# Run checks
npm run check:fast        # Root typecheck + 416 root unit tests
npm run test:mobile       # Mobile typecheck + engine/shared/server tests
npm run test:backup       # Encrypted Postgres backup/restore test
npm run test:libsql-backup # Encrypted libSQL backup/restore test
npm run test:database     # Isolated Postgres (PGlite) database verification

# Sync Expo web export into public/ (updates public/app-manifest.json + sourceHash)
npm run sync:app

# Full release gate
npm run check:release
```

## Repository Structure

```text
app/                  Next.js App Router pages, API routes & /api/app-shell
apps/mobile/
  app/                Unified Expo client (served at / and native iOS/Android)
  packages/           Shared schemas/constants (@apexlift/shared) & @top1/engine
  server/             tRPC API routers, libSQL schema & services
components/           Legacy /classic & Next.js server/UI components
docs/                 Operations runbook, asset credits & provenance audit
lib/                  Shared backend/web helpers & root unit tests
public/               Synced Expo web static bundle & .well-known metadata
scripts/              sync:app, release gate, encrypted backup & DB verification
supabase/             Legacy Postgres migrations, functions & SQL tests
```

## Key Documentation

- [docs/OPERATIONS.md](docs/OPERATIONS.md) — Environment variables, backup/restore, cron setup, and release checklist.
- [docs/ASSET_CREDITS.md](docs/ASSET_CREDITS.md) — Shipped open-licensed and original client asset credits.
- [docs/MEDIA_PROVENANCE_AUDIT.md](docs/MEDIA_PROVENANCE_AUDIT.md) — Asset licensing audit and store-submission notes.

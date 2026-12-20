# TOP1.Fit

TOP1.Fit is a clean-room fitness benchmark, adaptive training coach, and private workout logger built around one loop: **Test → Train → Retest → Advance**. Check a single benchmark in under 60 seconds, run your Day-1 session as a guest, log confirmed sets with inline previous-session history, and track comparable retests over time.

## Architecture

| Stack | Surface | API | Database | Auth | Email |
| --- | --- | --- | --- | --- | --- |
| **Main App (Unified 3-Tab)** | Expo SPA (`apps/mobile/app`) served at `/` (`Today` · `Train` · `Progress` + `ProfileSettings`) & native iOS/Android | tRPC (`/api/trpc`) | libSQL / Turso (`TOP1_MOBILE_DATABASE_URL`) | Custom scrypt + JWT sessions | Resend (`RESEND_API_KEY`) |
| **Retired / Historical** | `/classic` (200 OK sunset page), legacy `/admin` Supabase tabs, historical `/share/<username>` | Next.js REST routes | Supabase Postgres | Supabase Auth | Supabase |

- Live auto-synced private friend duels live at `/duel/[code]` and hand off directly to `/start/check?duel=CODE` (auto-joining on signup when the confirmed baseline matches).
- Authoritative revocable athlete cards live at `/share/card/[token]`.
- Privacy defaults: workouts, training notes, leaderboard visibility, shareable cards, and anonymous funnel analytics are **off / private by default**.
- Clean-room assets: zero third-party extracted assets or mascots; see [assets/CREDITS.md](assets/CREDITS.md) and [docs/MEDIA_PROVENANCE_AUDIT.md](docs/MEDIA_PROVENANCE_AUDIT.md).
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

## Key Documentation

- [docs/OPERATIONS.md](docs/OPERATIONS.md) — Environment variables, backup/restore, cron setup, and release checklist.
- [docs/MEDIA_PROVENANCE_AUDIT.md](docs/MEDIA_PROVENANCE_AUDIT.md) — Asset licensing audit and store-submission blockers.

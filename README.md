# TOP1.Fit

TOP1.Fit is a clean-room fitness benchmark, adaptive training coach, and private workout logger built around one loop: **Test → Train → Retest → Advance**. Check a single benchmark in under 60 seconds, run your Day-1 session as a guest, log confirmed sets with inline previous-session history, and track comparable retests over time.

## Architecture

| Surface | API | Database | Auth | Email |
| --- | --- | --- | --- | --- |
| Unified Expo SPA (`apps/mobile/app`) served at `/` (`Today` · `Train` · `Progress` + `ProfileSettings`) & native iOS/Android | tRPC (`/api/trpc`) | libSQL / Turso (`TOP1_MOBILE_DATABASE_URL`) | Custom scrypt + JWT + `HttpOnly` refresh cookie | Resend (`RESEND_API_KEY`) |
| Operator Admin (`/admin`) & Weekly Cron (`/api/cron/self-optimize`) | Next.js App Router API routes | libSQL / Turso (shared) | `top1_admin_session` cookie (`role === 'operator'` or `TOP1_OPERATOR_EMAILS`) | — |

- Privacy defaults: workouts, training notes, and anonymous funnel analytics are **off / private by default**.
- Clean-room assets: zero third-party extracted assets or mascots; see [docs/ASSET_CREDITS.md](docs/ASSET_CREDITS.md).
- Scientific honesty: the benchmark lab focuses on **13 competitive challenge metrics + 3 published adult cohort references** (`vo2_max`, `grip_strength`, `cmj`). Adult cohort norms are never applied to ages `<18`.

## Quick Start

```bash
npm install

# Run checks
npm run check:fast         # Root typecheck + root unit tests
npm run test:mobile        # Mobile workspaces typecheck + Vitest suites
npm run test:libsql-backup # Encrypted libSQL backup/restore test

# Sync Expo web export into public/ (updates public/app-manifest.json + sourceHash + sw.js)
npm run sync:app

# Full release gate (includes build)
npm run check:release
```

## Repository Structure

```text
app/                  Next.js App Router shell, /api/app-shell, /api/trpc, /admin, /api/cron, /api/og
apps/mobile/
  app/                Unified Expo client (served at / and native iOS/Android)
  packages/           Shared schemas/constants & @top1/engine
  server/             tRPC API routers, libSQL schema & services
components/           Shared static-page components (LocaleProvider, LanguageToggle)
docs/                 Operations runbook & clean-room asset credits
lib/                  Core engine modules, operator auth, DB client & unit tests
public/               Static icons, offline.html, manifest & generated web bundle
scripts/              sync:app, release gate, live smoke test & encrypted libSQL backup
```

## Key Documentation

- [docs/OPERATIONS.md](docs/OPERATIONS.md) — Environment variables, backup/restore, cron setup, and release checklist.
- [docs/ASSET_CREDITS.md](docs/ASSET_CREDITS.md) — Shipped open-licensed and original client asset credits.

# TOP1.Fit Operations Runbook

## Environment Variables

### Stack A (Main Expo App + tRPC + libSQL)
| Variable | Required | Purpose |
| --- | --- | --- |
| `TOP1_MOBILE_DATABASE_URL` | Yes | libSQL / Turso URL (`file:/path/to.db` or `libsql://...`). Fallbacks: `TURSO_DATABASE_URL`, `LIFTOFF_DATABASE_URL`, `DATABASE_URL`. |
| `TOP1_JWT_SECRET` | Yes | At least 32 random chars for signing session tokens. |
| `RESEND_API_KEY` | Prod | Password reset & account email delivery. Check `emailConfigured` via `/api/trpc/health.healthCheck`. |
| `EXPO_PUBLIC_API_URL` | Native | Set to `https://top1.fit` in `apps/mobile/app/eas.json` for preview/production builds. |

### Stack B (Legacy `/classic` & Cron)
| Variable | Required | Purpose |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Legacy | Supabase client for `/classic` and `/admin` operator gate. |
| `SUPABASE_SERVICE_ROLE_KEY` | Cron | Enables `/api/cron/self-optimize` prospective Brier evaluation. When absent, the route logs `status: 'unconfigured'` into libSQL `cron_job_runs` and returns `{ ok: false, configured: false, status: 'unconfigured' }`. |
| `CRON_SECRET` | Cron | Bearer token verified with timing-safe equality on `/api/cron/self-optimize`. |

## Encrypted Backups & Isolated Restore

### libSQL (Stack A)
Store your 32-byte key **outside** the repository with `0600` permissions:
```bash
export TOP1_BACKUP_KEY_FILE=/secure/path/top1-backup.key
node scripts/libsql-backup.mjs backup /path/to/top1.db /secure/backups/top1-$(date +%F).top1bak
node scripts/libsql-backup.mjs verify /secure/backups/top1-$(date +%F).top1bak
node scripts/libsql-backup.mjs restore /secure/backups/top1-$(date +%F).top1bak /tmp/restore-check.db
```

### Postgres / Supabase (Stack B)
Verified via `npm run test:backup` and `scripts/encrypted-backup.mjs`.

## Health & Admin Observability

- **API Health**: `GET /api/trpc/health.healthCheck` returns `{ status, app: 'TOP1% API', dbOk, schemaVersion, emailConfigured, timestamp }`.
- **Expo Funnel & Cron Health**: `GET /api/admin/expo-funnel?days=30` (operator-gated via `getOperator()`) and the **Expo funnel & cron** tab in `/admin`. Strictly reads from libSQL `app_funnel_events` (consenting anonymous sessions only) and `cron_job_runs`.

## Release Checklist

1. Replace placeholders in `public/.well-known/apple-app-site-association` (`TEAM_ID_PLACEHOLDER.fit.top1.app`) and `public/.well-known/assetlinks.json` (`SHA256_CERT_FINGERPRINT_PLACEHOLDER`).
2. Complete asset replacement / licensing in [MEDIA_PROVENANCE_AUDIT.md](MEDIA_PROVENANCE_AUDIT.md).
3. Run `npm run sync:app` whenever `apps/mobile/app/src`, `packages/shared/src`, or `packages/top1-engine/src` changes.
4. Run `npm run check:release` (verifies `sourceHash`, `.well-known` JSON, root tests, backup tests, libSQL backup test, PGlite DB test, mobile typecheck+tests, root typecheck, and `next build`).
5. Smoke test live endpoints (`/`, `/start/check`, `/start/setup`, `/start/account`, `/login`, `/new-password`, `/privacy`, `/.well-known/*`, `/api/trpc/health.healthCheck`) and verify matching CSP nonces.

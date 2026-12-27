# TOP1.Fit Operations Runbook

## Environment Variables

| Variable | Required | Purpose |
| --- | --- | --- |
| `TOP1_MOBILE_DATABASE_URL` | Yes | libSQL / Turso URL (`file:/path/to.db` or `libsql://...`). Fallbacks: `TURSO_DATABASE_URL`, `DATABASE_URL`. |
| `TOP1_MOBILE_DATABASE_AUTH_TOKEN` | Prod | Turso auth token when connecting over `libsql://`. |
| `TOP1_JWT_SECRET` | Yes | At least 16+ (recommended 32+) random chars for signing session tokens and funnel withdrawal receipts. |
| `TOP1_OPERATOR_EMAILS` | Optional | Comma-separated emails granted `/admin` access alongside `users.role === 'operator'`. |
| `CRON_SECRET` | Cron | Bearer token verified with timing-safe equality on `/api/cron/self-optimize`. |
| `RESEND_API_KEY` | Prod | Password reset & account email delivery. Check `emailConfigured` via `/api/trpc/health.healthCheck`. |
| `EXPO_PUBLIC_API_URL` | Native | Set to `https://top1.fit` in `apps/mobile/app/eas.json` for preview/production builds. |
| `APPLE_APP_TEAM_ID` | Optional | Enables `/.well-known/apple-app-site-association` for iOS universal links. |
| `ANDROID_SHA256_CERT_FINGERPRINT` | Optional | Comma-separated SHA-256 cert fingerprints enabling `/.well-known/assetlinks.json`. |

## Encrypted Backups & Isolated Restore

Store your 32-byte key **outside** the repository with `0600` permissions:
```bash
node scripts/libsql-backup.mjs init-key /secure/path/top1-backup.key
export TOP1_BACKUP_KEY_FILE=/secure/path/top1-backup.key
node scripts/libsql-backup.mjs backup /path/to/top1.db /secure/backups/top1-$(date +%F).top1bak
node scripts/libsql-backup.mjs verify /secure/backups/top1-$(date +%F).top1bak
node scripts/libsql-backup.mjs restore /secure/backups/top1-$(date +%F).top1bak /tmp/restore-check.db
```

## Health & Admin Observability

- **API Health**: `GET /api/trpc/health.healthCheck` returns `{ status, app: 'TOP1% API', dbOk, schemaVersion, emailConfigured, timestamp }`.
- **Expo Funnel & Cron Health**: `GET /api/admin/expo-funnel?days=30` (operator-gated via `/admin/login` libSQL session) and the **Expo funnel & cron** tab in `/admin`. Reads strictly from libSQL `app_funnel_events` (consenting anonymous sessions only) and `cron_job_runs`.
- **Self-Optimization Cron**: `GET /api/cron/self-optimize` (Bearer `CRON_SECRET`) reads matured rows from libSQL `prospective_goal_forecasts`, executes Brier evaluation, and logs to `cron_job_runs`.

## Release Checklist

1. Configure `APPLE_APP_TEAM_ID` and `ANDROID_SHA256_CERT_FINGERPRINT` in production environment variables (for `/.well-known/*` route handlers).
2. Run `npm run db:seed` against the target libSQL/Turso database during deploy (seeding is skipped on Vercel cold starts for remote DBs).
3. Complete asset review in [ASSET_CREDITS.md](ASSET_CREDITS.md).
4. Run `npm run check:release` (verifies root tests, libSQL backup test, mobile typecheck+tests, root typecheck, `build` including `sync:app`, and manifest/hash integrity).
5. Smoke test live endpoints with `node scripts/smoke-live.mjs`.

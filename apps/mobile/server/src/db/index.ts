import { createClient, type Client } from '@libsql/client';
import { drizzle, type LibSQLDatabase } from 'drizzle-orm/libsql';
import fs from 'node:fs';
import path from 'node:path';
import * as schema from './schema.js';

export type AppDatabase = LibSQLDatabase<typeof schema>;

const DDL_STATEMENTS = [
  `PRAGMA foreign_keys = ON;`,
  `CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'user',
    username TEXT NOT NULL UNIQUE,
    display_name TEXT NOT NULL,
    bio TEXT NOT NULL DEFAULT '',
    avatar_url TEXT NOT NULL DEFAULT '',
    avatar_config_json TEXT NOT NULL DEFAULT '{}',
    ranking_sex TEXT NOT NULL DEFAULT 'Male',
    age INTEGER NOT NULL DEFAULT 24,
    height_cm REAL NOT NULL DEFAULT 178,
    bodyweight_kg REAL NOT NULL DEFAULT 78,
    unit_weight TEXT NOT NULL DEFAULT 'lbs',
    unit_measure TEXT NOT NULL DEFAULT 'in',
    theme_id TEXT NOT NULL DEFAULT 'theme_dark',
    language TEXT NOT NULL DEFAULT 'en',
    fitness_goal TEXT NOT NULL DEFAULT 'build_muscle',
    experience_level TEXT NOT NULL DEFAULT 'intermediate',
    experience_points INTEGER NOT NULL DEFAULT 0,
    credits INTEGER NOT NULL DEFAULT 250,
    streaks INTEGER NOT NULL DEFAULT 0,
    longest_streak INTEGER NOT NULL DEFAULT 0,
    streaks_grace_hours INTEGER NOT NULL DEFAULT 48,
    weekly_workout_goal INTEGER NOT NULL DEFAULT 4,
    last_workout_at TEXT,
    peak_average_rank TEXT NOT NULL DEFAULT 'Unranked',
    peak_average_rating INTEGER NOT NULL DEFAULT 0,
    overall_top_percent REAL,
    overall_tier_label TEXT NOT NULL DEFAULT 'Unranked',
    scientific_model_score REAL,
    time_zone TEXT NOT NULL DEFAULT 'UTC',
    is_public_leaderboard INTEGER NOT NULL DEFAULT 0,
    public_profile_enabled INTEGER NOT NULL DEFAULT 0,
    public_profile_token TEXT,
    public_profile_fields_json TEXT NOT NULL DEFAULT '{"showStanding":true,"showCoverage":true,"showStreak":false}',
    onboarding_variant TEXT NOT NULL DEFAULT 'challenge_first_v1',
    focus_muscles_json TEXT NOT NULL DEFAULT '[]',
    analytics_consent INTEGER NOT NULL DEFAULT 0,
    total_workouts INTEGER NOT NULL DEFAULT 0,
    total_volume_kg REAL NOT NULL DEFAULT 0,
    equipped_title_id TEXT NOT NULL DEFAULT '',
    equipped_border_id TEXT NOT NULL DEFAULT '',
    equipped_banner_id TEXT NOT NULL DEFAULT '',
    equipped_medal_ids_json TEXT NOT NULL DEFAULT '["","",""]',
    referral_code TEXT NOT NULL UNIQUE,
    is_pro_demo INTEGER NOT NULL DEFAULT 0,
    onboarding_completed INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );`,
  `CREATE TABLE IF NOT EXISTS sessions (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    refresh_token_hash TEXT NOT NULL UNIQUE,
    device_label TEXT NOT NULL DEFAULT 'mobile',
    push_token TEXT,
    expires_at TEXT NOT NULL,
    revoked_at TEXT,
    created_at TEXT NOT NULL
  );`,
  `CREATE TABLE IF NOT EXISTS password_reset_tokens (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token TEXT NOT NULL UNIQUE,
    expires_at TEXT NOT NULL,
    used_at TEXT,
    created_at TEXT NOT NULL
  );`,
  `CREATE TABLE IF NOT EXISTS exercises (
    id TEXT PRIMARY KEY,
    author_id TEXT REFERENCES users(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    equipment TEXT NOT NULL,
    input_type TEXT NOT NULL DEFAULT 'weight_reps',
    primary_muscles_json TEXT NOT NULL,
    secondary_muscles_json TEXT NOT NULL DEFAULT '[]',
    instructions TEXT NOT NULL DEFAULT '',
    male_base_factor REAL NOT NULL DEFAULT 4.0,
    female_base_factor REAL NOT NULL DEFAULT 2.8,
    includes_bodyweight INTEGER NOT NULL DEFAULT 0,
    is_rankable INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL
  );`,
  `CREATE TABLE IF NOT EXISTS workout_folders (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    sort_order INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
  );`,
  `CREATE TABLE IF NOT EXISTS presets (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    folder_id TEXT REFERENCES workout_folders(id) ON DELETE SET NULL,
    name TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    is_public INTEGER NOT NULL DEFAULT 0,
    downloads_count INTEGER NOT NULL DEFAULT 0,
    sort_order INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );`,
  `CREATE TABLE IF NOT EXISTS preset_exercises (
    id TEXT PRIMARY KEY,
    preset_id TEXT NOT NULL REFERENCES presets(id) ON DELETE CASCADE,
    exercise_id TEXT NOT NULL REFERENCES exercises(id) ON DELETE CASCADE,
    sort_order INTEGER NOT NULL DEFAULT 0,
    superset_group TEXT,
    rest_seconds INTEGER NOT NULL DEFAULT 90,
    notes TEXT NOT NULL DEFAULT '',
    target_sets_json TEXT NOT NULL DEFAULT '[]'
  );`,
  `CREATE TABLE IF NOT EXISTS workout_posts (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    preset_id TEXT REFERENCES presets(id) ON DELETE SET NULL,
    title TEXT NOT NULL,
    caption TEXT NOT NULL DEFAULT '',
    notes TEXT NOT NULL DEFAULT '',
    duration_seconds INTEGER NOT NULL DEFAULT 0,
    total_volume_kg REAL NOT NULL DEFAULT 0,
    total_sets INTEGER NOT NULL DEFAULT 0,
    visibility TEXT NOT NULL DEFAULT 'private',
    client_session_id TEXT,
    cached_result_json TEXT,
    media_urls_json TEXT NOT NULL DEFAULT '[]',
    muscle_heatmap_json TEXT NOT NULL DEFAULT '{}',
    xp_earned INTEGER NOT NULL DEFAULT 100,
    started_at TEXT NOT NULL,
    completed_at TEXT NOT NULL,
    created_at TEXT NOT NULL
  );`,
  `CREATE TABLE IF NOT EXISTS workout_exercise_logs (
    id TEXT PRIMARY KEY,
    post_id TEXT NOT NULL REFERENCES workout_posts(id) ON DELETE CASCADE,
    exercise_id TEXT NOT NULL REFERENCES exercises(id) ON DELETE CASCADE,
    sort_order INTEGER NOT NULL DEFAULT 0,
    superset_group TEXT,
    notes TEXT NOT NULL DEFAULT '',
    best_e1rm_kg REAL NOT NULL DEFAULT 0,
    best_rating INTEGER NOT NULL DEFAULT 0,
    best_rank_tier TEXT NOT NULL DEFAULT 'Unranked',
    best_rank_division INTEGER NOT NULL DEFAULT 0
  );`,
  `CREATE TABLE IF NOT EXISTS workout_sets (
    id TEXT PRIMARY KEY,
    exercise_log_id TEXT NOT NULL REFERENCES workout_exercise_logs(id) ON DELETE CASCADE,
    set_index INTEGER NOT NULL,
    set_type TEXT NOT NULL DEFAULT 'normal',
    weight_kg REAL NOT NULL DEFAULT 0,
    reps INTEGER NOT NULL DEFAULT 0,
    duration_seconds INTEGER,
    distance_meters REAL,
    rpe REAL,
    rir INTEGER,
    is_completed INTEGER NOT NULL DEFAULT 1,
    is_pr INTEGER NOT NULL DEFAULT 0
  );`,
  `CREATE TABLE IF NOT EXISTS exercise_ranks (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    exercise_id TEXT NOT NULL REFERENCES exercises(id) ON DELETE CASCADE,
    peak_e1rm_kg REAL NOT NULL DEFAULT 0,
    peak_rating INTEGER NOT NULL DEFAULT 0,
    rank_tier TEXT NOT NULL DEFAULT 'Unranked',
    rank_division INTEGER NOT NULL DEFAULT 0,
    post_id TEXT,
    achieved_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );`,
  `CREATE TABLE IF NOT EXISTS rank_history (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    exercise_id TEXT,
    rating INTEGER NOT NULL,
    rank_tier TEXT NOT NULL,
    rank_division INTEGER NOT NULL,
    recorded_at TEXT NOT NULL
  );`,
  `CREATE TABLE IF NOT EXISTS body_measurements (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    metric_type TEXT NOT NULL,
    value REAL NOT NULL,
    unit TEXT NOT NULL,
    recorded_at TEXT NOT NULL
  );`,
  `CREATE TABLE IF NOT EXISTS workout_plans (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    goal TEXT NOT NULL DEFAULT 'build_muscle',
    days_per_week INTEGER NOT NULL DEFAULT 4,
    duration_weeks INTEGER NOT NULL DEFAULT 8,
    current_week INTEGER NOT NULL DEFAULT 1,
    is_active INTEGER NOT NULL DEFAULT 0,
    split_json TEXT NOT NULL DEFAULT '[]',
    created_at TEXT NOT NULL
  );`,
  `CREATE TABLE IF NOT EXISTS workout_environments (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    equipment_json TEXT NOT NULL DEFAULT '[]',
    default_duration_min INTEGER NOT NULL DEFAULT 45,
    complexity TEXT NOT NULL DEFAULT 'intermediate',
    is_default INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
  );`,
  `CREATE TABLE IF NOT EXISTS goals (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    goal_type TEXT NOT NULL,
    title TEXT NOT NULL,
    exercise_id TEXT,
    starting_value REAL NOT NULL DEFAULT 0,
    current_value REAL NOT NULL DEFAULT 0,
    target_value REAL NOT NULL,
    unit TEXT NOT NULL DEFAULT 'kg',
    target_date TEXT,
    completed_at TEXT,
    created_at TEXT NOT NULL
  );`,
  `CREATE TABLE IF NOT EXISTS metric_observations (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    metric_id TEXT NOT NULL,
    value REAL,
    unit TEXT NOT NULL DEFAULT '',
    measured_at TEXT,
    recorded_at TEXT NOT NULL,
    sequence INTEGER NOT NULL DEFAULT 1,
    method TEXT,
    exercise_mode TEXT,
    protocol_json TEXT,
    window_json TEXT,
    derivation_json TEXT,
    age_at_measurement INTEGER,
    body_weight_kg REAL,
    cleared INTEGER NOT NULL DEFAULT 0,
    post_id TEXT,
    local_date TEXT,
    entry_kind TEXT NOT NULL DEFAULT 'test',
    source TEXT NOT NULL DEFAULT 'manual'
  );`,
  `CREATE TABLE IF NOT EXISTS personal_workspaces (
    user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    workspace_json TEXT NOT NULL DEFAULT '{}',
    updated_at TEXT NOT NULL
  );`,
  `CREATE TABLE IF NOT EXISTS training_ledger_events (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    entity_id TEXT NOT NULL,
    sequence INTEGER NOT NULL DEFAULT 1,
    revision INTEGER NOT NULL DEFAULT 1,
    kind TEXT NOT NULL,
    source TEXT NOT NULL DEFAULT 'synced',
    deleted INTEGER NOT NULL DEFAULT 0,
    data_json TEXT NOT NULL,
    recorded_at TEXT NOT NULL
  );`,
  `CREATE TABLE IF NOT EXISTS coach_decisions (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    plan_id TEXT NOT NULL,
    target_day TEXT NOT NULL,
    action TEXT NOT NULL,
    reason_code TEXT NOT NULL,
    decision_json TEXT NOT NULL,
    accepted_at TEXT,
    undone_at TEXT,
    created_at TEXT NOT NULL
  );`,
  `CREATE TABLE IF NOT EXISTS schema_migrations (
    version TEXT PRIMARY KEY,
    applied_at TEXT NOT NULL
  );`,
  `CREATE TABLE IF NOT EXISTS app_funnel_events (
    id TEXT PRIMARY KEY,
    event_id TEXT NOT NULL UNIQUE,
    anon_id TEXT NOT NULL,
    variant TEXT NOT NULL DEFAULT 'challenge_first_v1',
    step TEXT NOT NULL,
    client_surface TEXT NOT NULL DEFAULT 'expo_web',
    is_returning INTEGER NOT NULL DEFAULT 0,
    local_date TEXT NOT NULL,
    created_at TEXT NOT NULL
  );`,
  `CREATE TABLE IF NOT EXISTS cron_job_runs (
    id TEXT PRIMARY KEY,
    job_name TEXT NOT NULL,
    status TEXT NOT NULL,
    details_json TEXT NOT NULL DEFAULT '{}',
    ran_at TEXT NOT NULL
  );`,
  `CREATE TABLE IF NOT EXISTS rate_limit_buckets (
    bucket_key TEXT PRIMARY KEY,
    count INTEGER NOT NULL DEFAULT 1,
    window_reset_at_ms INTEGER NOT NULL
  );`,
  `CREATE TABLE IF NOT EXISTS prospective_goal_forecasts (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    metric TEXT NOT NULL,
    model_version TEXT NOT NULL,
    issued_at TEXT NOT NULL,
    issued_probability REAL NOT NULL,
    baseline_probability REAL NOT NULL,
    reached INTEGER,
    created_at TEXT NOT NULL
  );`,
  `CREATE TABLE IF NOT EXISTS waitlist_entries (
    id TEXT PRIMARY KEY,
    event_slug TEXT NOT NULL DEFAULT 'casablanca-01',
    full_name TEXT NOT NULL,
    email TEXT NOT NULL,
    phone TEXT NOT NULL,
    city TEXT NOT NULL DEFAULT 'Casablanca',
    instagram TEXT NOT NULL DEFAULT '',
    discipline TEXT NOT NULL DEFAULT 'hybrid',
    experience_level TEXT NOT NULL DEFAULT 'intermediate',
    sex TEXT NOT NULL DEFAULT 'male',
    age INTEGER NOT NULL DEFAULT 24,
    bodyweight_kg REAL NOT NULL DEFAULT 75,
    benchmarks_json TEXT NOT NULL DEFAULT '{}',
    estimated_top_percent REAL,
    estimated_tier TEXT NOT NULL DEFAULT 'Unranked',
    filming_consent INTEGER NOT NULL DEFAULT 1,
    can_attend_sunday INTEGER NOT NULL DEFAULT 1,
    notes TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'pending',
    invite_token_hash TEXT UNIQUE,
    invite_expires_at TEXT,
    invite_used_at TEXT,
    invited_by_user_id TEXT,
    accepted_at TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );`,
];

const MIGRATION_002_COLUMNS = [
  `ALTER TABLE users ADD COLUMN overall_top_percent REAL;`,
  `ALTER TABLE users ADD COLUMN overall_tier_label TEXT NOT NULL DEFAULT 'Unranked';`,
  `ALTER TABLE users ADD COLUMN scientific_model_score REAL;`,
  `ALTER TABLE users ADD COLUMN time_zone TEXT NOT NULL DEFAULT 'UTC';`,
  `ALTER TABLE users ADD COLUMN is_public_leaderboard INTEGER NOT NULL DEFAULT 0;`,
  `ALTER TABLE users ADD COLUMN public_profile_enabled INTEGER NOT NULL DEFAULT 0;`,
  `ALTER TABLE users ADD COLUMN public_profile_token TEXT;`,
  `ALTER TABLE users ADD COLUMN public_profile_fields_json TEXT NOT NULL DEFAULT '{"showStanding":true,"showCoverage":true,"showStreak":false}';`,
  `ALTER TABLE users ADD COLUMN onboarding_variant TEXT NOT NULL DEFAULT 'challenge_first_v1';`,
  `ALTER TABLE users ADD COLUMN focus_muscles_json TEXT NOT NULL DEFAULT '[]';`,
  `ALTER TABLE users ADD COLUMN analytics_consent INTEGER NOT NULL DEFAULT 0;`,
  `ALTER TABLE workout_posts ADD COLUMN client_session_id TEXT;`,
  `ALTER TABLE workout_posts ADD COLUMN cached_result_json TEXT;`,
  `ALTER TABLE metric_observations ADD COLUMN post_id TEXT;`,
  `ALTER TABLE metric_observations ADD COLUMN local_date TEXT;`,
  `ALTER TABLE metric_observations ADD COLUMN entry_kind TEXT NOT NULL DEFAULT 'test';`,
];

const MIGRATION_003_INDEXES = [
  `CREATE INDEX IF NOT EXISTS idx_workout_posts_user_completed ON workout_posts(user_id, completed_at DESC, id DESC);`,
  `CREATE INDEX IF NOT EXISTS idx_workout_posts_vis_completed ON workout_posts(visibility, completed_at DESC);`,
  `CREATE UNIQUE INDEX IF NOT EXISTS idx_workout_posts_client_session ON workout_posts(user_id, client_session_id) WHERE client_session_id IS NOT NULL;`,
  `CREATE INDEX IF NOT EXISTS idx_workout_exercise_logs_post ON workout_exercise_logs(post_id);`,
  `CREATE INDEX IF NOT EXISTS idx_workout_sets_log ON workout_sets(exercise_log_id);`,
  `CREATE UNIQUE INDEX IF NOT EXISTS idx_exercise_ranks_user_ex ON exercise_ranks(user_id, exercise_id);`,
  `CREATE INDEX IF NOT EXISTS idx_metric_obs_user_seq ON metric_observations(user_id, sequence);`,
  `CREATE INDEX IF NOT EXISTS idx_metric_obs_post ON metric_observations(post_id);`,
  `CREATE INDEX IF NOT EXISTS idx_ledger_user_seq ON training_ledger_events(user_id, sequence);`,
  `CREATE UNIQUE INDEX IF NOT EXISTS idx_funnel_events_event_id ON app_funnel_events(event_id);`,
  `CREATE INDEX IF NOT EXISTS idx_funnel_events_anon_step ON app_funnel_events(anon_id, step, local_date);`,
];

const MIGRATION_004_SECURITY_AND_CLEANUP = [
  `CREATE TABLE IF NOT EXISTS rate_limit_buckets (
    bucket_key TEXT PRIMARY KEY,
    count INTEGER NOT NULL DEFAULT 1,
    window_reset_at_ms INTEGER NOT NULL
  );`,
  `CREATE INDEX IF NOT EXISTS idx_rate_limit_reset ON rate_limit_buckets(window_reset_at_ms);`,
  `CREATE TABLE IF NOT EXISTS prospective_goal_forecasts (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    metric TEXT NOT NULL,
    model_version TEXT NOT NULL,
    issued_at TEXT NOT NULL,
    issued_probability REAL NOT NULL,
    baseline_probability REAL NOT NULL,
    reached INTEGER,
    created_at TEXT NOT NULL
  );`,
  `CREATE INDEX IF NOT EXISTS idx_forecasts_issued ON prospective_goal_forecasts(issued_at DESC);`,
];

const MIGRATION_005_WAITLIST_AND_INVITES = [
  `CREATE TABLE IF NOT EXISTS waitlist_entries (
    id TEXT PRIMARY KEY,
    event_slug TEXT NOT NULL DEFAULT 'casablanca-01',
    full_name TEXT NOT NULL,
    email TEXT NOT NULL,
    phone TEXT NOT NULL,
    city TEXT NOT NULL DEFAULT 'Casablanca',
    instagram TEXT NOT NULL DEFAULT '',
    discipline TEXT NOT NULL DEFAULT 'hybrid',
    experience_level TEXT NOT NULL DEFAULT 'intermediate',
    sex TEXT NOT NULL DEFAULT 'male',
    age INTEGER NOT NULL DEFAULT 24,
    bodyweight_kg REAL NOT NULL DEFAULT 75,
    benchmarks_json TEXT NOT NULL DEFAULT '{}',
    estimated_top_percent REAL,
    estimated_tier TEXT NOT NULL DEFAULT 'Unranked',
    filming_consent INTEGER NOT NULL DEFAULT 1,
    can_attend_sunday INTEGER NOT NULL DEFAULT 1,
    notes TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'pending',
    invite_token_hash TEXT UNIQUE,
    invite_expires_at TEXT,
    invite_used_at TEXT,
    invited_by_user_id TEXT,
    accepted_at TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );`,
  `CREATE UNIQUE INDEX IF NOT EXISTS idx_waitlist_event_email ON waitlist_entries(event_slug, email);`,
  `CREATE INDEX IF NOT EXISTS idx_waitlist_status ON waitlist_entries(event_slug, status, created_at);`,
];

export const LATEST_SCHEMA_VERSION = '005_waitlist_and_invites';

function isExpectedDuplicateColumnError(error: unknown): boolean {
  const msg = error instanceof Error ? error.message : String(error ?? '');
  return /duplicate column name/i.test(msg);
}

export async function runMigrations(client: Client): Promise<void> {
  await client.execute(`PRAGMA foreign_keys = ON;`);
  await client.execute(
    `CREATE TABLE IF NOT EXISTS schema_migrations (version TEXT PRIMARY KEY, applied_at TEXT NOT NULL);`
  );

  const existing = await client.execute(`SELECT version FROM schema_migrations;`);
  const applied = new Set(existing.rows.map((r) => String(r.version ?? '')));
  const now = new Date().toISOString();

  if (!applied.has('001_base_tables')) {
    await client.batch(
      DDL_STATEMENTS.map((sql) => ({ sql, args: [] })),
      'write'
    );
    await client.execute({
      sql: `INSERT OR IGNORE INTO schema_migrations (version, applied_at) VALUES (?, ?);`,
      args: ['001_base_tables', now],
    });
  }

  if (!applied.has('002_audit_columns_and_tables')) {
    for (const sql of MIGRATION_002_COLUMNS) {
      try {
        await client.execute(sql);
      } catch (err) {
        if (!isExpectedDuplicateColumnError(err)) throw err;
      }
    }
    await client.execute({
      sql: `INSERT OR IGNORE INTO schema_migrations (version, applied_at) VALUES (?, ?);`,
      args: ['002_audit_columns_and_tables', now],
    });
  }

  if (!applied.has('003_indexes_and_uniques')) {
    try {
      await client.execute(
        `DELETE FROM exercise_ranks WHERE id NOT IN (SELECT MAX(id) FROM exercise_ranks GROUP BY user_id, exercise_id);`
      );
    } catch {
      // Table may be empty or already clean
    }
    await client.batch(
      MIGRATION_003_INDEXES.map((sql) => ({ sql, args: [] })),
      'write'
    );
    await client.execute({
      sql: `INSERT OR IGNORE INTO schema_migrations (version, applied_at) VALUES (?, ?);`,
      args: ['003_indexes_and_uniques', now],
    });
  }

  if (!applied.has('004_security_and_cleanup')) {
    try {
      await client.execute(`ALTER TABLE users ADD COLUMN role TEXT NOT NULL DEFAULT 'user';`);
    } catch (err) {
      if (!isExpectedDuplicateColumnError(err)) throw err;
    }
    await client.batch(
      MIGRATION_004_SECURITY_AND_CLEANUP.map((sql) => ({ sql, args: [] })),
      'write'
    );
    await client.execute({
      sql: `INSERT OR IGNORE INTO schema_migrations (version, applied_at) VALUES (?, ?);`,
      args: ['004_security_and_cleanup', now],
    });
  }

  if (!applied.has('005_waitlist_and_invites')) {
    await client.batch(
      MIGRATION_005_WAITLIST_AND_INVITES.map((sql) => ({ sql, args: [] })),
      'write'
    );
    await client.execute({
      sql: `INSERT OR IGNORE INTO schema_migrations (version, applied_at) VALUES (?, ?);`,
      args: ['005_waitlist_and_invites', now],
    });
  }
}

export async function createDatabase(dbUrl?: string, authToken?: string): Promise<{
  client: Client;
  db: AppDatabase;
}> {
  const defaultFile = path.resolve(process.cwd(), 'data/top1-mobile.db');
  const url =
    dbUrl ??
    process.env.TOP1_MOBILE_DATABASE_URL ??
    process.env.TURSO_DATABASE_URL ??
    process.env.DATABASE_URL ??
    `file:${defaultFile}`;
  const token =
    authToken ??
    process.env.TOP1_MOBILE_DATABASE_AUTH_TOKEN ??
    process.env.TURSO_AUTH_TOKEN;

  if (url.startsWith('file:')) {
    const filePath = url.replace(/^file:/, '');
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
  }

  const client = createClient(token ? { url, authToken: token } : { url });

  await client.execute(`PRAGMA foreign_keys = ON;`);
  let upToDate = false;
  if (!url.startsWith('file:') && url !== ':memory:') {
    try {
      const check = await client.execute({
        sql: `SELECT COUNT(*) AS cnt FROM schema_migrations WHERE version = ?;`,
        args: [LATEST_SCHEMA_VERSION],
      });
      upToDate = Number(check.rows[0]?.cnt ?? 0) === 1;
    } catch {
      upToDate = false;
    }
  }

  if (!upToDate) {
    await runMigrations(client);
  }

  const db = drizzle(client, { schema });
  DB_META.set(db, { client, url, txChain: Promise.resolve() });
  return { client, db };
}

interface DbMeta {
  client: Client;
  url: string;
  txChain: Promise<unknown>;
}

const DB_META = new WeakMap<AppDatabase, DbMeta>();

export async function withTransaction<T>(
  db: AppDatabase,
  fn: (tx: AppDatabase) => Promise<T>
): Promise<T> {
  const meta = DB_META.get(db);
  if (meta?.url === ':memory:') {
    const run = async (): Promise<T> => {
      await meta.client.execute(`PRAGMA foreign_keys = ON;`);
      await meta.client.execute(`BEGIN;`);
      try {
        const result = await fn(db);
        await meta.client.execute(`COMMIT;`);
        return result;
      } catch (err) {
        try {
          await meta.client.execute(`ROLLBACK;`);
        } catch {
          // Connection may already have rolled back
        }
        throw err;
      }
    };
    const next = meta.txChain.then(run, run);
    meta.txChain = next.then(
      () => undefined,
      () => undefined
    );
    return next;
  }

  try {
    return await db.transaction(async (tx) => fn(tx as unknown as AppDatabase));
  } finally {
    if (meta?.url.startsWith('file:')) {
      await meta.client.execute(`PRAGMA foreign_keys = ON;`);
    }
  }
}

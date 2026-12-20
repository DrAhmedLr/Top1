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
  `CREATE TABLE IF NOT EXISTS macro_goals (
    user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    daily_calories_goal INTEGER NOT NULL DEFAULT 2400,
    daily_protein_goal INTEGER NOT NULL DEFAULT 180,
    daily_carbs_goal INTEGER NOT NULL DEFAULT 250,
    daily_fat_goal INTEGER NOT NULL DEFAULT 70,
    updated_at TEXT NOT NULL
  );`,
  `CREATE TABLE IF NOT EXISTS foods (
    id TEXT PRIMARY KEY,
    author_id TEXT REFERENCES users(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    brand TEXT NOT NULL DEFAULT '',
    barcode TEXT,
    serving_size REAL NOT NULL DEFAULT 100,
    serving_unit TEXT NOT NULL DEFAULT 'g',
    calories REAL NOT NULL DEFAULT 0,
    protein_g REAL NOT NULL DEFAULT 0,
    carbs_g REAL NOT NULL DEFAULT 0,
    fat_g REAL NOT NULL DEFAULT 0,
    is_common INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
  );`,
  `CREATE TABLE IF NOT EXISTS food_logs (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    date_iso TEXT NOT NULL,
    meal_type TEXT NOT NULL DEFAULT 'lunch',
    food_id TEXT,
    food_name TEXT NOT NULL,
    servings REAL NOT NULL DEFAULT 1,
    calories REAL NOT NULL DEFAULT 0,
    protein_g REAL NOT NULL DEFAULT 0,
    carbs_g REAL NOT NULL DEFAULT 0,
    fat_g REAL NOT NULL DEFAULT 0,
    logged_at TEXT NOT NULL
  );`,
  `CREATE TABLE IF NOT EXISTS health_logs (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    date_iso TEXT NOT NULL,
    steps INTEGER NOT NULL DEFAULT 0,
    active_calories INTEGER NOT NULL DEFAULT 0,
    sleep_minutes INTEGER NOT NULL DEFAULT 0,
    water_ml INTEGER NOT NULL DEFAULT 0,
    resting_hr INTEGER,
    updated_at TEXT NOT NULL
  );`,
  `CREATE TABLE IF NOT EXISTS body_measurements (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    metric_type TEXT NOT NULL,
    value REAL NOT NULL,
    unit TEXT NOT NULL,
    recorded_at TEXT NOT NULL
  );`,
  `CREATE TABLE IF NOT EXISTS friendships (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    friend_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at TEXT NOT NULL
  );`,
  `CREATE TABLE IF NOT EXISTS friend_requests (
    id TEXT PRIMARY KEY,
    sender_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    receiver_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    status TEXT NOT NULL DEFAULT 'pending',
    created_at TEXT NOT NULL
  );`,
  `CREATE TABLE IF NOT EXISTS post_reactions (
    id TEXT PRIMARY KEY,
    post_id TEXT NOT NULL REFERENCES workout_posts(id) ON DELETE CASCADE,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    reaction_key TEXT NOT NULL,
    created_at TEXT NOT NULL
  );`,
  `CREATE TABLE IF NOT EXISTS post_comments (
    id TEXT PRIMARY KEY,
    post_id TEXT NOT NULL REFERENCES workout_posts(id) ON DELETE CASCADE,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    parent_comment_id TEXT,
    body TEXT NOT NULL,
    likes_count INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
  );`,
  `CREATE TABLE IF NOT EXISTS notification_settings (
    user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    reminder INTEGER NOT NULL DEFAULT 1,
    progress INTEGER NOT NULL DEFAULT 1,
    feed INTEGER NOT NULL DEFAULT 1,
    comments INTEGER NOT NULL DEFAULT 1,
    reactions INTEGER NOT NULL DEFAULT 1,
    friends INTEGER NOT NULL DEFAULT 1,
    slacking INTEGER NOT NULL DEFAULT 1,
    preset_download INTEGER NOT NULL DEFAULT 1,
    rank_challenge INTEGER NOT NULL DEFAULT 1,
    announcement INTEGER NOT NULL DEFAULT 1,
    reminder_weekdays_json TEXT NOT NULL DEFAULT '[1,3,5]',
    reminder_time TEXT NOT NULL DEFAULT '18:00',
    updated_at TEXT NOT NULL
  );`,
  `CREATE TABLE IF NOT EXISTS notifications (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    actor_id TEXT,
    type TEXT NOT NULL,
    title TEXT NOT NULL,
    body TEXT NOT NULL,
    payload_json TEXT NOT NULL DEFAULT '{}',
    read_at TEXT,
    created_at TEXT NOT NULL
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
  `CREATE TABLE IF NOT EXISTS schedule_rules (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    weekday INTEGER NOT NULL,
    preset_id TEXT REFERENCES presets(id) ON DELETE SET NULL,
    title TEXT NOT NULL,
    is_rest_day INTEGER NOT NULL DEFAULT 0,
    updated_at TEXT NOT NULL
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
  `CREATE TABLE IF NOT EXISTS quests (
    id TEXT PRIMARY KEY,
    category TEXT NOT NULL,
    title TEXT NOT NULL,
    description TEXT NOT NULL,
    target_count INTEGER NOT NULL DEFAULT 1,
    reward_xp INTEGER NOT NULL DEFAULT 150,
    reward_credits INTEGER NOT NULL DEFAULT 50,
    metric_key TEXT NOT NULL
  );`,
  `CREATE TABLE IF NOT EXISTS user_quests (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    quest_id TEXT NOT NULL REFERENCES quests(id) ON DELETE CASCADE,
    progress INTEGER NOT NULL DEFAULT 0,
    period_key TEXT NOT NULL DEFAULT 'legacy',
    claimed_at TEXT,
    updated_at TEXT NOT NULL
  );`,
  `CREATE TABLE IF NOT EXISTS medals (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    description TEXT NOT NULL,
    icon TEXT NOT NULL,
    tier_color TEXT NOT NULL DEFAULT '#59B9F9',
    target_value INTEGER NOT NULL DEFAULT 1,
    metric_key TEXT NOT NULL
  );`,
  `CREATE TABLE IF NOT EXISTS user_medals (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    medal_id TEXT NOT NULL REFERENCES medals(id) ON DELETE CASCADE,
    progress INTEGER NOT NULL DEFAULT 0,
    unlocked_at TEXT
  );`,
  `CREATE TABLE IF NOT EXISTS shop_items (
    id TEXT PRIMARY KEY,
    category TEXT NOT NULL,
    name TEXT NOT NULL,
    description TEXT NOT NULL,
    rarity TEXT NOT NULL DEFAULT 'rare',
    cost_credits INTEGER NOT NULL DEFAULT 150,
    preview_value TEXT NOT NULL
  );`,
  `CREATE TABLE IF NOT EXISTS user_inventory (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    item_id TEXT NOT NULL REFERENCES shop_items(id) ON DELETE CASCADE,
    purchased_at TEXT NOT NULL
  );`,
  `CREATE TABLE IF NOT EXISTS food_bundles (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    items_json TEXT NOT NULL DEFAULT '[]',
    total_calories REAL NOT NULL DEFAULT 0,
    total_protein_g REAL NOT NULL DEFAULT 0,
    total_carbs_g REAL NOT NULL DEFAULT 0,
    total_fat_g REAL NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
  );`,
  `CREATE TABLE IF NOT EXISTS blocked_users (
    id TEXT PRIMARY KEY,
    blocker_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    blocked_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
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
  `CREATE TABLE IF NOT EXISTS wearable_snapshots (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    date_iso TEXT NOT NULL,
    source TEXT NOT NULL DEFAULT 'apple_watch',
    hrv_rmssd_ms REAL,
    resting_heart_rate_bpm REAL,
    total_sleep_minutes INTEGER,
    sleep_efficiency_percent REAL,
    wrist_temp_deviation_c REAL,
    respiratory_rate_bpm REAL,
    cardio_load_trimp REAL,
    vo2_max REAL,
    gps_run_5k_minutes REAL,
    updated_at TEXT NOT NULL
  );`,
  `CREATE TABLE IF NOT EXISTS custom_exercise_ontology (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    exercise_id TEXT,
    definition_json TEXT NOT NULL,
    created_at TEXT NOT NULL
  );`,
  `CREATE TABLE IF NOT EXISTS comment_likes (
    id TEXT PRIMARY KEY,
    comment_id TEXT NOT NULL REFERENCES post_comments(id) ON DELETE CASCADE,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at TEXT NOT NULL,
    UNIQUE(comment_id, user_id)
  );`,
  `CREATE TABLE IF NOT EXISTS daily_vault_claims (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    date_iso TEXT NOT NULL,
    reward_credits INTEGER NOT NULL DEFAULT 50,
    reward_xp INTEGER NOT NULL DEFAULT 50,
    claimed_at TEXT NOT NULL,
    UNIQUE(user_id, date_iso)
  );`,
  `CREATE TABLE IF NOT EXISTS feature_requests (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'open',
    votes_count INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL
  );`,
  `CREATE TABLE IF NOT EXISTS feature_request_votes (
    id TEXT PRIMARY KEY,
    request_id TEXT NOT NULL REFERENCES feature_requests(id) ON DELETE CASCADE,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at TEXT NOT NULL,
    UNIQUE(request_id, user_id)
  );`,
  `CREATE TABLE IF NOT EXISTS schema_migrations (
    version TEXT PRIMARY KEY,
    applied_at TEXT NOT NULL
  );`,
  `CREATE TABLE IF NOT EXISTS public_duels (
    id TEXT PRIMARY KEY,
    code TEXT NOT NULL UNIQUE,
    creator_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    metric_id TEXT NOT NULL,
    title TEXT NOT NULL,
    creator_baseline_value REAL NOT NULL,
    creator_current_value REAL NOT NULL,
    unit TEXT NOT NULL DEFAULT 'reps',
    shared_fields_json TEXT NOT NULL DEFAULT '{"showName":true,"showBaseline":true,"showDelta":true}',
    challenger_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
    challenger_display_name TEXT,
    challenger_baseline_value REAL,
    challenger_current_value REAL,
    revoked_at TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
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
  `ALTER TABLE user_quests ADD COLUMN period_key TEXT NOT NULL DEFAULT 'legacy';`,
];

const MIGRATION_003_INDEXES = [
  `CREATE INDEX IF NOT EXISTS idx_workout_posts_user_completed ON workout_posts(user_id, completed_at DESC, id DESC);`,
  `CREATE INDEX IF NOT EXISTS idx_workout_posts_vis_completed ON workout_posts(visibility, completed_at DESC);`,
  `CREATE UNIQUE INDEX IF NOT EXISTS idx_workout_posts_client_session ON workout_posts(user_id, client_session_id) WHERE client_session_id IS NOT NULL;`,
  `CREATE INDEX IF NOT EXISTS idx_workout_exercise_logs_post ON workout_exercise_logs(post_id);`,
  `CREATE INDEX IF NOT EXISTS idx_workout_sets_log ON workout_sets(exercise_log_id);`,
  `CREATE UNIQUE INDEX IF NOT EXISTS idx_exercise_ranks_user_ex ON exercise_ranks(user_id, exercise_id);`,
  `CREATE UNIQUE INDEX IF NOT EXISTS idx_user_quests_period ON user_quests(user_id, quest_id, period_key);`,
  `CREATE INDEX IF NOT EXISTS idx_metric_obs_user_seq ON metric_observations(user_id, sequence);`,
  `CREATE INDEX IF NOT EXISTS idx_metric_obs_post ON metric_observations(post_id);`,
  `CREATE INDEX IF NOT EXISTS idx_ledger_user_seq ON training_ledger_events(user_id, sequence);`,
  `CREATE INDEX IF NOT EXISTS idx_post_reactions_post ON post_reactions(post_id);`,
  `CREATE INDEX IF NOT EXISTS idx_post_comments_post ON post_comments(post_id);`,
  `CREATE INDEX IF NOT EXISTS idx_notifications_user_created ON notifications(user_id, created_at DESC);`,
  `CREATE UNIQUE INDEX IF NOT EXISTS idx_public_duels_code ON public_duels(code);`,
  `CREATE UNIQUE INDEX IF NOT EXISTS idx_funnel_events_event_id ON app_funnel_events(event_id);`,
  `CREATE INDEX IF NOT EXISTS idx_funnel_events_anon_step ON app_funnel_events(anon_id, step, local_date);`,
  `CREATE INDEX IF NOT EXISTS idx_friendships_user ON friendships(user_id);`,
  `CREATE INDEX IF NOT EXISTS idx_blocked_users_blocker ON blocked_users(blocker_id);`,
  `CREATE INDEX IF NOT EXISTS idx_blocked_users_blocked ON blocked_users(blocked_id);`,
];

export const LATEST_SCHEMA_VERSION = '003_indexes_and_uniques';

function isExpectedDuplicateColumnError(error: unknown): boolean {
  const msg = error instanceof Error ? error.message : String(error ?? '');
  return /duplicate column name/i.test(msg);
}

export async function runMigrations(client: Client): Promise<void> {
  // Always enforce FK cascades on every connection.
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
    // Deduplicate pre-existing legacy rows only if needed before adding unique indexes
    try {
      await client.execute(
        `DELETE FROM exercise_ranks WHERE id NOT IN (SELECT MAX(id) FROM exercise_ranks GROUP BY user_id, exercise_id);`
      );
      await client.execute(
        `DELETE FROM user_quests WHERE id NOT IN (SELECT MAX(id) FROM user_quests GROUP BY user_id, quest_id, period_key);`
      );
    } catch {
      // Tables may be empty or already clean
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
    process.env.LIFTOFF_DATABASE_URL ??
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

  // Fast path check only verifies schema_migrations + ALWAYS sets PRAGMA foreign_keys = ON.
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

/**
 * Transaction wrapper safe across remote Turso, local file SQLite, AND `:memory:`.
 *
 * `@libsql/client`'s `Sqlite3Client.transaction()` sets `this.#db = null`, which
 * destroys an in-memory SQLite database on the very first transaction. For `:memory:`
 * we serialize onto a per-DB mutex and execute BEGIN/COMMIT/ROLLBACK directly on the
 * live connection. On `file:` databases we re-apply `PRAGMA foreign_keys = ON` after
 * the transaction so the newly opened connection keeps FK cascades active.
 */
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

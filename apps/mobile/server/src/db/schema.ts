import {
  integer,
  real,
  sqliteTable,
  text,
} from 'drizzle-orm/sqlite-core';

export const users = sqliteTable('users', {
  id: text('id').primaryKey(),
  email: text('email').notNull().unique(),
  passwordHash: text('password_hash').notNull(),
  role: text('role').notNull().default('user'),
  username: text('username').notNull().unique(),
  displayName: text('display_name').notNull(),
  bio: text('bio').notNull().default(''),
  avatarUrl: text('avatar_url').notNull().default(''),
  avatarConfigJson: text('avatar_config_json').notNull().default('{}'),
  rankingSex: text('ranking_sex').notNull().default('Male'),
  age: integer('age').notNull().default(24),
  heightCm: real('height_cm').notNull().default(178),
  bodyweightKg: real('bodyweight_kg').notNull().default(78),
  unitWeight: text('unit_weight').notNull().default('lbs'),
  unitMeasure: text('unit_measure').notNull().default('in'),
  themeId: text('theme_id').notNull().default('theme_dark'),
  language: text('language').notNull().default('en'),
  fitnessGoal: text('fitness_goal').notNull().default('build_muscle'),
  experienceLevel: text('experience_level').notNull().default('intermediate'),
  experiencePoints: integer('experience_points').notNull().default(0),
  credits: integer('credits').notNull().default(250),
  streaks: integer('streaks').notNull().default(0),
  longestStreak: integer('longest_streak').notNull().default(0),
  streaksGraceHours: integer('streaks_grace_hours').notNull().default(48),
  weeklyWorkoutGoal: integer('weekly_workout_goal').notNull().default(4),
  lastWorkoutAt: text('last_workout_at'),
  peakAverageRank: text('peak_average_rank').notNull().default('Unranked'),
  peakAverageRating: integer('peak_average_rating').notNull().default(0),
  overallTopPercent: real('overall_top_percent'),
  overallTierLabel: text('overall_tier_label').notNull().default('Unranked'),
  scientificModelScore: real('scientific_model_score'),
  timeZone: text('time_zone').notNull().default('UTC'),
  isPublicLeaderboard: integer('is_public_leaderboard', { mode: 'boolean' }).notNull().default(false),
  publicProfileEnabled: integer('public_profile_enabled', { mode: 'boolean' }).notNull().default(false),
  publicProfileToken: text('public_profile_token'),
  publicProfileFieldsJson: text('public_profile_fields_json').notNull().default('{"showStanding":true,"showCoverage":true,"showStreak":false}'),
  onboardingVariant: text('onboarding_variant').notNull().default('challenge_first_v1'),
  focusMusclesJson: text('focus_muscles_json').notNull().default('[]'),
  analyticsConsent: integer('analytics_consent', { mode: 'boolean' }).notNull().default(false),
  totalWorkouts: integer('total_workouts').notNull().default(0),
  totalVolumeKg: real('total_volume_kg').notNull().default(0),
  equippedTitleId: text('equipped_title_id').notNull().default(''),
  equippedBorderId: text('equipped_border_id').notNull().default(''),
  equippedBannerId: text('equipped_banner_id').notNull().default(''),
  equippedMedalIdsJson: text('equipped_medal_ids_json').notNull().default('["","",""]'),
  referralCode: text('referral_code').notNull().unique(),
  isProDemo: integer('is_pro_demo', { mode: 'boolean' }).notNull().default(false),
  onboardingCompleted: integer('onboarding_completed', { mode: 'boolean' }).notNull().default(true),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});

export const sessions = sqliteTable('sessions', {
  id: text('id').primaryKey(),
  userId: text('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  refreshTokenHash: text('refresh_token_hash').notNull().unique(),
  deviceLabel: text('device_label').notNull().default('mobile'),
  pushToken: text('push_token'),
  expiresAt: text('expires_at').notNull(),
  revokedAt: text('revoked_at'),
  createdAt: text('created_at').notNull(),
});

export const passwordResetTokens = sqliteTable('password_reset_tokens', {
  id: text('id').primaryKey(),
  userId: text('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  token: text('token').notNull().unique(),
  expiresAt: text('expires_at').notNull(),
  usedAt: text('used_at'),
  createdAt: text('created_at').notNull(),
});

export const exercises = sqliteTable('exercises', {
  id: text('id').primaryKey(),
  authorId: text('author_id').references(() => users.id, { onDelete: 'cascade' }),
  name: text('name').notNull(),
  equipment: text('equipment').notNull(),
  inputType: text('input_type').notNull().default('weight_reps'),
  primaryMusclesJson: text('primary_muscles_json').notNull(),
  secondaryMusclesJson: text('secondary_muscles_json').notNull().default('[]'),
  instructions: text('instructions').notNull().default(''),
  maleBaseFactor: real('male_base_factor').notNull().default(4.0),
  femaleBaseFactor: real('female_base_factor').notNull().default(2.8),
  includesBodyweight: integer('includes_bodyweight', { mode: 'boolean' }).notNull().default(false),
  isRankable: integer('is_rankable', { mode: 'boolean' }).notNull().default(true),
  createdAt: text('created_at').notNull(),
});

export const workoutFolders = sqliteTable('workout_folders', {
  id: text('id').primaryKey(),
  userId: text('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  name: text('name').notNull(),
  sortOrder: integer('sort_order').notNull().default(0),
  createdAt: text('created_at').notNull(),
});

export const presets = sqliteTable('presets', {
  id: text('id').primaryKey(),
  userId: text('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  folderId: text('folder_id').references(() => workoutFolders.id, { onDelete: 'set null' }),
  name: text('name').notNull(),
  description: text('description').notNull().default(''),
  isPublic: integer('is_public', { mode: 'boolean' }).notNull().default(false),
  downloadsCount: integer('downloads_count').notNull().default(0),
  sortOrder: integer('sort_order').notNull().default(0),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});

export const presetExercises = sqliteTable('preset_exercises', {
  id: text('id').primaryKey(),
  presetId: text('preset_id')
    .notNull()
    .references(() => presets.id, { onDelete: 'cascade' }),
  exerciseId: text('exercise_id')
    .notNull()
    .references(() => exercises.id, { onDelete: 'cascade' }),
  sortOrder: integer('sort_order').notNull().default(0),
  supersetGroup: text('superset_group'),
  restSeconds: integer('rest_seconds').notNull().default(90),
  notes: text('notes').notNull().default(''),
  targetSetsJson: text('target_sets_json').notNull().default('[]'),
});

export const workoutPosts = sqliteTable('workout_posts', {
  id: text('id').primaryKey(),
  userId: text('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  presetId: text('preset_id').references(() => presets.id, { onDelete: 'set null' }),
  title: text('title').notNull(),
  caption: text('caption').notNull().default(''),
  notes: text('notes').notNull().default(''),
  durationSeconds: integer('duration_seconds').notNull().default(0),
  totalVolumeKg: real('total_volume_kg').notNull().default(0),
  totalSets: integer('total_sets').notNull().default(0),
  visibility: text('visibility').notNull().default('private'),
  clientSessionId: text('client_session_id'),
  cachedResultJson: text('cached_result_json'),
  mediaUrlsJson: text('media_urls_json').notNull().default('[]'),
  muscleHeatmapJson: text('muscle_heatmap_json').notNull().default('{}'),
  xpEarned: integer('xp_earned').notNull().default(100),
  startedAt: text('started_at').notNull(),
  completedAt: text('completed_at').notNull(),
  createdAt: text('created_at').notNull(),
});

export const workoutExerciseLogs = sqliteTable('workout_exercise_logs', {
  id: text('id').primaryKey(),
  postId: text('post_id')
    .notNull()
    .references(() => workoutPosts.id, { onDelete: 'cascade' }),
  exerciseId: text('exercise_id')
    .notNull()
    .references(() => exercises.id, { onDelete: 'cascade' }),
  sortOrder: integer('sort_order').notNull().default(0),
  supersetGroup: text('superset_group'),
  notes: text('notes').notNull().default(''),
  bestE1rmKg: real('best_e1rm_kg').notNull().default(0),
  bestRating: integer('best_rating').notNull().default(0),
  bestRankTier: text('best_rank_tier').notNull().default('Unranked'),
  bestRankDivision: integer('best_rank_division').notNull().default(0),
});

export const workoutSets = sqliteTable('workout_sets', {
  id: text('id').primaryKey(),
  exerciseLogId: text('exercise_log_id')
    .notNull()
    .references(() => workoutExerciseLogs.id, { onDelete: 'cascade' }),
  setIndex: integer('set_index').notNull(),
  setType: text('set_type').notNull().default('normal'),
  weightKg: real('weight_kg').notNull().default(0),
  reps: integer('reps').notNull().default(0),
  durationSeconds: integer('duration_seconds'),
  distanceMeters: real('distance_meters'),
  rpe: real('rpe'),
  rir: integer('rir'),
  isCompleted: integer('is_completed', { mode: 'boolean' }).notNull().default(true),
  isPr: integer('is_pr', { mode: 'boolean' }).notNull().default(false),
});

export const workoutPlans = sqliteTable('workout_plans', {
  id: text('id').primaryKey(),
  userId: text('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  name: text('name').notNull(),
  goal: text('goal').notNull().default('build_muscle'),
  daysPerWeek: integer('days_per_week').notNull().default(4),
  durationWeeks: integer('duration_weeks').notNull().default(8),
  currentWeek: integer('current_week').notNull().default(1),
  isActive: integer('is_active', { mode: 'boolean' }).notNull().default(false),
  splitJson: text('split_json').notNull().default('[]'),
  createdAt: text('created_at').notNull(),
});

export const workoutEnvironments = sqliteTable('workout_environments', {
  id: text('id').primaryKey(),
  userId: text('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  name: text('name').notNull(),
  equipmentJson: text('equipment_json').notNull().default('[]'),
  defaultDurationMin: integer('default_duration_min').notNull().default(45),
  complexity: text('complexity').notNull().default('intermediate'),
  isDefault: integer('is_default', { mode: 'boolean' }).notNull().default(false),
  createdAt: text('created_at').notNull(),
});

export const exerciseRanks = sqliteTable('exercise_ranks', {
  id: text('id').primaryKey(),
  userId: text('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  exerciseId: text('exercise_id')
    .notNull()
    .references(() => exercises.id, { onDelete: 'cascade' }),
  peakE1rmKg: real('peak_e1rm_kg').notNull().default(0),
  peakRating: integer('peak_rating').notNull().default(0),
  rankTier: text('rank_tier').notNull().default('Unranked'),
  rankDivision: integer('rank_division').notNull().default(0),
  postId: text('post_id'),
  achievedAt: text('achieved_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});

export const rankHistory = sqliteTable('rank_history', {
  id: text('id').primaryKey(),
  userId: text('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  exerciseId: text('exercise_id'),
  rating: integer('rating').notNull(),
  rankTier: text('rank_tier').notNull(),
  rankDivision: integer('rank_division').notNull(),
  recordedAt: text('recorded_at').notNull(),
});

export const goals = sqliteTable('goals', {
  id: text('id').primaryKey(),
  userId: text('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  goalType: text('goal_type').notNull(),
  title: text('title').notNull(),
  exerciseId: text('exercise_id'),
  startingValue: real('starting_value').notNull().default(0),
  currentValue: real('current_value').notNull().default(0),
  targetValue: real('target_value').notNull(),
  unit: text('unit').notNull().default('kg'),
  targetDate: text('target_date'),
  completedAt: text('completed_at'),
  createdAt: text('created_at').notNull(),
});

export const bodyMeasurements = sqliteTable('body_measurements', {
  id: text('id').primaryKey(),
  userId: text('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  metricType: text('metric_type').notNull(),
  value: real('value').notNull(),
  unit: text('unit').notNull(),
  recordedAt: text('recorded_at').notNull(),
});

export const metricObservations = sqliteTable('metric_observations', {
  id: text('id').primaryKey(),
  userId: text('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  metricId: text('metric_id').notNull(),
  value: real('value'),
  unit: text('unit').notNull().default(''),
  measuredAt: text('measured_at'),
  recordedAt: text('recorded_at').notNull(),
  sequence: integer('sequence').notNull().default(1),
  method: text('method'),
  exerciseMode: text('exercise_mode'),
  protocolJson: text('protocol_json'),
  windowJson: text('window_json'),
  derivationJson: text('derivation_json'),
  ageAtMeasurement: integer('age_at_measurement'),
  bodyWeightKg: real('body_weight_kg'),
  cleared: integer('cleared', { mode: 'boolean' }).notNull().default(false),
  postId: text('post_id'),
  localDate: text('local_date'),
  entryKind: text('entry_kind').notNull().default('test'),
  source: text('source').notNull().default('manual'),
});

export const personalWorkspaces = sqliteTable('personal_workspaces', {
  userId: text('user_id')
    .primaryKey()
    .references(() => users.id, { onDelete: 'cascade' }),
  workspaceJson: text('workspace_json').notNull().default('{}'),
  updatedAt: text('updated_at').notNull(),
});

export const trainingLedgerEvents = sqliteTable('training_ledger_events', {
  id: text('id').primaryKey(),
  userId: text('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  entityId: text('entity_id').notNull(),
  sequence: integer('sequence').notNull().default(1),
  revision: integer('revision').notNull().default(1),
  kind: text('kind').notNull(),
  source: text('source').notNull().default('synced'),
  deleted: integer('deleted', { mode: 'boolean' }).notNull().default(false),
  dataJson: text('data_json').notNull(),
  recordedAt: text('recorded_at').notNull(),
});

export const coachDecisions = sqliteTable('coach_decisions', {
  id: text('id').primaryKey(),
  userId: text('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  planId: text('plan_id').notNull(),
  targetDay: text('target_day').notNull(),
  action: text('action').notNull(),
  reasonCode: text('reason_code').notNull(),
  decisionJson: text('decision_json').notNull(),
  acceptedAt: text('accepted_at'),
  undoneAt: text('undone_at'),
  createdAt: text('created_at').notNull(),
});

export const schemaMigrations = sqliteTable('schema_migrations', {
  version: text('version').primaryKey(),
  appliedAt: text('applied_at').notNull(),
});

export const appFunnelEvents = sqliteTable('app_funnel_events', {
  id: text('id').primaryKey(),
  eventId: text('event_id').notNull().unique(),
  anonId: text('anon_id').notNull(),
  variant: text('variant').notNull().default('challenge_first_v1'),
  step: text('step').notNull(),
  clientSurface: text('client_surface').notNull().default('expo_web'),
  isReturning: integer('is_returning', { mode: 'boolean' }).notNull().default(false),
  localDate: text('local_date').notNull(),
  createdAt: text('created_at').notNull(),
});

export const cronJobRuns = sqliteTable('cron_job_runs', {
  id: text('id').primaryKey(),
  jobName: text('job_name').notNull(),
  status: text('status').notNull(),
  detailsJson: text('details_json').notNull().default('{}'),
  ranAt: text('ran_at').notNull(),
});

export const rateLimitBuckets = sqliteTable('rate_limit_buckets', {
  bucketKey: text('bucket_key').primaryKey(),
  count: integer('count').notNull().default(1),
  windowResetAtMs: integer('window_reset_at_ms').notNull(),
});

export const prospectiveGoalForecasts = sqliteTable('prospective_goal_forecasts', {
  id: text('id').primaryKey(),
  userId: text('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  metric: text('metric').notNull(),
  modelVersion: text('model_version').notNull(),
  issuedAt: text('issued_at').notNull(),
  issuedProbability: real('issued_probability').notNull(),
  baselineProbability: real('baseline_probability').notNull(),
  reached: integer('reached', { mode: 'boolean' }),
  createdAt: text('created_at').notNull(),
});

export const waitlistEntries = sqliteTable('waitlist_entries', {
  id: text('id').primaryKey(),
  eventSlug: text('event_slug').notNull().default('casablanca-01'),
  fullName: text('full_name').notNull(),
  email: text('email').notNull(),
  phone: text('phone').notNull(),
  city: text('city').notNull().default('Casablanca'),
  instagram: text('instagram').notNull().default(''),
  discipline: text('discipline').notNull().default('hybrid'),
  experienceLevel: text('experience_level').notNull().default('intermediate'),
  sex: text('sex').notNull().default('male'),
  age: integer('age').notNull().default(24),
  bodyweightKg: real('bodyweight_kg').notNull().default(75),
  benchmarksJson: text('benchmarks_json').notNull().default('{}'),
  estimatedTopPercent: real('estimated_top_percent'),
  estimatedTier: text('estimated_tier').notNull().default('Unranked'),
  filmingConsent: integer('filming_consent', { mode: 'boolean' }).notNull().default(true),
  canAttendSunday: integer('can_attend_sunday', { mode: 'boolean' }).notNull().default(true),
  notes: text('notes').notNull().default(''),
  status: text('status').notNull().default('pending'),
  inviteTokenHash: text('invite_token_hash').unique(),
  inviteExpiresAt: text('invite_expires_at'),
  inviteUsedAt: text('invite_used_at'),
  invitedByUserId: text('invited_by_user_id'),
  acceptedAt: text('accepted_at'),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});

import {
  boolean,
  integer,
  pgTable,
  real,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  displayName: text('display_name').notNull().default('Learner'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const learnerProfiles = pgTable('learner_profiles', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull()
    .unique(),
  onboardingCompleted: boolean('onboarding_completed').notNull().default(false),
  selectedGoal: text('selected_goal').notNull().default('scratch'),
  experiencePrior: text('experience_prior').notNull().default('brand-new'),
  activeTrackId: text('active_track_id').notNull().default('python-beginner'),
  dailyGoalMinutes: integer('daily_goal_minutes').notNull().default(10),
  pendingDailyGoalMinutes: integer('pending_daily_goal_minutes'),
  pendingGoalEffectiveDate: text('pending_goal_effective_date'),
  streakEnabled: boolean('streak_enabled').notNull().default(false),
  streakDays: integer('streak_days').notNull().default(0),
  graceDayUsedWeek: text('grace_day_used_week'),
  lastGoalMetDate: text('last_goal_met_date'),
  editorFontSize: integer('editor_font_size').notNull().default(14),
  editorTabSize: integer('editor_tab_size').notNull().default(4),
  editorLineNumbers: boolean('editor_line_numbers').notNull().default(true),
  editorDarkWell: boolean('editor_dark_well').notNull().default(false),
  reduceMotion: boolean('reduce_motion').notNull().default(false),
  soundEnabled: boolean('sound_enabled').notNull().default(false),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const conceptProgress = pgTable(
  'concept_progress',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    conceptId: text('concept_id').notNull(),
    state: text('state').notNull().default('not-started'),
    predictPasses: integer('predict_passes').notNull().default(0),
    arrangePasses: integer('arrange_passes').notNull().default(0),
    modifyPasses: integer('modify_passes').notNull().default(0),
    producePasses: integer('produce_passes').notNull().default(0),
    firstProducePassAt: timestamp('first_produce_pass_at'),
    lastProducePassAt: timestamp('last_produce_pass_at'),
    consecutiveMisses: integer('consecutive_misses').notNull().default(0),
    totalAttempts: integer('total_attempts').notNull().default(0),
    unassistedBugFixes: integer('unassisted_bug_fixes').notNull().default(0),
    reviewIntervalIndex: integer('review_interval_index').notNull().default(0),
    nextReviewDate: text('next_review_date'),
    recommendedReview: boolean('recommended_review').notNull().default(false),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [uniqueIndex('concept_progress_user_concept_idx').on(table.userId, table.conceptId)],
);

export const lessonProgress = pgTable(
  'lesson_progress',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    lessonId: text('lesson_id').notNull(),
    completed: boolean('completed').notNull().default(false),
    currentStepIndex: integer('current_step_index').notNull().default(0),
    completedAt: timestamp('completed_at'),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [uniqueIndex('lesson_progress_user_lesson_idx').on(table.userId, table.lessonId)],
);

export const xpLedger = pgTable('xp_ledger', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  eventId: text('event_id').notNull().unique(),
  source: text('source').notNull(),
  label: text('label').notNull(),
  amount: integer('amount').notNull(),
  creditMultiplier: real('credit_multiplier').notNull().default(1),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const dailyPracticeMinutes = pgTable(
  'daily_practice_minutes',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    date: text('date').notNull(),
    minutes: real('minutes').notNull().default(0),
    goalMinutesSnapshot: integer('goal_minutes_snapshot').notNull().default(10),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [uniqueIndex('daily_practice_user_date_idx').on(table.userId, table.date)],
);

export const projectProgress = pgTable(
  'project_progress',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    projectId: text('project_id').notNull(),
    milestoneId: text('milestone_id').notNull(),
    visiblePassed: boolean('visible_passed').notNull().default(false),
    hiddenPassed: boolean('hidden_passed').notNull().default(false),
    selfMarkedExplored: boolean('self_marked_explored').notNull().default(false),
    savedCode: text('saved_code').notNull().default(''),
    verifiedAt: timestamp('verified_at'),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('project_progress_user_proj_ms_idx').on(
      table.userId,
      table.projectId,
      table.milestoneId,
    ),
  ],
);

export const learningEvents = pgTable('learning_events', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  eventId: text('event_id').notNull().unique(),
  eventType: text('event_type').notNull(),
  conceptId: text('concept_id'),
  metadataJson: text('metadata_json').notNull().default('{}'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const unitSkips = pgTable(
  'unit_skips',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    unitId: text('unit_id').notNull(),
    passed: boolean('passed').notNull().default(false),
    failedLaterFirstTwo: boolean('failed_later_first_two').notNull().default(false),
    attemptedAt: timestamp('attempted_at').defaultNow().notNull(),
  },
  (table) => [uniqueIndex('unit_skips_user_unit_idx').on(table.userId, table.unitId)],
);

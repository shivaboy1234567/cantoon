export type ExerciseMode = 'predict' | 'arrange' | 'modify' | 'write' | 'debug';

export type MasteryState =
  | 'not-started'
  | 'getting-comfortable'
  | 'practising'
  | 'mastered';

export type HintTier = 'nudge' | 'targeted' | 'worked-example' | 'solution';

export type GoalId = 'scratch' | 'web' | 'data' | 'app' | 'systems';

export type ExperiencePrior = 'brand-new' | 'basics' | 'small-things' | 'other-lang';

export type NavTab = 'home' | 'learn' | 'practice' | 'projects' | 'profile';

export type ActiveRoute =
  | { view: 'onboarding' }
  | { view: 'app'; tab: NavTab; learnSubTab?: 'path' | 'explore'; selectedProjectId?: string | null }
  | { view: 'lesson'; lessonId: string; returnTab: NavTab }
  | { view: 'practice-session'; mode: 'mixed' | 'debug' | 'write' | 'concept'; conceptId?: string; returnTab: NavTab }
  | { view: 'concept-game'; conceptId: string; returnTab: NavTab }
  | { view: 'auth'; returnTab: NavTab; initialMode?: 'signin' | 'signup' }
  | { view: 'placement'; purpose: 'onboarding' | 'unit-skip'; unitId?: string; returnTab: NavTab };

export interface HintItem {
  tier: HintTier;
  title: string;
  body: string;
  creditMultiplier: 0.5 | 0.25 | 0;
  requiresPriorAttempt?: boolean;
}

export interface TestCase {
  id: string;
  label: string;
  input?: string;
  expected: string;
  hidden?: boolean;
  caseInsensitive?: boolean;
  checkVar?: {
    name: string;
    equals?: string | number | boolean;
  };
}

export interface TestResult {
  id: string;
  label: string;
  passed: boolean;
  hidden?: boolean;
  input?: string;
  expected: string;
  actual?: string;
}

export interface ExerciseStep {
  id: string;
  kind: 'hook' | 'discover' | 'exercise';
  conceptId: string;
  title: string;
  mode?: ExerciseMode;
  isProduceStep?: boolean;
  prompt: string;
  tip?: string;
  starterCode?: string;
  editableBlank?: {
    placeholder: string;
    tokenMarker: string;
  };
  readOnlySnippet?: string;
  options?: { id: string; label: string; feedback?: string }[];
  correctOptionId?: string;
  whyCheck?: {
    prompt: string;
    options: { id: string; label: string }[];
    correctOptionId: string;
  };
  puzzleTokens?: { id: string; text: string; indent: number }[];
  correctOrder?: string[];
  discoverModel?: {
    label: string;
    initialValue: string;
    altValue: string;
    expression: string;
    caption: string;
  };
  discoverPrintMode?: boolean;
  discoverInputMode?: boolean;
  discoverBranchMode?: boolean;
  discoverLoopMode?: boolean;
  discoverFunctionMode?: boolean;
  hints: HintItem[];
  tests?: TestCase[];
  explanation: string;
  solutionCode?: string;
  alternateVariant?: {
    prompt: string;
    starterCode?: string;
    readOnlySnippet?: string;
    options?: { id: string; label: string; feedback?: string }[];
    correctOptionId?: string;
    tests?: TestCase[];
    explanation: string;
    solutionCode?: string;
  };
  refresher?: {
    title: string;
    summary: string;
    exampleCode: string;
    quickQuestion: string;
    quickOptions: { id: string; label: string }[];
    correctQuickId: string;
  };
}

export interface LessonDefinition {
  id: string;
  unitId: string;
  trackId: string;
  order: number;
  title: string;
  subtitle: string;
  estimatedMinutes: number;
  modes: ExerciseMode[];
  conceptIds: string[];
  prerequisiteLessonId?: string;
  whyRecommended: string;
  steps: ExerciseStep[];
}

export interface ConceptDefinition {
  id: string;
  unitId: string;
  trackId: string;
  title: string;
  shortTitle: string;
  description: string;
  prerequisiteConceptId?: string;
  practiceLessonId: string;
}

export interface UnitDefinition {
  id: string;
  trackId: string;
  order: number;
  title: string;
  estimatedMinutesRange: string;
  outcomes: string[];
  conceptIds: string[];
  lessonIds: string[];
  canSkipCheck: boolean;
}

export interface TrackDefinition {
  id: string;
  tier: string;
  languageKey: string;
  languageLabel: string;
  title: string;
  shortMeta: string;
  durationRange: string;
  conceptCountLabel: string;
  status: 'available' | 'preview' | 'coming-soon';
  capTone: 'primary-soft' | 'mint' | 'lemon' | 'coral-soft';
  goals: GoalId[];
  prerequisites: string[];
  coreTopics: string[];
}

export interface ProjectMilestone {
  id: string;
  order: number;
  label: string;
  title: string;
  scaffoldingLevel: 'Heavy scaffolding' | 'Medium scaffolding' | 'Light scaffolding';
  prompt: string;
  starterCode: string;
  hint: string;
  visibleTests: TestCase[];
  hiddenTests: TestCase[];
  conceptsUsed: string[];
  recommendedLessonId?: string;
  recommendedLessonLabel?: string;
  solutionCode: string;
}

export interface ProjectDefinition {
  id: string;
  title: string;
  subtitle: string;
  difficultyLabel: string;
  durationRange: string;
  conceptIds: string[];
  prerequisiteLessonId?: string;
  prerequisiteLabel?: string;
  openEnded?: boolean;
  milestones: ProjectMilestone[];
}

export type SupportedLanguage = 'python' | 'javascript' | 'c' | 'cpp' | 'java' | 'go' | 'rust';

export interface RuntimeInfo {
  language: SupportedLanguage;
  label: string;
  status: 'live-local' | 'live-remote' | 'unavailable';
  version: string;
  extension: string;
}

export type ExecutionResult =
  | { kind: 'ok'; mode: 'sandbox' | 'preview'; runtimeLabel?: string; stdout: string; testResults: TestResult[]; durationMs: number }
  | { kind: 'syntax-error'; mode: 'sandbox' | 'preview'; runtimeLabel?: string; line: number; plainMessage: string; rawError: string }
  | { kind: 'logic-mismatch'; mode: 'sandbox' | 'preview'; runtimeLabel?: string; inputLabel?: string; expected: string; actual: string; stdout?: string; testResults?: TestResult[] }
  | { kind: 'timeout'; mode: 'sandbox'; runtimeLabel?: string; message: string }
  | { kind: 'system-error'; mode: 'sandbox' | 'preview'; runtimeLabel?: string; message: string };

export interface ExecutionAdapter {
  readonly mode: 'sandbox' | 'preview';
  run(language: SupportedLanguage, code: string, tests?: TestCase[], stdin?: string): Promise<ExecutionResult>;
}

export interface LearnerPreferences {
  onboardingCompleted: boolean;
  selectedGoal: GoalId;
  experiencePrior: ExperiencePrior;
  activeTrackId: string;
  dailyGoalMinutes: 5 | 10 | 15 | 20;
  pendingDailyGoalMinutes: 5 | 10 | 15 | 20 | null;
  pendingGoalEffectiveDate: string | null;
  streakEnabled: boolean;
  streakDays: number;
  graceDayUsedWeek: string | null;
  lastGoalMetDate: string | null;
  editorFontSize: number;
  editorTabSize: 2 | 4;
  editorLineNumbers: boolean;
  editorDarkWell: boolean;
  reduceMotion: boolean;
  soundEnabled: boolean;
}

export interface ConceptProgressRecord {
  conceptId: string;
  state: MasteryState;
  predictPasses: number;
  arrangePasses: number;
  modifyPasses: number;
  producePasses: number;
  firstProducePassAt: string | null;
  lastProducePassAt: string | null;
  consecutiveMisses: number;
  totalAttempts: number;
  unassistedBugFixes: number;
  reviewIntervalIndex: number;
  nextReviewDate: string | null;
  recommendedReview: boolean;
}

export interface LessonProgressRecord {
  lessonId: string;
  completed: boolean;
  currentStepIndex: number;
  completedAt: string | null;
}

export interface XpLedgerEntry {
  eventId: string;
  source: string;
  label: string;
  amount: number;
  creditMultiplier: number;
  createdAt: string;
}

export interface ProjectMilestoneRecord {
  projectId: string;
  milestoneId: string;
  visiblePassed: boolean;
  hiddenPassed: boolean;
  selfMarkedExplored: boolean;
  savedCode: string;
  verifiedAt: string | null;
}

export interface LearningEventRecord {
  eventId: string;
  eventType:
    | 'exercise_attempted'
    | 'hint_opened'
    | 'refresher_shown'
    | 'spaced_review_completed'
    | 'unit_skip_attempted'
    | 'project_milestone_checked'
    | 'xp_ledger_written'
    | 'system_timeout';
  conceptId: string | null;
  metadata: Record<string, unknown>;
  createdAt: string;
}

export interface UnitSkipRecord {
  unitId: string;
  passed: boolean;
  failedLaterFirstTwo: boolean;
  attemptedAt: string;
}

export interface DailyMinutesRecord {
  date: string;
  minutes: number;
  goalMinutesSnapshot: number;
}

export interface JourneyState {
  lastActiveAt: string;
  visitedTabs: {
    home?: string;
    learn?: string;
    practice?: string;
    projects?: string;
    profile?: string;
  };
  completedTours: string[];
  dismissedTours: string[];
  tourVersion: number;
  lastActivitySummary?: string | null;
}

export interface LearnerStateSnapshot {
  preferences: LearnerPreferences;
  concepts: Record<string, ConceptProgressRecord>;
  lessons: Record<string, LessonProgressRecord>;
  xpLedger: XpLedgerEntry[];
  dailyMinutes: Record<string, DailyMinutesRecord>;
  projects: Record<string, ProjectMilestoneRecord>; // key: `${projectId}:${milestoneId}`
  events: LearningEventRecord[];
  unitSkips: Record<string, UnitSkipRecord>;
  journey?: JourneyState;
}

export interface BadgeStatus {
  id: string;
  title: string;
  rule: string;
  earned: boolean;
  earnedDetail: string;
}

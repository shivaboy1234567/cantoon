import express from 'express';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import { z } from 'zod';
import { requireAuth, type AuthRequest } from './src/middleware/auth.ts';
import { loadLearnerSnapshot, syncLearnerSnapshot, resetLearnerProgress } from './src/db/cantoon.ts';
import type { LearnerStateSnapshot } from './src/types/cantoon.ts';
import {
  checkExecutionRateLimit,
  detectAvailableRuntimes,
  executeCodeInSandbox,
} from './server/codeRunner.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json({ limit: '1mb' }));

const goalEnum = z.enum(['scratch', 'web', 'data', 'app', 'systems']);
const experienceEnum = z.enum(['brand-new', 'basics', 'small-things', 'other-lang']);
const masteryEnum = z.enum(['not-started', 'getting-comfortable', 'practising', 'mastered']);
const minutesEnum = z.union([z.literal(5), z.literal(10), z.literal(15), z.literal(20)]);

const snapshotSchema = z.object({
  preferences: z.object({
    onboardingCompleted: z.boolean(),
    selectedGoal: goalEnum,
    experiencePrior: experienceEnum,
    activeTrackId: z.string().max(80),
    dailyGoalMinutes: minutesEnum,
    pendingDailyGoalMinutes: minutesEnum.nullable(),
    pendingGoalEffectiveDate: z.string().max(20).nullable(),
    streakEnabled: z.boolean(),
    streakDays: z.number().int().min(0).max(10000),
    graceDayUsedWeek: z.string().max(20).nullable(),
    lastGoalMetDate: z.string().max(20).nullable(),
    editorFontSize: z.number().int().min(13).max(18),
    editorTabSize: z.union([z.literal(2), z.literal(4)]),
    editorLineNumbers: z.boolean(),
    editorDarkWell: z.boolean(),
    reduceMotion: z.boolean(),
    soundEnabled: z.boolean(),
  }),
  concepts: z.record(
    z.string().max(80),
    z.object({
      conceptId: z.string().max(80),
      state: masteryEnum,
      predictPasses: z.number().int().min(0),
      arrangePasses: z.number().int().min(0),
      modifyPasses: z.number().int().min(0),
      producePasses: z.number().int().min(0),
      firstProducePassAt: z.string().nullable(),
      lastProducePassAt: z.string().nullable(),
      consecutiveMisses: z.number().int().min(0),
      totalAttempts: z.number().int().min(0),
      unassistedBugFixes: z.number().int().min(0),
      reviewIntervalIndex: z.number().int().min(0).max(10),
      nextReviewDate: z.string().max(20).nullable(),
      recommendedReview: z.boolean(),
    }),
  ),
  lessons: z.record(
    z.string().max(80),
    z.object({
      lessonId: z.string().max(80),
      completed: z.boolean(),
      currentStepIndex: z.number().int().min(0),
      completedAt: z.string().nullable(),
    }),
  ),
  xpLedger: z
    .array(
      z.object({
        eventId: z.string().max(120),
        source: z.string().max(80),
        label: z.string().max(160),
        amount: z.number().int().min(0).max(500),
        creditMultiplier: z.number().min(0).max(1),
        createdAt: z.string(),
      }),
    )
    .max(200),
  dailyMinutes: z.record(
    z.string().max(20),
    z.object({
      date: z.string().max(20),
      minutes: z.number().min(0).max(1440),
      goalMinutesSnapshot: z.number().int().min(5).max(20),
    }),
  ),
  projects: z.record(
    z.string().max(160),
    z.object({
      projectId: z.string().max(80),
      milestoneId: z.string().max(80),
      visiblePassed: z.boolean(),
      hiddenPassed: z.boolean(),
      selfMarkedExplored: z.boolean(),
      savedCode: z.string().max(12000),
      verifiedAt: z.string().nullable(),
    }),
  ),
  events: z
    .array(
      z.object({
        eventId: z.string().max(120),
        eventType: z.enum([
          'exercise_attempted',
          'hint_opened',
          'refresher_shown',
          'spaced_review_completed',
          'unit_skip_attempted',
          'project_milestone_checked',
          'xp_ledger_written',
          'system_timeout',
        ]),
        conceptId: z.string().max(80).nullable(),
        metadata: z.record(z.string(), z.unknown()),
        createdAt: z.string(),
      }),
    )
    .max(200),
  unitSkips: z.record(
    z.string().max(80),
    z.object({
      unitId: z.string().max(80),
      passed: z.boolean(),
      failedLaterFirstTwo: z.boolean(),
      attemptedAt: z.string(),
    }),
  ),
  journey: z
    .object({
      lastActiveAt: z.string().max(40),
      visitedTabs: z
        .object({
          home: z.string().max(40).optional(),
          learn: z.string().max(40).optional(),
          practice: z.string().max(40).optional(),
          projects: z.string().max(40).optional(),
          profile: z.string().max(40).optional(),
        })
        .optional()
        .default({}),
      completedTours: z.array(z.string().max(40)).max(20),
      dismissedTours: z.array(z.string().max(40)).max(20),
      tourVersion: z.number().int().min(0).max(100),
      lastActivitySummary: z.string().max(160).nullable().optional(),
    })
    .optional(),
});

app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

const executeSchema = z.object({
  language: z.enum(['python', 'javascript', 'c', 'cpp', 'java', 'go', 'rust']),
  code: z.string().max(20_000),
  stdin: z.string().max(4_000).optional(),
  tests: z
    .array(
      z.object({
        id: z.string().max(80),
        label: z.string().max(160),
        input: z.string().max(4_000).optional(),
        expected: z.string().max(4_000),
        hidden: z.boolean().optional(),
        caseInsensitive: z.boolean().optional(),
        checkVar: z
          .object({
            name: z.string().regex(/^[a-zA-Z_]\w*$/).max(64),
            equals: z.union([z.string().max(200), z.number().finite(), z.boolean()]).optional(),
          })
          .optional(),
      }),
    )
    .max(12)
    .optional(),
});

app.get('/api/runtimes', async (_req, res) => {
  try {
    const runtimes = await detectAvailableRuntimes();
    res.json({ runtimes });
  } catch (error) {
    console.error('GET /api/runtimes failed:', error);
    res.status(500).json({ error: 'Could not detect available language runtimes.' });
  }
});

app.post('/api/execute', async (req, res) => {
  const clientIp = (req.ip || req.socket.remoteAddress || 'unknown').slice(0, 64);
  if (!checkExecutionRateLimit(clientIp)) {
    res.status(429).json({
      kind: 'system-error',
      mode: 'sandbox',
      message: 'Too many code runs in a minute. Wait a few seconds and try again.',
    });
    return;
  }
  const parsed = executeSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      kind: 'system-error',
      mode: 'sandbox',
      message: 'Invalid execution request payload.',
    });
    return;
  }
  try {
    const result = await executeCodeInSandbox(parsed.data);
    res.json(result);
  } catch (error) {
    console.error('POST /api/execute failed:', error);
    res.status(500).json({
      kind: 'system-error',
      mode: 'sandbox',
      message: 'The code runner hit an unexpected error. Please try again.',
    });
  }
});

app.get('/api/learner/state', requireAuth, async (req: AuthRequest, res) => {
  try {
    const uid = req.user!.uid;
    const email = req.user!.email ?? `${uid}@cantoon.local`;
    const name = typeof req.user!.name === 'string' ? req.user!.name : undefined;
    const snapshot = await loadLearnerSnapshot(uid, email, name);
    res.json(snapshot);
  } catch (error) {
    console.error('GET /api/learner/state failed:', error);
    res.status(500).json({ error: 'Could not load your saved progress right now.' });
  }
});

app.put('/api/learner/state', requireAuth, async (req: AuthRequest, res) => {
  const parsed = snapshotSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid progress payload.' });
    return;
  }
  try {
    const uid = req.user!.uid;
    const email = req.user!.email ?? `${uid}@cantoon.local`;
    const name = typeof req.user!.name === 'string' ? req.user!.name : undefined;
    await syncLearnerSnapshot(uid, email, parsed.data as LearnerStateSnapshot, name);
    res.json({ ok: true });
  } catch (error) {
    console.error('PUT /api/learner/state failed:', error);
    res.status(500).json({ error: 'Could not save your progress right now.' });
  }
});

app.post('/api/learner/reset', requireAuth, async (req: AuthRequest, res) => {
  try {
    const uid = req.user!.uid;
    await resetLearnerProgress(uid);
    res.json({ ok: true });
  } catch (error) {
    console.error('POST /api/learner/reset failed:', error);
    res.status(500).json({ error: 'Could not reset progress right now.' });
  }
});

function resolvePort(): number {
  const portFlagIdx = process.argv.indexOf('--port');
  if (portFlagIdx !== -1 && process.argv[portFlagIdx + 1]) {
    const cliPort = Number(process.argv[portFlagIdx + 1]);
    if (Number.isInteger(cliPort) && cliPort > 0 && cliPort < 65536) {
      return cliPort;
    }
  }
  const envPort = process.env['PORT'];
  const nginxPort = process.env['NGINX_PORT'];
  if (envPort && envPort !== nginxPort) {
    const parsed = Number(envPort);
    if (Number.isInteger(parsed) && parsed > 0 && parsed < 65536) {
      return parsed;
    }
  }
  const fallback = Number(process.env['DEFAULT_APP_PORT'] ?? 3000);
  return Number.isInteger(fallback) && fallback > 0 && fallback < 65536 ? fallback : 3000;
}

const PORT = resolvePort();

async function startServer() {
  if (process.env['NODE_ENV'] !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.use((_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Cantoon server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});

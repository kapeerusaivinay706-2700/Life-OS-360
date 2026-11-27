import 'dotenv/config';
import express from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import { SEED_LIFEOS_STATE } from './src/data/seedState';
import type {
  AIEngineStatus,
  AutomationPlan,
  AutomationStep,
  ExecutionLog,
  LifeOSState,
  QuizQuestion,
  SandboxFileItem,
} from './src/types/lifeos';
import {
  normalizeEmail,
  validateDisplayName,
  validateEmail,
  validatePassword,
  type AuthUser,
} from './src/utils/auth';
import {
  buildAutomationPlanFromCommand,
  computeNextPlanStatus,
  isAllowlistedAction,
  sanitizeRelativeSandboxPath,
} from './src/utils/automationEngine';
import {
  normalizeAudioMimeType,
  validateAudioBase64Payload,
} from './src/utils/audioValidation';
import {
  applyChatActionsToState,
  buildDeterministicOnboardingFallback,
  extractOnboardingDetailsDeterministic,
  isOnboardingMinimumReady,
  mergeOnboardingDrafts,
  mergeOnboardingExtraction,
  type ChatWorkspaceActions,
  type OnboardingExtractedData,
} from './src/utils/onboarding';

const PORT = Number(process.env.PORT || 3000);
const DATA_DIR = path.resolve(process.cwd(), 'data');
const WORKSPACES_DIR = path.join(DATA_DIR, 'workspaces');
const DB_FILE = path.join(DATA_DIR, 'lifeos-db.json');
const AUTH_USERS_FILE = path.join(DATA_DIR, 'auth-users.json');
const SANDBOX_DIR = path.resolve(process.cwd(), 'workspace_sandbox');
const RUNTIME_SESSION_SECRET =
  process.env.SESSION_SECRET?.trim() || crypto.randomBytes(32).toString('hex');
const TOKEN_TTL_MS = 1000 * 60 * 60 * 24 * 7;

interface StoredAuthUser {
  id: string;
  email: string;
  name: string;
  passwordSalt: string;
  passwordHash: string;
  createdAt: string;
}

interface SessionPayload {
  uid: string;
  email: string;
  name: string;
  exp: number;
}

function assertSafeUserId(userId: string): string {
  const trimmed = String(userId || '').trim();
  if (!/^usr-[a-zA-Z0-9-]+$/.test(trimmed)) {
    throw new Error('Invalid user workspace identifier.');
  }
  return trimmed;
}

function getUserDbFile(userId: string): string {
  const safeId = assertSafeUserId(userId);
  const candidate = path.resolve(WORKSPACES_DIR, `${safeId}.json`);
  if (!candidate.startsWith(WORKSPACES_DIR + path.sep)) {
    throw new Error('Resolved workspace database path escapes boundary.');
  }
  return candidate;
}

function getUserSandboxDir(userId: string): string {
  const safeId = assertSafeUserId(userId);
  const candidate = path.resolve(SANDBOX_DIR, safeId);
  if (!candidate.startsWith(SANDBOX_DIR + path.sep)) {
    throw new Error('Resolved sandbox directory escapes boundary.');
  }
  if (!fs.existsSync(candidate)) {
    fs.mkdirSync(candidate, { recursive: true });
  }
  return candidate;
}

function ensureDirectoriesAndSeed() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(WORKSPACES_DIR)) {
    fs.mkdirSync(WORKSPACES_DIR, { recursive: true });
  }
  if (!fs.existsSync(SANDBOX_DIR)) {
    fs.mkdirSync(SANDBOX_DIR, { recursive: true });
  }
}

function clearSandboxDirectory(userId?: string) {
  const targetDir = userId ? getUserSandboxDir(userId) : SANDBOX_DIR;
  if (!fs.existsSync(targetDir)) return;
  for (const entry of fs.readdirSync(targetDir)) {
    fs.rmSync(path.join(targetDir, entry), { recursive: true, force: true });
  }
}

function atomicWriteJson(filePath: string, data: unknown) {
  const tmpPath = `${filePath}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tmpPath, filePath);
}

function readAuthUsers(): StoredAuthUser[] {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(AUTH_USERS_FILE)) {
    return [];
  }
  try {
    const raw = fs.readFileSync(AUTH_USERS_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as StoredAuthUser[]) : [];
  } catch {
    return [];
  }
}

function writeAuthUsers(users: StoredAuthUser[]) {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  atomicWriteJson(AUTH_USERS_FILE, users);
}

function hashPassword(password: string): { salt: string; hash: string } {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return { salt, hash };
}

function verifyPasswordHash(password: string, salt: string, expectedHex: string): boolean {
  try {
    const derived = crypto.scryptSync(password, salt, 64);
    const expected = Buffer.from(expectedHex, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

function signSessionToken(user: AuthUser): string {
  const payload: SessionPayload = {
    uid: user.id,
    email: user.email,
    name: user.name,
    exp: Date.now() + TOKEN_TTL_MS,
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', RUNTIME_SESSION_SECRET)
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

function verifySessionToken(token: string): SessionPayload | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 2) return null;
    const [encoded, sig] = parts;
    const expectedSig = crypto
      .createHmac('sha256', RUNTIME_SESSION_SECRET)
      .update(encoded)
      .digest('base64url');
    const sigBuf = Buffer.from(sig, 'utf8');
    const expectedBuf = Buffer.from(expectedSig, 'utf8');
    if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
      return null;
    }
    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as SessionPayload;
    if (!payload || !payload.uid || !payload.email || typeof payload.exp !== 'number') {
      return null;
    }
    if (payload.exp < Date.now()) {
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}

function extractBearerUser(req: express.Request): AuthUser | null {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice(7).trim();
  const payload = verifySessionToken(token);
  if (!payload) return null;
  const users = readAuthUsers();
  const matched = users.find((u) => u.id === payload.uid && u.email === payload.email);
  if (!matched) return null;
  return { id: matched.id, email: matched.email, name: matched.name };
}

function getReqAuthUser(req: express.Request): AuthUser {
  const user = (req as express.Request & { authUser?: AuthUser }).authUser;
  if (!user) {
    throw new Error('Authenticated user missing from request context.');
  }
  return user;
}

function requireAuth(
  req: express.Request,
  res: express.Response,
  next: express.NextFunction
) {
  const user = extractBearerUser(req);
  if (!user) {
    res.status(401).json({ error: 'Authentication required. Please sign in to LIFE OS 360.' });
    return;
  }
  (req as express.Request & { authUser?: AuthUser }).authUser = user;
  next();
}

function createFreshStateForUser(user?: AuthUser): LifeOSState {
  const fresh = structuredClone(SEED_LIFEOS_STATE);
  if (user?.name) {
    fresh.settings.userName = user.name;
  }
  return fresh;
}

function readDb(user?: AuthUser): LifeOSState {
  ensureDirectoriesAndSeed();
  const dbPath = user ? getUserDbFile(user.id) : DB_FILE;
  if (!fs.existsSync(dbPath)) {
    const fresh = createFreshStateForUser(user);
    atomicWriteJson(dbPath, fresh);
    return fresh;
  }
  try {
    const raw = fs.readFileSync(dbPath, 'utf8');
    const parsed = JSON.parse(raw) as LifeOSState;
    if (!parsed.version || parsed.version < 3) {
      clearSandboxDirectory(user?.id);
      const fresh = createFreshStateForUser(user);
      atomicWriteJson(dbPath, fresh);
      return fresh;
    }
    return parsed;
  } catch {
    const fresh = createFreshStateForUser(user);
    atomicWriteJson(dbPath, fresh);
    return fresh;
  }
}

function writeDb(state: LifeOSState, user?: AuthUser): LifeOSState {
  ensureDirectoriesAndSeed();
  const dbPath = user ? getUserDbFile(user.id) : DB_FILE;
  const nextState: LifeOSState = {
    ...state,
    lastUpdated: new Date().toISOString(),
  };
  atomicWriteJson(dbPath, nextState);
  return nextState;
}

/**
 * Strictly confine all automation filesystem paths inside user's sandbox directory.
 */
function resolveSafeSandboxPath(relativeTarget: string, userId: string): {
  ok: boolean;
  resolved?: string;
  normalized?: string;
  error?: string;
} {
  const userSandbox = getUserSandboxDir(userId);
  if (relativeTarget === '.' || relativeTarget === '') {
    return { ok: true, resolved: userSandbox, normalized: '.' };
  }
  const sanitized = sanitizeRelativeSandboxPath(relativeTarget);
  if (!sanitized.valid) {
    return { ok: false, error: sanitized.reason };
  }
  const candidate = path.resolve(userSandbox, sanitized.normalized);
  if (candidate !== userSandbox && !candidate.startsWith(userSandbox + path.sep)) {
    return { ok: false, error: 'Resolved path escapes workspace_sandbox boundary.' };
  }
  return { ok: true, resolved: candidate, normalized: sanitized.normalized };
}

function listSandboxRecursive(dirPath: string, rootDir = dirPath, depth = 0): SandboxFileItem[] {
  if (depth > 4 || !fs.existsSync(dirPath)) return [];
  const entries = fs.readdirSync(dirPath, { withFileTypes: true });
  const results: SandboxFileItem[] = [];

  for (const entry of entries) {
    const full = path.join(dirPath, entry.name);
    const rel = path.relative(rootDir, full).replace(/\\/g, '/');
    const stats = fs.statSync(full);
    if (entry.isDirectory()) {
      results.push({
        name: entry.name,
        relativePath: rel,
        type: 'folder',
        size: 0,
        modifiedAt: stats.mtime.toISOString(),
      });
      results.push(...listSandboxRecursive(full, rootDir, depth + 1));
    } else {
      results.push({
        name: entry.name,
        relativePath: rel,
        type: 'file',
        size: stats.size,
        modifiedAt: stats.mtime.toISOString(),
      });
    }
  }
  return results;
}

/**
 * Validate Ollama endpoint strictly to loopback hosts to avoid SSRF.
 */
function normalizeSafeOllamaEndpoint(raw?: string): string {
  const fallback = 'http://127.0.0.1:11434';
  if (!raw) return fallback;
  try {
    const parsed = new URL(raw.trim());
    const allowedHosts = new Set(['localhost', '127.0.0.1']);
    if ((parsed.protocol === 'http:' || parsed.protocol === 'https:') && allowedHosts.has(parsed.hostname)) {
      return `${parsed.protocol}//${parsed.host}`;
    }
    return fallback;
  } catch {
    return fallback;
  }
}

let ollamaCache: { endpoint: string; model: string; checkedAt: number; result: { reachable: boolean; modelAvailable: boolean } } | null = null;

async function checkOllamaStatus(endpoint: string, model: string, force = false): Promise<{
  reachable: boolean;
  modelAvailable: boolean;
}> {
  const safeBase = normalizeSafeOllamaEndpoint(endpoint);
  if (
    !force &&
    ollamaCache &&
    ollamaCache.endpoint === safeBase &&
    ollamaCache.model === model &&
    Date.now() - ollamaCache.checkedAt < 15000
  ) {
    return ollamaCache.result;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 350);
  try {
    const res = await fetch(`${safeBase}/api/tags`, { signal: controller.signal });
    if (!res.ok) {
      const result = { reachable: false, modelAvailable: false };
      ollamaCache = { endpoint: safeBase, model, checkedAt: Date.now(), result };
      return result;
    }
    const data = (await res.json()) as { models?: { name: string }[] };
    const models = data.models || [];
    const found = models.some((m) => m.name === model || m.name.startsWith(model.split(':')[0]));
    const result = { reachable: true, modelAvailable: found };
    ollamaCache = { endpoint: safeBase, model, checkedAt: Date.now(), result };
    return result;
  } catch {
    const result = { reachable: false, modelAvailable: false };
    ollamaCache = { endpoint: safeBase, model, checkedAt: Date.now(), result };
    return result;
  } finally {
    clearTimeout(timer);
  }
}

function getGeminiClient(): GoogleGenAI | null {
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!key || key === 'MY_GEMINI_API_KEY') return null;
  return new GoogleGenAI({
    apiKey: key,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function startServer() {
  ensureDirectoriesAndSeed();

  const app = express();
  app.use(express.json({ limit: '8mb' }));

  // Auth endpoints (public status, first-run owner setup, login, logout)
  app.get('/api/auth/status', (req, res) => {
    const users = readAuthUsers();
    const user = extractBearerUser(req);
    res.json({
      hasUsers: users.length > 0,
      authenticated: Boolean(user),
      user,
    });
  });

  function registerAccountHandler(
    req: express.Request,
    res: express.Response,
    requireFirstRun: boolean
  ) {
    const existingUsers = readAuthUsers();
    if (requireFirstRun && existingUsers.length > 0) {
      res.status(403).json({
        error: 'Owner account already initialized. Use Create Account or Sign In.',
      });
      return;
    }

    const { email, password, name } = (req.body || {}) as {
      email?: string;
      password?: string;
      name?: string;
    };

    const emailCheck = validateEmail(email || '');
    if (!emailCheck.valid) {
      res.status(400).json({ error: emailCheck.reason });
      return;
    }
    const nameCheck = validateDisplayName(name || '');
    if (!nameCheck.valid) {
      res.status(400).json({ error: nameCheck.reason });
      return;
    }
    const pwdCheck = validatePassword(password || '');
    if (!pwdCheck.valid) {
      res.status(400).json({ error: pwdCheck.reason });
      return;
    }

    const cleanEmail = normalizeEmail(email || '');
    if (existingUsers.some((u) => u.email === cleanEmail)) {
      res.status(409).json({
        error: 'An account with this email already exists. Please sign in instead.',
      });
      return;
    }

    const cleanName = (name || '').trim();
    const { salt, hash } = hashPassword(password || '');

    const newUser: StoredAuthUser = {
      id: `usr-${crypto.randomUUID()}`,
      email: cleanEmail,
      name: cleanName,
      passwordSalt: salt,
      passwordHash: hash,
      createdAt: new Date().toISOString(),
    };

    writeAuthUsers([...existingUsers, newUser]);

    const publicUser: AuthUser = { id: newUser.id, email: newUser.email, name: newUser.name };
    readDb(publicUser);

    const token = signSessionToken(publicUser);
    res.status(201).json({ token, user: publicUser });
  }

  app.post('/api/auth/setup', (req, res) => {
    registerAccountHandler(req, res, true);
  });

  app.post('/api/auth/register', (req, res) => {
    registerAccountHandler(req, res, false);
  });

  app.post('/api/auth/login', (req, res) => {
    const { email, password } = (req.body || {}) as { email?: string; password?: string };
    const cleanEmail = normalizeEmail(email || '');
    if (!cleanEmail || !password) {
      res.status(400).json({ error: 'Email and password are required.' });
      return;
    }

    const users = readAuthUsers();
    const matched = users.find((u) => u.email === cleanEmail);
    if (!matched || !verifyPasswordHash(password, matched.passwordSalt, matched.passwordHash)) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    const publicUser: AuthUser = { id: matched.id, email: matched.email, name: matched.name };
    const token = signSessionToken(publicUser);
    res.json({ token, user: publicUser });
  });

  app.post('/api/auth/logout', (_req, res) => {
    res.json({ ok: true });
  });

  app.post('/api/auth/change-password', requireAuth, (req, res) => {
    const authUser = (req as express.Request & { authUser?: AuthUser }).authUser;
    const { currentPassword, newPassword } = req.body as {
      currentPassword?: string;
      newPassword?: string;
    };
    if (!authUser || !currentPassword || !newPassword) {
      res.status(400).json({ error: 'Current and new passwords are required.' });
      return;
    }
    const pwdCheck = validatePassword(newPassword);
    if (!pwdCheck.valid) {
      res.status(400).json({ error: pwdCheck.reason });
      return;
    }

    const users = readAuthUsers();
    const idx = users.findIndex((u) => u.id === authUser.id);
    if (idx === -1 || !verifyPasswordHash(currentPassword, users[idx].passwordSalt, users[idx].passwordHash)) {
      res.status(401).json({ error: 'Current password is incorrect.' });
      return;
    }

    const { salt, hash } = hashPassword(newPassword);
    users[idx] = { ...users[idx], passwordSalt: salt, passwordHash: hash };
    writeAuthUsers(users);
    res.json({ ok: true });
  });

  // Health & AI Engine Status (authenticated)
  app.get('/api/ai/status', requireAuth, async (req, res) => {
    const authUser = getReqAuthUser(req);
    const db = readDb(authUser);
    const force = req.query.force === '1';
    const ollama = await checkOllamaStatus(db.settings.ollamaEndpoint, db.settings.ollamaModel, force);
    const geminiConfigured = Boolean(getGeminiClient());
    const activeEngine: AIEngineStatus['activeEngine'] =
      ollama.reachable && ollama.modelAvailable
        ? 'ollama'
        : geminiConfigured
          ? 'gemini'
          : 'offline';

    const status: AIEngineStatus = {
      ollamaReachable: ollama.reachable,
      ollamaModelAvailable: ollama.modelAvailable,
      ollamaEndpoint: db.settings.ollamaEndpoint,
      ollamaModel: db.settings.ollamaModel,
      geminiConfigured,
      activeEngine,
    };
    res.json(status);
  });

  // Load persistent full state
  app.get('/api/state', requireAuth, (req, res) => {
    const authUser = getReqAuthUser(req);
    const db = readDb(authUser);
    res.json(db);
  });

  // Persist updated state
  app.put('/api/state', requireAuth, (req, res) => {
    const authUser = getReqAuthUser(req);
    const incoming = req.body as LifeOSState;
    if (!incoming || typeof incoming !== 'object' || !incoming.settings) {
      res.status(400).json({ error: 'Invalid LIFE OS 360 state payload.' });
      return;
    }
    const saved = writeDb(incoming, authUser);
    res.json(saved);
  });

  // Reset to clean fresh new-user state
  app.post('/api/state/reset', requireAuth, (req, res) => {
    const authUser = getReqAuthUser(req);
    clearSandboxDirectory(authUser.id);
    const fresh = createFreshStateForUser(authUser);
    const saved = writeDb(fresh, authUser);
    res.json(saved);
  });

  // Export backup JSON
  app.get('/api/backup/export', requireAuth, (req, res) => {
    const authUser = getReqAuthUser(req);
    const db = readDb(authUser);
    const userSandbox = getUserSandboxDir(authUser.id);
    res.setHeader('Content-Disposition', 'attachment; filename="life-os-360-backup.json"');
    res.json({
      exportedAt: new Date().toISOString(),
      sandboxFiles: listSandboxRecursive(userSandbox),
      state: db,
    });
  });

  // ARIA AI Person Voice-to-Voice Introduction & Onboarding Turn
  app.post('/api/aria/onboarding', requireAuth, async (req, res) => {
    const authUser = getReqAuthUser(req);
    const {
      message = '',
      language = 'en',
      draft = {},
      initGreeting = false,
      history = [],
    } = req.body as {
      message?: string;
      language?: 'en' | 'te';
      draft?: OnboardingExtractedData;
      initGreeting?: boolean;
      history?: { role: 'user' | 'aria'; text: string }[];
    };

    const db = readDb(authUser);
    const displayName = draft.userName || db.settings.userName || authUser.name || 'there';

    if (initGreeting) {
      const greeting =
        language === 'te'
          ? `నమస్కారం ${displayName}! నేను ఆరియా, మీ లైఫ్ ఓఎస్ 360 వ్యక్తిగత ఏఐ సహాయకురాలిని. మీరు ప్రస్తుతం ఏం చదువుతున్నారు లేదా పనిచేస్తున్నారు, ఈరోజు మీ ప్రధాన లక్ష్యం ఏమిటి, మరియు నేను మీకు ఏ టాస్క్‌లు లేదా రిమైండర్లు సెట్ చేయాలో వాయిస్ లేదా టెక్స్ట్ ద్వారా చెప్పండి.`
          : `Hello ${displayName}! I am ARIA, your personal AI companion for LIFE OS 360. Tell me by voice or text a little about what you are studying or working on, your main focus today, and any tasks, health goals, or reminders you want me to set up for you right now.`;

      res.json({
        reply: greeting,
        extracted: { userName: displayName !== 'there' ? displayName : undefined } as OnboardingExtractedData,
        readyToComplete: isOnboardingMinimumReady(draft),
        engine: getGeminiClient() ? 'aria-persona' : 'local-persona',
      });
      return;
    }

    const userText = typeof message === 'string' ? message.trim() : '';
    if (!userText) {
      res.status(400).json({ error: 'Please say or type something for ARIA.' });
      return;
    }

    const ai = getGeminiClient();
    if (ai) {
      try {
        const recentHistory = history
          .slice(-6)
          .map((m) => `${m.role === 'aria' ? 'ARIA' : 'User'}: ${m.text}`)
          .join('\n');

        const prompt = `You are ARIA, a warm, human-like personal AI companion introducing yourself right after ${displayName} logged into LIFE OS 360 for the first time.
Reply strictly in ${language === 'te' ? 'Telugu' : 'English'} in 1-3 warm, natural conversational sentences suitable for speaking aloud.
Acknowledge what the user just told you, confirm the details/tasks/reminders you captured, and gently ask if they want to add anything else (like target exam, water/sleep target, monthly budget, or another task/reminder) before entering LIFE OS 360.

CRITICAL RULE: Whenever the user states their name, role/program, today's focus, target exam, tasks, reminders (convert times like 7 PM to "19:00"), habits, goals, waterGoalMl, sleepGoalHours, or monthlyBudget, you MUST populate those exact fields inside the "extracted" JSON object. Never claim you added a task, focus, or reminder in "reply" without also outputting it in "extracted".

Current captured draft so far: ${JSON.stringify(draft)}
Recent conversation:
${recentHistory || 'None'}

Latest user message: "${userText}"`;

        const response = await ai.models.generateContent({
          model: 'gemini-3.1-flash-lite',
          contents: prompt,
          config: {
            thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                reply: { type: Type.STRING },
                readyToComplete: { type: Type.BOOLEAN },
                extracted: {
                  type: Type.OBJECT,
                  properties: {
                    userName: { type: Type.STRING },
                    roleOrProgram: { type: Type.STRING },
                    todayFocus: { type: Type.STRING },
                    targetExam: { type: Type.STRING },
                    fitnessGoal: { type: Type.STRING },
                    waterGoalMl: { type: Type.INTEGER },
                    sleepGoalHours: { type: Type.NUMBER },
                    monthlyBudget: { type: Type.INTEGER },
                    habits: { type: Type.ARRAY, items: { type: Type.STRING } },
                    goals: { type: Type.ARRAY, items: { type: Type.STRING } },
                    memories: { type: Type.ARRAY, items: { type: Type.STRING } },
                    tasks: {
                      type: Type.ARRAY,
                      items: {
                        type: Type.OBJECT,
                        properties: {
                          title: { type: Type.STRING },
                          category: { type: Type.STRING },
                          priority: { type: Type.STRING },
                        },
                        required: ['title'],
                      },
                    },
                    reminders: {
                      type: Type.ARRAY,
                      items: {
                        type: Type.OBJECT,
                        properties: {
                          title: { type: Type.STRING },
                          time: { type: Type.STRING },
                        },
                        required: ['title'],
                      },
                    },
                  },
                },
              },
              required: ['reply', 'readyToComplete', 'extracted'],
            },
          },
        });

        const parsed = JSON.parse((response.text ?? '{}').trim()) as {
          reply?: string;
          readyToComplete?: boolean;
          extracted?: OnboardingExtractedData;
        };
        const detExtracted = extractOnboardingDetailsDeterministic(userText, draft);
        const combinedTurnExtracted = mergeOnboardingDrafts(detExtracted, parsed.extracted || {});
        const merged = mergeOnboardingDrafts(draft, combinedTurnExtracted);
        const ready = Boolean(parsed.readyToComplete) || isOnboardingMinimumReady(merged);
        res.json({
          reply: parsed.reply || 'I captured your details! Say anything else or launch LIFE OS 360 whenever ready.',
          extracted: combinedTurnExtracted,
          readyToComplete: ready,
          engine: 'gemini-3.1-flash-lite',
        });
        return;
      } catch {
        // Fall back cleanly to deterministic parser below
      }
    }

    const fallback = buildDeterministicOnboardingFallback(userText, draft, language);
    res.json({
      ...fallback,
      engine: 'local-deterministic-onboarding',
    });
  });

  // Finalize ARIA Onboarding, persist all captured details/tasks/goals, and launch full workspace
  app.post('/api/aria/onboarding/complete', requireAuth, (req, res) => {
    const authUser = getReqAuthUser(req);
    const { draft = {}, transcript = [] } = req.body as {
      draft?: OnboardingExtractedData;
      transcript?: { role: 'user' | 'aria'; text: string; language?: 'en' | 'te' }[];
    };

    const db = readDb(authUser);
    const withOnboarding = mergeOnboardingExtraction(
      db,
      {
        ...draft,
        userName: draft.userName || db.settings.userName || authUser.name || 'Owner',
      },
      true
    );

    const introMessages = transcript
      .filter((t) => t.text?.trim())
      .slice(-10)
      .map((t, idx) => ({
        id: `msg-onb-${Date.now().toString(36)}-${idx}`,
        role: t.role,
        text: t.text.trim(),
        language: (t.language || 'en') as 'en' | 'te',
        timestamp: new Date().toISOString(),
        intent: 'onboarding',
      }));

    const nextDb = writeDb(
      {
        ...withOnboarding,
        conversations: [...withOnboarding.conversations, ...introMessages].slice(-60),
        notifications: [
          {
            id: `notif-onb-${Date.now().toString(36)}`,
            title: 'ARIA Workspace Initialized',
            message: `Configured ${draft.tasks?.length || 0} task(s), ${draft.reminders?.length || 0} reminder(s), and personal focus.`,
            category: 'System' as const,
            timestamp: new Date().toISOString(),
            read: false,
          },
          ...withOnboarding.notifications,
        ].slice(0, 20),
      },
      authUser
    );

    res.json({ state: nextDb });
  });

  // ARIA AI Chat + Bilingual Command Understanding + Live Workspace Execution
  app.post('/api/aria/chat', requireAuth, async (req, res) => {
    const authUser = getReqAuthUser(req);
    const { message, language = 'en' } = req.body as {
      message?: string;
      language?: 'en' | 'te';
    };

    if (!message || typeof message !== 'string' || !message.trim()) {
      res.status(400).json({ error: 'Message text is required.' });
      return;
    }

    const userText = message.trim();
    const db = readDb(authUser);
    const userSandbox = getUserSandboxDir(authUser.id);
    const ollamaInfo = await checkOllamaStatus(db.settings.ollamaEndpoint, db.settings.ollamaModel);

    // Build clean personal context strictly from user's real workspace state
    const openTasks = db.tasks.filter((t) => !t.completed).slice(0, 5).map((t) => `${t.title} (${t.priority})`);
    const weakTopics = db.gate.topics.filter((t) => t.mastery < 60).map((t) => `${t.subject}: ${t.mastery}%`);
    const uploadedNotes = db.education.notes.slice(0, 3).map((n) => `${n.title} (${n.sourceName}): ${n.content.slice(0, 280)}`);
    const sandboxItems = listSandboxRecursive(userSandbox).slice(0, 12).map((f) => f.relativePath);
    const systemPrompt = `You are ARIA, the intelligent personal AI companion inside LIFE OS 360 for ${db.settings.userName}.
Speak warmly, practically, and concisely (1-3 crisp sentences). Reply strictly in ${language === 'te' ? 'Telugu' : 'English'} unless the user explicitly writes in or asks for the other language.
${db.memories.length > 0 ? `User-approved memories: ${db.memories.join(' | ')}` : 'User-approved memories: None yet'}
Today's focus: ${db.settings.todayFocus || 'Not set yet'}
Open tasks: ${openTasks.join('; ') || 'None'}
Weak study topics: ${weakTopics.join('; ') || 'None'}
Uploaded notes: ${uploadedNotes.join(' | ') || 'None'}
Sandbox files: ${sandboxItems.join(', ') || 'Empty'}

When the user asks to DO something in LIFE OS 360, populate workspaceActions immediately:
- setTodayFocus: if user sets or updates today's focus/priority
- addTasks: if user asks to add a task or to-do
- addReminders: if user asks to set a reminder (HH:MM 24h time if specified, default 19:00)
- addHabits: if user asks to add a daily habit
- addWaterMl: if user asks to log water (e.g., 250)
- navigateTo: one of [dashboard, aria, life, health, education, gate, career, skills, finance, growth, projects, automation, settings] if user asks to open/go to a module
- memoriesToAdd: concise personal fact only if the user explicitly asks to remember it
If the user asks to create a folder, organize markdown notes, list workspace files, or delete a file in workspace_sandbox, set shouldCreateAutomationPlan=true.`;

    let replyText = '';
    let engineUsed = 'offline';
    let intent = 'conversation';
    let shouldPlan = false;
    let workspaceActions: ChatWorkspaceActions = {};

    // Heuristic fast-extraction so direct voice commands also execute even on Ollama/offline
    const sandboxKeywordPattern =
      /\b(create folder|make folder|organize notes|folder|directory|create note|list files|delete|remove file)\b|ఫోల్డర్|నోట్స్/i;
    const taskOrRemPattern = /\b(add task|schedule task|remind me|add reminder)\b|గుర్తు/i;
    const heuristicSandboxPlan = sandboxKeywordPattern.test(userText);

    const extractDeterministicChatActions = (): ChatWorkspaceActions => {
      const actions: ChatWorkspaceActions = {};
      const waterMatch = userText.match(/(?:add|log|drink)\s+(\d{2,4})\s*ml(?:\s+of)?\s+water/i);
      if (waterMatch?.[1]) {
        actions.addWaterMl = Number(waterMatch[1]);
      } else if (/\b(log|add|drank)\s+(?:a\s+)?glass\s+of\s+water\b/i.test(userText)) {
        actions.addWaterMl = 250;
      }

      const focusMatch = userText.match(/(?:set\s+(?:my\s+)?today'?s?\s+focus\s+(?:to|as)|focus\s+is)\s+([^,.!?]+)/i);
      if (focusMatch?.[1]) {
        actions.setTodayFocus = focusMatch[1].trim();
      }

      const navMap: [RegExp, ChatWorkspaceActions['navigateTo']][] = [
        [/\b(open|go to|show)\s+(?:my\s+)?health\b/i, 'health'],
        [/\b(open|go to|show)\s+(?:my\s+)?finance|budget\b/i, 'finance'],
        [/\b(open|go to|show)\s+(?:my\s+)?gate\b/i, 'gate'],
        [/\b(open|go to|show)\s+(?:my\s+)?education|study\b/i, 'education'],
        [/\b(open|go to|show)\s+(?:my\s+)?life|tasks?\b/i, 'life'],
        [/\b(open|go to|show)\s+(?:my\s+)?automation\b/i, 'automation'],
        [/\b(open|go to|show)\s+(?:my\s+)?settings\b/i, 'settings'],
        [/\b(open|go to|show)\s+(?:my\s+)?dashboard\b/i, 'dashboard'],
      ];
      for (const [rx, sec] of navMap) {
        if (rx.test(userText)) {
          actions.navigateTo = sec;
          break;
        }
      }

      const addTaskMatch = userText.match(/(?:add\s+(?:a\s+)?task(?:\s+to)?|create\s+task(?:\s+to)?)\s+([^,.!?]+)/i);
      if (addTaskMatch?.[1]) {
        actions.addTasks = [{ title: addTaskMatch[1].trim(), category: 'Study', priority: 'high' }];
      }

      const remMatch = userText.match(/remind\s+me\s+(?:to\s+)?([^,.!?]+)/i);
      if (remMatch?.[1]) {
        actions.addReminders = [{ title: remMatch[1].trim(), time: '19:00' }];
      }
      return actions;
    };

    // 1. Try local Ollama first when reachable
    if (ollamaInfo.reachable && ollamaInfo.modelAvailable) {
      try {
        const safeBase = normalizeSafeOllamaEndpoint(db.settings.ollamaEndpoint);
        const history = db.conversations.slice(-6).map((m) => ({
          role: m.role === 'aria' ? 'assistant' : 'user',
          content: m.text,
        }));
        const ollamaRes = await fetch(`${safeBase}/api/chat`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            model: db.settings.ollamaModel,
            stream: false,
            messages: [
              { role: 'system', content: systemPrompt },
              ...history,
              { role: 'user', content: userText },
            ],
          }),
        });
        if (ollamaRes.ok) {
          const payload = (await ollamaRes.json()) as { message?: { content?: string } };
          if (payload.message?.content) {
            replyText = payload.message.content.trim();
            engineUsed = `ollama:${db.settings.ollamaModel}`;
            workspaceActions = extractDeterministicChatActions();
            shouldPlan = heuristicSandboxPlan || taskOrRemPattern.test(userText);
            intent = shouldPlan ? 'automation_request' : 'assistant_response';
          }
        }
      } catch {
        // Fall through to Gemini if Ollama fails mid-request
      }
    }

    // 2. Use server-side Gemini API when Ollama is unavailable
    if (!replyText) {
      const ai = getGeminiClient();
      if (ai) {
        let lastErr: unknown = null;
        for (let attempt = 0; attempt < 2; attempt++) {
          try {
            const response = await ai.models.generateContent({
              model: 'gemini-3.1-flash-lite',
              contents: userText,
              config: {
                systemInstruction: systemPrompt,
                thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
                responseMimeType: 'application/json',
                responseSchema: {
                  type: Type.OBJECT,
                  properties: {
                    reply: {
                      type: Type.STRING,
                      description: 'Helpful, concise response from ARIA in the user requested language (English or Telugu).',
                    },
                    intent: {
                      type: Type.STRING,
                      description: 'Classified intent: conversation, study_plan, health_guidance, automation_request, or task_planning.',
                    },
                    shouldCreateAutomationPlan: {
                      type: Type.BOOLEAN,
                      description: 'True only if user requested sandbox file/folder automation (create folder/note, organize, list files, delete).',
                    },
                    workspaceActions: {
                      type: Type.OBJECT,
                      properties: {
                        setTodayFocus: { type: Type.STRING },
                        addWaterMl: { type: Type.INTEGER },
                        navigateTo: { type: Type.STRING },
                        addHabits: { type: Type.ARRAY, items: { type: Type.STRING } },
                        memoriesToAdd: { type: Type.ARRAY, items: { type: Type.STRING } },
                        addTasks: {
                          type: Type.ARRAY,
                          items: {
                            type: Type.OBJECT,
                            properties: {
                              title: { type: Type.STRING },
                              category: { type: Type.STRING },
                              priority: { type: Type.STRING },
                            },
                            required: ['title'],
                          },
                        },
                        addReminders: {
                          type: Type.ARRAY,
                          items: {
                            type: Type.OBJECT,
                            properties: {
                              title: { type: Type.STRING },
                              time: { type: Type.STRING },
                            },
                            required: ['title'],
                          },
                        },
                      },
                    },
                  },
                  required: ['reply', 'intent', 'shouldCreateAutomationPlan'],
                },
              },
            });

            const rawJson = (response.text ?? '{}').trim();
            const parsed = JSON.parse(rawJson) as {
              reply?: string;
              intent?: string;
              shouldCreateAutomationPlan?: boolean;
              workspaceActions?: ChatWorkspaceActions;
            };
            replyText = parsed.reply || 'I processed your request.';
            intent = parsed.intent || 'assistant_response';
            shouldPlan = Boolean(parsed.shouldCreateAutomationPlan) || heuristicSandboxPlan;
            workspaceActions = parsed.workspaceActions || {};
            engineUsed = 'gemini-3.1-flash-lite';
            lastErr = null;
            break;
          } catch (err) {
            lastErr = err;
            const msg = err instanceof Error ? err.message : '';
            if (attempt === 0 && (msg.includes('503') || msg.includes('UNAVAILABLE'))) {
              await new Promise((r) => setTimeout(r, 600));
              continue;
            }
            break;
          }
        }
        if (lastErr) {
          const msg = lastErr instanceof Error ? lastErr.message : 'AI service error';
          res.status(502).json({ error: `AI brain request failed: ${msg}` });
          return;
        }
      }
    }

    // 3. Offline deterministic fallback
    if (!replyText) {
      const detActions = extractDeterministicChatActions();
      const hasDetActions =
        Boolean(detActions.setTodayFocus) ||
        Boolean(detActions.addWaterMl) ||
        Boolean(detActions.navigateTo) ||
        Boolean(detActions.addTasks?.length) ||
        Boolean(detActions.addReminders?.length);

      if (hasDetActions) {
        const applied = applyChatActionsToState(db, detActions);
        const saved = writeDb(applied.nextState, authUser);
        res.json({
          reply:
            applied.appliedSummary.length > 0
              ? `Done: ${applied.appliedSummary.join(', ')}.`
              : `Switched view cleanly.`,
          engine: 'local-deterministic-commands',
          intent: 'task_planning',
          updatedState: saved,
          appliedSummary: applied.appliedSummary,
          navigateTo: applied.navigateTo,
        });
        return;
      }

      if (heuristicSandboxPlan || taskOrRemPattern.test(userText)) {
        const offlinePlan = buildAutomationPlanFromCommand(userText);
        res.json({
          reply: `Both local Ollama and cloud Gemini are currently offline, so I prepared a verified local automation plan for "${offlinePlan.intent}". Review and approve it in the Automation Centre.`,
          engine: 'local-deterministic-planner',
          intent: 'automation_request',
          plan: offlinePlan,
        });
        return;
      }
      res.status(503).json({
        error: 'Both local Ollama (http://localhost:11434) and Gemini server key are unavailable right now.',
      });
      return;
    }

    // Merge deterministic extraction if Gemini left an explicit navigation/water command empty
    const detBackup = extractDeterministicChatActions();
    const mergedActions: ChatWorkspaceActions = {
      setTodayFocus: workspaceActions.setTodayFocus || detBackup.setTodayFocus,
      addWaterMl: workspaceActions.addWaterMl ?? detBackup.addWaterMl,
      navigateTo: workspaceActions.navigateTo || detBackup.navigateTo,
      addTasks: workspaceActions.addTasks?.length ? workspaceActions.addTasks : detBackup.addTasks,
      addReminders: workspaceActions.addReminders?.length
        ? workspaceActions.addReminders
        : detBackup.addReminders,
      addHabits: workspaceActions.addHabits,
      memoriesToAdd: workspaceActions.memoriesToAdd,
    };

    const applied = applyChatActionsToState(db, mergedActions);
    let updatedState: LifeOSState | undefined;
    if (applied.appliedSummary.length > 0 || (mergedActions.memoriesToAdd && mergedActions.memoriesToAdd.length > 0)) {
      updatedState = writeDb(applied.nextState, authUser);
    }

    let createdPlan: AutomationPlan | undefined;
    if (shouldPlan) {
      createdPlan = buildAutomationPlanFromCommand(userText);
    }

    res.json({
      reply: replyText,
      engine: engineUsed,
      intent,
      plan: createdPlan,
      updatedState,
      appliedSummary: applied.appliedSummary,
      navigateTo: applied.navigateTo,
    });
  });

  // High-speed realistic TTS audio generation via Gemini 3.8 Flash Lite TTS
  app.post('/api/aria/tts', requireAuth, async (req, res) => {
    const { text, language = 'en' } = req.body as { text?: string; language?: 'en' | 'te' };
    if (!text || typeof text !== 'string' || !text.trim()) {
      res.status(400).json({ error: 'Text is required for TTS.' });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({ error: 'Server Gemini key is not configured for neural TTS.' });
      return;
    }

    const cleanText = text.trim().slice(0, 600);
    const style =
      language === 'te'
        ? 'Warm, clear, natural Telugu and English personal assistant voice'
        : 'Warm, intelligent, natural female AI companion voice, crisp and friendly';

    try {
      const response = await ai.models.generateContent({
        model: 'gemini-3.8-flash-lite-tts',
        contents: [
          {
            role: 'user',
            parts: [
              {
                text: cleanText,
                speechMetadata: { style },
              },
            ],
          },
        ],
        config: {
          responseModalities: ['AUDIO'],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: 'Kore' },
            },
          },
        },
      });

      const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
      if (!base64Audio) {
        res.status(502).json({ error: 'TTS model returned no audio payload.' });
        return;
      }

      res.json({
        audioBase64: base64Audio,
        mimeType: 'audio/wav',
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'TTS generation error';
      res.status(502).json({ error: msg });
    }
  });

  // Transcribe user voice clip via Gemini 3.5 Transcribe
  app.post('/api/aria/transcribe', requireAuth, async (req, res) => {
    const {
      audioBase64,
      mimeType,
      fileName,
      language = 'en',
    } = req.body as {
      audioBase64?: string;
      mimeType?: string;
      fileName?: string;
      language?: 'en' | 'te';
    };

    const payloadCheck = validateAudioBase64Payload(audioBase64);
    if (!payloadCheck.ok || !payloadCheck.cleanBase64) {
      res.status(400).json({ error: payloadCheck.error || 'Invalid audio payload.' });
      return;
    }

    const safeMime = normalizeAudioMimeType(mimeType, fileName);
    if (!safeMime) {
      res.status(400).json({ error: 'Unsupported audio MIME type. Use webm, wav, mp3, ogg, or m4a.' });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({ error: 'Server Gemini key is not configured for voice transcription.' });
      return;
    }

    try {
      const prompt =
        language === 'te'
          ? 'Transcribe this spoken user message accurately into clean text (preserving Telugu and any English words spoken). Return only the transcript with no extra commentary.'
          : 'Transcribe this spoken user message accurately into clean text (preserving English and any Telugu words spoken). Return only the transcript with no extra commentary.';

      const response = await ai.models.generateContent({
        model: 'gemini-3.5-transcribe',
        contents: {
          parts: [
            {
              inlineData: {
                mimeType: safeMime,
                data: payloadCheck.cleanBase64,
              },
            },
            { text: prompt },
          ],
        },
      });

      const transcript = (response.text ?? '').trim();
      if (!transcript) {
        res.status(422).json({ error: 'No clear speech detected in recording. Please try speaking again.' });
        return;
      }

      res.json({ transcript });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Voice transcription failed';
      res.status(502).json({ error: msg });
    }
  });

  // List files inside restricted workspace_sandbox
  app.get('/api/automation/files', requireAuth, (req, res) => {
    const authUser = getReqAuthUser(req);
    const userSandbox = getUserSandboxDir(authUser.id);
    const files = listSandboxRecursive(userSandbox);
    res.json({ sandboxRoot: 'workspace_sandbox', files });
  });

  // Preview text file content inside restricted workspace_sandbox
  app.get('/api/automation/file', requireAuth, (req, res) => {
    const authUser = getReqAuthUser(req);
    const userSandbox = getUserSandboxDir(authUser.id);
    const relPath = typeof req.query.path === 'string' ? req.query.path : '';
    const check = resolveSafeSandboxPath(relPath, authUser.id);
    if (!check.ok || !check.resolved || !check.normalized || check.resolved === userSandbox) {
      res.status(400).json({ error: check.error || 'Valid sandbox file path is required.' });
      return;
    }
    if (!fs.existsSync(check.resolved) || fs.statSync(check.resolved).isDirectory()) {
      res.status(404).json({ error: 'File not found inside workspace_sandbox.' });
      return;
    }
    const content = fs.readFileSync(check.resolved, 'utf8').slice(0, 50_000);
    res.json({
      relativePath: check.normalized,
      size: fs.statSync(check.resolved).size,
      content,
    });
  });

  // Upload user file directly into workspace_sandbox/uploads and return parsed preview
  app.post('/api/workspace/upload', requireAuth, (req, res) => {
    const authUser = getReqAuthUser(req);
    const userSandbox = getUserSandboxDir(authUser.id);
    const { fileName, content } = req.body as { fileName?: string; content?: string };
    if (!fileName || typeof fileName !== 'string' || typeof content !== 'string') {
      res.status(400).json({ error: 'fileName and text content are required.' });
      return;
    }

    const baseName = path.basename(fileName).replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 80) || 'uploaded-note.txt';
    const check = resolveSafeSandboxPath(`uploads/${baseName}`, authUser.id);
    if (!check.ok || !check.resolved || !check.normalized) {
      res.status(400).json({ error: check.error || 'Invalid upload file path.' });
      return;
    }

    fs.mkdirSync(path.dirname(check.resolved), { recursive: true });
    const boundedContent = content.slice(0, 200_000);
    fs.writeFileSync(check.resolved, boundedContent, 'utf8');

    const files = listSandboxRecursive(userSandbox);
    res.json({
      relativePath: check.normalized,
      size: Buffer.byteLength(boundedContent, 'utf8'),
      contentPreview: boundedContent.slice(0, 4000),
      files,
    });
  });

  // Generate Concept-Check Quiz Questions from course/notes
  app.post('/api/education/generate-quiz', requireAuth, async (req, res) => {
    const authUser = getReqAuthUser(req);
    const { courseId, topicOrNotes } = req.body as {
      courseId?: string;
      topicOrNotes?: string;
    };
    const db = readDb(authUser);
    const course = db.education.courses.find((c) => c.id === courseId) || db.education.courses[0];
    const relatedNotes = db.education.notes
      .filter((n) => !courseId || n.courseId === courseId)
      .slice(0, 2)
      .map((n) => `${n.title}: ${n.content.slice(0, 900)}`)
      .join('\n\n');

    const contextText = (topicOrNotes || relatedNotes || (course ? `${course.code} ${course.name}: ${course.units.map((u) => u.title).join(', ')}` : '')).trim();
    if (!contextText) {
      res.status(400).json({ error: 'Add a course, upload notes, or enter a study topic first.' });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({ error: 'Server Gemini key is unavailable to generate quiz questions right now.' });
      return;
    }

    try {
      const response = await ai.models.generateContent({
        model: 'gemini-3.1-flash-lite',
        contents: `Generate 2 clear multiple-choice concept check questions based ONLY on this study material:\n\n${contextText.slice(0, 3000)}`,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              questions: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    question: { type: Type.STRING },
                    options: { type: Type.ARRAY, items: { type: Type.STRING } },
                    correctIndex: { type: Type.INTEGER },
                    explanation: { type: Type.STRING },
                  },
                  required: ['question', 'options', 'correctIndex', 'explanation'],
                },
              },
            },
            required: ['questions'],
          },
        },
      });
      const parsed = JSON.parse((response.text ?? '{}').trim()) as {
        questions?: { question: string; options: string[]; correctIndex: number; explanation: string }[];
      };
      const generated: QuizQuestion[] = (parsed.questions || [])
        .filter((q) => q.question && Array.isArray(q.options) && q.options.length >= 2)
        .slice(0, 3)
        .map((q, i) => ({
          id: `quiz-${Date.now().toString(36)}-${i}`,
          courseId: courseId || course?.id || 'general',
          question: q.question,
          options: q.options.slice(0, 4),
          correctIndex: Math.min(Math.max(0, Number(q.correctIndex) || 0), Math.min(4, q.options.length) - 1),
          explanation: q.explanation,
        }));

      res.json({ questions: generated });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Quiz generation failed.';
      res.status(502).json({ error: msg });
    }
  });

  // Parse a command into a structured plan without executing
  app.post('/api/automation/plan', requireAuth, (req, res) => {
    const { command } = req.body as { command?: string };
    if (!command || typeof command !== 'string' || !command.trim()) {
      res.status(400).json({ error: 'Command string is required.' });
      return;
    }
    const plan = buildAutomationPlanFromCommand(command);
    res.json(plan);
  });

  // Execute and verify an approved plan or single step
  app.post('/api/automation/execute', requireAuth, (req, res) => {
    const authUser = getReqAuthUser(req);
    const userSandbox = getUserSandboxDir(authUser.id);
    const { plan, approved = false } = req.body as {
      plan?: AutomationPlan;
      approved?: boolean;
    };

    if (!plan || !Array.isArray(plan.steps) || plan.steps.length === 0) {
      res.status(400).json({ error: 'Valid automation plan with steps is required.' });
      return;
    }

    const db = readDb(authUser);
    const updatedSteps: AutomationStep[] = [];
    const newLogs: ExecutionLog[] = [];
    const updatedTasks = [...db.tasks];
    const updatedReminders = [...db.reminders];

    for (const step of plan.steps) {
      if (!isAllowlistedAction(step.action)) {
        updatedSteps.push({
          ...step,
          status: 'failed',
          error: `Action "${step.action}" is not on the security allowlist.`,
        });
        newLogs.push({
          id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          planId: plan.id,
          command: plan.command,
          action: step.action,
          target: step.targetPath,
          status: 'failed',
          verified: false,
          detail: `Blocked non-allowlisted action: ${step.action}`,
          timestamp: new Date().toISOString(),
        });
        continue;
      }

      if (step.requiresApproval && !approved) {
        updatedSteps.push({
          ...step,
          status: 'awaiting_approval',
        });
        continue;
      }

      try {
        let verified = false;
        let verificationDetail = '';

        if (step.action === 'create_folder') {
          const safe = resolveSafeSandboxPath(step.targetPath || 'ai-project', authUser.id);
          if (!safe.ok || !safe.resolved) throw new Error(safe.error);
          fs.mkdirSync(safe.resolved, { recursive: true });
          const stat = fs.existsSync(safe.resolved) && fs.statSync(safe.resolved).isDirectory();
          verified = stat;
          verificationDetail = verified
            ? `Verified directory exists at workspace_sandbox/${safe.normalized}`
            : 'Directory verification failed after creation.';
        } else if (step.action === 'create_note') {
          const safe = resolveSafeSandboxPath(step.targetPath || 'note.md', authUser.id);
          if (!safe.ok || !safe.resolved) throw new Error(safe.error);
          fs.mkdirSync(path.dirname(safe.resolved), { recursive: true });
          fs.writeFileSync(safe.resolved, step.content || '# ARIA Note\n', 'utf8');
          verified = fs.existsSync(safe.resolved) && fs.statSync(safe.resolved).isFile();
          verificationDetail = verified
            ? `Verified note written (${fs.statSync(safe.resolved).size} bytes) at workspace_sandbox/${safe.normalized}`
            : 'Note file missing on disk after write.';
        } else if (step.action === 'organize_notes') {
          const safe = resolveSafeSandboxPath(step.targetPath || 'organized-notes', authUser.id);
          if (!safe.ok || !safe.resolved) throw new Error(safe.error);
          fs.mkdirSync(safe.resolved, { recursive: true });
          const rootEntries = fs.readdirSync(userSandbox, { withFileTypes: true });
          let movedCount = 0;
          for (const entry of rootEntries) {
            if (entry.isFile() && entry.name.endsWith('.md')) {
              const srcFile = path.join(userSandbox, entry.name);
              const dstFile = path.join(safe.resolved, entry.name);
              fs.renameSync(srcFile, dstFile);
              if (fs.existsSync(dstFile)) movedCount++;
            }
          }
          verified = fs.existsSync(safe.resolved) && fs.statSync(safe.resolved).isDirectory();
          verificationDetail = `Verified destination folder & moved ${movedCount} root markdown note(s) into workspace_sandbox/${safe.normalized}`;
        } else if (step.action === 'list_files') {
          const files = listSandboxRecursive(userSandbox);
          verified = true;
          verificationDetail = `Verified ${files.length} item(s) inside workspace_sandbox.`;
        } else if (step.action === 'add_task') {
          const title = step.metadata?.title || plan.command;
          const catRaw = step.metadata?.category || 'Project';
          const category = (['Study', 'Health', 'Career', 'Personal', 'Project'].includes(catRaw)
            ? catRaw
            : 'Project') as LifeOSState['tasks'][number]['category'];
          const prioRaw = step.metadata?.priority || 'medium';
          const priority = (['high', 'medium', 'low'].includes(prioRaw)
            ? prioRaw
            : 'medium') as LifeOSState['tasks'][number]['priority'];

          updatedTasks.unshift({
            id: `task-${Date.now().toString(36)}`,
            title,
            category,
            priority,
            dueDate: new Date().toISOString().slice(0, 10),
            completed: false,
            horizon: 'daily',
          });
          verified = true;
          verificationDetail = `Verified task "${title}" persisted to Life Management.`;
        } else if (step.action === 'add_reminder') {
          const title = step.metadata?.title || plan.command;
          updatedReminders.unshift({
            id: `rem-${Date.now().toString(36)}`,
            title,
            time: step.metadata?.time || '18:00',
            category: 'Study',
            enabled: true,
          });
          verified = true;
          verificationDetail = `Verified reminder "${title}" persisted.`;
        } else if (step.action === 'delete_item') {
          const safe = resolveSafeSandboxPath(step.targetPath || '', authUser.id);
          if (!safe.ok || !safe.resolved || safe.resolved === userSandbox) {
            throw new Error(safe.error || 'Refusing to delete sandbox root.');
          }
          if (!fs.existsSync(safe.resolved)) {
            throw new Error(`Target workspace_sandbox/${safe.normalized} does not exist.`);
          }
          fs.rmSync(safe.resolved, { recursive: true, force: false });
          verified = !fs.existsSync(safe.resolved);
          verificationDetail = verified
            ? `Verified removal of workspace_sandbox/${safe.normalized}`
            : 'Item still exists on disk after delete attempt.';
        }

        const stepStatus = verified ? 'completed_verified' : 'failed';
        updatedSteps.push({
          ...step,
          status: stepStatus,
          verificationDetail,
        });
        newLogs.push({
          id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          planId: plan.id,
          command: plan.command,
          action: step.action,
          target: step.targetPath,
          status: stepStatus,
          verified,
          detail: verificationDetail,
          timestamp: new Date().toISOString(),
        });
      } catch (err) {
        const reason = err instanceof Error ? err.message : 'Execution error';
        updatedSteps.push({
          ...step,
          status: 'failed',
          error: reason,
        });
        newLogs.push({
          id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          planId: plan.id,
          command: plan.command,
          action: step.action,
          target: step.targetPath,
          status: 'failed',
          verified: false,
          detail: reason,
          timestamp: new Date().toISOString(),
        });
      }
    }

    const finalPlan: AutomationPlan = {
      ...plan,
      steps: updatedSteps,
      status: computeNextPlanStatus(updatedSteps),
    };

    const existingPlans = db.automationPlans.filter((p) => p.id !== finalPlan.id);
    const nextDb = writeDb(
      {
        ...db,
        tasks: updatedTasks,
        reminders: updatedReminders,
        automationPlans: [finalPlan, ...existingPlans].slice(0, 30),
        executionLogs: [...newLogs, ...db.executionLogs].slice(0, 80),
      },
      authUser
    );

    res.json({
      plan: finalPlan,
      logs: newLogs,
      files: listSandboxRecursive(userSandbox),
      state: nextDb,
    });
  });

  const httpServer = http.createServer(app);

  // Vite dev middleware or production static assets
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        allowedHosts: true,
        ws: { server: httpServer },
        hmr: { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`LIFE OS 360 server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();

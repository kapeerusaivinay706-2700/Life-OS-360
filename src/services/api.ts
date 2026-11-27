import type {
  AIEngineStatus,
  AutomationPlan,
  ExecutionLog,
  LifeOSState,
  NavSectionId,
  QuizQuestion,
  SandboxFileItem,
} from '../types/lifeos';
import type { AuthStatusResponse, AuthUser } from '../utils/auth';
import type { OnboardingExtractedData } from '../utils/onboarding';

let inMemoryAuthToken: string | null = null;
let unauthorizedHandler: (() => void) | null = null;

export function setAuthToken(token: string | null): void {
  inMemoryAuthToken = token;
}

export function getAuthToken(): string | null {
  return inMemoryAuthToken;
}

export function setUnauthorizedHandler(cb: (() => void) | null): void {
  unauthorizedHandler = cb;
}

async function authFetch(input: RequestInfo | URL, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers || {});
  if (inMemoryAuthToken) {
    headers.set('Authorization', `Bearer ${inMemoryAuthToken}`);
  }
  const res = await fetch(input, { ...init, headers });
  if (res.status === 401 && unauthorizedHandler) {
    unauthorizedHandler();
  }
  return res;
}

async function parseJsonSafe<T>(res: Response): Promise<T | null> {
  try {
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

export async function fetchAuthStatus(): Promise<AuthStatusResponse> {
  const headers: Record<string, string> = {};
  if (inMemoryAuthToken) {
    headers.Authorization = `Bearer ${inMemoryAuthToken}`;
  }
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 6000);
  try {
    const res = await fetch('/api/auth/status', { headers, signal: controller.signal });
    if (!res.ok) throw new Error('Unable to verify session status.');
    const data = await parseJsonSafe<AuthStatusResponse>(res);
    if (!data || typeof data.hasUsers !== 'boolean') {
      throw new Error('Unexpected response while verifying session status.');
    }
    return data;
  } finally {
    window.clearTimeout(timer);
  }
}

export async function setupWorkspaceAccount(payload: {
  name: string;
  email: string;
  password: string;
}): Promise<{ token: string; user: AuthUser }> {
  const res = await fetch('/api/auth/setup', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await parseJsonSafe<{ token?: string; user?: AuthUser; error?: string }>(res);
  if (!res.ok || !data?.token || !data?.user) {
    throw new Error(data?.error || 'Failed to create workspace account.');
  }
  setAuthToken(data.token);
  return { token: data.token, user: data.user };
}

export async function registerWorkspaceAccount(payload: {
  name: string;
  email: string;
  password: string;
}): Promise<{ token: string; user: AuthUser }> {
  const res = await fetch('/api/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await parseJsonSafe<{ token?: string; user?: AuthUser; error?: string }>(res);
  if (!res.ok || !data?.token || !data?.user) {
    throw new Error(data?.error || 'Failed to create workspace account.');
  }
  setAuthToken(data.token);
  return { token: data.token, user: data.user };
}

export async function loginWorkspaceAccount(payload: {
  email: string;
  password: string;
}): Promise<{ token: string; user: AuthUser }> {
  const res = await fetch('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await parseJsonSafe<{ token?: string; user?: AuthUser; error?: string }>(res);
  if (!res.ok || !data?.token || !data?.user) {
    throw new Error(data?.error || 'Invalid email or password.');
  }
  setAuthToken(data.token);
  return { token: data.token, user: data.user };
}

export async function logoutWorkspaceAccount(): Promise<void> {
  try {
    await authFetch('/api/auth/logout', { method: 'POST' });
  } finally {
    setAuthToken(null);
  }
}

export async function changeWorkspacePassword(payload: {
  currentPassword: string;
  newPassword: string;
}): Promise<void> {
  const res = await authFetch('/api/auth/change-password', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = (await res.json()) as { ok?: boolean; error?: string };
  if (!res.ok) {
    throw new Error(data.error || 'Failed to update password.');
  }
}

export async function fetchLifeOSState(): Promise<LifeOSState> {
  const res = await authFetch('/api/state');
  if (!res.ok) throw new Error('Failed to load LIFE OS 360 workspace state.');
  return (await res.json()) as LifeOSState;
}

export async function saveLifeOSState(state: LifeOSState): Promise<LifeOSState> {
  const res = await authFetch('/api/state', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(state),
  });
  if (!res.ok) throw new Error('Failed to persist LIFE OS 360 workspace state.');
  return (await res.json()) as LifeOSState;
}

export async function resetLifeOSState(): Promise<LifeOSState> {
  const res = await authFetch('/api/state/reset', { method: 'POST' });
  if (!res.ok) throw new Error('Failed to reset workspace state.');
  return (await res.json()) as LifeOSState;
}

export async function exportLifeOSBackup(): Promise<void> {
  const res = await authFetch('/api/backup/export');
  if (!res.ok) throw new Error('Failed to export backup JSON.');
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'life-os-360-backup.json';
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export async function fetchAIStatus(): Promise<AIEngineStatus> {
  const res = await authFetch('/api/ai/status');
  if (!res.ok) throw new Error('Failed to inspect AI engine status.');
  return (await res.json()) as AIEngineStatus;
}

export interface AriaChatResponse {
  reply: string;
  engine: string;
  intent: string;
  plan?: AutomationPlan;
  updatedState?: LifeOSState;
  appliedSummary?: string[];
  navigateTo?: NavSectionId;
}

export async function sendAriaChatMessage(
  message: string,
  language: 'en' | 'te'
): Promise<AriaChatResponse> {
  const res = await authFetch('/api/aria/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message, language }),
  });
  const data = (await res.json()) as AriaChatResponse & { error?: string };
  if (!res.ok) {
    throw new Error(data.error || 'ARIA AI brain failed to respond.');
  }
  return data;
}

export interface AriaOnboardingTurnResponse {
  reply: string;
  extracted: OnboardingExtractedData;
  readyToComplete: boolean;
  engine: string;
}

export async function sendAriaOnboardingTurn(payload: {
  message?: string;
  language: 'en' | 'te';
  draft: OnboardingExtractedData;
  initGreeting?: boolean;
  history?: { role: 'user' | 'aria'; text: string }[];
}): Promise<AriaOnboardingTurnResponse> {
  const res = await authFetch('/api/aria/onboarding', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = (await res.json()) as AriaOnboardingTurnResponse & { error?: string };
  if (!res.ok) {
    throw new Error(data.error || 'ARIA introduction assistant failed to respond.');
  }
  return data;
}

export async function completeAriaOnboarding(payload: {
  draft: OnboardingExtractedData;
  transcript: { role: 'user' | 'aria'; text: string; language?: 'en' | 'te' }[];
}): Promise<LifeOSState> {
  const res = await authFetch('/api/aria/onboarding/complete', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = (await res.json()) as { state?: LifeOSState; error?: string };
  if (!res.ok || !data.state) {
    throw new Error(data.error || 'Failed to finalize ARIA workspace setup.');
  }
  return data.state;
}

export async function transcribeUserAudio(options: {
  audioBase64: string;
  mimeType?: string;
  fileName?: string;
  language: 'en' | 'te';
}): Promise<{ transcript: string }> {
  const res = await authFetch('/api/aria/transcribe', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(options),
  });
  const data = (await res.json()) as { transcript?: string; error?: string };
  if (!res.ok || !data.transcript) {
    throw new Error(data.error || 'Failed to transcribe user audio.');
  }
  return { transcript: data.transcript };
}

export async function createAutomationPlan(command: string): Promise<AutomationPlan> {
  const res = await authFetch('/api/automation/plan', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ command }),
  });
  const data = (await res.json()) as AutomationPlan & { error?: string };
  if (!res.ok) throw new Error(data.error || 'Failed to parse automation plan.');
  return data;
}

export async function executeAutomationPlan(
  plan: AutomationPlan,
  approved: boolean
): Promise<{
  plan: AutomationPlan;
  logs: ExecutionLog[];
  files: SandboxFileItem[];
  state: LifeOSState;
}> {
  const res = await authFetch('/api/automation/execute', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ plan, approved }),
  });
  const data = (await res.json()) as {
    plan: AutomationPlan;
    logs: ExecutionLog[];
    files: SandboxFileItem[];
    state: LifeOSState;
    error?: string;
  };
  if (!res.ok) throw new Error(data.error || 'Failed to execute automation plan.');
  return data;
}

export async function fetchSandboxFiles(): Promise<SandboxFileItem[]> {
  const res = await authFetch('/api/automation/files');
  if (!res.ok) throw new Error('Failed to list sandbox files.');
  const data = (await res.json()) as { files: SandboxFileItem[] };
  return data.files;
}

export async function fetchSandboxFileContent(relativePath: string): Promise<{
  relativePath: string;
  size: number;
  content: string;
}> {
  const res = await authFetch(`/api/automation/file?path=${encodeURIComponent(relativePath)}`);
  const data = (await res.json()) as {
    relativePath?: string;
    size?: number;
    content?: string;
    error?: string;
  };
  if (!res.ok || data.content === undefined || !data.relativePath) {
    throw new Error(data.error || 'Unable to inspect sandbox file.');
  }
  return {
    relativePath: data.relativePath,
    size: data.size || 0,
    content: data.content,
  };
}

export async function uploadWorkspaceFile(
  fileName: string,
  content: string
): Promise<{
  relativePath: string;
  size: number;
  contentPreview: string;
  files: SandboxFileItem[];
}> {
  const res = await authFetch('/api/workspace/upload', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ fileName, content }),
  });
  const data = (await res.json()) as {
    relativePath: string;
    size: number;
    contentPreview: string;
    files: SandboxFileItem[];
    error?: string;
  };
  if (!res.ok) throw new Error(data.error || 'Failed to upload file to workspace.');
  return data;
}

export async function generateEducationQuiz(payload: {
  courseId?: string;
  topicOrNotes?: string;
}): Promise<QuizQuestion[]> {
  const res = await authFetch('/api/education/generate-quiz', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = (await res.json()) as { questions?: QuizQuestion[]; error?: string };
  if (!res.ok || !data.questions) {
    throw new Error(data.error || 'Failed to generate concept check quiz.');
  }
  return data.questions;
}

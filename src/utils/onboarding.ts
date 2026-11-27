import type { LifeOSState, LifeTask, NavSectionId } from '../types/lifeos';

export interface OnboardingTaskDraft {
  title: string;
  category?: LifeTask['category'];
  priority?: LifeTask['priority'];
}

export interface OnboardingReminderDraft {
  title: string;
  time?: string;
}

export interface OnboardingExtractedData {
  userName?: string;
  roleOrProgram?: string;
  todayFocus?: string;
  targetExam?: string;
  fitnessGoal?: string;
  waterGoalMl?: number;
  sleepGoalHours?: number;
  monthlyBudget?: number;
  tasks?: OnboardingTaskDraft[];
  habits?: string[];
  reminders?: OnboardingReminderDraft[];
  goals?: string[];
  memories?: string[];
}

export interface ChatWorkspaceActions {
  setTodayFocus?: string;
  addTasks?: OnboardingTaskDraft[];
  addReminders?: OnboardingReminderDraft[];
  addHabits?: string[];
  addWaterMl?: number;
  memoriesToAdd?: string[];
  navigateTo?: NavSectionId;
}

const VALID_TASK_CATEGORIES = new Set<LifeTask['category']>([
  'Study',
  'Health',
  'Career',
  'Personal',
  'Project',
]);
const VALID_TASK_PRIORITIES = new Set<LifeTask['priority']>(['high', 'medium', 'low']);
const VALID_SECTIONS = new Set<NavSectionId>([
  'dashboard',
  'aria',
  'life',
  'health',
  'education',
  'gate',
  'career',
  'skills',
  'finance',
  'growth',
  'projects',
  'automation',
  'settings',
]);

function dedupePush(existing: string[], additions: string[]): string[] {
  const seen = new Set(existing.map((s) => s.trim().toLowerCase()));
  const out = [...existing];
  for (const item of additions) {
    const clean = item.trim();
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      out.push(clean);
    }
  }
  return out;
}

export function mergeOnboardingDrafts(
  base: OnboardingExtractedData,
  incoming: OnboardingExtractedData
): OnboardingExtractedData {
  const nextTasks = [...(base.tasks || [])];
  const seenTasks = new Set(nextTasks.map((t) => t.title.trim().toLowerCase()));
  for (const t of incoming.tasks || []) {
    const clean = t.title?.trim();
    if (!clean || seenTasks.has(clean.toLowerCase())) continue;
    seenTasks.add(clean.toLowerCase());
    nextTasks.push({
      title: clean,
      category: t.category && VALID_TASK_CATEGORIES.has(t.category) ? t.category : 'Study',
      priority: t.priority && VALID_TASK_PRIORITIES.has(t.priority) ? t.priority : 'high',
    });
  }

  const nextReminders = [...(base.reminders || [])];
  const seenRems = new Set(nextReminders.map((r) => r.title.trim().toLowerCase()));
  for (const r of incoming.reminders || []) {
    const clean = r.title?.trim();
    if (!clean || seenRems.has(clean.toLowerCase())) continue;
    seenRems.add(clean.toLowerCase());
    nextReminders.push({
      title: clean,
      time: /^\d{2}:\d{2}$/.test(r.time || '') ? r.time : '19:00',
    });
  }

  return {
    userName: incoming.userName?.trim() || base.userName,
    roleOrProgram: incoming.roleOrProgram?.trim() || base.roleOrProgram,
    todayFocus: incoming.todayFocus?.trim() || base.todayFocus,
    targetExam: incoming.targetExam?.trim() || base.targetExam,
    fitnessGoal: incoming.fitnessGoal?.trim() || base.fitnessGoal,
    waterGoalMl:
      typeof incoming.waterGoalMl === 'number' && incoming.waterGoalMl >= 500
        ? Math.min(8000, Math.round(incoming.waterGoalMl))
        : base.waterGoalMl,
    sleepGoalHours:
      typeof incoming.sleepGoalHours === 'number' && incoming.sleepGoalHours >= 4
        ? Math.min(12, Math.round(incoming.sleepGoalHours * 2) / 2)
        : base.sleepGoalHours,
    monthlyBudget:
      typeof incoming.monthlyBudget === 'number' && incoming.monthlyBudget > 0
        ? Math.round(incoming.monthlyBudget)
        : base.monthlyBudget,
    tasks: nextTasks,
    habits: dedupePush(base.habits || [], incoming.habits || []),
    reminders: nextReminders,
    goals: dedupePush(base.goals || [], incoming.goals || []),
    memories: dedupePush(base.memories || [], incoming.memories || []),
  };
}

export function mergeOnboardingExtraction(
  prevState: LifeOSState,
  extracted: OnboardingExtractedData,
  markCompleted = false
): LifeOSState {
  const today = new Date().toISOString().slice(0, 10);
  const existingTaskKeys = new Set(prevState.tasks.map((t) => t.title.trim().toLowerCase()));
  const newTasks: LifeTask[] = (extracted.tasks || [])
    .filter((t) => t.title && !existingTaskKeys.has(t.title.trim().toLowerCase()))
    .map((t, idx) => ({
      id: `task-onb-${Date.now().toString(36)}-${idx}`,
      title: t.title.trim(),
      category: t.category && VALID_TASK_CATEGORIES.has(t.category) ? t.category : 'Study',
      priority: t.priority && VALID_TASK_PRIORITIES.has(t.priority) ? t.priority : 'high',
      dueDate: today,
      completed: false,
      horizon: 'daily',
    }));

  const existingHabitKeys = new Set(prevState.habits.map((h) => h.name.trim().toLowerCase()));
  const newHabits = (extracted.habits || [])
    .filter((name) => name.trim() && !existingHabitKeys.has(name.trim().toLowerCase()))
    .map((name, idx) => ({
      id: `hab-onb-${Date.now().toString(36)}-${idx}`,
      name: name.trim(),
      category: 'Daily',
      targetDays: 30,
      streak: 0,
      completedToday: false,
    }));

  const existingRemKeys = new Set(prevState.reminders.map((r) => r.title.trim().toLowerCase()));
  const newReminders = (extracted.reminders || [])
    .filter((r) => r.title && !existingRemKeys.has(r.title.trim().toLowerCase()))
    .map((r, idx) => ({
      id: `rem-onb-${Date.now().toString(36)}-${idx}`,
      title: r.title.trim(),
      time: /^\d{2}:\d{2}$/.test(r.time || '') ? (r.time as string) : '19:00',
      category: 'Task' as const,
      enabled: true,
    }));

  const existingGoalKeys = new Set(prevState.goals.map((g) => g.title.trim().toLowerCase()));
  const newGoals = (extracted.goals || [])
    .filter((g) => g.trim() && !existingGoalKeys.has(g.trim().toLowerCase()))
    .map((g, idx) => ({
      id: `goal-onb-${Date.now().toString(36)}-${idx}`,
      title: g.trim(),
      area: extracted.roleOrProgram?.trim() || 'Personal',
      progress: 0,
      targetDate: today,
    }));

  const profileMemories: string[] = [...(extracted.memories || [])];
  if (extracted.roleOrProgram?.trim()) {
    profileMemories.push(`Role / Study Track: ${extracted.roleOrProgram.trim()}`);
  }
  const nextMemories = dedupePush(prevState.memories, profileMemories);

  return {
    ...prevState,
    settings: {
      ...prevState.settings,
      userName: extracted.userName?.trim() || prevState.settings.userName,
      todayFocus: extracted.todayFocus?.trim() || prevState.settings.todayFocus,
      onboardingCompleted: markCompleted ? true : prevState.settings.onboardingCompleted,
    },
    memories: nextMemories,
    tasks: [...newTasks, ...prevState.tasks],
    habits: [...newHabits, ...prevState.habits],
    reminders: [...newReminders, ...prevState.reminders],
    goals: [...newGoals, ...prevState.goals],
    education: {
      ...prevState.education,
      program: extracted.roleOrProgram?.trim() || prevState.education.program,
    },
    gate: {
      ...prevState.gate,
      targetExam: extracted.targetExam?.trim() || prevState.gate.targetExam,
    },
    health: {
      ...prevState.health,
      fitnessGoal: extracted.fitnessGoal?.trim() || prevState.health.fitnessGoal,
      waterGoalMl:
        typeof extracted.waterGoalMl === 'number' && extracted.waterGoalMl >= 500
          ? extracted.waterGoalMl
          : prevState.health.waterGoalMl,
      sleepGoalHours:
        typeof extracted.sleepGoalHours === 'number' && extracted.sleepGoalHours >= 4
          ? extracted.sleepGoalHours
          : prevState.health.sleepGoalHours,
    },
    finance: {
      ...prevState.finance,
      monthlyBudget:
        typeof extracted.monthlyBudget === 'number' && extracted.monthlyBudget > 0
          ? extracted.monthlyBudget
          : prevState.finance.monthlyBudget,
    },
  };
}

export function applyChatActionsToState(
  prevState: LifeOSState,
  actions: ChatWorkspaceActions
): { nextState: LifeOSState; appliedSummary: string[]; navigateTo?: NavSectionId } {
  let nextState = mergeOnboardingExtraction(
    prevState,
    {
      todayFocus: actions.setTodayFocus,
      tasks: actions.addTasks,
      reminders: actions.addReminders,
      habits: actions.addHabits,
      memories: actions.memoriesToAdd,
    },
    false
  );

  const appliedSummary: string[] = [];
  if (actions.setTodayFocus?.trim()) {
    appliedSummary.push(`Set Today's Focus to "${actions.setTodayFocus.trim()}"`);
  }
  if (actions.addTasks && actions.addTasks.length > 0) {
    appliedSummary.push(`Added ${actions.addTasks.length} task(s)`);
  }
  if (actions.addReminders && actions.addReminders.length > 0) {
    appliedSummary.push(`Scheduled ${actions.addReminders.length} reminder(s)`);
  }
  if (actions.addHabits && actions.addHabits.length > 0) {
    appliedSummary.push(`Added ${actions.addHabits.length} habit(s)`);
  }
  if (typeof actions.addWaterMl === 'number' && actions.addWaterMl > 0) {
    const added = Math.min(2000, Math.round(actions.addWaterMl));
    nextState = {
      ...nextState,
      health: {
        ...nextState.health,
        waterMl: nextState.health.waterMl + added,
      },
    };
    appliedSummary.push(`Logged +${added}ml water`);
  }

  const nav =
    actions.navigateTo && VALID_SECTIONS.has(actions.navigateTo) ? actions.navigateTo : undefined;

  return { nextState, appliedSummary, navigateTo: nav };
}

export function isOnboardingMinimumReady(draft: OnboardingExtractedData): boolean {
  return Boolean(
    draft.todayFocus?.trim() ||
      draft.roleOrProgram?.trim() ||
      (draft.tasks && draft.tasks.length > 0) ||
      (draft.goals && draft.goals.length > 0)
  );
}

function parseTimeTo24h(raw?: string): string {
  if (!raw) return '19:00';
  const match = raw.trim().match(/^(\d{1,2})(?::(\d{2}))?\s*(am|pm)?$/i);
  if (!match) return '19:00';
  let hour = Number(match[1]);
  const min = Number(match[2] || '0');
  const meridiem = match[3]?.toLowerCase();
  if (meridiem === 'pm' && hour < 12) hour += 12;
  if (meridiem === 'am' && hour === 12) hour = 0;
  hour = Math.max(0, Math.min(23, hour));
  const clampedMin = Math.max(0, Math.min(59, min));
  return `${String(hour).padStart(2, '0')}:${String(clampedMin).padStart(2, '0')}`;
}

export function extractOnboardingDetailsDeterministic(
  userText: string,
  currentDraft: OnboardingExtractedData = {}
): OnboardingExtractedData {
  const clean = userText.trim();
  const extracted: OnboardingExtractedData = {};

  // 1. User name
  const nameMatch = clean.match(
    /(?:my name is|i am|i'm|call me)\s+([a-zA-Z]+(?:\s+(?!and\b|studying\b|working\b|preparing\b|from\b|in\b)[a-zA-Z]+)?)/i
  );
  if (
    nameMatch?.[1] &&
    !/^(working|studying|preparing|looking|trying|b\.?tech)$/i.test(nameMatch[1].trim())
  ) {
    extracted.userName = nameMatch[1].trim();
  }

  // 2. Role or study program (do not break on internal abbreviations like B.Tech)
  const studyMatch = clean.match(
    /(?:studying|pursuing|working as|role is|i am a)\s+([^,!?]+?)(?=\s+(?:preparing|and\s+set|and\s+add|with|$)|[,!?]|\.\s)/i
  );
  if (studyMatch?.[1]) {
    extracted.roleOrProgram = studyMatch[1].trim().slice(0, 80);
  } else if (/\b(b\.?tech|ai\s*&\s*ml|ai\/ml|computer science|software engineer|developer)\b/i.test(clean)) {
    const roleMatch = clean.match(/\b(b\.?tech(?:\s+ai\s*&\s*ml|\s+cse|\s+[a-z&/]+)?|software engineer|developer|student)\b/i);
    if (roleMatch?.[1]) extracted.roleOrProgram = roleMatch[1].trim();
  }

  // 3. Target exam
  const examMatch = clean.match(/\b(gate(?:\s+(?:cs|da|ec|ee|me|ce))?|gre|upsc|jee|cat)\b/i);
  if (examMatch?.[1]) {
    extracted.targetExam = examMatch[1].trim().toUpperCase();
  }

  // 4. Today's focus
  const focusMatch = clean.match(
    /(?:set\s+(?:my\s+)?(?:today'?s?\s+)?focus\s+(?:to|as)|focus\s+(?:to|on|is))\s+([^,!?]+?)(?=\s*(?:,|and\s+add|and\s+remind|\.\s|\.$|!|\?|$))/i
  );
  if (focusMatch?.[1]) {
    extracted.todayFocus = focusMatch[1].trim().slice(0, 90);
  }

  // 5. Tasks
  const tasks: OnboardingTaskDraft[] = [];
  const addTaskRegex =
    /(?:add\s+(?:a\s+)?task(?:\s+to)?|create\s+task(?:\s+to)?|need\s+to|plan\s+to)\s+([^,!?]+?)(?=\s*(?:,|and\s+remind|\.\s|\.$|!|\?|$))/gi;
  let tMatch: RegExpExecArray | null;
  while ((tMatch = addTaskRegex.exec(clean)) !== null) {
    const title = tMatch[1]?.trim();
    if (title && title.length >= 2) {
      tasks.push({ title: title.slice(0, 90), category: 'Study', priority: 'high' });
    }
  }

  // 6. Reminders
  const reminders: OnboardingReminderDraft[] = [];
  const remMatch = clean.match(
    /remind\s+me(?:\s+to\s+([^,!?]+?))?(?:\s+at\s+(\d{1,2}(?::\d{2})?\s*(?:am|pm)?))?(?=\s*(?:,|\.\s|\.$|!|\?|$))/i
  );
  if (remMatch) {
    const remTitle =
      remMatch[1]?.trim() ||
      tasks[0]?.title ||
      extracted.todayFocus ||
      currentDraft.todayFocus ||
      'Scheduled Check-In';
    const remTime = parseTimeTo24h(remMatch[2]);
    reminders.push({ title: remTitle.slice(0, 90), time: remTime });
  }

  // 7. Habits
  const habitMatch = clean.match(/(?:add\s+(?:a\s+)?habit(?:\s+to)?|habit\s+is)\s+([^,.!?]+)/i);
  if (habitMatch?.[1]) {
    extracted.habits = [habitMatch[1].trim().slice(0, 80)];
  }

  // 8. Water, sleep, and budget targets
  const waterMatch = clean.match(/(\d{3,4})\s*ml\s*(?:of\s+)?water|water\s+(?:goal|target)\s*(?:of|is|:)?\s*(\d{3,4})\s*ml/i);
  if (waterMatch) {
    extracted.waterGoalMl = Number(waterMatch[1] || waterMatch[2]);
  }
  const sleepMatch = clean.match(/(\d+(?:\.\d)?)\s*(?:hours?|hrs?|h)\s*(?:of\s+)?sleep/i);
  if (sleepMatch?.[1]) {
    extracted.sleepGoalHours = Number(sleepMatch[1]);
  }
  const budgetMatch = clean.match(/budget\s*(?:is|of|:)?\s*(?:₹|rs\.?|inr)?\s*(\d{3,6})/i);
  if (budgetMatch?.[1]) {
    extracted.monthlyBudget = Number(budgetMatch[1]);
  }

  if (tasks.length === 0 && extracted.todayFocus && !currentDraft.todayFocus) {
    tasks.push({ title: extracted.todayFocus, category: 'Study', priority: 'high' });
  } else if (tasks.length === 0 && !extracted.todayFocus && !currentDraft.todayFocus && clean.length >= 4) {
    extracted.todayFocus = clean.slice(0, 90);
    tasks.push({ title: clean.slice(0, 90), category: 'Personal', priority: 'medium' });
  }

  if (tasks.length > 0) extracted.tasks = tasks;
  if (reminders.length > 0) extracted.reminders = reminders;

  return extracted;
}

export function buildDeterministicOnboardingFallback(
  userText: string,
  currentDraft: OnboardingExtractedData,
  language: 'en' | 'te'
): { reply: string; extracted: OnboardingExtractedData; readyToComplete: boolean } {
  const extracted = extractOnboardingDetailsDeterministic(userText, currentDraft);
  const merged = mergeOnboardingDrafts(currentDraft, extracted);
  const ready = isOnboardingMinimumReady(merged);

  const reply =
    language === 'te'
      ? `ధన్యవాదాలు! మీ వివరాలు మరియు టాస్క్‌లు సేవ్ చేయబడ్డాయి. మీరు సిద్ధంగా ఉన్నప్పుడు మీ వర్క్‌స్పేస్‌ను ప్రారంభించవచ్చు లేదా మరిన్ని లక్ష్యాలు చెప్పవచ్చు.`
      : ready
        ? `Got it! I have saved your focus and initial task setup. Feel free to tell me another task or reminder by voice, or click Launch LIFE OS 360 Workspace when you are ready.`
        : `Nice to meet you! Tell me your main focus today or any tasks you want me to schedule for you.`;

  return { reply, extracted, readyToComplete: ready };
}

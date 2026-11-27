import type {
  FinanceState,
  GateTopic,
  HabitItem,
  LifeOSState,
  LifeTask,
} from '../types/lifeos';

export interface DailyProgressSummary {
  tasksCompleted: number;
  tasksTotal: number;
  habitsCompleted: number;
  habitsTotal: number;
  routinesCompleted: number;
  routinesTotal: number;
  overallPct: number;
}

export function computeDailyProgress(state: LifeOSState): DailyProgressSummary {
  const dailyTasks = state.tasks.filter((t) => t.horizon === 'daily');
  const tasksPool = dailyTasks.length > 0 ? dailyTasks : state.tasks;
  const tasksCompleted = tasksPool.filter((t) => t.completed).length;
  const tasksTotal = tasksPool.length;

  const habitsCompleted = state.habits.filter((h) => h.completedToday).length;
  const habitsTotal = state.habits.length;

  const routinesCompleted = state.health.routines.filter((r) => r.completedToday).length;
  const routinesTotal = state.health.routines.length;

  const totalItems = tasksTotal + habitsTotal + routinesTotal;
  const totalDone = tasksCompleted + habitsCompleted + routinesCompleted;
  const overallPct = totalItems === 0 ? 0 : Math.round((totalDone / totalItems) * 100);

  return {
    tasksCompleted,
    tasksTotal,
    habitsCompleted,
    habitsTotal,
    routinesCompleted,
    routinesTotal,
    overallPct,
  };
}

export function computeHabitCompletionPct(habits: HabitItem[]): number {
  if (habits.length === 0) return 0;
  const done = habits.filter((h) => h.completedToday).length;
  return Math.round((done / habits.length) * 100);
}

export function detectWeakGateTopics(topics: GateTopic[], threshold = 60): GateTopic[] {
  return topics
    .filter((t) => t.mastery < threshold || t.needsRevision)
    .sort((a, b) => a.mastery - b.mastery);
}

export interface FinanceSummary {
  totalIncome: number;
  totalExpenses: number;
  netBalance: number;
  budgetUsedPct: number;
  remainingBudget: number;
  byCategory: Record<string, number>;
}

export function computeFinanceSummary(finance: FinanceState): FinanceSummary {
  let totalIncome = 0;
  let totalExpenses = 0;
  const byCategory: Record<string, number> = {};

  for (const tx of finance.transactions) {
    if (tx.type === 'income') {
      totalIncome += tx.amount;
    } else {
      totalExpenses += tx.amount;
      byCategory[tx.category] = (byCategory[tx.category] || 0) + tx.amount;
    }
  }

  const netBalance = totalIncome - totalExpenses;
  const budgetUsedPct =
    finance.monthlyBudget > 0
      ? Math.min(999, Math.round((totalExpenses / finance.monthlyBudget) * 100))
      : 0;
  const remainingBudget = finance.monthlyBudget - totalExpenses;

  return {
    totalIncome,
    totalExpenses,
    netBalance,
    budgetUsedPct,
    remainingBudget,
    byCategory,
  };
}

export function prioritizeTasks(tasks: LifeTask[]): LifeTask[] {
  const rank: Record<LifeTask['priority'], number> = {
    high: 0,
    medium: 1,
    low: 2,
  };
  return [...tasks].sort((a, b) => {
    if (a.completed !== b.completed) return a.completed ? 1 : -1;
    if (rank[a.priority] !== rank[b.priority]) return rank[a.priority] - rank[b.priority];
    return a.dueDate.localeCompare(b.dueDate);
  });
}

import test from 'node:test';
import assert from 'node:assert/strict';
import { SEED_LIFEOS_STATE } from '../data/seedState';
import type { LifeOSState } from '../types/lifeos';
import {
  computeDailyProgress,
  computeFinanceSummary,
  computeHabitCompletionPct,
  detectWeakGateTopics,
  prioritizeTasks,
} from './analytics';

const SAMPLE_ACTIVE_STATE: LifeOSState = {
  ...SEED_LIFEOS_STATE,
  tasks: [
    { id: 't1', title: 'ML Notes', category: 'Study', priority: 'high', dueDate: '2026-11-26', completed: false, horizon: 'daily' },
    { id: 't2', title: 'Linear Algebra PYQs', category: 'Study', priority: 'high', dueDate: '2026-11-26', completed: true, horizon: 'daily' },
    { id: 't3', title: 'Mobility Drill', category: 'Health', priority: 'medium', dueDate: '2026-11-26', completed: false, horizon: 'daily' },
  ],
  habits: [
    { id: 'h1', name: 'Deep Work', category: 'Study', targetDays: 30, streak: 1, completedToday: true },
    { id: 'h2', name: 'Hydration', category: 'Health', targetDays: 30, streak: 1, completedToday: false },
  ],
  health: {
    ...SEED_LIFEOS_STATE.health,
    routines: [
      { id: 'r1', title: 'Yoga', category: 'Yoga', schedule: '07:00', durationMin: 20, completedToday: true },
      { id: 'r2', title: 'Workout', category: 'Workout', schedule: '18:00', durationMin: 30, completedToday: false },
    ],
  },
  gate: {
    targetExam: 'GATE DA',
    topics: [
      { id: 'gt1', subject: 'Probability & Statistics', topic: 'Bayes Rule', mastery: 48, pyqSolved: 14, needsRevision: true },
      { id: 'gt2', subject: 'Algorithms & DSA', topic: 'DP', mastery: 56, pyqSolved: 19, needsRevision: true },
      { id: 'gt3', subject: 'Linear Algebra', topic: 'SVD', mastery: 74, pyqSolved: 28, needsRevision: false },
    ],
    formulas: [],
    mockTests: [],
  },
  finance: {
    monthlyBudget: 8500,
    transactions: [
      { id: 'f1', title: 'Allowance', amount: 9000, type: 'income', category: 'Allowance', date: '2026-11-01' },
      { id: 'f2', title: 'Books', amount: 1850, type: 'expense', category: 'Education', date: '2026-11-06' },
      { id: 'f3', title: 'Food', amount: 3150, type: 'expense', category: 'Food', date: '2026-11-12' },
    ],
    savingsGoals: [],
  },
};

test('fresh SEED_LIFEOS_STATE starts completely empty with zero memories and zero progress', () => {
  assert.equal(SEED_LIFEOS_STATE.memories.length, 0);
  assert.equal(SEED_LIFEOS_STATE.settings.todayFocus, '');
  const summary = computeDailyProgress(SEED_LIFEOS_STATE);
  assert.equal(summary.tasksTotal, 0);
  assert.equal(summary.habitsTotal, 0);
  assert.equal(summary.routinesTotal, 0);
  assert.equal(summary.overallPct, 0);
});

test('computeDailyProgress calculates completion percentage accurately', () => {
  const summary = computeDailyProgress(SAMPLE_ACTIVE_STATE);
  assert.equal(summary.tasksTotal, 3);
  assert.equal(summary.tasksCompleted, 1);
  assert.equal(summary.habitsTotal, 2);
  assert.equal(summary.habitsCompleted, 1);
  assert.equal(summary.routinesTotal, 2);
  assert.equal(summary.routinesCompleted, 1);
  assert.equal(summary.overallPct, 43);
});

test('computeHabitCompletionPct handles empty and non-empty lists', () => {
  assert.equal(computeHabitCompletionPct([]), 0);
  assert.equal(computeHabitCompletionPct(SAMPLE_ACTIVE_STATE.habits), 50);
});

test('detectWeakGateTopics sorts weakest subjects first', () => {
  const weak = detectWeakGateTopics(SAMPLE_ACTIVE_STATE.gate.topics, 60);
  assert.equal(weak.length, 2);
  assert.equal(weak[0].subject, 'Probability & Statistics');
  assert.equal(weak[1].subject, 'Algorithms & DSA');
});

test('computeFinanceSummary totals income, expenses, and remaining budget', () => {
  const fin = computeFinanceSummary(SAMPLE_ACTIVE_STATE.finance);
  assert.equal(fin.totalIncome, 9000);
  assert.equal(fin.totalExpenses, 5000);
  assert.equal(fin.netBalance, 4000);
  assert.equal(fin.remainingBudget, 3500);
  assert.equal(fin.budgetUsedPct, 59);
  assert.equal(fin.byCategory.Education, 1850);
});

test('prioritizeTasks puts incomplete high-priority tasks first', () => {
  const sorted = prioritizeTasks(SAMPLE_ACTIVE_STATE.tasks);
  assert.equal(sorted[0].completed, false);
  assert.equal(sorted[0].priority, 'high');
  assert.equal(sorted[sorted.length - 1].completed, true);
});

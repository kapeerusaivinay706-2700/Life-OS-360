import test from 'node:test';
import assert from 'node:assert/strict';
import { SEED_LIFEOS_STATE } from '../data/seedState';
import {
  applyChatActionsToState,
  buildDeterministicOnboardingFallback,
  extractOnboardingDetailsDeterministic,
  isOnboardingMinimumReady,
  mergeOnboardingDrafts,
  mergeOnboardingExtraction,
} from './onboarding';

test('mergeOnboardingDrafts dedupes tasks, habits, and reminders cleanly', () => {
  const first = mergeOnboardingDrafts(
    {},
    {
      userName: 'Sai Vinay',
      todayFocus: 'GATE CS & AI/ML Prep',
      tasks: [{ title: 'Revise Neural Networks', category: 'Study', priority: 'high' }],
      habits: ['Morning Hydration'],
      reminders: [{ title: 'Evening Mock Review', time: '19:30' }],
    }
  );
  const second = mergeOnboardingDrafts(first, {
    tasks: [
      { title: 'revise neural networks', category: 'Study', priority: 'high' },
      { title: 'Solve 15 OS PYQs', category: 'Study', priority: 'medium' },
    ],
    habits: ['Morning Hydration', '30m Walk'],
  });

  assert.equal(second.userName, 'Sai Vinay');
  assert.equal(second.tasks?.length, 2);
  assert.equal(second.habits?.length, 2);
  assert.equal(second.reminders?.length, 1);
  assert.equal(isOnboardingMinimumReady(second), true);
});

test('mergeOnboardingExtraction populates LifeOSState and marks onboardingCompleted', () => {
  const next = mergeOnboardingExtraction(
    SEED_LIFEOS_STATE,
    {
      userName: 'Sai Vinay',
      roleOrProgram: 'B.Tech AI/ML Student',
      todayFocus: 'Build Voice AI OS',
      targetExam: 'GATE DA 2027',
      fitnessGoal: 'Build stamina & sleep 8h',
      waterGoalMl: 3000,
      sleepGoalHours: 8,
      monthlyBudget: 8000,
      tasks: [{ title: 'Finish Lab Record', category: 'Study', priority: 'high' }],
      habits: ['Drink Water'],
      reminders: [{ title: 'Gym Session', time: '18:00' }],
      goals: ['Crack GATE Top 100'],
      memories: ['Prefers English & Telugu voice prompts'],
    },
    true
  );

  assert.equal(next.settings.onboardingCompleted, true);
  assert.equal(next.settings.userName, 'Sai Vinay');
  assert.equal(next.settings.todayFocus, 'Build Voice AI OS');
  assert.equal(next.education.program, 'B.Tech AI/ML Student');
  assert.equal(next.gate.targetExam, 'GATE DA 2027');
  assert.equal(next.health.waterGoalMl, 3000);
  assert.equal(next.finance.monthlyBudget, 8000);
  assert.equal(next.tasks.length, 1);
  assert.equal(next.habits.length, 1);
  assert.equal(next.reminders.length, 1);
  assert.equal(next.goals.length, 1);
  assert.ok(next.memories.includes('Prefers English & Telugu voice prompts'));
});

test('applyChatActionsToState applies live voice commands for water, tasks, focus, and navigation', () => {
  const { nextState, appliedSummary, navigateTo } = applyChatActionsToState(SEED_LIFEOS_STATE, {
    setTodayFocus: 'Deep Learning Revision',
    addTasks: [{ title: 'Complete backpropagation notes', category: 'Study', priority: 'high' }],
    addWaterMl: 250,
    navigateTo: 'education',
  });

  assert.equal(nextState.settings.todayFocus, 'Deep Learning Revision');
  assert.equal(nextState.tasks[0]?.title, 'Complete backpropagation notes');
  assert.equal(nextState.health.waterMl, 250);
  assert.equal(navigateTo, 'education');
  assert.equal(appliedSummary.length, 3);
});

test('buildDeterministicOnboardingFallback extracts focus and tasks without cloud AI', () => {
  const res = buildDeterministicOnboardingFallback(
    'My name is Ananya and I want to focus on Python and GATE CS preparation',
    {},
    'en'
  );
  assert.equal(res.extracted.userName, 'Ananya');
  assert.equal(res.readyToComplete, true);
  assert.ok(res.extracted.tasks && res.extracted.tasks.length >= 1);
});

test('extractOnboardingDetailsDeterministic extracts role, exam, focus, task, and 7 PM reminder', () => {
  const extracted = extractOnboardingDetailsDeterministic(
    'My name is Sai Vinay, I am studying B.Tech AI & ML preparing for GATE CS. Set my focus to Neural Networks Revision, add task Revise Backpropagation and remind me at 7 PM.'
  );
  assert.equal(extracted.userName, 'Sai Vinay');
  assert.equal(extracted.roleOrProgram, 'B.Tech AI & ML');
  assert.equal(extracted.targetExam, 'GATE CS');
  assert.equal(extracted.todayFocus, 'Neural Networks Revision');
  assert.equal(extracted.tasks?.[0]?.title, 'Revise Backpropagation');
  assert.equal(extracted.reminders?.[0]?.time, '19:00');
});

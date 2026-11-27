import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildAutomationPlanFromCommand,
  computeNextPlanStatus,
  isAllowlistedAction,
  sanitizeRelativeSandboxPath,
} from './automationEngine';

test('isAllowlistedAction permits only allowlisted actions', () => {
  assert.equal(isAllowlistedAction('create_folder'), true);
  assert.equal(isAllowlistedAction('delete_item'), true);
  assert.equal(isAllowlistedAction('rm_rf_shell'), false);
  assert.equal(isAllowlistedAction('exec_bash'), false);
});

test('sanitizeRelativeSandboxPath blocks path traversal and absolute paths', () => {
  assert.equal(sanitizeRelativeSandboxPath('../etc/passwd').valid, false);
  assert.equal(sanitizeRelativeSandboxPath('/root/secret').valid, false);
  assert.equal(sanitizeRelativeSandboxPath('C:\\Windows\\System32').valid, false);
  const ok = sanitizeRelativeSandboxPath('ai-project/README.md');
  assert.equal(ok.valid, true);
  assert.equal(ok.normalized, 'ai-project/README.md');
});

test('buildAutomationPlanFromCommand generates approval-gated plan for folder + organize command', () => {
  const plan = buildAutomationPlanFromCommand(
    'ARIA, create a folder for my AI project and organize my notes',
    '2026-11-26T09:00:00.000Z'
  );
  assert.equal(plan.status, 'awaiting_approval');
  assert.equal(plan.steps.length, 3);
  assert.equal(plan.steps[0].action, 'create_folder');
  assert.equal(plan.steps[0].requiresApproval, true);
  assert.equal(plan.steps[1].action, 'create_note');
  assert.equal(plan.steps[2].action, 'organize_notes');
});

test('buildAutomationPlanFromCommand marks delete requests high risk', () => {
  const plan = buildAutomationPlanFromCommand('Delete file notes.md');
  assert.equal(plan.status, 'awaiting_approval');
  assert.equal(plan.steps[0].action, 'delete_item');
  assert.equal(plan.steps[0].riskLevel, 'high');
});

test('computeNextPlanStatus derives verified completion accurately', () => {
  const plan = buildAutomationPlanFromCommand('Add a study task for ML');
  assert.equal(computeNextPlanStatus(plan.steps), 'planned');
  plan.steps[0].status = 'completed_verified';
  assert.equal(computeNextPlanStatus(plan.steps), 'completed_verified');
});

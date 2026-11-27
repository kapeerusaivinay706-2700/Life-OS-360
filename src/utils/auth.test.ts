import test from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizeEmail,
  validateDisplayName,
  validateEmail,
  validatePassword,
} from './auth';

test('normalizeEmail trims and lowercases input', () => {
  assert.equal(normalizeEmail('  Vinay.User@Example.COM '), 'vinay.user@example.com');
  assert.equal(normalizeEmail(''), '');
});

test('validateEmail accepts standard emails and rejects invalid formats', () => {
  assert.equal(validateEmail('aria.user@domain.com').valid, true);
  assert.equal(validateEmail('').valid, false);
  assert.equal(validateEmail('not-an-email').valid, false);
  assert.equal(validateEmail('user@localhost').valid, false);
});

test('validatePassword enforces minimum length and complexity', () => {
  assert.equal(validatePassword('short1').valid, false);
  assert.equal(validatePassword('onlyletters').valid, false);
  assert.equal(validatePassword('12345678').valid, false);
  assert.equal(validatePassword('AriaLife360!').valid, true);
  assert.equal(validatePassword('study2026').valid, true);
});

test('validateDisplayName checks bounds cleanly', () => {
  assert.equal(validateDisplayName('A').valid, false);
  assert.equal(validateDisplayName('Vinay').valid, true);
  assert.equal(validateDisplayName('x'.repeat(61)).valid, false);
});

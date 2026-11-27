import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isAudioFileName,
  normalizeAudioMimeType,
  shouldFallbackToRecorder,
  validateAudioBase64Payload,
} from './audioValidation';

test('normalizeAudioMimeType strips codec parameters and maps extensions cleanly', () => {
  assert.equal(normalizeAudioMimeType('audio/webm;codecs=opus'), 'audio/webm');
  assert.equal(normalizeAudioMimeType('audio/x-wav'), 'audio/wav');
  assert.equal(normalizeAudioMimeType('', 'voice-note.m4a'), 'audio/mp4');
  assert.equal(normalizeAudioMimeType('application/pdf', 'doc.pdf'), null);
});

test('isAudioFileName detects audio vs non-audio filenames', () => {
  assert.equal(isAudioFileName('lecture-memo.mp3'), true);
  assert.equal(isAudioFileName('clip.WEBM'), true);
  assert.equal(isAudioFileName('syllabus.txt'), false);
});

test('validateAudioBase64Payload strips data URI headers and rejects empty or oversized input', () => {
  const ok = validateAudioBase64Payload('data:audio/webm;codecs=opus;base64,AAAA');
  assert.equal(ok.ok, true);
  assert.equal(ok.cleanBase64, 'AAAA');

  assert.equal(validateAudioBase64Payload('').ok, false);
  assert.equal(validateAudioBase64Payload('A'.repeat(5_600_000)).ok, false);
});

test('shouldFallbackToRecorder falls back on network/capture/no-speech errors and keeps permission errors explicit', () => {
  assert.equal(shouldFallbackToRecorder('network'), true);
  assert.equal(shouldFallbackToRecorder('service-not-allowed'), true);
  assert.equal(shouldFallbackToRecorder('audio-capture'), true);
  assert.equal(shouldFallbackToRecorder('no-speech'), true);
  assert.equal(shouldFallbackToRecorder('not-allowed'), false);
});

const ALLOWED_AUDIO_MIMES = new Set([
  'audio/webm',
  'audio/ogg',
  'audio/wav',
  'audio/x-wav',
  'audio/mpeg',
  'audio/mp3',
  'audio/mp4',
  'audio/aac',
  'audio/flac',
]);

const EXT_TO_MIME: Record<string, string> = {
  webm: 'audio/webm',
  ogg: 'audio/ogg',
  wav: 'audio/wav',
  mp3: 'audio/mp3',
  mpeg: 'audio/mpeg',
  m4a: 'audio/mp4',
  mp4: 'audio/mp4',
  aac: 'audio/aac',
  flac: 'audio/flac',
};

export function isAudioFileName(fileName: string): boolean {
  const ext = fileName.trim().toLowerCase().split('.').pop() || '';
  return ext in EXT_TO_MIME;
}

export function normalizeAudioMimeType(rawMime?: string, fileName?: string): string | null {
  if (rawMime) {
    const base = rawMime.split(';')[0].trim().toLowerCase();
    if (ALLOWED_AUDIO_MIMES.has(base)) {
      return base === 'audio/x-wav' ? 'audio/wav' : base;
    }
  }
  if (fileName) {
    const ext = fileName.trim().toLowerCase().split('.').pop() || '';
    if (ext in EXT_TO_MIME) {
      return EXT_TO_MIME[ext];
    }
  }
  return null;
}

export function validateAudioBase64Payload(raw?: string): {
  ok: boolean;
  cleanBase64?: string;
  error?: string;
} {
  if (!raw || typeof raw !== 'string') {
    return { ok: false, error: 'Audio payload is required.' };
  }
  const stripped = raw.replace(/^data:audio\/[a-zA-Z0-9.+-]+(?:;[^,]+)?;base64,/, '').trim();
  if (!stripped) {
    return { ok: false, error: 'Recorded audio payload is empty.' };
  }
  if (stripped.length > 5_500_000) {
    return { ok: false, error: 'Audio clip exceeds maximum allowed length (approx. 4 MB).' };
  }
  return { ok: true, cleanBase64: stripped };
}

const FALLBACK_RECOGNITION_ERRORS = new Set([
  'network',
  'service-not-allowed',
  'language-not-supported',
  'audio-capture',
  'no-speech',
  'aborted',
]);

export function shouldFallbackToRecorder(errorCode?: string): boolean {
  if (!errorCode) return false;
  return FALLBACK_RECOGNITION_ERRORS.has(errorCode.trim().toLowerCase());
}

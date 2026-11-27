import { getAuthToken, transcribeUserAudio } from './api';
import type { SupportedLanguage } from '../types/lifeos';
import { shouldFallbackToRecorder } from '../utils/audioValidation';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionErrorEventLike {
  error: string;
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  continuous: boolean;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: ((ev: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

let sharedAudioCtx: AudioContext | null = null;
let currentAudioEl: HTMLAudioElement | null = null;
let currentRafId = 0;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!sharedAudioCtx) {
    sharedAudioCtx = new Ctx();
  }
  if (sharedAudioCtx.state === 'suspended') {
    sharedAudioCtx.resume().catch(() => {});
  }
  return sharedAudioCtx;
}

/**
 * Play a subtle futuristic holographic cue chime via Web Audio API.
 */
export function playAriaCueSound(kind: 'listen' | 'ready' | 'notify'): void {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sine';
    if (kind === 'listen') {
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(780, now + 0.11);
    } else if (kind === 'ready') {
      osc.frequency.setValueAtTime(440, now);
      osc.frequency.exponentialRampToValueAtTime(660, now + 0.14);
    } else {
      osc.frequency.setValueAtTime(620, now);
      osc.frequency.exponentialRampToValueAtTime(880, now + 0.1);
    }

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(0.06, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.17);
  } catch {
    // Audio playback optional
  }
}

export function isSpeechRecognitionSupported(): boolean {
  if (typeof window === 'undefined') return false;
  const w = window as unknown as Record<string, unknown>;
  return Boolean(w.SpeechRecognition || w.webkitSpeechRecognition);
}

export function isMediaRecorderSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof navigator !== 'undefined' &&
    Boolean(navigator.mediaDevices?.getUserMedia) &&
    typeof MediaRecorder !== 'undefined'
  );
}

export function isVoiceInputSupported(): boolean {
  return isSpeechRecognitionSupported() || isMediaRecorderSupported();
}

export function isSpeechSynthesisSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

export function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      const base64 = dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl;
      resolve(base64);
    };
    reader.onerror = () => reject(new Error('Failed to read recorded audio data.'));
    reader.readAsDataURL(blob);
  });
}

export interface VoiceCaptureController {
  stop: () => void;
  cancel: () => void;
  mode: 'speech-recognition' | 'media-recorder';
}

export function startAudioRecordingCapture(options: {
  language: SupportedLanguage;
  autoStopOnSilence?: boolean;
  onAmplitude?: (level: number) => void;
  onTranscribing?: (active: boolean) => void;
  onFinal: (text: string) => void;
  onError: (message: string) => void;
  onEnd: () => void;
}): VoiceCaptureController {
  let stopped = false;
  let cancelled = false;
  let recorder: MediaRecorder | null = null;
  let stream: MediaStream | null = null;
  let rafId = 0;
  let safetyTimer = 0;
  const autoStopOnSilence = options.autoStopOnSilence !== false;

  const cleanupMedia = () => {
    cancelAnimationFrame(rafId);
    window.clearTimeout(safetyTimer);
    options.onAmplitude?.(0);
    if (stream) {
      stream.getTracks().forEach((t) => t.stop());
      stream = null;
    }
  };

  const triggerStopRecorder = () => {
    if (stopped) return;
    stopped = true;
    if (recorder && recorder.state === 'recording') {
      try {
        recorder.stop();
      } catch {
        cleanupMedia();
        options.onEnd();
      }
    }
  };

  (async () => {
    try {
      if (!isMediaRecorderSupported()) {
        throw new Error('Microphone recording is not supported in this browser.');
      }

      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (cancelled) {
        cleanupMedia();
        options.onEnd();
        return;
      }

      playAriaCueSound('listen');

      const preferredTypes = [
        'audio/webm;codecs=opus',
        'audio/webm',
        'audio/mp4',
        'audio/ogg;codecs=opus',
      ];
      const supportedMime =
        typeof MediaRecorder.isTypeSupported === 'function'
          ? preferredTypes.find((t) => MediaRecorder.isTypeSupported(t)) || ''
          : '';

      recorder = supportedMime
        ? new MediaRecorder(stream, { mimeType: supportedMime })
        : new MediaRecorder(stream);

      const chunks: Blob[] = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunks.push(ev.data);
      };

      // Live mic level meter + Voice Activity Detection (VAD) auto-stop for hands-free Voice Call
      const ctx = getAudioContext();
      if (ctx) {
        try {
          const source = ctx.createMediaStreamSource(stream);
          const analyser = ctx.createAnalyser();
          analyser.fftSize = 64;
          source.connect(analyser);
          const bins = new Uint8Array(analyser.frequencyBinCount);
          const startedAt = performance.now();
          let spokeOnce = false;
          let lastSpeechAt = startedAt;

          const pumpMic = () => {
            if (stopped || cancelled || !stream) return;
            analyser.getByteFrequencyData(bins);
            let sum = 0;
            for (let i = 0; i < Math.min(12, bins.length); i++) sum += bins[i];
            const lvl = Math.min(1, (sum / Math.min(12, bins.length) / 255) * 2.2);
            options.onAmplitude?.(lvl);

            const now = performance.now();
            if (lvl > 0.14) {
              spokeOnce = true;
              lastSpeechAt = now;
            } else if (autoStopOnSilence) {
              if (spokeOnce && now - lastSpeechAt > 1650 && now - startedAt > 900) {
                triggerStopRecorder();
                return;
              }
              if (!spokeOnce && now - startedAt > 6500) {
                triggerStopRecorder();
                return;
              }
            }

            rafId = requestAnimationFrame(pumpMic);
          };
          pumpMic();
        } catch {
          // Live meter optional
        }
      }

      recorder.onstop = async () => {
        cleanupMedia();
        if (cancelled) {
          options.onEnd();
          return;
        }
        const finalMime = recorder?.mimeType || supportedMime || 'audio/webm';
        const blob = new Blob(chunks, { type: finalMime });
        if (blob.size < 256) {
          options.onError('Recording was too short. Speak clearly before stopping.');
          options.onEnd();
          return;
        }

        try {
          options.onTranscribing?.(true);
          const base64 = await blobToBase64(blob);
          const langShort = options.language.startsWith('te') ? 'te' : 'en';
          const { transcript } = await transcribeUserAudio({
            audioBase64: base64,
            mimeType: finalMime,
            language: langShort,
          });
          options.onTranscribing?.(false);
          options.onFinal(transcript);
        } catch (err) {
          options.onTranscribing?.(false);
          options.onError(err instanceof Error ? err.message : 'Unable to transcribe audio.');
        } finally {
          options.onEnd();
        }
      };

      recorder.start(250);
      safetyTimer = window.setTimeout(() => {
        if (!stopped && recorder && recorder.state === 'recording') {
          triggerStopRecorder();
        }
      }, 45_000);
    } catch (err) {
      cleanupMedia();
      const rawMsg = err instanceof Error ? err.message : 'Unable to access microphone.';
      const friendly = /permission|denied|notallowed/i.test(rawMsg)
        ? 'Microphone permission was denied. Enable microphone access in browser settings.'
        : /notfound|device/i.test(rawMsg)
          ? 'No microphone input device detected.'
          : rawMsg;
      options.onError(friendly);
      options.onEnd();
    }
  })();

  return {
    mode: 'media-recorder',
    stop: () => {
      if (stopped) return;
      stopped = true;
      if (recorder && recorder.state === 'recording') {
        recorder.stop();
      } else {
        cancelled = true;
        cleanupMedia();
        options.onEnd();
      }
    },
    cancel: () => {
      cancelled = true;
      stopped = true;
      if (recorder && recorder.state === 'recording') {
        recorder.stop();
      } else {
        cleanupMedia();
        options.onEnd();
      }
    },
  };
}

export function startVoiceRecognition(options: {
  language: SupportedLanguage;
  onInterim?: (text: string) => void;
  onAmplitude?: (level: number) => void;
  onTranscribing?: (active: boolean) => void;
  onFinal: (text: string) => void;
  onError: (message: string) => void;
  onEnd: () => void;
}): VoiceCaptureController {
  if (!isSpeechRecognitionSupported()) {
    return startAudioRecordingCapture(options);
  }

  const w = window as unknown as Record<string, new () => SpeechRecognitionLike>;
  const Ctor = w.SpeechRecognition || w.webkitSpeechRecognition;

  playAriaCueSound('listen');

  const recognition = new Ctor();
  recognition.lang = options.language;
  recognition.interimResults = true;
  recognition.maxAlternatives = 1;
  recognition.continuous = false;

  const startedAt = performance.now();
  let finalSent = false;
  let abortedByCaller = false;
  let latestTranscript = '';
  let fallbackController: VoiceCaptureController | null = null;

  const switchToRecorderFallback = () => {
    if (fallbackController || finalSent || abortedByCaller) return false;
    if (!isMediaRecorderSupported()) return false;
    try {
      recognition.abort();
    } catch {
      // ignore
    }
    fallbackController = startAudioRecordingCapture(options);
    return true;
  };

  recognition.onresult = (event) => {
    let combined = '';
    for (let i = 0; i < event.results.length; i++) {
      combined += event.results[i]?.[0]?.transcript || '';
    }
    const transcript = combined.trim();
    if (!transcript) return;
    latestTranscript = transcript;

    const last = event.results[event.results.length - 1];
    if (last?.isFinal) {
      finalSent = true;
      options.onFinal(transcript);
    } else {
      options.onInterim?.(transcript);
    }
  };

  recognition.onerror = (event) => {
    if (finalSent || abortedByCaller || fallbackController) return;

    if (event.error === 'no-speech' && latestTranscript) {
      finalSent = true;
      options.onFinal(latestTranscript);
      return;
    }

    if (shouldFallbackToRecorder(event.error) && switchToRecorderFallback()) {
      return;
    }

    if (event.error === 'not-allowed') {
      options.onError('Microphone permission was denied. Enable microphone access in browser settings.');
    } else if (event.error !== 'aborted') {
      options.onError(`Voice recognition error: ${event.error}`);
    }
  };

  recognition.onend = () => {
    if (fallbackController || abortedByCaller) return;

    if (!finalSent && latestTranscript) {
      finalSent = true;
      options.onFinal(latestTranscript);
      options.onEnd();
      return;
    }

    // In embedded iframes or headless/sandboxed Chromium, Web Speech often ends silently under 1.2s
    const elapsed = performance.now() - startedAt;
    if (!finalSent && !latestTranscript && elapsed < 1200 && switchToRecorderFallback()) {
      return;
    }

    options.onEnd();
  };

  try {
    recognition.start();
  } catch (err) {
    if (isMediaRecorderSupported()) {
      fallbackController = startAudioRecordingCapture(options);
    } else {
      options.onError(err instanceof Error ? err.message : 'Unable to start microphone.');
      options.onEnd();
    }
  }

  return {
    mode: 'speech-recognition',
    stop: () => {
      if (fallbackController) {
        fallbackController.stop();
        return;
      }
      try {
        recognition.stop();
      } catch {
        // Ignore already stopped
      }
    },
    cancel: () => {
      abortedByCaller = true;
      if (fallbackController) {
        fallbackController.cancel();
        return;
      }
      try {
        recognition.abort();
      } catch {
        // Ignore already stopped
      }
    },
  };
}

/**
 * Speak text using neural server-side Gemini TTS (audio/wav + live Web Audio amplitude analyzer)
 * and automatically fall back to browser Web Speech Synthesis if offline/blocked.
 */
export async function speakWithAria(options: {
  text: string;
  language: SupportedLanguage;
  onStart?: () => void;
  onAmplitude?: (level: number) => void;
  onAutoplayBlocked?: () => void;
  onEnd?: () => void;
}): Promise<void> {
  stopAriaSpeech();

  const langShort = options.language.startsWith('te') ? 'te' : 'en';

  // 1. Try neural server TTS (/api/aria/tts)
  try {
    const token = getAuthToken();
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (token) headers.Authorization = `Bearer ${token}`;
    const res = await fetch('/api/aria/tts', {
      method: 'POST',
      headers,
      body: JSON.stringify({ text: options.text, language: langShort }),
    });

    if (res.ok) {
      const data = (await res.json()) as { audioBase64?: string; mimeType?: string };
      if (data.audioBase64) {
        const binary = atob(data.audioBase64);
        const bytes = new Uint8Array(binary.length);
        for (let i = 0; i < binary.length; i++) {
          bytes[i] = binary.charCodeAt(i);
        }
        const blob = new Blob([bytes], { type: data.mimeType || 'audio/wav' });
        const url = URL.createObjectURL(blob);
        const audio = new Audio(url);
        currentAudioEl = audio;

        // Wire Web Audio AnalyserNode for real-time lip-sync / waveform amplitude
        const ctx = getAudioContext();
        let analyser: AnalyserNode | null = null;
        let freqData: Uint8Array<ArrayBuffer> | null = null;
        if (ctx) {
          try {
            const source = ctx.createMediaElementSource(audio);
            analyser = ctx.createAnalyser();
            analyser.fftSize = 64;
            source.connect(analyser);
            analyser.connect(ctx.destination);
            freqData = new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount));
          } catch {
            analyser = null;
          }
        }

        const pumpAmplitude = () => {
          if (!currentAudioEl || currentAudioEl !== audio || audio.paused || audio.ended) return;
          if (analyser && freqData) {
            analyser.getByteFrequencyData(freqData);
            let sum = 0;
            for (let i = 0; i < Math.min(12, freqData.length); i++) sum += freqData[i];
            const avg = sum / Math.min(12, freqData.length) / 255;
            options.onAmplitude?.(Math.min(1, avg * 1.9));
          } else {
            options.onAmplitude?.(0.55);
          }
          currentRafId = requestAnimationFrame(pumpAmplitude);
        };

        let audioCompleted = false;
        let autoplayBlocked = false;

        await new Promise<void>((resolve) => {
          audio.onplay = () => {
            options.onStart?.();
            pumpAmplitude();
          };
          audio.onended = () => {
            audioCompleted = true;
            cancelAnimationFrame(currentRafId);
            URL.revokeObjectURL(url);
            if (currentAudioEl === audio) currentAudioEl = null;
            options.onAmplitude?.(0);
            options.onEnd?.();
            resolve();
          };
          audio.onerror = () => {
            cancelAnimationFrame(currentRafId);
            URL.revokeObjectURL(url);
            if (currentAudioEl === audio) currentAudioEl = null;
            options.onAmplitude?.(0);
            resolve();
          };
          audio.play().catch((err) => {
            const errName = err instanceof Error ? err.name : '';
            if (errName === 'NotAllowedError' || /notallowed|gesture|autoplay/i.test(String(err))) {
              autoplayBlocked = true;
            }
            cancelAnimationFrame(currentRafId);
            URL.revokeObjectURL(url);
            if (currentAudioEl === audio) currentAudioEl = null;
            resolve();
          });
        });

        if (audioCompleted) return;
        if (autoplayBlocked) {
          options.onAutoplayBlocked?.();
          options.onAmplitude?.(0);
          options.onEnd?.();
          return;
        }
      }
    }
  } catch {
    // Fall back to browser speechSynthesis cleanly
  }

  // 2. Browser SpeechSynthesis fallback
  if (!isSpeechSynthesisSupported()) {
    options.onAmplitude?.(0);
    options.onEnd?.();
    return;
  }

  let finishedSynth = false;
  const finishSynth = () => {
    if (finishedSynth) return;
    finishedSynth = true;
    options.onAmplitude?.(0);
    options.onEnd?.();
  };

  const utterance = new SpeechSynthesisUtterance(options.text);
  utterance.lang = options.language;
  utterance.rate = 1.05;
  utterance.pitch = 1.06;

  const voices = window.speechSynthesis.getVoices();
  const preferredVoice =
    voices.find(
      (v) =>
        v.lang.toLowerCase().startsWith(langShort) &&
        /female|samantha|aria|zira|heera|kalpana|google/i.test(v.name)
    ) || voices.find((v) => v.lang.toLowerCase().startsWith(langShort));

  if (preferredVoice) {
    utterance.voice = preferredVoice;
  }

  const startWatchdog = window.setTimeout(() => {
    if (!window.speechSynthesis.speaking && !finishedSynth) {
      options.onAutoplayBlocked?.();
      finishSynth();
    }
  }, 1200);

  utterance.onstart = () => {
    window.clearTimeout(startWatchdog);
    options.onStart?.();
  };
  utterance.onboundary = () => options.onAmplitude?.(0.7);
  utterance.onend = () => {
    window.clearTimeout(startWatchdog);
    finishSynth();
  };
  utterance.onerror = () => {
    window.clearTimeout(startWatchdog);
    options.onAutoplayBlocked?.();
    finishSynth();
  };

  window.speechSynthesis.speak(utterance);
}

export function stopAriaSpeech(): void {
  cancelAnimationFrame(currentRafId);
  if (currentAudioEl) {
    try {
      currentAudioEl.pause();
      currentAudioEl.currentTime = 0;
    } catch {
      // ignore
    }
    currentAudioEl = null;
  }
  if (isSpeechSynthesisSupported()) {
    window.speechSynthesis.cancel();
  }
}

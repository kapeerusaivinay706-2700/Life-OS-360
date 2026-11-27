import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowRight,
  Bot,
  CheckCircle2,
  Languages,
  LogOut,
  Mic,
  MicOff,
  PhoneCall,
  PhoneOff,
  Send,
  Sparkles,
  Square,
  Trash2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { ParticleField } from '../common/ParticleField';
import { crispEase } from '../common/MotionPrimitives';
import { completeAriaOnboarding, sendAriaOnboardingTurn } from '../../services/api';
import {
  isVoiceInputSupported,
  playAriaCueSound,
  speakWithAria,
  startVoiceRecognition,
  stopAriaSpeech,
  type VoiceCaptureController,
} from '../../services/voice';
import type { AriaState, LifeOSState, SupportedLanguage } from '../../types/lifeos';
import type { AuthUser } from '../../utils/auth';
import {
  mergeOnboardingDrafts,
  type OnboardingExtractedData,
} from '../../utils/onboarding';

const ARIA_PORTRAIT_URL = '/assets/aistudio/Screenshot_2026-11-26_134841_4c3bf38e.png';

interface IntroMessage {
  id: string;
  role: 'aria' | 'user';
  text: string;
  language: 'en' | 'te';
}

interface AriaIntroOnboardingProps {
  authUser: AuthUser;
  initialState: LifeOSState;
  onComplete: (nextState: LifeOSState) => void;
  onSignOut: () => void;
}

export const AriaIntroOnboarding: React.FC<AriaIntroOnboardingProps> = ({
  authUser,
  initialState,
  onComplete,
  onSignOut,
}) => {
  const [language, setLanguage] = useState<SupportedLanguage>(
    initialState.settings.preferredLanguage || 'en-IN'
  );
  const [voiceOutputEnabled, setVoiceOutputEnabled] = useState(
    initialState.settings.voiceOutputEnabled ?? true
  );
  const [ariaState, setAriaState] = useState<AriaState>('ready');
  const [audioLevel, setAudioLevel] = useState(0);
  const [speechPulse, setSpeechPulse] = useState(0);
  const [autoplayBlocked, setAutoplayBlocked] = useState(false);

  const [messages, setMessages] = useState<IntroMessage[]>([]);
  const [draft, setDraft] = useState<OnboardingExtractedData>(() => ({
    userName:
      initialState.settings.userName && initialState.settings.userName !== 'New User'
        ? initialState.settings.userName
        : authUser.name,
    roleOrProgram:
      initialState.education.program &&
      initialState.education.program !== 'Personal Study & Coursework'
        ? initialState.education.program
        : undefined,
    todayFocus: initialState.settings.todayFocus || undefined,
    targetExam:
      initialState.gate.targetExam &&
      initialState.gate.targetExam !== 'Custom Exam / Goal Track'
        ? initialState.gate.targetExam
        : undefined,
  }));
  const [readyToComplete, setReadyToComplete] = useState(false);

  const [inputText, setInputText] = useState('');
  const [isListening, setIsListening] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [voiceCallActive, setVoiceCallActive] = useState(false);
  const [interimTranscript, setInterimTranscript] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [launching, setLaunching] = useState(false);

  const voiceSupported = isVoiceInputSupported();
  const stopVoiceRef = useRef<VoiceCaptureController | null>(null);
  const voiceCallRef = useRef(false);
  const loopTimerRef = useRef<number | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const startVoiceCaptureRef = useRef<() => void>(() => {});
  const introInitializedRef = useRef(false);

  useEffect(() => {
    voiceCallRef.current = voiceCallActive;
  }, [voiceCallActive]);

  useEffect(() => {
    if (ariaState !== 'speaking') return;
    const id = window.setInterval(() => setSpeechPulse((p) => p + 0.7), 90);
    return () => window.clearInterval(id);
  }, [ariaState]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, interimTranscript]);

  const speakGreetingOrReply = useCallback(
    (text: string, lang: SupportedLanguage) => {
      if (!voiceOutputEnabled) {
        setAriaState('ready');
        return;
      }
      setAriaState('speaking');
      setAutoplayBlocked(false);
      speakWithAria({
        text,
        language: lang,
        onAmplitude: (lvl) => {
          setAudioLevel(lvl);
          setSpeechPulse((p) => p + 0.9);
        },
        onAutoplayBlocked: () => {
          setAutoplayBlocked(true);
          setAudioLevel(0);
          setAriaState('ready');
        },
        onEnd: () => {
          setAudioLevel(0);
          setAriaState('ready');
          if (voiceCallRef.current) {
            loopTimerRef.current = window.setTimeout(() => {
              if (voiceCallRef.current) {
                startVoiceCaptureRef.current();
              }
            }, 380);
          }
        },
      });
    },
    [voiceOutputEnabled]
  );

  // Run initial ARIA self-introduction once on mount
  useEffect(() => {
    if (introInitializedRef.current) return;
    introInitializedRef.current = true;

    let cancelled = false;
    (async () => {
      const langShort = language.startsWith('te') ? 'te' : 'en';
      try {
        setAriaState('thinking');
        const res = await sendAriaOnboardingTurn({
          language: langShort,
          draft,
          initGreeting: true,
        });
        if (cancelled) return;
        const greetingMsg: IntroMessage = {
          id: `intro-a-${Date.now().toString(36)}`,
          role: 'aria',
          text: res.reply,
          language: langShort,
        };
        setMessages([greetingMsg]);
        setDraft((prev) => mergeOnboardingDrafts(prev, res.extracted));
        setReadyToComplete(res.readyToComplete);
        speakGreetingOrReply(res.reply, language);
      } catch {
        if (cancelled) return;
        const fallbackGreeting = `Hello ${authUser.name}! I am ARIA, your personal AI companion for LIFE OS 360. Tell me by voice or text what you are working on, your focus today, and any tasks or reminders you want me to set up for you.`;
        setMessages([
          {
            id: `intro-a-fallback`,
            role: 'aria',
            text: fallbackGreeting,
            language: 'en',
          },
        ]);
        setAriaState('ready');
      }
    })();

    return () => {
      cancelled = true;
      if (loopTimerRef.current) window.clearTimeout(loopTimerRef.current);
      stopVoiceRef.current?.cancel();
      stopAriaSpeech();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSendTurn = useCallback(
    async (rawText: string) => {
      const clean = rawText.trim();
      if (!clean) return;

      setErrorMsg(null);
      if (loopTimerRef.current) {
        window.clearTimeout(loopTimerRef.current);
        loopTimerRef.current = null;
      }
      stopAriaSpeech();
      setAriaState('thinking');

      const langShort = language.startsWith('te') ? 'te' : 'en';
      const userMsg: IntroMessage = {
        id: `intro-u-${Date.now().toString(36)}`,
        role: 'user',
        text: clean,
        language: langShort,
      };
      const nextHistory = [...messages, userMsg];
      setMessages(nextHistory);

      try {
        const res = await sendAriaOnboardingTurn({
          message: clean,
          language: langShort,
          draft,
          history: nextHistory.map((m) => ({ role: m.role, text: m.text })),
        });

        setDraft((prev) => mergeOnboardingDrafts(prev, res.extracted));
        setReadyToComplete((prev) => prev || res.readyToComplete);
        setMessages((prev) => [
          ...prev,
          {
            id: `intro-a-${Date.now().toString(36)}`,
            role: 'aria',
            text: res.reply,
            language: langShort,
          },
        ]);
        playAriaCueSound('ready');
        speakGreetingOrReply(res.reply, language);
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : 'Unable to reach ARIA right now.');
        setAriaState('error');
        setVoiceCallActive(false);
      }
    },
    [draft, language, messages, speakGreetingOrReply]
  );

  const startVoiceCapture = useCallback(() => {
    if (!voiceSupported || isListening || isTranscribing) return;
    stopAriaSpeech();
    setErrorMsg(null);
    setAutoplayBlocked(false);
    setIsListening(true);
    setAriaState('listening');

    stopVoiceRef.current = startVoiceRecognition({
      language,
      onInterim: (t) => setInterimTranscript(t),
      onAmplitude: (lvl) => setAudioLevel(lvl),
      onTranscribing: (active) => {
        setIsTranscribing(active);
        if (active) setAriaState('thinking');
      },
      onFinal: (finalText) => {
        setIsListening(false);
        setIsTranscribing(false);
        setAudioLevel(0);
        setInterimTranscript('');
        handleSendTurn(finalText);
      },
      onError: (msg) => {
        setIsListening(false);
        setIsTranscribing(false);
        setAudioLevel(0);
        setInterimTranscript('');
        setErrorMsg(msg);
        setAriaState('error');
        setVoiceCallActive(false);
      },
      onEnd: () => {
        setIsListening(false);
        setAudioLevel(0);
        setAriaState((prev) => (prev === 'listening' ? 'ready' : prev));
      },
    });
  }, [handleSendTurn, isListening, isTranscribing, language, voiceSupported]);

  useEffect(() => {
    startVoiceCaptureRef.current = startVoiceCapture;
  }, [startVoiceCapture]);

  const handleToggleSingleVoice = () => {
    if (isListening) {
      stopVoiceRef.current?.stop();
      setIsListening(false);
      setAudioLevel(0);
      return;
    }
    startVoiceCapture();
  };

  const handleToggleVoiceCall = () => {
    if (voiceCallActive) {
      setVoiceCallActive(false);
      voiceCallRef.current = false;
      if (loopTimerRef.current) {
        window.clearTimeout(loopTimerRef.current);
        loopTimerRef.current = null;
      }
      if (isListening) {
        stopVoiceRef.current?.cancel();
        setIsListening(false);
      }
      stopAriaSpeech();
      setAriaState('ready');
      return;
    }

    setVoiceOutputEnabled(true);
    setVoiceCallActive(true);
    voiceCallRef.current = true;
    startVoiceCapture();
  };

  const handleReplayIntroVoice = () => {
    const firstAria = messages.find((m) => m.role === 'aria')?.text || messages[messages.length - 1]?.text;
    if (!firstAria) return;
    setVoiceOutputEnabled(true);
    setAutoplayBlocked(false);
    playAriaCueSound('ready');
    setAriaState('speaking');
    speakWithAria({
      text: firstAria,
      language,
      onAmplitude: (lvl) => {
        setAudioLevel(lvl);
        setSpeechPulse((p) => p + 0.9);
      },
      onEnd: () => {
        setAudioLevel(0);
        setAriaState('ready');
      },
    });
  };

  const handleLaunchWorkspace = async () => {
    setLaunching(true);
    setErrorMsg(null);
    stopVoiceRef.current?.cancel();
    stopAriaSpeech();
    try {
      const saved = await completeAriaOnboarding({
        draft,
        transcript: messages.map((m) => ({ role: m.role, text: m.text, language: m.language })),
      });
      onComplete(saved);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to launch LIFE OS 360.');
      setLaunching(false);
    }
  };

  const latestAriaReply = [...messages].reverse().find((m) => m.role === 'aria')?.text;

  return (
    <div
      data-testid="aria-intro-onboarding"
      className="control-grid-bg relative flex min-h-screen flex-col overflow-x-hidden text-slate-100"
    >
      <ParticleField />

      {/* Minimal Top Bar */}
      <header className="relative z-20 flex flex-wrap items-center justify-between gap-3 border-b border-cyan-500/15 bg-[#070B16]/90 px-4 py-3 lg:px-8">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-cyan-400/35 bg-cyan-500/15 text-cyan-300">
            <Bot className="h-4 w-4" />
          </div>
          <div>
            <p className="font-display text-sm font-bold tracking-tight text-white">
              ARIA Personal Introduction
            </p>
            <p className="text-[11px] text-slate-400">
              Voice-to-voice onboarding for {authUser.name}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setLanguage((l) => (l === 'en-IN' ? 'te-IN' : 'en-IN'))}
            className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:border-cyan-400/50 whitespace-nowrap"
          >
            <Languages className="h-3.5 w-3.5 text-cyan-400" />
            {language === 'te-IN' ? 'తెలుగు' : 'English'}
          </button>

          <button
            type="button"
            onClick={() => {
              const next = !voiceOutputEnabled;
              setVoiceOutputEnabled(next);
              if (!next) {
                stopAriaSpeech();
                setVoiceCallActive(false);
                setAriaState('ready');
              }
            }}
            className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium whitespace-nowrap ${
              voiceOutputEnabled
                ? 'border-cyan-500/35 bg-cyan-500/10 text-cyan-200'
                : 'border-slate-700 bg-slate-900 text-slate-400'
            }`}
          >
            {voiceOutputEnabled ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
            {voiceOutputEnabled ? 'Voice On' : 'Muted'}
          </button>

          <button
            type="button"
            onClick={handleLaunchWorkspace}
            disabled={launching}
            className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-300 hover:border-cyan-400/50 hover:text-white whitespace-nowrap"
          >
            Skip to Workspace
          </button>

          <button
            type="button"
            onClick={onSignOut}
            className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-slate-300 hover:border-rose-400/50 hover:text-rose-200 whitespace-nowrap"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign Out
          </button>
        </div>
      </header>

      {/* Main Centered AI Person Stage + Live Setup */}
      <main className="relative z-10 mx-auto flex w-full max-w-6xl flex-1 flex-col justify-center gap-5 px-4 py-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          {/* Left Column: Realistic AI Person Portrait + Voice Controls */}
          <motion.section
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, ease: crispEase }}
            className="lg:col-span-5 flex flex-col justify-between overflow-hidden rounded-2xl border border-cyan-500/25 bg-[#070D1D]/95 shadow-2xl"
          >
            <div className="relative flex flex-col items-center justify-center bg-[#050914] pt-5 pb-3 px-4 overflow-hidden">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_38%,rgba(6,182,212,0.24),transparent_62%)]"
              />

              <div className="relative z-10 w-full flex items-center justify-between text-xs mb-2">
                <span className="font-display font-semibold text-cyan-200">
                  ARIA · {ariaState === 'speaking' ? 'Speaking' : ariaState === 'listening' ? 'Listening' : ariaState === 'thinking' ? 'Thinking' : 'Ready'}
                </span>
                <button
                  type="button"
                  onClick={handleReplayIntroVoice}
                  className="rounded-md border border-cyan-500/35 bg-[#091228] px-2.5 py-1 text-[11px] font-medium text-cyan-200 hover:bg-cyan-500/20 whitespace-nowrap"
                >
                  Hear ARIA Intro
                </button>
              </div>

              {/* Portrait Frame */}
              <div className="relative h-[260px] sm:h-[290px] w-[260px] sm:w-[290px] overflow-hidden rounded-2xl border border-cyan-500/20 bg-[#060B17]">
                <img
                  src={ARIA_PORTRAIT_URL}
                  alt="ARIA personal AI companion"
                  referrerPolicy="no-referrer"
                  className={`h-full w-[124%] max-w-none object-cover object-top -translate-x-[2%] transition-transform duration-500 ${
                    ariaState === 'speaking' ? 'scale-[1.03]' : ariaState === 'listening' ? 'scale-[1.02]' : 'scale-100'
                  }`}
                />
                <div className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-[#050914] via-[#050914]/60 to-transparent" />
              </div>

              {/* Waveform Bar */}
              <div className="relative z-10 mt-3 flex items-center gap-2 rounded-lg border border-cyan-500/20 bg-[#081022] px-3 py-1.5">
                <span className="text-[11px] font-medium text-cyan-200">
                  {isTranscribing
                    ? 'Transcribing speech...'
                    : ariaState === 'listening'
                      ? 'Listening to you...'
                      : ariaState === 'speaking'
                        ? 'ARIA speaking...'
                        : 'Ready for voice or text'}
                </span>
                <div className="flex items-end gap-0.5 h-4" aria-hidden="true">
                  {[0.4, 0.75, 1, 0.8, 0.55, 0.9, 0.6].map((bar, i) => {
                    const activeAmp =
                      ariaState === 'speaking' || ariaState === 'listening'
                        ? Math.max(0.25, audioLevel || Math.abs(Math.sin(speechPulse + i * 0.8)))
                        : 0.14;
                    return (
                      <span
                        key={i}
                        className="w-1 rounded-full bg-cyan-400"
                        style={{ height: `${Math.round(3 + bar * 13 * activeAmp)}px` }}
                      />
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Latest Spoken ARIA Bubble + Hands-Free Voice Buttons */}
            <div className="p-4 space-y-3 border-t border-slate-800/80 bg-[#070D1D]">
              {autoplayBlocked && (
                <button
                  type="button"
                  onClick={() => {
                    handleReplayIntroVoice();
                    setVoiceCallActive(true);
                    voiceCallRef.current = true;
                  }}
                  className="flex w-full items-center justify-center gap-2 rounded-xl border border-cyan-400/50 bg-cyan-500/15 px-3 py-2 text-xs font-semibold text-cyan-100 hover:bg-cyan-500/25"
                >
                  <Volume2 className="h-4 w-4 text-cyan-300" />
                  Tap to Hear ARIA Speak & Start Voice Intro
                </button>
              )}

              {latestAriaReply && (
                <div className="rounded-xl border border-cyan-500/25 bg-[#0A1328] p-3">
                  <p className="text-[11px] font-semibold text-cyan-300 mb-1">ARIA</p>
                  <p className="text-xs text-slate-100 leading-relaxed">{latestAriaReply}</p>
                </div>
              )}

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  disabled={!voiceSupported || isTranscribing}
                  onClick={handleToggleSingleVoice}
                  className={`flex items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                    isListening
                      ? 'bg-rose-500 text-white'
                      : 'bg-cyan-500 text-slate-950 hover:bg-cyan-400 disabled:opacity-50'
                  }`}
                >
                  {isListening ? (
                    <>
                      <Square className="h-3.5 w-3.5" />
                      Stop & Send
                    </>
                  ) : voiceSupported ? (
                    <>
                      <Mic className="h-3.5 w-3.5" />
                      Speak to ARIA
                    </>
                  ) : (
                    <>
                      <MicOff className="h-3.5 w-3.5" />
                      Mic Unavailable
                    </>
                  )}
                </button>

                <button
                  type="button"
                  disabled={!voiceSupported || isTranscribing}
                  onClick={handleToggleVoiceCall}
                  className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                    voiceCallActive
                      ? 'border-emerald-400/60 bg-emerald-500/20 text-emerald-100'
                      : 'border-cyan-500/35 bg-cyan-500/10 text-cyan-200 hover:bg-cyan-500/20 disabled:opacity-50'
                  }`}
                >
                  {voiceCallActive ? (
                    <>
                      <PhoneOff className="h-3.5 w-3.5" />
                      End Voice Call
                    </>
                  ) : (
                    <>
                      <PhoneCall className="h-3.5 w-3.5" />
                      Voice Call
                    </>
                  )}
                </button>
              </div>
            </div>
          </motion.section>

          {/* Right Column: Interactive Conversation + Live Extracted Profile & Tasks */}
          <motion.section
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.34, delay: 0.05, ease: crispEase }}
            className="lg:col-span-7 flex flex-col justify-between gap-4 rounded-2xl border border-cyan-500/20 bg-[#070D1D]/95 p-4 sm:p-5 shadow-2xl"
          >
            {/* Conversation Feed */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-sm font-semibold text-white">
                  Tell ARIA what you need & set up your day
                </h2>
                <span className="text-[11px] text-slate-400">
                  Voice or text — ARIA builds your workspace automatically
                </span>
              </div>

              <div className="h-44 overflow-y-auto rounded-xl border border-slate-800 bg-[#050914]/90 p-3 space-y-2.5">
                <AnimatePresence initial={false}>
                  {messages.map((m) => (
                    <motion.div
                      key={m.id}
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.18 }}
                      className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
                    >
                      <div
                        className={`max-w-[85%] rounded-xl px-3 py-2 text-xs leading-relaxed ${
                          m.role === 'user'
                            ? 'bg-cyan-500/20 border border-cyan-400/35 text-cyan-50'
                            : 'bg-slate-900 border border-slate-800 text-slate-200'
                        }`}
                      >
                        {m.text}
                      </div>
                    </motion.div>
                  ))}
                </AnimatePresence>
                {interimTranscript && (
                  <p className="text-xs italic text-cyan-300">Listening: {interimTranscript}</p>
                )}
                <div ref={messagesEndRef} />
              </div>

              {/* Quick Suggestions */}
              <div className="flex flex-wrap gap-1.5">
                {[
                  'I am studying B.Tech AI & ML preparing for GATE CS. Add task Revise Neural Networks and remind me at 7 PM.',
                  'Set my focus to Completing OS Scheduling and add a habit 30 min coding daily.',
                ].map((sample, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => handleSendTurn(sample)}
                    className="rounded-md border border-slate-700/80 bg-slate-900/90 px-2.5 py-1 text-[11px] text-slate-300 hover:border-cyan-400/40 hover:text-cyan-200 text-left"
                  >
                    + {sample}
                  </button>
                ))}
              </div>

              {/* Input Box */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!inputText.trim()) return;
                  const txt = inputText;
                  setInputText('');
                  handleSendTurn(txt);
                }}
                className="flex items-center gap-2"
              >
                <input
                  type="text"
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  placeholder="Or type your role, focus, tasks, reminders, and goals here..."
                  aria-label="Tell ARIA your details and tasks"
                  className="flex-1 rounded-xl border border-slate-700 bg-slate-900/90 px-3.5 py-2.5 text-xs text-white placeholder-slate-500 focus:border-cyan-400 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={!inputText.trim() || ariaState === 'thinking'}
                  className="flex items-center gap-1.5 rounded-xl bg-cyan-500 px-4 py-2.5 text-xs font-semibold text-slate-950 hover:bg-cyan-400 disabled:opacity-50 whitespace-nowrap"
                >
                  <Send className="h-3.5 w-3.5" />
                  Send
                </button>
              </form>

              {errorMsg && (
                <p role="alert" className="rounded-lg border border-amber-500/40 bg-amber-950/40 px-3 py-2 text-xs text-amber-200">
                  {errorMsg}
                </p>
              )}
            </div>

            {/* Live Captured Workspace Profile & Initial Tasks */}
            <div className="rounded-xl border border-cyan-500/20 bg-[#060C1B] p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <Sparkles className="h-4 w-4 text-cyan-400" />
                  <h3 className="font-display text-xs font-semibold uppercase tracking-wider text-cyan-200">
                    Your Captured Workspace Setup
                  </h3>
                </div>
                {readyToComplete && (
                  <span className="flex items-center gap-1 text-[11px] font-medium text-emerald-300">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Ready to launch
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                <div className="rounded-lg border border-slate-800 bg-slate-900/75 p-2.5">
                  <p className="text-[10px] uppercase tracking-wider text-slate-400">Name & Track</p>
                  <p className="mt-0.5 font-semibold text-white truncate">
                    {draft.userName || authUser.name}
                  </p>
                  <p className="text-[11px] text-cyan-300 truncate">
                    {draft.roleOrProgram || 'Speak or type your role/program'}
                  </p>
                </div>
                <div className="rounded-lg border border-slate-800 bg-slate-900/75 p-2.5">
                  <p className="text-[10px] uppercase tracking-wider text-slate-400">Today&apos;s Focus</p>
                  <p className="mt-0.5 font-semibold text-white line-clamp-2">
                    {draft.todayFocus || 'Not set yet'}
                  </p>
                </div>
                <div className="rounded-lg border border-slate-800 bg-slate-900/75 p-2.5">
                  <p className="text-[10px] uppercase tracking-wider text-slate-400">Targets</p>
                  <p className="mt-0.5 text-slate-200 font-mono-num">
                    {draft.targetExam ? `Exam: ${draft.targetExam}` : 'No exam target yet'}
                  </p>
                  <p className="text-[11px] text-slate-400 font-mono-num">
                    {draft.waterGoalMl ? `${draft.waterGoalMl}ml water` : 'Standard health goals'}
                  </p>
                </div>
              </div>

              {/* Tasks & Reminders preview */}
              {((draft.tasks && draft.tasks.length > 0) ||
                (draft.reminders && draft.reminders.length > 0) ||
                (draft.habits && draft.habits.length > 0)) && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                  {draft.tasks && draft.tasks.length > 0 && (
                    <div className="rounded-lg border border-slate-800 bg-slate-900/60 p-2.5 space-y-1.5">
                      <p className="text-[10px] uppercase tracking-wider text-slate-400">
                        Tasks to Create ({draft.tasks.length})
                      </p>
                      {draft.tasks.map((t, i) => (
                        <div key={i} className="flex items-center justify-between gap-2 text-slate-200">
                          <span className="truncate">• {t.title}</span>
                          <button
                            type="button"
                            aria-label={`Remove task ${t.title}`}
                            onClick={() =>
                              setDraft((prev) => ({
                                ...prev,
                                tasks: (prev.tasks || []).filter((_, idx) => idx !== i),
                              }))
                            }
                            className="text-slate-500 hover:text-rose-300 shrink-0"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  {((draft.reminders && draft.reminders.length > 0) ||
                    (draft.habits && draft.habits.length > 0)) && (
                    <div className="rounded-lg border border-slate-800 bg-slate-900/60 p-2.5 space-y-1.5">
                      <p className="text-[10px] uppercase tracking-wider text-slate-400">
                        Reminders & Habits
                      </p>
                      {(draft.reminders || []).map((r, i) => (
                        <div key={`r-${i}`} className="flex items-center justify-between gap-2 text-cyan-200">
                          <span className="truncate">• {r.title} ({r.time || '19:00'})</span>
                          <button
                            type="button"
                            aria-label={`Remove reminder ${r.title}`}
                            onClick={() =>
                              setDraft((prev) => ({
                                ...prev,
                                reminders: (prev.reminders || []).filter((_, idx) => idx !== i),
                              }))
                            }
                            className="text-slate-500 hover:text-rose-300 shrink-0"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      ))}
                      {(draft.habits || []).map((h, i) => (
                        <div key={`h-${i}`} className="text-emerald-300 truncate">
                          • Habit: {h}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              <motion.button
                type="button"
                disabled={launching}
                whileHover={{ scale: 1.01 }}
                whileTap={{ scale: 0.985 }}
                onClick={handleLaunchWorkspace}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-500 px-4 py-3 text-xs font-bold text-slate-950 shadow-[0_0_24px_rgba(34,211,238,0.28)] hover:from-cyan-400 hover:to-blue-400 disabled:opacity-60"
              >
                <span>{launching ? 'Configuring Your Workspace...' : 'Launch LIFE OS 360 Workspace'}</span>
                <ArrowRight className="h-4 w-4" />
              </motion.button>
            </div>
          </motion.section>
        </div>
      </main>
    </div>
  );
};

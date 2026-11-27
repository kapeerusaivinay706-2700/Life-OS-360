import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { Bell, LogOut, Menu, PhoneCall, ShieldAlert } from 'lucide-react';
import { LoginPage } from './components/auth/LoginPage';
import { ErrorBoundary } from './components/common/ErrorBoundary';
import { PageTransition } from './components/common/MotionPrimitives';
import { ParticleField } from './components/common/ParticleField';
import { CommandBar } from './components/layout/CommandBar';
import { RightPanel } from './components/layout/RightPanel';
import { Sidebar, SIDEBAR_NAV_ITEMS } from './components/layout/Sidebar';
import { AriaIntroOnboarding } from './components/onboarding/AriaIntroOnboarding';
import { OfflineIndicator } from './components/pwa/OfflineIndicator';
import { PWAInstallButton } from './components/pwa/PWAInstallButton';
import { SEED_LIFEOS_STATE } from './data/seedState';
import { AriaAssistantView } from './modules/AriaAssistantView';
import { AutomationCentreView } from './modules/AutomationCentreView';
import { CareerSkillsView } from './modules/CareerSkillsView';
import { DashboardView } from './modules/DashboardView';
import { EducationView } from './modules/EducationView';
import { FinanceView } from './modules/FinanceView';
import { GatePrepView } from './modules/GatePrepView';
import { HealthView } from './modules/HealthView';
import { LifeManagementView } from './modules/LifeManagementView';
import { PersonalGrowthView } from './modules/PersonalGrowthView';
import { SettingsView } from './modules/SettingsView';
import {
  executeAutomationPlan,
  fetchAIStatus,
  fetchAuthStatus,
  fetchLifeOSState,
  logoutWorkspaceAccount,
  resetLifeOSState,
  saveLifeOSState,
  sendAriaChatMessage,
  setAuthToken,
  setUnauthorizedHandler,
} from './services/api';
import {
  isVoiceInputSupported,
  playAriaCueSound,
  speakWithAria,
  startVoiceRecognition,
  stopAriaSpeech,
  type VoiceCaptureController,
} from './services/voice';
import type {
  AIEngineStatus,
  AriaAvatarMode,
  AriaState,
  AutomationPlan,
  LifeOSState,
  NavSectionId,
  SupportedLanguage,
} from './types/lifeos';
import type { AuthUser } from './utils/auth';

function LifeOSAppShell({
  authUser,
  initialState,
  onSyncExternalState,
  onReplayIntro,
  onSignOut,
}: {
  authUser: AuthUser;
  initialState: LifeOSState;
  onSyncExternalState: (next: LifeOSState) => void;
  onReplayIntro: () => void;
  onSignOut: () => void;
}) {
  const [state, setState] = useState<LifeOSState>(initialState);
  const loaded = true;
  const [activeSection, setActiveSection] = useState<NavSectionId>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);

  const [aiStatus, setAiStatus] = useState<AIEngineStatus | null>(null);
  const [ariaState, setAriaState] = useState<AriaState>('ready');
  const [speechPulse, setSpeechPulse] = useState(0);
  const [audioLevel, setAudioLevel] = useState(0);
  const [bannerError, setBannerError] = useState<string | null>(null);

  // Voice & Continuous Voice-to-Voice Call state
  const [isListening, setIsListening] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [voiceLoopEnabled, setVoiceLoopEnabled] = useState(false);
  const [interimTranscript, setInterimTranscript] = useState('');
  const stopVoiceRef = useRef<VoiceCaptureController | null>(null);
  const voiceLoopRef = useRef(false);
  const voiceInputSupported = isVoiceInputSupported();

  const saveTimerRef = useRef<number | null>(null);
  const loopRestartTimerRef = useRef<number | null>(null);

  useEffect(() => {
    setState(initialState);
  }, [initialState]);

  useEffect(() => {
    voiceLoopRef.current = voiceLoopEnabled;
  }, [voiceLoopEnabled]);

  const refreshAI = useCallback(async () => {
    try {
      const status = await fetchAIStatus();
      setAiStatus(status);
      if (status.activeEngine === 'offline') {
        setAriaState('offline');
      } else {
        setAriaState((prev) => (prev === 'offline' ? 'ready' : prev));
      }
    } catch {
      setAriaState('offline');
    }
  }, []);

  useEffect(() => {
    let mounted = true;
    (async () => {
      if (mounted) await refreshAI();
    })();
    return () => {
      mounted = false;
      if (loopRestartTimerRef.current) window.clearTimeout(loopRestartTimerRef.current);
      stopVoiceRef.current?.cancel();
      stopAriaSpeech();
    };
  }, [refreshAI]);

  const persistState = useCallback((next: LifeOSState) => {
    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    saveTimerRef.current = window.setTimeout(() => {
      saveLifeOSState(next).catch(() => {
        // Keep local responsive state even if transient save fails
      });
    }, 180);
  }, []);

  const updateState = useCallback(
    (updater: (prev: LifeOSState) => LifeOSState) => {
      setState((prev) => {
        const next = updater(prev);
        if (loaded) persistState(next);
        return next;
      });
    },
    [loaded, persistState]
  );

  useEffect(() => {
    if (ariaState !== 'speaking') return;
    const id = window.setInterval(() => {
      setSpeechPulse((p) => p + 0.7);
    }, 90);
    return () => window.clearInterval(id);
  }, [ariaState]);

  const startVoiceCaptureRef = useRef<() => void>(() => {});

  const handleAriaCommand = useCallback(
    async (rawText: string, inputMode: 'text' | 'voice' | 'file' = 'text') => {
      const text = rawText.trim();
      if (!text) return;

      setBannerError(null);
      if (loopRestartTimerRef.current) {
        window.clearTimeout(loopRestartTimerRef.current);
        loopRestartTimerRef.current = null;
      }
      stopAriaSpeech();
      setAriaState('thinking');

      const langShort = state.settings.preferredLanguage.startsWith('te') ? 'te' : 'en';
      const userMsgId = `msg-u-${Date.now().toString(36)}`;

      updateState((prev) => ({
        ...prev,
        conversations: [
          ...prev.conversations,
          {
            id: userMsgId,
            role: 'user',
            text,
            language: langShort,
            timestamp: new Date().toISOString(),
            inputMode,
          },
        ],
      }));

      try {
        const response = await sendAriaChatMessage(text, langShort);
        const ariaMsgId = `msg-a-${Date.now().toString(36)}`;

        if (response.navigateTo) {
          setActiveSection(response.navigateTo);
        }

        updateState((prev) => {
          const base = response.updatedState
            ? {
                ...response.updatedState,
                conversations: prev.conversations,
              }
            : prev;

          const nextPlans = response.plan
            ? [response.plan, ...base.automationPlans].slice(0, 30)
            : base.automationPlans;
          const nextNotifs = response.plan
            ? [
                {
                  id: `notif-${Date.now().toString(36)}`,
                  title: 'Automation Plan Ready',
                  message: `${response.plan.intent} (${response.plan.steps.length} step${response.plan.steps.length > 1 ? 's' : ''})`,
                  category: 'Automation' as const,
                  timestamp: new Date().toISOString(),
                  read: false,
                },
                ...base.notifications,
              ].slice(0, 20)
            : response.appliedSummary && response.appliedSummary.length > 0
              ? [
                  {
                    id: `notif-${Date.now().toString(36)}`,
                    title: 'ARIA Executed Command',
                    message: response.appliedSummary.join(' · '),
                    category: 'System' as const,
                    timestamp: new Date().toISOString(),
                    read: false,
                  },
                  ...base.notifications,
                ].slice(0, 20)
              : base.notifications;

          return {
            ...base,
            automationPlans: nextPlans,
            notifications: nextNotifs,
            conversations: [
              ...base.conversations,
              {
                id: ariaMsgId,
                role: 'aria',
                text: response.reply,
                language: langShort,
                timestamp: new Date().toISOString(),
                engine: response.engine,
                intent: response.intent,
                planId: response.plan?.id,
              },
            ],
          };
        });

        if (state.settings.voiceOutputEnabled) {
          setAriaState('speaking');
          playAriaCueSound('ready');
          speakWithAria({
            text: response.reply,
            language: state.settings.preferredLanguage,
            onAmplitude: (lvl) => {
              setAudioLevel(lvl);
              setSpeechPulse((p) => p + 0.9);
            },
            onAutoplayBlocked: () => {
              setAudioLevel(0);
              setAriaState('ready');
            },
            onEnd: () => {
              setAudioLevel(0);
              setAriaState('ready');
              if (voiceLoopRef.current) {
                loopRestartTimerRef.current = window.setTimeout(() => {
                  if (voiceLoopRef.current) {
                    startVoiceCaptureRef.current();
                  }
                }, 380);
              }
            },
          });
        } else {
          setAriaState('ready');
        }
      } catch (err) {
        const errText = err instanceof Error ? err.message : 'Unable to reach ARIA AI brain.';
        setBannerError(errText);
        setAriaState('error');
        setVoiceLoopEnabled(false);
      }
    },
    [state.settings.preferredLanguage, state.settings.voiceOutputEnabled, updateState]
  );

  const startListeningCapture = useCallback(() => {
    if (!voiceInputSupported || isTranscribing || isListening) return;
    stopAriaSpeech();
    setBannerError(null);
    setIsListening(true);
    setAriaState('listening');

    stopVoiceRef.current = startVoiceRecognition({
      language: state.settings.preferredLanguage,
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
        handleAriaCommand(finalText, 'voice');
      },
      onError: (msg) => {
        setIsListening(false);
        setIsTranscribing(false);
        setAudioLevel(0);
        setInterimTranscript('');
        setBannerError(msg);
        setAriaState('error');
        setVoiceLoopEnabled(false);
      },
      onEnd: () => {
        setIsListening(false);
        setAudioLevel(0);
        setAriaState((prev) => (prev === 'listening' ? 'ready' : prev));
      },
    });
  }, [handleAriaCommand, isListening, isTranscribing, state.settings.preferredLanguage, voiceInputSupported]);

  useEffect(() => {
    startVoiceCaptureRef.current = startListeningCapture;
  }, [startListeningCapture]);

  const handleToggleVoice = () => {
    if (isListening) {
      stopVoiceRef.current?.stop();
      setIsListening(false);
      setAudioLevel(0);
      return;
    }
    startListeningCapture();
  };

  const handleToggleVoiceLoop = () => {
    if (voiceLoopEnabled) {
      setVoiceLoopEnabled(false);
      voiceLoopRef.current = false;
      if (loopRestartTimerRef.current) {
        window.clearTimeout(loopRestartTimerRef.current);
        loopRestartTimerRef.current = null;
      }
      if (isListening) {
        stopVoiceRef.current?.cancel();
        setIsListening(false);
      }
      stopAriaSpeech();
      setAriaState('ready');
      return;
    }

    // Ensure spoken audio is enabled for a true Voice-to-Voice Call experience
    if (!state.settings.voiceOutputEnabled) {
      updateState((prev) => ({
        ...prev,
        settings: { ...prev.settings, voiceOutputEnabled: true },
      }));
    }
    setVoiceLoopEnabled(true);
    voiceLoopRef.current = true;
    startListeningCapture();
  };

  const handleStopSpeaking = () => {
    stopAriaSpeech();
    setAudioLevel(0);
    setAriaState('ready');
  };

  const handleToggleVoiceOutput = () => {
    updateState((prev) => {
      const nextEnabled = !prev.settings.voiceOutputEnabled;
      if (!nextEnabled) {
        stopAriaSpeech();
        setVoiceLoopEnabled(false);
        setAudioLevel(0);
        setAriaState('ready');
      }
      return {
        ...prev,
        settings: { ...prev.settings, voiceOutputEnabled: nextEnabled },
      };
    });
  };

  const handleTestAudio = () => {
    playAriaCueSound('ready');
    setAriaState('speaking');
    const sample =
      state.settings.preferredLanguage.startsWith('te')
        ? `నమస్కారం ${state.settings.userName}. నేను ఆరియా. మీ లైఫ్ ఓఎస్ 360 వాయిస్ సిస్టమ్ సిద్ధంగా ఉంది.`
        : `Hello ${state.settings.userName}. I am ARIA, your LIFE OS 360 companion. Audio and voice are calibrated and ready.`;
    speakWithAria({
      text: sample,
      language: state.settings.preferredLanguage,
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

  const handleExecuteInlinePlan = async (plan: AutomationPlan) => {
    setBannerError(null);
    try {
      const result = await executeAutomationPlan(plan, true);
      if (saveTimerRef.current) {
        window.clearTimeout(saveTimerRef.current);
        saveTimerRef.current = null;
      }
      setState(result.state);
    } catch (err) {
      setBannerError(err instanceof Error ? err.message : 'Unable to execute plan.');
    }
  };

  const handleAvatarModeChange = (mode: AriaAvatarMode) => {
    updateState((prev) => ({
      ...prev,
      settings: { ...prev.settings, avatarMode: mode },
    }));
  };

  const handleLanguageChange = (lang: SupportedLanguage) => {
    updateState((prev) => ({
      ...prev,
      settings: { ...prev.settings, preferredLanguage: lang },
    }));
  };

  const handleToggleTask = (taskId: string) => {
    updateState((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) => (t.id === taskId ? { ...t, completed: !t.completed } : t)),
    }));
  };

  const handleToggleReminder = (remId: string) => {
    updateState((prev) => ({
      ...prev,
      reminders: prev.reminders.map((r) => (r.id === remId ? { ...r, enabled: !r.enabled } : r)),
    }));
  };

  const handleResetWorkspace = async () => {
    const fresh = await resetLifeOSState();
    setState(fresh);
  };

  const unreadNotifs = state.notifications.filter((n) => !n.read).length;
  const activeNavLabel =
    SIDEBAR_NAV_ITEMS.find((i) => i.id === activeSection)?.label || 'Dashboard';

  return (
    <div className="control-grid-bg relative flex h-screen flex-col overflow-hidden text-slate-100">
      <ParticleField />
      <div className="relative z-10 flex flex-1 min-h-0 overflow-hidden">
        <Sidebar
          activeSection={activeSection}
          onSelect={setActiveSection}
          mobileOpen={mobileMenuOpen}
          onCloseMobile={() => setMobileMenuOpen(false)}
          todayFocus={state.settings.todayFocus}
          pomodoroSessions={state.settings.pomodoroSessionsCompleted ?? 0}
          onCompletePomodoro={() =>
            updateState((prev) => ({
              ...prev,
              settings: {
                ...prev.settings,
                pomodoroSessionsCompleted: (prev.settings.pomodoroSessionsCompleted ?? 0) + 1,
              },
            }))
          }
          userName={state.settings.userName || authUser.name}
          onSignOut={onSignOut}
        />

        <div className="flex flex-1 flex-col min-w-0 overflow-hidden">
          {/* Top Bar */}
          <header className="flex items-center justify-between gap-4 border-b border-cyan-500/15 bg-[#070B16]/90 px-4 py-3 lg:px-6 shrink-0">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                aria-label="Open navigation menu"
                className="rounded-lg border border-slate-700 bg-slate-900 p-2 text-slate-200 hover:border-cyan-400 lg:hidden"
              >
                <Menu className="h-4 w-4" />
              </button>
              <span className="font-display text-sm font-semibold text-white truncate">
                {activeNavLabel}
              </span>
              {voiceLoopEnabled && (
                <span className="hidden sm:inline-flex items-center gap-1.5 rounded-md border border-emerald-400/40 bg-emerald-500/15 px-2 py-0.5 text-[11px] font-medium text-emerald-200">
                  <PhoneCall className="h-3 w-3 animate-pulse" />
                  Voice-to-Voice Active
                </span>
              )}
            </div>

            <div className="relative flex items-center gap-2 shrink-0">
              <PWAInstallButton />
              <button
                type="button"
                onClick={() => setNotificationsOpen((v) => !v)}
                aria-label="Toggle notifications"
                className="relative flex items-center gap-1.5 rounded-lg border border-slate-700/80 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-cyan-400/50 whitespace-nowrap"
              >
                <Bell className="h-3.5 w-3.5 text-cyan-400" />
                <span className="hidden sm:inline">Notifications</span>
                {unreadNotifs > 0 && (
                  <span className="font-mono-num text-cyan-300">({unreadNotifs})</span>
                )}
              </button>

              <motion.button
                type="button"
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.96 }}
                onClick={onSignOut}
                aria-label="Sign out of workspace"
                className="flex lg:hidden items-center gap-1.5 rounded-lg border border-slate-700/80 bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-slate-300 hover:border-rose-400/50 hover:text-rose-200 whitespace-nowrap"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Sign Out</span>
              </motion.button>

              <AnimatePresence>
                {notificationsOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: -6, scale: 0.98 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -4, scale: 0.98 }}
                    transition={{ duration: 0.18 }}
                    className="absolute right-0 top-11 z-40 w-80 max-w-[90vw] rounded-xl border border-cyan-500/30 bg-[#0A1122] p-3 shadow-2xl space-y-2"
                  >
                    <div className="flex items-center justify-between pb-2 border-b border-slate-800">
                      <span className="font-display text-xs font-semibold text-white">In-App Notifications</span>
                      <button
                        type="button"
                        onClick={() =>
                          updateState((prev) => ({
                            ...prev,
                            notifications: prev.notifications.map((n) => ({ ...n, read: true })),
                          }))
                        }
                        className="text-[11px] text-cyan-300 hover:text-cyan-200"
                      >
                        Mark all read
                      </button>
                    </div>
                    <div className="max-h-64 overflow-y-auto space-y-2">
                      {state.notifications.length === 0 ? (
                        <p className="text-xs text-slate-400 py-2">No notifications yet.</p>
                      ) : (
                        state.notifications.map((n) => (
                          <div key={n.id} className="rounded-lg bg-slate-900/90 p-2.5 border border-slate-800 text-xs">
                            <p className="font-medium text-white">{n.title}</p>
                            <p className="text-slate-400 mt-0.5">{n.message}</p>
                          </div>
                        ))
                      )}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </header>

          {/* Main Content + Right Summary Panel */}
          <main className="flex-1 overflow-y-auto px-4 py-5 lg:px-6">
            {bannerError && (
              <div
                role="alert"
                className="mb-4 flex items-center justify-between gap-3 rounded-xl border border-amber-500/40 bg-amber-950/50 px-4 py-2.5 text-xs text-amber-200"
              >
                <span className="flex items-center gap-2">
                  <ShieldAlert className="h-4 w-4 shrink-0" />
                  {bannerError}
                </span>
                <button
                  type="button"
                  onClick={() => setBannerError(null)}
                  className="text-amber-300 hover:text-white"
                >
                  Dismiss
                </button>
              </div>
            )}

            <div className="mx-auto flex max-w-[1440px] flex-col xl:flex-row gap-5">
              <div className="flex-1 min-w-0">
                <PageTransition routeKey={activeSection}>
                  {activeSection === 'dashboard' && (
                    <DashboardView
                      state={state}
                      ariaState={ariaState}
                      speechPulse={speechPulse}
                      audioLevel={audioLevel}
                      voiceInputSupported={voiceInputSupported}
                      isListening={isListening}
                      isTranscribing={isTranscribing}
                      voiceLoopEnabled={voiceLoopEnabled}
                      interimTranscript={interimTranscript}
                      onAvatarModeChange={handleAvatarModeChange}
                      onToggleVoiceOutput={handleToggleVoiceOutput}
                      onTestAudio={handleTestAudio}
                      onToggleVoice={handleToggleVoice}
                      onToggleVoiceLoop={handleToggleVoiceLoop}
                      onUpdateTodayFocus={(focus) =>
                        updateState((prev) => ({
                          ...prev,
                          settings: { ...prev.settings, todayFocus: focus },
                        }))
                      }
                      onAddWater={(ml) =>
                        updateState((prev) => ({
                          ...prev,
                          health: { ...prev.health, waterMl: prev.health.waterMl + ml },
                        }))
                      }
                      onNavigate={setActiveSection}
                      onQuickCommand={(cmd) => handleAriaCommand(cmd, 'text')}
                      onExecutePlan={handleExecuteInlinePlan}
                    />
                  )}

                  {activeSection === 'aria' && (
                    <AriaAssistantView
                      state={state}
                      aiStatus={aiStatus}
                      ariaState={ariaState}
                      speechPulse={speechPulse}
                      audioLevel={audioLevel}
                      voiceInputSupported={voiceInputSupported}
                      isListening={isListening}
                      isTranscribing={isTranscribing}
                      voiceLoopEnabled={voiceLoopEnabled}
                      interimTranscript={interimTranscript}
                      onAvatarModeChange={handleAvatarModeChange}
                      onToggleVoiceOutput={handleToggleVoiceOutput}
                      onTestAudio={handleTestAudio}
                      onToggleVoice={handleToggleVoice}
                      onToggleVoiceLoop={handleToggleVoiceLoop}
                      onLanguageChange={handleLanguageChange}
                      onSendMessage={handleAriaCommand}
                      onAddMemory={(mem) =>
                        updateState((prev) => ({ ...prev, memories: [...prev.memories, mem] }))
                      }
                      onDeleteMemory={(idx) =>
                        updateState((prev) => ({
                          ...prev,
                          memories: prev.memories.filter((_, i) => i !== idx),
                        }))
                      }
                      onNavigate={setActiveSection}
                      onExecutePlan={handleExecuteInlinePlan}
                    />
                  )}

                  {activeSection === 'life' && (
                    <LifeManagementView state={state} onUpdate={updateState} />
                  )}

                  {activeSection === 'health' && (
                    <HealthView state={state} onUpdate={updateState} />
                  )}

                  {activeSection === 'education' && (
                    <EducationView state={state} onUpdate={updateState} />
                  )}

                  {activeSection === 'gate' && (
                    <GatePrepView state={state} onUpdate={updateState} />
                  )}

                  {(activeSection === 'career' ||
                    activeSection === 'skills' ||
                    activeSection === 'projects') && (
                    <CareerSkillsView
                      initialTab={activeSection}
                      state={state}
                      onUpdate={updateState}
                    />
                  )}

                  {activeSection === 'finance' && (
                    <FinanceView state={state} onUpdate={updateState} />
                  )}

                  {activeSection === 'growth' && (
                    <PersonalGrowthView state={state} onUpdate={updateState} />
                  )}

                  {activeSection === 'automation' && (
                    <AutomationCentreView
                      state={state}
                      onPlanStateSync={(nextState) => {
                        if (saveTimerRef.current) {
                          window.clearTimeout(saveTimerRef.current);
                          saveTimerRef.current = null;
                        }
                        setState(nextState);
                      }}
                      onAddLocalPlan={(plan: AutomationPlan) =>
                        updateState((prev) => ({
                          ...prev,
                          automationPlans: [plan, ...prev.automationPlans],
                        }))
                      }
                      onCancelPlan={(planId) =>
                        updateState((prev) => ({
                          ...prev,
                          automationPlans: prev.automationPlans.map((p) =>
                            p.id === planId
                              ? {
                                  ...p,
                                  status: 'cancelled',
                                  steps: p.steps.map((s) => ({ ...s, status: 'cancelled' })),
                                }
                              : p
                          ),
                        }))
                      }
                      onDeletePlan={(planId) =>
                        updateState((prev) => ({
                          ...prev,
                          automationPlans: prev.automationPlans.filter((p) => p.id !== planId),
                        }))
                      }
                    />
                  )}

                  {activeSection === 'settings' && (
                    <SettingsView
                      state={state}
                      aiStatus={aiStatus}
                      authUser={authUser}
                      onUpdate={updateState}
                      onRefreshAIStatus={refreshAI}
                      onImportState={(imported) => {
                        setState(imported);
                        onSyncExternalState(imported);
                        saveLifeOSState(imported).catch(() => {});
                      }}
                      onResetWorkspace={async () => {
                        await handleResetWorkspace();
                      }}
                      onReplayIntro={() => {
                        updateState((prev) => ({
                          ...prev,
                          settings: { ...prev.settings, onboardingCompleted: false },
                        }));
                        onReplayIntro();
                      }}
                      onSignOut={onSignOut}
                    />
                  )}
                </PageTransition>
              </div>

              <RightPanel
                state={state}
                aiStatus={aiStatus}
                onToggleTask={handleToggleTask}
                onToggleReminder={handleToggleReminder}
                onNavigate={setActiveSection}
              />
            </div>
          </main>
        </div>
      </div>

      {/* Bottom Voice & Text Command Bar */}
      <div className="relative z-10">
        <CommandBar
          ariaState={ariaState}
          language={state.settings.preferredLanguage}
          speechRecognitionSupported={voiceInputSupported}
          isListening={isListening}
          isTranscribing={isTranscribing}
          voiceLoopEnabled={voiceLoopEnabled}
          interimTranscript={interimTranscript}
          onLanguageChange={handleLanguageChange}
          onToggleVoice={handleToggleVoice}
          onToggleVoiceLoop={handleToggleVoiceLoop}
          onStopSpeaking={handleStopSpeaking}
          onSubmitCommand={(cmd) => handleAriaCommand(cmd, 'text')}
        />
      </div>
      <OfflineIndicator />
    </div>
  );
}

function AuthenticatedWorkspace({
  authUser,
  onSignOut,
}: {
  authUser: AuthUser;
  onSignOut: () => void;
}) {
  const [workspaceState, setWorkspaceState] = useState<LifeOSState | null>(null);
  const [forceIntro, setForceIntro] = useState(false);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const remote = await fetchLifeOSState();
        if (mounted) setWorkspaceState(remote);
      } catch {
        if (mounted) setWorkspaceState(SEED_LIFEOS_STATE);
      }
    })();
    return () => {
      mounted = false;
    };
  }, [authUser.id]);

  if (!workspaceState) {
    return (
      <div className="control-grid-bg flex min-h-screen items-center justify-center text-slate-300 text-xs">
        <div className="rounded-xl border border-cyan-500/25 bg-[#070D1D] px-5 py-3 font-display text-sm text-cyan-200">
          Preparing your ARIA session...
        </div>
      </div>
    );
  }

  const autoStartOverride =
    typeof window !== 'undefined' && window.location.search.includes('autostart=1');

  const showIntroOnly =
    !autoStartOverride && (forceIntro || !workspaceState.settings.onboardingCompleted);

  if (showIntroOnly) {
    return (
      <AriaIntroOnboarding
        authUser={authUser}
        initialState={workspaceState}
        onComplete={(savedState) => {
          setWorkspaceState(savedState);
          setForceIntro(false);
        }}
        onSignOut={onSignOut}
      />
    );
  }

  return (
    <LifeOSAppShell
      authUser={authUser}
      initialState={workspaceState}
      onSyncExternalState={setWorkspaceState}
      onReplayIntro={() => setForceIntro(true)}
      onSignOut={onSignOut}
    />
  );
}

export default function App() {
  const [authChecked, setAuthChecked] = useState(false);
  const [hasUsers, setHasUsers] = useState(false);
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);

  const checkSession = useCallback(async () => {
    try {
      const status = await fetchAuthStatus();
      setHasUsers(status.hasUsers);
      setAuthUser(status.authenticated ? status.user : null);
    } catch {
      setAuthUser(null);
    } finally {
      setAuthChecked(true);
    }
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      setAuthToken(null);
      setAuthUser(null);
      setHasUsers(true);
    });
    checkSession();
    return () => setUnauthorizedHandler(null);
  }, [checkSession]);

  const handleAuthenticated = (user: AuthUser) => {
    setHasUsers(true);
    setAuthUser(user);
  };

  const handleSignOut = async () => {
    stopAriaSpeech();
    await logoutWorkspaceAccount();
    setAuthUser(null);
    setHasUsers(true);
  };

  return (
    <MotionConfig reducedMotion="user">
      <ErrorBoundary>
        {!authChecked ? (
          <div className="control-grid-bg flex min-h-screen items-center justify-center text-slate-300 text-xs">
            <motion.div
              initial={{ opacity: 0.4 }}
              animate={{ opacity: [0.4, 1, 0.4] }}
              transition={{ duration: 1.4, repeat: Infinity }}
              className="rounded-xl border border-cyan-500/25 bg-[#070D1D] px-5 py-3 font-display text-sm text-cyan-200"
            >
              Initializing LIFE OS 360...
            </motion.div>
          </div>
        ) : !authUser ? (
          <LoginPage hasUsers={hasUsers} onAuthenticated={handleAuthenticated} />
        ) : (
          <AuthenticatedWorkspace authUser={authUser} onSignOut={handleSignOut} />
        )}
      </ErrorBoundary>
    </MotionConfig>
  );
}

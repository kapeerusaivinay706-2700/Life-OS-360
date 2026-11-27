import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowRight,
  Bot,
  CheckCircle2,
  Droplets,
  Edit3,
  GraduationCap,
  Mic,
  MicOff,
  PhoneCall,
  Play,
  Send,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { AriaAvatar3D } from '../components/avatar/AriaAvatar3D';
import {
  AnimatedProgressBar,
  AnimatedSection,
  FeatureGuideBanner,
} from '../components/common/MotionPrimitives';
import type {
  AriaAvatarMode,
  AriaState,
  AutomationPlan,
  LifeOSState,
  NavSectionId,
} from '../types/lifeos';
import { computeDailyProgress, computeFinanceSummary } from '../utils/analytics';

interface DashboardViewProps {
  state: LifeOSState;
  ariaState: AriaState;
  speechPulse: number;
  audioLevel: number;
  voiceInputSupported: boolean;
  isListening: boolean;
  isTranscribing: boolean;
  voiceLoopEnabled: boolean;
  interimTranscript: string;
  onAvatarModeChange: (mode: AriaAvatarMode) => void;
  onToggleVoiceOutput: () => void;
  onTestAudio: () => void;
  onToggleVoice: () => void;
  onToggleVoiceLoop: () => void;
  onUpdateTodayFocus: (focus: string) => void;
  onAddWater: (ml: number) => void;
  onNavigate: (section: NavSectionId) => void;
  onQuickCommand: (command: string) => void;
  onExecutePlan?: (plan: AutomationPlan) => Promise<void> | void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  state,
  ariaState,
  speechPulse,
  audioLevel,
  voiceInputSupported,
  isListening,
  isTranscribing,
  voiceLoopEnabled,
  interimTranscript,
  onAvatarModeChange,
  onToggleVoiceOutput,
  onTestAudio,
  onToggleVoice,
  onToggleVoiceLoop,
  onUpdateTodayFocus,
  onAddWater,
  onNavigate,
  onQuickCommand,
  onExecutePlan,
}) => {
  const [now, setNow] = useState(() => new Date());
  const [editingFocus, setEditingFocus] = useState(false);
  const [focusDraft, setFocusDraft] = useState(state.settings.todayFocus);
  const [quickPrompt, setQuickPrompt] = useState('');
  const [runningPlanId, setRunningPlanId] = useState<string | null>(null);

  useEffect(() => {
    setFocusDraft(state.settings.todayFocus);
  }, [state.settings.todayFocus]);

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 30000);
    return () => clearInterval(timer);
  }, []);

  const progress = computeDailyProgress(state);
  const finance = computeFinanceSummary(state.finance);
  const latestAria = [...state.conversations].reverse().find((m) => m.role === 'aria');
  const latestAriaPlan = latestAria?.planId
    ? state.automationPlans.find((p) => p.id === latestAria.planId)
    : undefined;

  const dateLabel = now.toLocaleDateString(undefined, {
    weekday: 'long',
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
  const timeLabel = now.toLocaleTimeString(undefined, {
    hour: '2-digit',
    minute: '2-digit',
  });

  const handleSaveFocus = (e: React.FormEvent) => {
    e.preventDefault();
    if (focusDraft.trim()) {
      onUpdateTodayFocus(focusDraft.trim());
    }
    setEditingFocus(false);
  };

  const handleRunLatestPlan = async (plan: AutomationPlan) => {
    if (!onExecutePlan) return;
    setRunningPlanId(plan.id);
    try {
      await onExecutePlan(plan);
    } finally {
      setRunningPlanId(null);
    }
  };

  const chartBars = [
    { label: 'Tasks', pct: progress.tasksTotal ? Math.round((progress.tasksCompleted / progress.tasksTotal) * 100) : 0 },
    { label: 'Habits', pct: progress.habitsTotal ? Math.round((progress.habitsCompleted / progress.habitsTotal) * 100) : 0 },
    { label: 'Health', pct: progress.routinesTotal ? Math.round((progress.routinesCompleted / progress.routinesTotal) * 100) : 0 },
    {
      label: 'Hydration',
      pct: Math.min(100, Math.round((state.health.waterMl / Math.max(1, state.health.waterGoalMl)) * 100)),
    },
    {
      label: 'Exam Prep',
      pct:
        state.gate.topics.length > 0
          ? Math.round(state.gate.topics.reduce((a, b) => a + b.mastery, 0) / state.gate.topics.length)
          : 0,
    },
  ];

  return (
    <div className="space-y-5">
      {/* Welcome & Date/Time Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-cyan-300">
            {dateLabel} · <span className="font-mono-num">{timeLabel}</span>
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-white mt-0.5">
            Welcome, {state.settings.userName}
          </h1>
        </div>
        <div className="flex items-center gap-3 text-xs text-slate-300">
          <span>
            Daily Completion <strong className="font-mono-num text-cyan-300">{progress.overallPct}%</strong>
          </span>
          <span aria-hidden="true" className="text-slate-700">|</span>
          <span>
            Monthly Balance <strong className="font-mono-num text-white">₹{finance.netBalance.toLocaleString()}</strong>
          </span>
        </div>
      </div>

      <FeatureGuideBanner
        title="How to use LIFE OS 360 Dashboard"
        summary="Talk voice-to-voice with ARIA, set Today's Focus, and launch 1-click actions"
        steps={[
          {
            title: 'Voice-to-Voice Conversation',
            detail: 'Tap "Voice Call" for continuous hands-free speech where ARIA automatically listens again after speaking, or tap "Speak" for a single voice turn.',
          },
          {
            title: 'Set Today’s Focus',
            detail: 'Click Edit on Today’s Focus to anchor ARIA’s suggestions and sync your sidebar Pomodoro focus timer.',
          },
          {
            title: 'Easy Task Automation',
            detail: 'Ask ARIA to create folders, notes, tasks, or reminders, then run plans in 1 click directly from the reply or Automation Centre.',
          },
        ]}
      />

      {/* Center Stage: ARIA Companion */}
      <AriaAvatar3D
        ariaState={ariaState}
        avatarMode={state.settings.avatarMode}
        onAvatarModeChange={onAvatarModeChange}
        speechPulse={speechPulse}
        audioLevel={audioLevel}
        voiceEnabled={state.settings.voiceOutputEnabled}
        onToggleVoiceOutput={onToggleVoiceOutput}
        onTestAudio={onTestAudio}
        latestReply={latestAria?.text}
        latestEngine={latestAria?.engine}
        onOpenChat={() => onNavigate('aria')}
      />

      {/* Mobile / 3D Mode ARIA Response Strip + 1-Click Plan Runner */}
      {latestAria && (
        <AnimatedSection
          className={`control-surface rounded-xl p-4 flex flex-wrap items-start justify-between gap-4 ${
            state.settings.avatarMode === 'portrait' && !latestAriaPlan ? 'md:hidden' : ''
          }`}
        >
          <div className="flex items-start gap-3 min-w-0 flex-1">
            <Bot className="h-5 w-5 text-cyan-400 shrink-0 mt-0.5" />
            <div className="min-w-0">
              <p className="text-xs font-medium text-cyan-300">
                ARIA {latestAria.engine ? `· ${latestAria.engine}` : ''}
              </p>
              <p className="text-sm text-slate-200 mt-1 leading-relaxed">{latestAria.text}</p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {latestAriaPlan &&
              (latestAriaPlan.status === 'planned' || latestAriaPlan.status === 'awaiting_approval') &&
              onExecutePlan && (
                <motion.button
                  type="button"
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.96 }}
                  disabled={runningPlanId === latestAriaPlan.id}
                  onClick={() => handleRunLatestPlan(latestAriaPlan)}
                  className="flex items-center gap-1.5 rounded-lg bg-cyan-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-cyan-400 whitespace-nowrap"
                >
                  <ShieldCheck className="h-3.5 w-3.5" />
                  {runningPlanId === latestAriaPlan.id ? 'Executing...' : 'Run Plan Now'}
                </motion.button>
              )}
            <button
              type="button"
              onClick={() => onNavigate('aria')}
              className="flex items-center gap-1 rounded-lg border border-cyan-500/30 px-3 py-1.5 text-xs font-medium text-cyan-200 hover:bg-cyan-500/15 shrink-0 whitespace-nowrap"
            >
              Open Chat
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </AnimatedSection>
      )}

      {/* Centre Quick Command Input with Voice & Live Voice Call */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const trimmed = quickPrompt.trim();
          if (!trimmed || ariaState === 'thinking' || isTranscribing) return;
          onQuickCommand(trimmed);
          setQuickPrompt('');
        }}
        className="control-surface rounded-xl p-2.5 flex flex-wrap sm:flex-nowrap items-center gap-2"
      >
        <motion.button
          type="button"
          onClick={onToggleVoice}
          disabled={!voiceInputSupported || isTranscribing}
          whileHover={{ scale: 1.03 }}
          whileTap={{ scale: 0.96 }}
          aria-label={isListening ? 'Stop voice quick command' : 'Speak quick command to ARIA'}
          title={
            isTranscribing
              ? 'Transcribing voice...'
              : isListening
                ? 'Stop listening & send'
                : 'Speak command to ARIA'
          }
          className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
            isListening
              ? 'bg-rose-500/25 border-rose-400 text-rose-200 animate-pulse'
              : isTranscribing
                ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
                : voiceInputSupported
                  ? 'bg-slate-900 border-cyan-500/30 text-cyan-300 hover:bg-cyan-500/15'
                  : 'bg-slate-900/50 border-slate-800 text-slate-600 cursor-not-allowed'
          }`}
        >
          {isListening ? <MicOff className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />}
          <span>{isTranscribing ? 'Transcribing...' : isListening ? 'Stop' : 'Speak'}</span>
        </motion.button>

        <motion.button
          type="button"
          onClick={onToggleVoiceLoop}
          disabled={!voiceInputSupported}
          whileHover={{ scale: 1.03 }}
          whileTap={{ scale: 0.96 }}
          className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
            voiceLoopEnabled
              ? 'bg-emerald-500/20 border-emerald-400/60 text-emerald-200'
              : 'bg-slate-900 border-slate-700 text-slate-300 hover:border-cyan-400/50'
          } disabled:opacity-45`}
        >
          <PhoneCall className={`h-3.5 w-3.5 ${voiceLoopEnabled ? 'animate-pulse text-emerald-300' : 'text-cyan-400'}`} />
          <span>{voiceLoopEnabled ? 'Voice Call On' : 'Voice Call'}</span>
        </motion.button>

        <input
          type="text"
          aria-label="Quick command to ARIA"
          value={
            isTranscribing
              ? 'Transcribing your voice...'
              : isListening && interimTranscript
                ? interimTranscript
                : quickPrompt
          }
          onChange={(e) => setQuickPrompt(e.target.value)}
          placeholder={
            isListening
              ? 'Listening... speak now or tap Stop to send'
              : voiceLoopEnabled
                ? 'Hands-free voice-to-voice conversation active...'
                : 'Ask ARIA directly by text or voice...'
          }
          className="flex-1 min-w-[180px] bg-transparent px-2.5 py-1.5 text-sm text-white placeholder:text-slate-500 focus:outline-none"
        />
        <motion.button
          type="submit"
          disabled={ariaState === 'thinking' || isTranscribing || !quickPrompt.trim()}
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.96 }}
          className="flex items-center gap-1.5 rounded-lg bg-cyan-500/20 border border-cyan-400/35 px-3 py-1.5 text-xs font-medium text-cyan-200 hover:bg-cyan-500/30 disabled:opacity-45 whitespace-nowrap transition-colors"
        >
          <Send className="h-3.5 w-3.5" />
          Ask ARIA
        </motion.button>
      </form>

      {/* Today's Focus + Daily Progress Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <AnimatedSection delay={0.04} className="control-surface rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-sm font-semibold text-white">Today's Focus</h2>
            <button
              type="button"
              onClick={() => setEditingFocus((v) => !v)}
              aria-label="Edit today's focus"
              className="flex items-center gap-1 text-xs text-cyan-300 hover:text-cyan-200"
            >
              <Edit3 className="h-3.5 w-3.5" />
              {editingFocus ? 'Cancel' : 'Edit'}
            </button>
          </div>
          {editingFocus ? (
            <form onSubmit={handleSaveFocus} className="space-y-2">
              <textarea
                rows={3}
                value={focusDraft}
                onChange={(e) => setFocusDraft(e.target.value)}
                placeholder="Write your main goal or exam focus for today..."
                className="w-full rounded-lg border border-slate-700 bg-slate-900 p-2.5 text-sm text-white focus:border-cyan-400 focus:outline-none"
              />
              <button
                type="submit"
                className="rounded-lg bg-cyan-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-cyan-400"
              >
                Save Focus
              </button>
            </form>
          ) : state.settings.todayFocus.trim() ? (
            <p className="text-sm text-slate-200 leading-relaxed">{state.settings.todayFocus}</p>
          ) : (
            <button
              type="button"
              onClick={() => setEditingFocus(true)}
              className="w-full rounded-lg border border-dashed border-cyan-500/35 bg-slate-900/50 px-3 py-2.5 text-left text-xs text-cyan-300 hover:bg-cyan-500/10 transition-colors"
            >
              Set your Today&apos;s Focus to guide ARIA and link the Pomodoro Focus Timer...
            </button>
          )}

          <div className="pt-2 border-t border-slate-800/80 flex flex-wrap gap-2">
            <motion.button
              type="button"
              whileHover={{ y: -1 }}
              whileTap={{ scale: 0.96 }}
              onClick={() => onAddWater(250)}
              className="flex items-center gap-1.5 rounded-lg bg-slate-900 border border-slate-700/80 px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-cyan-400/50 whitespace-nowrap"
            >
              <Droplets className="h-3.5 w-3.5 text-cyan-400" />
              +250ml Water
            </motion.button>
            <motion.button
              type="button"
              whileHover={{ y: -1 }}
              whileTap={{ scale: 0.96 }}
              onClick={() =>
                onQuickCommand('Help me organize today based on my focus, tasks, and uploaded files')
              }
              className="flex items-center gap-1.5 rounded-lg bg-slate-900 border border-slate-700/80 px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-cyan-400/50 whitespace-nowrap"
            >
              <Sparkles className="h-3.5 w-3.5 text-cyan-400" />
              ARIA Daily Plan
            </motion.button>
            <motion.button
              type="button"
              whileHover={{ y: -1 }}
              whileTap={{ scale: 0.96 }}
              onClick={() => onNavigate('automation')}
              className="flex items-center gap-1.5 rounded-lg bg-slate-900 border border-slate-700/80 px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-cyan-400/50 whitespace-nowrap"
            >
              <Play className="h-3.5 w-3.5 text-cyan-400" />
              Automation Centre
            </motion.button>
          </div>
        </AnimatedSection>

        {/* Interactive Life OS Telemetry Chart */}
        <AnimatedSection delay={0.08} className="control-surface rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-sm font-semibold text-white">Daily Progress Breakdown</h2>
            <span className="font-mono-num text-xs text-cyan-300">{progress.overallPct}% Overall</span>
          </div>

          <div className="space-y-2.5 pt-1">
            {chartBars.map((bar) => (
              <div key={bar.label} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-300">{bar.label}</span>
                  <span className="font-mono-num text-slate-200">{bar.pct}%</span>
                </div>
                <AnimatedProgressBar pct={bar.pct} />
              </div>
            ))}
          </div>

          <div className="pt-2 border-t border-slate-800/80 flex items-center justify-between text-xs text-slate-400">
            <span className="flex items-center gap-1.5">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
              {progress.tasksCompleted}/{progress.tasksTotal} tasks done
            </span>
            <button
              type="button"
              onClick={() => onNavigate('education')}
              className="flex items-center gap-1 text-cyan-300 hover:text-cyan-200"
            >
              <GraduationCap className="h-3.5 w-3.5" />
              Study Workspace
            </button>
          </div>
        </AnimatedSection>
      </div>
    </div>
  );
};

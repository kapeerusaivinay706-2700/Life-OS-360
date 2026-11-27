import React from 'react';
import { motion } from 'motion/react';
import { Activity, Bell, CheckCircle2, Circle, Cpu, Droplets, Flame, GraduationCap, Moon } from 'lucide-react';
import type { AIEngineStatus, LifeOSState, NavSectionId } from '../../types/lifeos';
import { computeHabitCompletionPct } from '../../utils/analytics';
import { AnimatedProgressBar, AnimatedSection } from '../common/MotionPrimitives';

interface RightPanelProps {
  state: LifeOSState;
  aiStatus: AIEngineStatus | null;
  onToggleTask: (taskId: string) => void;
  onToggleReminder?: (remId: string) => void;
  onNavigate: (section: NavSectionId) => void;
}

export const RightPanel: React.FC<RightPanelProps> = ({
  state,
  aiStatus,
  onToggleTask,
  onToggleReminder,
  onNavigate,
}) => {
  const todaysTasks = state.tasks.slice(0, 4);
  const upcomingReminders = state.reminders.filter((r) => r.enabled).slice(0, 3);
  const habitPct = computeHabitCompletionPct(state.habits);
  const routinesDone = state.health.routines.filter((r) => r.completedToday).length;
  const routinesTotal = state.health.routines.length;

  const completedUnits = state.education.courses.reduce(
    (acc, c) => acc + c.units.filter((u) => u.completed).length,
    0
  );
  const totalUnits = state.education.courses.reduce((acc, c) => acc + c.units.length, 0);
  const gateAvg =
    state.gate.topics.length > 0
      ? Math.round(
          state.gate.topics.reduce((acc, t) => acc + t.mastery, 0) / state.gate.topics.length
        )
      : 0;

  const engineLabel = !aiStatus
    ? 'Checking...'
    : aiStatus.activeEngine === 'ollama'
      ? `Ollama (${aiStatus.ollamaModel})`
      : aiStatus.activeEngine === 'gemini'
        ? 'Gemini Server Brain'
        : 'Offline';

  return (
    <aside
      aria-label="Daily overview panel"
      className="w-full xl:w-80 xl:shrink-0 space-y-4"
    >
      {/* Today's Tasks */}
      <AnimatedSection delay={0.02} className="control-surface rounded-xl p-4">
        <div className="flex items-center justify-between mb-3">
          <h2 className="font-display text-sm font-semibold text-white">Today's Tasks</h2>
          <button
            type="button"
            onClick={() => onNavigate('life')}
            className="text-xs text-cyan-300 hover:text-cyan-200 whitespace-nowrap"
          >
            Open Planner
          </button>
        </div>
        <div className="space-y-2">
          {todaysTasks.length === 0 ? (
            <p className="text-xs text-slate-400">No tasks scheduled yet.</p>
          ) : (
            todaysTasks.map((task) => (
              <motion.button
                key={task.id}
                type="button"
                whileHover={{ x: 2 }}
                whileTap={{ scale: 0.985 }}
                aria-label={`Toggle task: ${task.title}`}
                onClick={() => onToggleTask(task.id)}
                className="flex w-full items-start gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs hover:bg-slate-800/60 transition-colors"
              >
                {task.completed ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400 mt-0.5" />
                ) : (
                  <Circle className="h-4 w-4 shrink-0 text-slate-500 mt-0.5" />
                )}
                <div className="min-w-0 flex-1">
                  <p className={`truncate font-medium ${task.completed ? 'line-through text-slate-500' : 'text-slate-200'}`}>
                    {task.title}
                  </p>
                  <p className="text-[11px] text-slate-400">
                    {task.category} · {task.priority}
                  </p>
                </div>
              </motion.button>
            ))
          )}
        </div>
      </AnimatedSection>

      {/* Upcoming Reminders */}
      <AnimatedSection delay={0.05} className="control-surface rounded-xl p-4">
        <div className="flex items-center justify-between mb-3">
          <h2 className="font-display text-sm font-semibold text-white">Upcoming Reminders</h2>
          <Bell className="h-3.5 w-3.5 text-cyan-400" />
        </div>
        <div className="space-y-2">
          {upcomingReminders.length === 0 ? (
            <p className="text-xs text-slate-400">No active reminders set yet.</p>
          ) : (
            upcomingReminders.map((rem) => (
              <div key={rem.id} className="flex items-center justify-between gap-2 text-xs py-1 border-b border-slate-800/60 last:border-none">
                <button
                  type="button"
                  onClick={() => (onToggleReminder ? onToggleReminder(rem.id) : onNavigate('life'))}
                  className="truncate text-left text-slate-200 hover:text-cyan-200 transition-colors"
                  title="Click to toggle reminder"
                >
                  {rem.title}
                </button>
                <span className="font-mono-num text-[11px] text-cyan-300 shrink-0">{rem.time}</span>
              </div>
            ))
          )}
        </div>
      </AnimatedSection>

      {/* Habit Progress */}
      <AnimatedSection delay={0.08} className="control-surface rounded-xl p-4 space-y-2.5">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-sm font-semibold text-white">Habit Progress</h2>
          <span className="font-mono-num text-xs font-semibold text-cyan-300">{habitPct}%</span>
        </div>
        <AnimatedProgressBar
          pct={habitPct}
          barClassName="bg-cyan-400"
          trackClassName="h-1.5 w-full overflow-hidden rounded-full bg-slate-800"
        />
        <p className="text-[11px] text-slate-400">
          {state.habits.length === 0
            ? 'No habits tracked yet.'
            : `${state.habits.filter((h) => h.completedToday).length} of ${state.habits.length} daily habits completed`}
        </p>
      </AnimatedSection>

      {/* Health Summary */}
      <AnimatedSection delay={0.11} className="control-surface rounded-xl p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-sm font-semibold text-white">Health Summary</h2>
          <button
            type="button"
            onClick={() => onNavigate('health')}
            className="flex items-center gap-1 text-xs text-cyan-300 hover:text-cyan-200 whitespace-nowrap"
          >
            <Activity className="h-3.5 w-3.5" />
            Details
          </button>
        </div>
        <div className="grid grid-cols-2 gap-2.5 text-xs">
          <motion.button
            type="button"
            whileHover={{ y: -1 }}
            whileTap={{ scale: 0.98 }}
            onClick={() => onNavigate('health')}
            className="flex flex-col gap-1 rounded-lg bg-slate-900/70 p-2.5 text-left hover:bg-slate-800/70 transition-colors"
          >
            <span className="flex items-center gap-1.5 text-slate-400">
              <Droplets className="h-3.5 w-3.5 text-cyan-400" />
              Hydration
            </span>
            <span className="font-mono-num font-semibold text-white">
              {state.health.waterMl} / {state.health.waterGoalMl} ml
            </span>
          </motion.button>
          <motion.button
            type="button"
            whileHover={{ y: -1 }}
            whileTap={{ scale: 0.98 }}
            onClick={() => onNavigate('health')}
            className="flex flex-col gap-1 rounded-lg bg-slate-900/70 p-2.5 text-left hover:bg-slate-800/70 transition-colors"
          >
            <span className="flex items-center gap-1.5 text-slate-400">
              <Moon className="h-3.5 w-3.5 text-blue-400" />
              Sleep
            </span>
            <span className="font-mono-num font-semibold text-white">
              {state.health.sleepHours}h / {state.health.sleepGoalHours}h
            </span>
          </motion.button>
          <div className="flex flex-col gap-1 rounded-lg bg-slate-900/70 p-2.5">
            <span className="flex items-center gap-1.5 text-slate-400">
              <Flame className="h-3.5 w-3.5 text-emerald-400" />
              Stamina
            </span>
            <span className="font-mono-num font-semibold text-white">
              {state.health.staminaScore}%
            </span>
          </div>
          <div className="flex flex-col gap-1 rounded-lg bg-slate-900/70 p-2.5">
            <span className="text-slate-400">Routines</span>
            <span className="font-mono-num font-semibold text-cyan-300">
              {routinesDone} / {routinesTotal}
            </span>
          </div>
        </div>
      </AnimatedSection>

      {/* Learning Progress */}
      <AnimatedSection delay={0.14} className="control-surface rounded-xl p-4 space-y-2.5">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-sm font-semibold text-white">Learning Progress</h2>
          <GraduationCap className="h-4 w-4 text-cyan-400" />
        </div>
        <div className="flex items-center justify-between text-xs">
          <span className="text-slate-400">Study Units</span>
          <span className="font-mono-num text-slate-200">{completedUnits} / {totalUnits}</span>
        </div>
        <div className="flex items-center justify-between text-xs">
          <span className="text-slate-400">Exam Topic Mastery</span>
          <span className="font-mono-num text-cyan-300">{gateAvg}%</span>
        </div>
      </AnimatedSection>

      {/* Real System & AI Status */}
      <AnimatedSection delay={0.17} className="control-surface rounded-xl p-4 space-y-2">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-sm font-semibold text-white">System Status</h2>
          <Cpu className="h-4 w-4 text-cyan-400" />
        </div>
        <div className="flex items-center justify-between text-xs">
          <span className="text-slate-400">AI Brain</span>
          <span className={`font-medium ${aiStatus?.activeEngine === 'offline' ? 'text-amber-300' : 'text-emerald-300'}`}>
            {engineLabel}
          </span>
        </div>
        <div className="flex items-center justify-between text-xs">
          <span className="text-slate-400">Local Ollama</span>
          <span className="text-slate-300">
            {aiStatus?.ollamaReachable ? 'Connected' : 'Not detected'}
          </span>
        </div>
        <div className="flex items-center justify-between text-xs">
          <span className="text-slate-400">Verified Plans</span>
          <span className="font-mono-num text-slate-200">
            {state.executionLogs.filter((l) => l.verified).length}
          </span>
        </div>
      </AnimatedSection>
    </aside>
  );
};

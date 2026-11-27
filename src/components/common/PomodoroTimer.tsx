import React, { useEffect, useState } from 'react';
import { Pause, Play, RotateCcw, Target, Timer } from 'lucide-react';
import { playAriaCueSound } from '../../services/voice';

type PomodoroPhase = 'focus' | 'short_break' | 'long_break';

const PHASE_CONFIG: Record<PomodoroPhase, { label: string; shortLabel: string; seconds: number }> = {
  focus: { label: 'Focus Interval', shortLabel: '25m', seconds: 25 * 60 },
  short_break: { label: 'Short Break', shortLabel: '5m', seconds: 5 * 60 },
  long_break: { label: 'Long Break', shortLabel: '15m', seconds: 15 * 60 },
};

interface PomodoroTimerProps {
  todayFocus: string;
  sessionsCompleted: number;
  onCompleteFocusSession: () => void;
  onNavigateToDashboard: () => void;
}

export const PomodoroTimer: React.FC<PomodoroTimerProps> = ({
  todayFocus,
  sessionsCompleted,
  onCompleteFocusSession,
  onNavigateToDashboard,
}) => {
  const [phase, setPhase] = useState<PomodoroPhase>('focus');
  const [secondsLeft, setSecondsLeft] = useState(PHASE_CONFIG.focus.seconds);
  const [running, setRunning] = useState(false);

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setRunning(false);
          playAriaCueSound('ready');
          if (phase === 'focus') {
            onCompleteFocusSession();
            setPhase('short_break');
            return PHASE_CONFIG.short_break.seconds;
          }
          setPhase('focus');
          return PHASE_CONFIG.focus.seconds;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [running, phase, onCompleteFocusSession]);

  const switchPhase = (nextPhase: PomodoroPhase) => {
    setRunning(false);
    setPhase(nextPhase);
    setSecondsLeft(PHASE_CONFIG[nextPhase].seconds);
  };

  const resetTimer = () => {
    setRunning(false);
    setSecondsLeft(PHASE_CONFIG[phase].seconds);
  };

  const total = PHASE_CONFIG[phase].seconds;
  const elapsedPct = Math.min(100, Math.max(0, Math.round(((total - secondsLeft) / total) * 100)));
  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const secs = String(secondsLeft % 60).padStart(2, '0');

  return (
    <section
      aria-label="Pomodoro focus timer"
      className="mx-3 mb-3 rounded-xl border border-cyan-500/20 bg-[#0A1326]/90 p-3 space-y-2.5"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-1.5 text-xs font-semibold text-cyan-200">
          <Timer className="h-3.5 w-3.5 text-cyan-400" />
          Focus Timer
        </span>
        <span className="font-mono-num text-[11px] text-slate-400">
          {sessionsCompleted} done
        </span>
      </div>

      {/* Linked Today's Focus */}
      <div className="rounded-lg bg-slate-900/80 px-2.5 py-1.5 border border-slate-800/90">
        {todayFocus.trim() ? (
          <p className="flex items-start gap-1.5 text-[11px] text-slate-200 leading-snug">
            <Target className="h-3 w-3 shrink-0 text-cyan-400 mt-0.5" />
            <span className="line-clamp-2">{todayFocus}</span>
          </p>
        ) : (
          <button
            type="button"
            onClick={onNavigateToDashboard}
            className="flex w-full items-center gap-1.5 text-left text-[11px] text-cyan-300 hover:text-cyan-200"
          >
            <Target className="h-3 w-3 shrink-0" />
            <span>Set Today's Focus to link</span>
          </button>
        )}
      </div>

      {/* Mode Pills */}
      <div className="grid grid-cols-3 gap-1">
        {(Object.keys(PHASE_CONFIG) as PomodoroPhase[]).map((key) => (
          <button
            key={key}
            type="button"
            onClick={() => switchPhase(key)}
            className={`rounded-md py-1 text-[11px] font-medium transition-colors ${
              phase === key
                ? 'bg-cyan-500/20 border border-cyan-400/40 text-cyan-200'
                : 'bg-slate-900/70 border border-slate-800 text-slate-400 hover:text-slate-200'
            }`}
          >
            {PHASE_CONFIG[key].shortLabel}
          </button>
        ))}
      </div>

      {/* Countdown & Progress */}
      <div className="space-y-1.5">
        <div className="flex items-baseline justify-between">
          <span className="font-mono-num text-xl font-bold tracking-tight text-white">
            {mins}:{secs}
          </span>
          <span className="text-[11px] text-slate-400">{PHASE_CONFIG[phase].label}</span>
        </div>
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
          <div
            className="h-full bg-gradient-to-r from-cyan-400 to-blue-500 transition-all duration-300"
            style={{ width: `${elapsedPct}%` }}
          />
        </div>
      </div>

      {/* Controls */}
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => setRunning((r) => !r)}
          className="flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-cyan-500 py-1.5 text-xs font-semibold text-slate-950 hover:bg-cyan-400 transition-colors"
        >
          {running ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
          <span>{running ? 'Pause' : 'Start'}</span>
        </button>
        <button
          type="button"
          onClick={resetTimer}
          aria-label="Reset Pomodoro timer"
          className="flex items-center justify-center rounded-lg border border-slate-700 bg-slate-900 p-1.5 text-slate-300 hover:border-cyan-400 hover:text-white transition-colors"
        >
          <RotateCcw className="h-3.5 w-3.5" />
        </button>
      </div>
    </section>
  );
};

import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Activity,
  CheckCircle2,
  Circle,
  Droplets,
  Moon,
  Plus,
  Trash2,
  Utensils,
} from 'lucide-react';
import {
  AnimatedListItem,
  AnimatedProgressBar,
  AnimatedSection,
  FeatureGuideBanner,
} from '../components/common/MotionPrimitives';
import type { HealthRoutine, LifeOSState } from '../types/lifeos';

interface HealthViewProps {
  state: LifeOSState;
  onUpdate: (updater: (prev: LifeOSState) => LifeOSState) => void;
}

export const HealthView: React.FC<HealthViewProps> = ({ state, onUpdate }) => {
  const [routineTitle, setRoutineTitle] = useState('');
  const [routineCategory, setRoutineCategory] = useState<HealthRoutine['category']>('Workout');
  const [routineTime, setRoutineTime] = useState('07:00');

  const [mealName, setMealName] = useState('');
  const [mealCalories, setMealCalories] = useState('450');
  const [mealProtein, setMealProtein] = useState('20');

  const { health } = state;

  const addWater = (deltaMl: number) => {
    onUpdate((prev) => ({
      ...prev,
      health: {
        ...prev.health,
        waterMl: Math.max(0, prev.health.waterMl + deltaMl),
      },
    }));
  };

  const updateSleep = (hours: number) => {
    onUpdate((prev) => ({
      ...prev,
      health: {
        ...prev.health,
        sleepHours: hours,
      },
    }));
  };

  const toggleRoutine = (id: string) => {
    onUpdate((prev) => ({
      ...prev,
      health: {
        ...prev.health,
        routines: prev.health.routines.map((r) =>
          r.id === id ? { ...r, completedToday: !r.completedToday } : r
        ),
      },
    }));
  };

  const deleteRoutine = (id: string) => {
    onUpdate((prev) => ({
      ...prev,
      health: {
        ...prev.health,
        routines: prev.health.routines.filter((r) => r.id !== id),
      },
    }));
  };

  const handleAddRoutine = (e: React.FormEvent) => {
    e.preventDefault();
    if (!routineTitle.trim()) return;
    onUpdate((prev) => ({
      ...prev,
      health: {
        ...prev.health,
        routines: [
          ...prev.health.routines,
          {
            id: `hr-${Date.now().toString(36)}`,
            title: routineTitle.trim(),
            category: routineCategory,
            schedule: routineTime,
            durationMin: 15,
            completedToday: false,
          },
        ],
      },
    }));
    setRoutineTitle('');
  };

  const handleAddMeal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!mealName.trim()) return;
    onUpdate((prev) => ({
      ...prev,
      health: {
        ...prev.health,
        nutritionLogs: [
          {
            id: `nut-${Date.now().toString(36)}`,
            meal: mealName.trim(),
            calories: Number(mealCalories) || 0,
            proteinGrams: Number(mealProtein) || 0,
            time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false }),
          },
          ...prev.health.nutritionLogs,
        ],
      },
    }));
    setMealName('');
  };

  const deleteMeal = (id: string) => {
    onUpdate((prev) => ({
      ...prev,
      health: {
        ...prev.health,
        nutritionLogs: prev.health.nutritionLogs.filter((n) => n.id !== id),
      },
    }));
  };

  const totalCalories = health.nutritionLogs.reduce((a, b) => a + b.calories, 0);
  const totalProtein = health.nutritionLogs.reduce((a, b) => a + b.proteinGrams, 0);
  const hydrationPct = Math.min(
    100,
    Math.round((health.waterMl / Math.max(1, health.waterGoalMl)) * 100)
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-white">Health & Vitality</h1>
          <p className="text-xs text-slate-400">
            Fitness, yoga, mobility, sleep, nutrition, hygiene, eye/ear care & vocal clarity · General wellness tracking only (not medical advice)
          </p>
        </div>
      </div>

      <FeatureGuideBanner
        title="How to track Health & Vitality"
        summary="Log hydration, sleep, strength/stamina targets, daily wellness routines, and meals"
        steps={[
          {
            title: 'Set Personal Targets',
            detail: 'Customize your water goal (ml), sleep goal (hours), strength/stamina scores, and active fitness goal right on the cards.',
          },
          {
            title: 'Track Daily Routines',
            detail: 'Add workouts, yoga, skincare, eye/ear breaks, or speech warmups, then tap any routine to mark today complete.',
          },
          {
            title: 'Nutrition Totals',
            detail: 'Log meals with calories and protein grams—total daily energy and protein automatically update.',
          },
        ]}
      />

      {/* Metrics Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <AnimatedSection className="control-surface rounded-xl p-4 space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span className="flex items-center gap-1.5">
              <Droplets className="h-4 w-4 text-cyan-400" />
              Hydration
            </span>
            <span className="font-mono-num text-cyan-300">{hydrationPct}%</span>
          </div>
          <p className="font-mono-num text-xl font-bold text-white">
            {health.waterMl} <span className="text-xs font-normal text-slate-400">/ {health.waterGoalMl} ml</span>
          </p>
          <AnimatedProgressBar
            pct={hydrationPct}
            barClassName="bg-cyan-400"
            trackClassName="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden"
          />
          <div className="flex items-center gap-1.5 pt-1">
            <motion.button
              type="button"
              whileTap={{ scale: 0.94 }}
              onClick={() => addWater(250)}
              className="rounded-md bg-cyan-500/20 border border-cyan-400/30 px-2 py-1 text-xs text-cyan-200 hover:bg-cyan-500/30 whitespace-nowrap"
            >
              +250 ml
            </motion.button>
            <motion.button
              type="button"
              whileTap={{ scale: 0.94 }}
              onClick={() => addWater(-250)}
              className="rounded-md bg-slate-800 px-2 py-1 text-xs text-slate-300 hover:bg-slate-700 whitespace-nowrap"
            >
              -250 ml
            </motion.button>
            <input
              type="number"
              aria-label="Water goal ml"
              value={health.waterGoalMl}
              onChange={(e) =>
                onUpdate((prev) => ({
                  ...prev,
                  health: { ...prev.health, waterGoalMl: Math.max(500, Number(e.target.value) || 2500) },
                }))
              }
              className="w-16 rounded-md border border-slate-700 bg-slate-900 px-1.5 py-1 text-[11px] font-mono-num text-slate-200 ml-auto"
              title="Daily water goal (ml)"
            />
          </div>
        </AnimatedSection>

        <AnimatedSection delay={0.04} className="control-surface rounded-xl p-4 space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span className="flex items-center gap-1.5">
              <Moon className="h-4 w-4 text-blue-400" />
              Sleep Duration
            </span>
            <label className="flex items-center gap-1 text-[11px]">
              <span>Goal</span>
              <input
                type="number"
                aria-label="Sleep goal hours"
                min={4}
                max={12}
                step={0.5}
                value={health.sleepGoalHours}
                onChange={(e) =>
                  onUpdate((prev) => ({
                    ...prev,
                    health: { ...prev.health, sleepGoalHours: Math.max(1, Number(e.target.value) || 8) },
                  }))
                }
                className="w-12 rounded border border-slate-700 bg-slate-900 px-1 py-0.5 font-mono-num text-slate-200"
              />
              <span>h</span>
            </label>
          </div>
          <p className="font-mono-num text-xl font-bold text-white">{health.sleepHours} hrs</p>
          <input
            type="range"
            aria-label="Sleep hours"
            min={0}
            max={12}
            step={0.5}
            value={health.sleepHours}
            onChange={(e) => updateSleep(Number(e.target.value))}
            className="w-full accent-blue-400"
          />
        </AnimatedSection>

        <AnimatedSection delay={0.08} className="control-surface rounded-xl p-4 space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span className="flex items-center gap-1.5">
              <Activity className="h-4 w-4 text-emerald-400" />
              Strength & Stamina
            </span>
          </div>
          <div className="grid grid-cols-2 gap-2 text-xs">
            <label className="text-slate-400">
              Strength
              <input
                type="number"
                aria-label="Strength score"
                min={0}
                max={100}
                value={health.strengthScore}
                onChange={(e) =>
                  onUpdate((prev) => ({
                    ...prev,
                    health: { ...prev.health, strengthScore: Math.min(100, Math.max(0, Number(e.target.value) || 0)) },
                  }))
                }
                className="mt-0.5 w-full rounded-md border border-slate-700 bg-slate-900 px-2 py-1 font-mono-num text-sm font-bold text-white"
              />
            </label>
            <label className="text-slate-400">
              Stamina %
              <input
                type="number"
                aria-label="Stamina score"
                min={0}
                max={100}
                value={health.staminaScore}
                onChange={(e) =>
                  onUpdate((prev) => ({
                    ...prev,
                    health: { ...prev.health, staminaScore: Math.min(100, Math.max(0, Number(e.target.value) || 0)) },
                  }))
                }
                className="mt-0.5 w-full rounded-md border border-slate-700 bg-slate-900 px-2 py-1 font-mono-num text-sm font-bold text-white"
              />
            </label>
          </div>
          <input
            type="text"
            aria-label="Fitness goal"
            value={health.fitnessGoal}
            onChange={(e) =>
              onUpdate((prev) => ({
                ...prev,
                health: { ...prev.health, fitnessGoal: e.target.value },
              }))
            }
            placeholder="Set fitness goal (e.g. 5km run)..."
            className="w-full rounded-md border border-slate-700 bg-slate-900 px-2.5 py-1 text-xs text-slate-200 placeholder:text-slate-500"
          />
        </AnimatedSection>

        <AnimatedSection delay={0.12} className="control-surface rounded-xl p-4 space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span className="flex items-center gap-1.5">
              <Utensils className="h-4 w-4 text-amber-400" />
              Nutrition Today
            </span>
          </div>
          <p className="font-mono-num text-xl font-bold text-white">{totalCalories} kcal</p>
          <p className="font-mono-num text-xs text-cyan-300">{totalProtein}g protein logged</p>
        </AnimatedSection>
      </div>

      {/* Routines + Nutrition Log */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <AnimatedSection delay={0.06} className="control-surface rounded-xl p-4 space-y-3">
          <h2 className="font-display text-sm font-semibold text-white">
            Workout, Yoga, Hygiene & Speech Routines
          </h2>
          <div className="space-y-2">
            {health.routines.length === 0 ? (
              <p className="text-xs text-slate-400 py-2">No routines added yet. Create your first routine below.</p>
            ) : (
              <AnimatePresence initial={false}>
                {health.routines.map((r) => (
                  <AnimatedListItem
                    key={r.id}
                    className="flex items-center justify-between gap-2 rounded-lg bg-slate-900/75 px-3 py-2.5 border border-slate-800 hover:border-cyan-500/30"
                  >
                    <button
                      type="button"
                      onClick={() => toggleRoutine(r.id)}
                      className="flex items-center gap-2.5 text-left min-w-0 flex-1"
                    >
                      {r.completedToday ? (
                        <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                      ) : (
                        <Circle className="h-4 w-4 text-slate-500 shrink-0" />
                      )}
                      <div className="min-w-0">
                        <p className={`truncate text-xs font-medium ${r.completedToday ? 'line-through text-slate-500' : 'text-slate-100'}`}>
                          {r.title}
                        </p>
                        <p className="text-[11px] text-slate-400">
                          {r.category} · {r.durationMin} min
                        </p>
                      </div>
                    </button>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-mono-num text-xs text-cyan-300">{r.schedule}</span>
                      <button
                        type="button"
                        onClick={() => deleteRoutine(r.id)}
                        aria-label={`Delete routine ${r.title}`}
                        className="text-slate-500 hover:text-rose-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </AnimatedListItem>
                ))}
              </AnimatePresence>
            )}
          </div>

          <form onSubmit={handleAddRoutine} className="grid grid-cols-1 sm:grid-cols-4 gap-2 pt-2 border-t border-slate-800">
            <input
              type="text"
              value={routineTitle}
              onChange={(e) => setRoutineTitle(e.target.value)}
              placeholder="Add routine..."
              className="sm:col-span-2 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-white"
            />
            <select
              aria-label="Routine category"
              value={routineCategory}
              onChange={(e) => setRoutineCategory(e.target.value as HealthRoutine['category'])}
              className="rounded-lg border border-slate-700 bg-slate-900 px-2 py-1.5 text-xs text-slate-200"
            >
              <option value="Workout">Workout</option>
              <option value="Yoga">Yoga</option>
              <option value="Mobility">Mobility</option>
              <option value="Skincare">Skincare</option>
              <option value="Dental">Dental</option>
              <option value="Eye & Ear">Eye & Ear</option>
              <option value="Speech & Voice">Speech & Voice</option>
            </select>
            <div className="flex gap-1.5">
              <input
                type="time"
                aria-label="Routine schedule time"
                value={routineTime}
                onChange={(e) => setRoutineTime(e.target.value)}
                className="flex-1 min-w-0 rounded-lg border border-slate-700 bg-slate-900 px-2 py-1.5 text-xs text-white"
              />
              <button type="submit" aria-label="Add routine" className="rounded-lg bg-cyan-500 px-2.5 py-1.5 text-xs font-semibold text-slate-950">
                <Plus className="h-3.5 w-3.5" />
              </button>
            </div>
          </form>
        </AnimatedSection>

        <AnimatedSection delay={0.1} className="control-surface rounded-xl p-4 space-y-3">
          <h2 className="font-display text-sm font-semibold text-white">Food & Nutrition Log</h2>
          <form onSubmit={handleAddMeal} className="grid grid-cols-1 sm:grid-cols-4 gap-2">
            <input
              type="text"
              value={mealName}
              onChange={(e) => setMealName(e.target.value)}
              placeholder="Meal description..."
              className="sm:col-span-2 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-white"
            />
            <input
              type="number"
              aria-label="Calories"
              value={mealCalories}
              onChange={(e) => setMealCalories(e.target.value)}
              placeholder="kcal"
              className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-white"
            />
            <div className="flex gap-1.5">
              <input
                type="number"
                aria-label="Protein grams"
                value={mealProtein}
                onChange={(e) => setMealProtein(e.target.value)}
                placeholder="g"
                className="flex-1 min-w-0 rounded-lg border border-slate-700 bg-slate-900 px-2 py-1.5 text-xs text-white"
              />
              <button type="submit" className="rounded-lg bg-cyan-500 px-3 py-1.5 text-xs font-semibold text-slate-950">
                Log
              </button>
            </div>
          </form>

          <div className="divide-y divide-slate-800/70">
            {health.nutritionLogs.length === 0 ? (
              <p className="text-xs text-slate-400 py-3">No meals logged yet today.</p>
            ) : (
              <AnimatePresence initial={false}>
                {health.nutritionLogs.map((n) => (
                  <AnimatedListItem key={n.id} className="flex items-center justify-between gap-2 py-2 text-xs">
                    <div>
                      <p className="font-medium text-slate-200">{n.meal}</p>
                      <p className="font-mono-num text-[11px] text-slate-400">{n.time}</p>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="text-right font-mono-num">
                        <p className="text-white">{n.calories} kcal</p>
                        <p className="text-cyan-300">{n.proteinGrams}g protein</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => deleteMeal(n.id)}
                        aria-label={`Delete meal ${n.meal}`}
                        className="text-slate-500 hover:text-rose-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </AnimatedListItem>
                ))}
              </AnimatePresence>
            )}
          </div>
        </AnimatedSection>
      </div>
    </div>
  );
};

import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Bell,
  Calendar as CalendarIcon,
  CheckCircle2,
  Circle,
  Flame,
  Plus,
  Target,
  Trash2,
} from 'lucide-react';
import {
  AnimatedListItem,
  AnimatedSection,
  FeatureGuideBanner,
} from '../components/common/MotionPrimitives';
import type { CalendarEvent, LifeOSState, LifeTask } from '../types/lifeos';
import { prioritizeTasks } from '../utils/analytics';

interface LifeManagementViewProps {
  state: LifeOSState;
  onUpdate: (updater: (prev: LifeOSState) => LifeOSState) => void;
}

export const LifeManagementView: React.FC<LifeManagementViewProps> = ({ state, onUpdate }) => {
  const [horizonFilter, setHorizonFilter] = useState<'all' | 'daily' | 'weekly' | 'monthly'>('all');
  const [taskTitle, setTaskTitle] = useState('');
  const [taskCategory, setTaskCategory] = useState<LifeTask['category']>('Study');
  const [taskPriority, setTaskPriority] = useState<LifeTask['priority']>('high');
  const [taskHorizon, setTaskHorizon] = useState<LifeTask['horizon']>('daily');
  const [taskDue, setTaskDue] = useState(() => new Date().toISOString().slice(0, 10));

  const [habitName, setHabitName] = useState('');
  const [goalTitle, setGoalTitle] = useState('');
  const [calTitle, setCalTitle] = useState('');
  const [calDate, setCalDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [calTime, setCalTime] = useState('10:00');
  const [calType, setCalType] = useState<CalendarEvent['type']>('Class');

  const [reminderTitle, setReminderTitle] = useState('');
  const [reminderTime, setReminderTime] = useState('19:00');
  const [reflectionText, setReflectionText] = useState('');
  const [reflectionMood, setReflectionMood] = useState('Focused');

  const visibleTasks = prioritizeTasks(
    horizonFilter === 'all' ? state.tasks : state.tasks.filter((t) => t.horizon === horizonFilter)
  );

  const handleAddTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!taskTitle.trim()) return;
    const newTask: LifeTask = {
      id: `task-${Date.now().toString(36)}`,
      title: taskTitle.trim(),
      category: taskCategory,
      priority: taskPriority,
      dueDate: taskDue,
      completed: false,
      horizon: taskHorizon,
    };
    onUpdate((prev) => ({ ...prev, tasks: [newTask, ...prev.tasks] }));
    setTaskTitle('');
  };

  const toggleTask = (id: string) => {
    onUpdate((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) => (t.id === id ? { ...t, completed: !t.completed } : t)),
    }));
  };

  const deleteTask = (id: string) => {
    onUpdate((prev) => ({
      ...prev,
      tasks: prev.tasks.filter((t) => t.id !== id),
    }));
  };

  const toggleHabit = (id: string) => {
    onUpdate((prev) => ({
      ...prev,
      habits: prev.habits.map((h) => {
        if (h.id !== id) return h;
        const next = !h.completedToday;
        return {
          ...h,
          completedToday: next,
          streak: next ? h.streak + 1 : Math.max(0, h.streak - 1),
        };
      }),
    }));
  };

  const handleAddHabit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!habitName.trim()) return;
    onUpdate((prev) => ({
      ...prev,
      habits: [
        ...prev.habits,
        {
          id: `hab-${Date.now().toString(36)}`,
          name: habitName.trim(),
          category: 'Personal',
          targetDays: 30,
          streak: 0,
          completedToday: false,
        },
      ],
    }));
    setHabitName('');
  };

  const deleteHabit = (id: string) => {
    onUpdate((prev) => ({
      ...prev,
      habits: prev.habits.filter((h) => h.id !== id),
    }));
  };

  const handleAddGoal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!goalTitle.trim()) return;
    onUpdate((prev) => ({
      ...prev,
      goals: [
        ...prev.goals,
        {
          id: `goal-${Date.now().toString(36)}`,
          title: goalTitle.trim(),
          area: 'Personal',
          progress: 10,
          targetDate: '2027-03-31',
        },
      ],
    }));
    setGoalTitle('');
  };

  const updateGoalProgress = (id: string, progress: number) => {
    onUpdate((prev) => ({
      ...prev,
      goals: prev.goals.map((g) => (g.id === id ? { ...g, progress } : g)),
    }));
  };

  const deleteGoal = (id: string) => {
    onUpdate((prev) => ({
      ...prev,
      goals: prev.goals.filter((g) => g.id !== id),
    }));
  };

  const handleAddCalendarEvent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!calTitle.trim()) return;
    onUpdate((prev) => ({
      ...prev,
      calendar: [
        ...prev.calendar,
        {
          id: `cal-${Date.now().toString(36)}`,
          title: calTitle.trim(),
          date: calDate,
          time: calTime,
          type: calType,
        },
      ].sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`)),
    }));
    setCalTitle('');
  };

  const deleteCalendarEvent = (id: string) => {
    onUpdate((prev) => ({
      ...prev,
      calendar: prev.calendar.filter((ev) => ev.id !== id),
    }));
  };

  const handleAddReminder = (e: React.FormEvent) => {
    e.preventDefault();
    if (!reminderTitle.trim()) return;
    onUpdate((prev) => ({
      ...prev,
      reminders: [
        ...prev.reminders,
        {
          id: `rem-${Date.now().toString(36)}`,
          title: reminderTitle.trim(),
          time: reminderTime,
          category: 'Task',
          enabled: true,
        },
      ],
    }));
    setReminderTitle('');
  };

  const toggleReminder = (id: string) => {
    onUpdate((prev) => ({
      ...prev,
      reminders: prev.reminders.map((r) => (r.id === id ? { ...r, enabled: !r.enabled } : r)),
    }));
  };

  const deleteReminder = (id: string) => {
    onUpdate((prev) => ({
      ...prev,
      reminders: prev.reminders.filter((r) => r.id !== id),
    }));
  };

  const handleAddReflection = (e: React.FormEvent) => {
    e.preventDefault();
    if (!reflectionText.trim()) return;
    onUpdate((prev) => ({
      ...prev,
      reflections: [
        {
          id: `ref-${Date.now().toString(36)}`,
          date: new Date().toISOString().slice(0, 10),
          summary: reflectionText.trim(),
          mood: reflectionMood,
        },
        ...prev.reflections,
      ],
    }));
    setReflectionText('');
  };

  const deleteReflection = (id: string) => {
    onUpdate((prev) => ({
      ...prev,
      reflections: prev.reflections.filter((r) => r.id !== id),
    }));
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-white">Life Management</h1>
          <p className="text-xs text-slate-400">
            Daily, weekly, and monthly planners · Priorities, habits, goals, calendar, reminders, and reflection
          </p>
        </div>

        <div className="flex items-center gap-1 rounded-lg bg-slate-900 p-1 border border-slate-800">
          {(['all', 'daily', 'weekly', 'monthly'] as const).map((h) => {
            const active = horizonFilter === h;
            return (
              <button
                key={h}
                type="button"
                onClick={() => setHorizonFilter(h)}
                className={`relative rounded-md px-3 py-1.5 text-xs font-medium capitalize transition-colors ${
                  active ? 'text-slate-950' : 'text-slate-300 hover:text-white'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="life-horizon-tab"
                    transition={{ type: 'spring', stiffness: 450, damping: 32 }}
                    className="absolute inset-0 rounded-md bg-cyan-500"
                  />
                )}
                <span className="relative z-10">{h}</span>
              </button>
            );
          })}
        </div>
      </div>

      <FeatureGuideBanner
        title="How to use Life Management"
        summary="Plan tasks by horizon, build streaks, schedule calendar events & reminders, and log reflections"
        steps={[
          {
            title: 'Task Horizons & Priority',
            detail: 'Filter tasks by Daily, Weekly, or Monthly. High-priority incomplete tasks automatically rise to the top.',
          },
          {
            title: 'Habits, Goals & Calendar',
            detail: 'Click a habit to mark it done for today and increment its streak. Schedule upcoming classes, deadlines, or workouts directly in Upcoming Calendar.',
          },
          {
            title: 'Reminders & Reflections',
            detail: 'Toggle reminders active/paused anytime, and log daily wins with your current mood.',
          },
        ]}
      />

      {/* Add Task Form + Task List */}
      <AnimatedSection className="control-surface rounded-xl p-4 space-y-4">
        <h2 className="font-display text-sm font-semibold text-white">Task & Schedule Planner</h2>
        <form onSubmit={handleAddTask} className="grid grid-cols-1 sm:grid-cols-6 gap-2.5">
          <input
            type="text"
            aria-label="New task title"
            value={taskTitle}
            onChange={(e) => setTaskTitle(e.target.value)}
            placeholder="Add task or study milestone..."
            className="sm:col-span-2 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white focus:border-cyan-400 focus:outline-none"
          />
          <select
            aria-label="Task category"
            value={taskCategory}
            onChange={(e) => setTaskCategory(e.target.value as LifeTask['category'])}
            className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-2 text-xs text-slate-200"
          >
            <option value="Study">Study</option>
            <option value="Project">Project</option>
            <option value="Health">Health</option>
            <option value="Career">Career</option>
            <option value="Personal">Personal</option>
          </select>
          <select
            aria-label="Task priority"
            value={taskPriority}
            onChange={(e) => setTaskPriority(e.target.value as LifeTask['priority'])}
            className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-2 text-xs text-slate-200"
          >
            <option value="high">High Priority</option>
            <option value="medium">Medium Priority</option>
            <option value="low">Low Priority</option>
          </select>
          <select
            aria-label="Planner horizon"
            value={taskHorizon}
            onChange={(e) => setTaskHorizon(e.target.value as LifeTask['horizon'])}
            className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-2 text-xs text-slate-200"
          >
            <option value="daily">Daily</option>
            <option value="weekly">Weekly</option>
            <option value="monthly">Monthly</option>
          </select>
          <div className="flex gap-2">
            <input
              type="date"
              aria-label="Task due date"
              value={taskDue}
              onChange={(e) => setTaskDue(e.target.value)}
              className="flex-1 min-w-0 rounded-lg border border-slate-700 bg-slate-900 px-2 py-2 text-xs text-slate-200"
            />
            <motion.button
              type="submit"
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.95 }}
              className="rounded-lg bg-cyan-500 px-3 py-2 text-xs font-semibold text-slate-950 hover:bg-cyan-400 shrink-0"
            >
              Add
            </motion.button>
          </div>
        </form>

        <div className="divide-y divide-slate-800/70">
          {visibleTasks.length === 0 ? (
            <p className="py-4 text-xs text-slate-400">
              No tasks scheduled yet. Add your first task above or ask ARIA to plan one.
            </p>
          ) : (
            <AnimatePresence initial={false}>
              {visibleTasks.map((task) => (
                <AnimatedListItem key={task.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                  <button
                    type="button"
                    onClick={() => toggleTask(task.id)}
                    className="flex items-center gap-3 text-left min-w-0 flex-1"
                  >
                    {task.completed ? (
                      <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                    ) : (
                      <Circle className="h-4 w-4 text-slate-500 shrink-0" />
                    )}
                    <div className="min-w-0">
                      <p className={`truncate font-medium ${task.completed ? 'line-through text-slate-500' : 'text-slate-100'}`}>
                        {task.title}
                      </p>
                      <p className="text-xs text-slate-400">
                        {task.category} · {task.priority} · {task.horizon} · Due <span className="font-mono-num">{task.dueDate}</span>
                      </p>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteTask(task.id)}
                    aria-label={`Delete task ${task.title}`}
                    className="p-1.5 text-slate-500 hover:text-rose-400"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </AnimatedListItem>
              ))}
            </AnimatePresence>
          )}
        </div>
      </AnimatedSection>

      {/* Habits & Goals */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <AnimatedSection delay={0.04} className="control-surface rounded-xl p-4 space-y-3">
          <h2 className="font-display text-sm font-semibold text-white">Daily Habit Tracker</h2>
          <div className="space-y-2">
            {state.habits.length === 0 ? (
              <p className="text-xs text-slate-400 py-2">No habits created yet. Add one below.</p>
            ) : (
              <AnimatePresence initial={false}>
                {state.habits.map((h) => (
                  <AnimatedListItem
                    key={h.id}
                    className="flex items-center justify-between gap-2 rounded-lg bg-slate-900/70 px-3 py-2 border border-slate-800"
                  >
                    <button
                      type="button"
                      onClick={() => toggleHabit(h.id)}
                      className="flex items-center gap-2.5 text-left min-w-0 flex-1"
                    >
                      {h.completedToday ? (
                        <CheckCircle2 className="h-4 w-4 text-cyan-400 shrink-0" />
                      ) : (
                        <Circle className="h-4 w-4 text-slate-500 shrink-0" />
                      )}
                      <span className={`truncate text-xs font-medium ${h.completedToday ? 'text-white' : 'text-slate-300'}`}>
                        {h.name}
                      </span>
                    </button>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="flex items-center gap-1 font-mono-num text-xs text-amber-300">
                        <Flame className="h-3.5 w-3.5" />
                        {h.streak}d
                      </span>
                      <button
                        type="button"
                        onClick={() => deleteHabit(h.id)}
                        aria-label={`Delete habit ${h.name}`}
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
          <form onSubmit={handleAddHabit} className="flex gap-2">
            <input
              type="text"
              value={habitName}
              onChange={(e) => setHabitName(e.target.value)}
              placeholder="New daily habit..."
              className="flex-1 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-white"
            />
            <button
              type="submit"
              aria-label="Add habit"
              className="rounded-lg bg-cyan-500/20 border border-cyan-400/30 px-3 py-1.5 text-xs text-cyan-200 hover:bg-cyan-500/30"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          </form>
        </AnimatedSection>

        <AnimatedSection delay={0.08} className="control-surface rounded-xl p-4 space-y-3">
          <div className="flex items-center gap-2">
            <Target className="h-4 w-4 text-cyan-400" />
            <h2 className="font-display text-sm font-semibold text-white">Long-Term Goals</h2>
          </div>
          <div className="space-y-3">
            {state.goals.length === 0 ? (
              <p className="text-xs text-slate-400 py-2">No long-term goals added yet.</p>
            ) : (
              <AnimatePresence initial={false}>
                {state.goals.map((g) => (
                  <AnimatedListItem key={g.id} className="space-y-1">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="text-slate-200 font-medium truncate">{g.title}</span>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="font-mono-num text-cyan-300">{g.progress}%</span>
                        <button
                          type="button"
                          onClick={() => deleteGoal(g.id)}
                          aria-label={`Delete goal ${g.title}`}
                          className="text-slate-500 hover:text-rose-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                    <input
                      type="range"
                      aria-label={`Progress for ${g.title}`}
                      min={0}
                      max={100}
                      value={g.progress}
                      onChange={(e) => updateGoalProgress(g.id, Number(e.target.value))}
                      className="w-full accent-cyan-400"
                    />
                  </AnimatedListItem>
                ))}
              </AnimatePresence>
            )}
          </div>
          <form onSubmit={handleAddGoal} className="flex gap-2">
            <input
              type="text"
              value={goalTitle}
              onChange={(e) => setGoalTitle(e.target.value)}
              placeholder="Add personal goal..."
              className="flex-1 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-white"
            />
            <button
              type="submit"
              aria-label="Add goal"
              className="rounded-lg bg-cyan-500/20 border border-cyan-400/30 px-3 py-1.5 text-xs text-cyan-200 hover:bg-cyan-500/30"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          </form>
        </AnimatedSection>
      </div>

      {/* Calendar, Reminders, Daily Reflection */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <AnimatedSection delay={0.1} className="control-surface rounded-xl p-4 space-y-3">
          <div className="flex items-center gap-2">
            <CalendarIcon className="h-4 w-4 text-cyan-400" />
            <h2 className="font-display text-sm font-semibold text-white">Upcoming Calendar</h2>
          </div>

          <form onSubmit={handleAddCalendarEvent} className="space-y-2">
            <input
              type="text"
              value={calTitle}
              onChange={(e) => setCalTitle(e.target.value)}
              placeholder="Event title (e.g. AI Lab Viva)..."
              className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-white"
            />
            <div className="grid grid-cols-3 gap-1.5">
              <input
                type="date"
                aria-label="Event date"
                value={calDate}
                onChange={(e) => setCalDate(e.target.value)}
                className="rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 text-[11px] text-white"
              />
              <input
                type="time"
                aria-label="Event time"
                value={calTime}
                onChange={(e) => setCalTime(e.target.value)}
                className="rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 text-[11px] text-white"
              />
              <select
                aria-label="Event type"
                value={calType}
                onChange={(e) => setCalType(e.target.value as CalendarEvent['type'])}
                className="rounded-lg border border-slate-700 bg-slate-900 px-1.5 py-1 text-[11px] text-slate-200"
              >
                <option value="Class">Class</option>
                <option value="Exam">Exam</option>
                <option value="Workout">Workout</option>
                <option value="Deadline">Deadline</option>
                <option value="Review">Review</option>
              </select>
            </div>
            <button
              type="submit"
              className="w-full rounded-lg bg-cyan-500/20 border border-cyan-400/30 py-1.5 text-xs font-medium text-cyan-200 hover:bg-cyan-500/30"
            >
              Add Calendar Event
            </button>
          </form>

          <div className="space-y-2 max-h-40 overflow-y-auto text-xs">
            {state.calendar.length === 0 ? (
              <p className="text-slate-400 py-1">No upcoming calendar events.</p>
            ) : (
              <AnimatePresence initial={false}>
                {state.calendar.map((ev) => (
                  <AnimatedListItem
                    key={ev.id}
                    className="flex items-center justify-between gap-2 py-1.5 border-b border-slate-800/70 last:border-none"
                  >
                    <div className="min-w-0">
                      <p className="font-medium text-slate-200 truncate">{ev.title}</p>
                      <p className="text-slate-400">{ev.type}</p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <div className="text-right font-mono-num text-cyan-300">
                        <p>{ev.date}</p>
                        <p className="text-slate-400">{ev.time}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => deleteCalendarEvent(ev.id)}
                        aria-label={`Delete event ${ev.title}`}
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

        <AnimatedSection delay={0.12} className="control-surface rounded-xl p-4 space-y-3">
          <div className="flex items-center gap-2">
            <Bell className="h-4 w-4 text-cyan-400" />
            <h2 className="font-display text-sm font-semibold text-white">Scheduled Reminders</h2>
          </div>
          <div className="space-y-2 max-h-40 overflow-y-auto text-xs">
            {state.reminders.length === 0 ? (
              <p className="text-slate-400 py-2">No reminders scheduled yet.</p>
            ) : (
              <AnimatePresence initial={false}>
                {state.reminders.map((rem) => (
                  <AnimatedListItem
                    key={rem.id}
                    className="flex items-center justify-between gap-2 py-1 border-b border-slate-800/70 last:border-none"
                  >
                    <button
                      type="button"
                      onClick={() => toggleReminder(rem.id)}
                      className={`flex items-center gap-2 text-left min-w-0 flex-1 ${
                        rem.enabled ? 'text-slate-200' : 'text-slate-500 line-through'
                      }`}
                    >
                      {rem.enabled ? (
                        <CheckCircle2 className="h-3.5 w-3.5 text-cyan-400 shrink-0" />
                      ) : (
                        <Circle className="h-3.5 w-3.5 text-slate-600 shrink-0" />
                      )}
                      <span className="truncate">{rem.title}</span>
                    </button>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-mono-num text-cyan-300">{rem.time}</span>
                      <button
                        type="button"
                        onClick={() => deleteReminder(rem.id)}
                        aria-label={`Delete reminder ${rem.title}`}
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
          <form onSubmit={handleAddReminder} className="flex gap-2">
            <input
              type="text"
              value={reminderTitle}
              onChange={(e) => setReminderTitle(e.target.value)}
              placeholder="Reminder..."
              className="flex-1 min-w-0 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-white"
            />
            <input
              type="time"
              aria-label="Reminder time"
              value={reminderTime}
              onChange={(e) => setReminderTime(e.target.value)}
              className="rounded-lg border border-slate-700 bg-slate-900 px-2 py-1.5 text-xs text-white"
            />
            <button type="submit" aria-label="Add reminder" className="rounded-lg bg-cyan-500 px-2.5 py-1.5 text-xs font-semibold text-slate-950">
              Add
            </button>
          </form>
        </AnimatedSection>

        <AnimatedSection delay={0.14} className="control-surface rounded-xl p-4 space-y-3">
          <h2 className="font-display text-sm font-semibold text-white">Daily Reflection</h2>
          <form onSubmit={handleAddReflection} className="space-y-2">
            <textarea
              rows={2}
              value={reflectionText}
              onChange={(e) => setReflectionText(e.target.value)}
              placeholder="Log today's wins, focus gaps, and energy..."
              className="w-full rounded-lg border border-slate-700 bg-slate-900 p-2 text-xs text-white focus:border-cyan-400 focus:outline-none"
            />
            <div className="flex items-center gap-2">
              <select
                aria-label="Reflection mood"
                value={reflectionMood}
                onChange={(e) => setReflectionMood(e.target.value)}
                className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-200"
              >
                <option value="Focused">Focused</option>
                <option value="Energized">Energized</option>
                <option value="Calm">Calm</option>
                <option value="Reflective">Reflective</option>
                <option value="Tired">Tired</option>
              </select>
              <button
                type="submit"
                className="rounded-lg bg-cyan-500/20 border border-cyan-400/30 px-3 py-1.5 text-xs font-medium text-cyan-200 hover:bg-cyan-500/30"
              >
                Save Reflection
              </button>
            </div>
          </form>
          <div className="space-y-2 max-h-36 overflow-y-auto text-xs">
            {state.reflections.length === 0 ? (
              <p className="text-slate-400 py-1">No reflections logged yet.</p>
            ) : (
              <AnimatePresence initial={false}>
                {state.reflections.map((r) => (
                  <AnimatedListItem key={r.id} className="rounded-lg bg-slate-900/70 p-2 border border-slate-800">
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-mono-num text-[11px] text-cyan-300">
                        {r.date} · {r.mood}
                      </p>
                      <button
                        type="button"
                        onClick={() => deleteReflection(r.id)}
                        aria-label="Delete reflection"
                        className="text-slate-500 hover:text-rose-400"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                    <p className="text-slate-300 mt-0.5">{r.summary}</p>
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

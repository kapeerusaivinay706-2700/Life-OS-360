import React, { useState } from 'react';
import { AnimatePresence } from 'motion/react';
import { BookOpen, Plus, Sparkles, Trash2 } from 'lucide-react';
import {
  AnimatedListItem,
  AnimatedSection,
  FeatureGuideBanner,
} from '../components/common/MotionPrimitives';
import type { GrowthEntry, LifeOSState } from '../types/lifeos';

interface PersonalGrowthViewProps {
  state: LifeOSState;
  onUpdate: (updater: (prev: LifeOSState) => LifeOSState) => void;
}

export const PersonalGrowthView: React.FC<PersonalGrowthViewProps> = ({ state, onUpdate }) => {
  const { growth } = state;
  const [title, setTitle] = useState('');
  const [kind, setKind] = useState<GrowthEntry['kind']>('English');
  const [content, setContent] = useState('');

  const handleAddEntry = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !content.trim()) return;
    onUpdate((prev) => ({
      ...prev,
      growth: {
        ...prev.growth,
        entries: [
          {
            id: `gr-${Date.now().toString(36)}`,
            title: title.trim(),
            kind,
            content: content.trim(),
            date: new Date().toISOString().slice(0, 10),
          },
          ...prev.growth.entries,
        ],
      },
    }));
    setTitle('');
    setContent('');
  };

  const deleteEntry = (id: string) => {
    onUpdate((prev) => ({
      ...prev,
      growth: {
        ...prev.growth,
        entries: prev.growth.entries.filter((e) => e.id !== id),
      },
    }));
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-2xl font-bold text-white">Personal Growth</h1>
        <p className="text-xs text-slate-400">
          English communication, Telugu fluency, discipline tracking, reading progress, journaling & saved learning resources
        </p>
      </div>

      <FeatureGuideBanner
        title="How to use Personal Growth"
        summary="Track discipline, current book reading %, and bilingual communication drills or journal notes"
        steps={[
          {
            title: 'Discipline & Reading Progress',
            detail: 'Type your current book title right on the Reading card and drag sliders to update daily discipline and completion %.',
          },
          {
            title: 'Bilingual Communication Drills',
            detail: 'Save English and Telugu speaking phrases, general knowledge snippets, or study videos.',
          },
          {
            title: 'Clean Curation',
            detail: 'Review saved notes in cards and remove outdated entries anytime.',
          },
        ]}
      />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <AnimatedSection className="control-surface rounded-xl p-4 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="flex items-center gap-1.5 text-slate-300">
              <Sparkles className="h-4 w-4 text-cyan-400" />
              Discipline & Consistency Index
            </span>
            <span className="font-mono-num text-cyan-300 font-semibold">{growth.disciplineScore}%</span>
          </div>
          <input
            type="range"
            aria-label="Discipline score"
            min={0}
            max={100}
            value={growth.disciplineScore}
            onChange={(e) =>
              onUpdate((prev) => ({
                ...prev,
                growth: { ...prev.growth, disciplineScore: Number(e.target.value) },
              }))
            }
            className="w-full accent-cyan-400"
          />
        </AnimatedSection>

        <AnimatedSection delay={0.04} className="control-surface rounded-xl p-4 space-y-2">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="flex items-center gap-1.5 text-slate-300 shrink-0">
              <BookOpen className="h-4 w-4 text-cyan-400" />
              Reading
            </span>
            <input
              type="text"
              aria-label="Current book title"
              value={growth.readingBook}
              onChange={(e) =>
                onUpdate((prev) => ({
                  ...prev,
                  growth: { ...prev.growth, readingBook: e.target.value },
                }))
              }
              placeholder="Enter current book title..."
              className="flex-1 min-w-0 rounded-md border border-slate-700 bg-slate-900 px-2.5 py-1 text-xs text-white"
            />
            <span className="font-mono-num text-cyan-300 font-semibold shrink-0">{growth.readingProgressPct}%</span>
          </div>
          <input
            type="range"
            aria-label="Reading progress"
            min={0}
            max={100}
            value={growth.readingProgressPct}
            onChange={(e) =>
              onUpdate((prev) => ({
                ...prev,
                growth: { ...prev.growth, readingProgressPct: Number(e.target.value) },
              }))
            }
            className="w-full accent-emerald-400"
          />
        </AnimatedSection>
      </div>

      <AnimatedSection delay={0.08} className="control-surface rounded-xl p-4 space-y-4">
        <h2 className="font-display text-sm font-semibold text-white">
          Communication Drills, Journal & Saved Resources
        </h2>
        <form onSubmit={handleAddEntry} className="grid grid-cols-1 sm:grid-cols-4 gap-2">
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Title or video topic..."
            className="sm:col-span-2 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-white"
          />
          <select
            aria-label="Growth entry kind"
            value={kind}
            onChange={(e) => setKind(e.target.value as GrowthEntry['kind'])}
            className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-200"
          >
            <option value="English">English</option>
            <option value="Telugu">Telugu</option>
            <option value="Journal">Journal</option>
            <option value="Reading">Reading</option>
            <option value="GK">General Knowledge</option>
            <option value="Video">Saved Video</option>
          </select>
          <button type="submit" className="flex items-center justify-center gap-1 rounded-lg bg-cyan-500 px-3 py-1.5 text-xs font-semibold text-slate-950">
            <Plus className="h-3.5 w-3.5" />
            Save Entry
          </button>
          <textarea
            rows={2}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Write practice notes, Telugu/English phrasing, or video URL..."
            className="sm:col-span-4 rounded-lg border border-slate-700 bg-slate-900 p-2.5 text-xs text-white"
          />
        </form>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {growth.entries.length === 0 ? (
            <p className="md:col-span-2 rounded-lg border border-dashed border-slate-800 bg-slate-900/50 p-3 text-xs text-slate-400">
              No personal growth entries logged yet. Add a communication drill, reflection, or resource above.
            </p>
          ) : (
            <AnimatePresence initial={false}>
              {growth.entries.map((entry) => (
                <AnimatedListItem key={entry.id} className="rounded-lg bg-slate-900/80 p-3.5 border border-slate-800 space-y-1">
                  <div className="flex items-center justify-between text-[11px] text-cyan-300">
                    <span>{entry.kind}</span>
                    <div className="flex items-center gap-2">
                      <span className="font-mono-num text-slate-400">{entry.date}</span>
                      <button
                        type="button"
                        onClick={() => deleteEntry(entry.id)}
                        aria-label={`Delete entry ${entry.title}`}
                        className="text-slate-500 hover:text-rose-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                  <h3 className="text-sm font-semibold text-white">{entry.title}</h3>
                  <p className="text-xs text-slate-300 whitespace-pre-wrap">{entry.content}</p>
                </AnimatedListItem>
              ))}
            </AnimatePresence>
          )}
        </div>
      </AnimatedSection>
    </div>
  );
};

import React, { useState } from 'react';
import { AnimatePresence } from 'motion/react';
import { AlertTriangle, BookMarked, Plus, Trash2, TrendingUp } from 'lucide-react';
import {
  AnimatedListItem,
  AnimatedProgressBar,
  AnimatedSection,
  FeatureGuideBanner,
} from '../components/common/MotionPrimitives';
import type { LifeOSState } from '../types/lifeos';
import { detectWeakGateTopics } from '../utils/analytics';

interface GatePrepViewProps {
  state: LifeOSState;
  onUpdate: (updater: (prev: LifeOSState) => LifeOSState) => void;
}

export const GatePrepView: React.FC<GatePrepViewProps> = ({ state, onUpdate }) => {
  const { gate } = state;
  const weakTopics = detectWeakGateTopics(gate.topics, 60);

  const [topicSubject, setTopicSubject] = useState('');
  const [topicTitle, setTopicTitle] = useState('');

  const [formulaSubject, setFormulaSubject] = useState('Core');
  const [formulaTitle, setFormulaTitle] = useState('');
  const [formulaExpr, setFormulaExpr] = useState('');

  const [mockName, setMockName] = useState('');
  const [mockScore, setMockScore] = useState('42');
  const [mockMax, setMockMax] = useState('65');

  const handleAddTopic = (e: React.FormEvent) => {
    e.preventDefault();
    if (!topicSubject.trim() || !topicTitle.trim()) return;
    onUpdate((prev) => ({
      ...prev,
      gate: {
        ...prev.gate,
        topics: [
          ...prev.gate.topics,
          {
            id: `gt-${Date.now().toString(36)}`,
            subject: topicSubject.trim(),
            topic: topicTitle.trim(),
            mastery: 0,
            pyqSolved: 0,
            needsRevision: true,
          },
        ],
      },
    }));
    setTopicSubject('');
    setTopicTitle('');
  };

  const updateMastery = (id: string, mastery: number) => {
    onUpdate((prev) => ({
      ...prev,
      gate: {
        ...prev.gate,
        topics: prev.gate.topics.map((t) =>
          t.id === id ? { ...t, mastery, needsRevision: mastery < 60 } : t
        ),
      },
    }));
  };

  const incrementPyq = (id: string) => {
    onUpdate((prev) => ({
      ...prev,
      gate: {
        ...prev.gate,
        topics: prev.gate.topics.map((t) =>
          t.id === id ? { ...t, pyqSolved: t.pyqSolved + 5 } : t
        ),
      },
    }));
  };

  const deleteTopic = (id: string) => {
    onUpdate((prev) => ({
      ...prev,
      gate: {
        ...prev.gate,
        topics: prev.gate.topics.filter((t) => t.id !== id),
      },
    }));
  };

  const handleAddFormula = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formulaTitle.trim() || !formulaExpr.trim()) return;
    onUpdate((prev) => ({
      ...prev,
      gate: {
        ...prev.gate,
        formulas: [
          {
            id: `gf-${Date.now().toString(36)}`,
            subject: formulaSubject,
            title: formulaTitle.trim(),
            expression: formulaExpr.trim(),
            note: 'Added to personal GATE formula notebook',
          },
          ...prev.gate.formulas,
        ],
      },
    }));
    setFormulaTitle('');
    setFormulaExpr('');
  };

  const deleteFormula = (id: string) => {
    onUpdate((prev) => ({
      ...prev,
      gate: {
        ...prev.gate,
        formulas: prev.gate.formulas.filter((f) => f.id !== id),
      },
    }));
  };

  const handleAddMock = (e: React.FormEvent) => {
    e.preventDefault();
    if (!mockName.trim()) return;
    const score = Number(mockScore) || 0;
    const maxScore = Math.max(1, Number(mockMax) || 100);
    const accuracyPct = Math.min(100, Math.round((score / maxScore) * 100));
    onUpdate((prev) => ({
      ...prev,
      gate: {
        ...prev.gate,
        mockTests: [
          ...prev.gate.mockTests,
          {
            id: `gm-${Date.now().toString(36)}`,
            name: mockName.trim(),
            date: new Date().toISOString().slice(0, 10),
            score,
            maxScore,
            accuracyPct,
          },
        ],
      },
    }));
    setMockName('');
  };

  const deleteMock = (id: string) => {
    onUpdate((prev) => ({
      ...prev,
      gate: {
        ...prev.gate,
        mockTests: prev.gate.mockTests.filter((m) => m.id !== id),
      },
    }));
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-white">GATE Preparation · {gate.targetExam}</h1>
          <p className="text-xs text-slate-400">
            Subject-wise roadmap, PYQ counts, weak-topic detection, formula notebook & mock test analytics
          </p>
        </div>

        <label className="text-xs text-slate-400 flex items-center gap-2">
          <span>Target Exam</span>
          <input
            type="text"
            aria-label="Target exam track"
            value={gate.targetExam}
            onChange={(e) =>
              onUpdate((prev) => ({
                ...prev,
                gate: { ...prev.gate, targetExam: e.target.value },
              }))
            }
            className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-white"
          />
        </label>
      </div>

      <FeatureGuideBanner
        title="How to use GATE Preparation"
        summary="Track mastery %, log PYQs solved, surface weak topics (<60%), and maintain your formula notebook"
        steps={[
          {
            title: 'Mastery & Weak Topic Detection',
            detail: 'Add subjects and slide Mastery %. Topics below 60% automatically appear in the Priority Revision alert banner.',
          },
          {
            title: 'PYQ Counter & Mock Tests',
            detail: 'Click "+5" to log Previous Year Questions solved per topic and record full-length or subject mock test scores.',
          },
          {
            title: 'Formula Notebook',
            detail: 'Save compact formulas by subject for rapid revision before tests.',
          },
        ]}
      />

      {/* Weak Topic Alert Banner */}
      {weakTopics.length > 0 && (
        <AnimatedSection className="control-surface rounded-xl p-4 border-amber-500/30">
          <div className="flex items-center gap-2 text-amber-300 mb-2">
            <AlertTriangle className="h-4 w-4" />
            <h2 className="font-display text-sm font-semibold">Priority Revision Topics (Below 60% Mastery)</h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            {weakTopics.map((wt) => (
              <div key={wt.id} className="flex items-center justify-between rounded-lg bg-slate-900/80 px-3 py-2 border border-slate-800">
                <div>
                  <p className="font-semibold text-white">{wt.subject} — {wt.topic}</p>
                  {wt.linkedCourse && <p className="text-slate-400">Linked College Course: {wt.linkedCourse}</p>}
                </div>
                <span className="font-mono-num font-bold text-amber-300">{wt.mastery}%</span>
              </div>
            ))}
          </div>
        </AnimatedSection>
      )}

      {/* Roadmap & Mock Tests */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <AnimatedSection delay={0.04} className="control-surface rounded-xl p-4 space-y-3">
          <h2 className="font-display text-sm font-semibold text-white">Subject Roadmap & PYQs</h2>

          <form onSubmit={handleAddTopic} className="flex flex-wrap gap-2">
            <input
              type="text"
              value={topicSubject}
              onChange={(e) => setTopicSubject(e.target.value)}
              placeholder="Subject (e.g. Linear Algebra)"
              className="w-36 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-white"
            />
            <input
              type="text"
              value={topicTitle}
              onChange={(e) => setTopicTitle(e.target.value)}
              placeholder="Topic to track..."
              className="flex-1 min-w-[140px] rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-white"
            />
            <button
              type="submit"
              className="flex items-center gap-1 rounded-lg bg-cyan-500/20 border border-cyan-400/30 px-3 py-1.5 text-xs font-medium text-cyan-200"
            >
              <Plus className="h-3.5 w-3.5" />
              Add
            </button>
          </form>

          <div className="space-y-3">
            {gate.topics.length === 0 ? (
              <p className="rounded-lg border border-dashed border-slate-800 bg-slate-900/50 p-3 text-xs text-slate-400">
                No exam topics added yet. Add your own subjects above to track mastery and PYQs.
              </p>
            ) : (
              <AnimatePresence initial={false}>
                {gate.topics.map((t) => (
                  <AnimatedListItem key={t.id} className="rounded-lg bg-slate-900/75 p-3 border border-slate-800 space-y-2">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <div>
                        <p className="font-semibold text-white">{t.subject}</p>
                        <p className="text-slate-400">{t.topic}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="text-right">
                          <span className="font-mono-num text-cyan-300 font-semibold">{t.mastery}%</span>
                          <div className="mt-1">
                            <button
                              type="button"
                              onClick={() => incrementPyq(t.id)}
                              className="rounded border border-slate-700 bg-slate-800 px-2 py-0.5 text-[11px] font-mono-num text-slate-200 hover:border-cyan-400"
                            >
                              {t.pyqSolved} PYQs (+5)
                            </button>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => deleteTopic(t.id)}
                          aria-label={`Delete topic ${t.topic}`}
                          className="text-slate-500 hover:text-rose-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                    <input
                      type="range"
                      aria-label={`Mastery for ${t.subject}`}
                      min={0}
                      max={100}
                      value={t.mastery}
                      onChange={(e) => updateMastery(t.id, Number(e.target.value))}
                      className="w-full accent-cyan-400"
                    />
                  </AnimatedListItem>
                ))}
              </AnimatePresence>
            )}
          </div>
        </AnimatedSection>

        <AnimatedSection delay={0.08} className="control-surface rounded-xl p-4 space-y-3">
          <div className="flex items-center gap-2">
            <TrendingUp className="h-4 w-4 text-cyan-400" />
            <h2 className="font-display text-sm font-semibold text-white">Mock Test Analytics</h2>
          </div>

          <div className="space-y-2">
            {gate.mockTests.length === 0 ? (
              <p className="text-xs text-slate-400 py-2">No mock tests logged yet.</p>
            ) : (
              <AnimatePresence initial={false}>
                {gate.mockTests.map((m) => (
                  <AnimatedListItem key={m.id} className="space-y-1 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-slate-200 font-medium truncate">{m.name}</span>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="font-mono-num text-cyan-300">
                          {m.score}/{m.maxScore} ({m.accuracyPct}%)
                        </span>
                        <button
                          type="button"
                          onClick={() => deleteMock(m.id)}
                          aria-label={`Delete mock ${m.name}`}
                          className="text-slate-500 hover:text-rose-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                    <AnimatedProgressBar
                      pct={m.accuracyPct}
                      barClassName="bg-blue-500"
                      trackClassName="h-2 w-full rounded-full bg-slate-800 overflow-hidden"
                    />
                  </AnimatedListItem>
                ))}
              </AnimatePresence>
            )}
          </div>

          <form onSubmit={handleAddMock} className="grid grid-cols-1 sm:grid-cols-4 gap-2 pt-3 border-t border-slate-800">
            <input
              type="text"
              value={mockName}
              onChange={(e) => setMockName(e.target.value)}
              placeholder="Mock test title..."
              className="sm:col-span-2 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-white"
            />
            <input
              type="number"
              aria-label="Mock score"
              value={mockScore}
              onChange={(e) => setMockScore(e.target.value)}
              className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-white"
            />
            <div className="flex gap-1.5">
              <input
                type="number"
                aria-label="Mock max score"
                value={mockMax}
                onChange={(e) => setMockMax(e.target.value)}
                className="flex-1 min-w-0 rounded-lg border border-slate-700 bg-slate-900 px-2 py-1.5 text-xs text-white"
              />
              <button type="submit" className="rounded-lg bg-cyan-500 px-3 py-1.5 text-xs font-semibold text-slate-950">
                Log
              </button>
            </div>
          </form>
        </AnimatedSection>
      </div>

      {/* Formula Notebook */}
      <AnimatedSection delay={0.12} className="control-surface rounded-xl p-4 space-y-3">
        <div className="flex items-center gap-2">
          <BookMarked className="h-4 w-4 text-cyan-400" />
          <h2 className="font-display text-sm font-semibold text-white">Formula Notebook</h2>
        </div>

        <form onSubmit={handleAddFormula} className="grid grid-cols-1 sm:grid-cols-4 gap-2">
          <input
            type="text"
            value={formulaSubject}
            onChange={(e) => setFormulaSubject(e.target.value)}
            placeholder="Subject"
            className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-white"
          />
          <input
            type="text"
            value={formulaTitle}
            onChange={(e) => setFormulaTitle(e.target.value)}
            placeholder="Formula name"
            className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-white"
          />
          <input
            type="text"
            value={formulaExpr}
            onChange={(e) => setFormulaExpr(e.target.value)}
            placeholder="Expression (e.g. Var(X) = E[X²] - E[X]²)"
            className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-white font-mono-num"
          />
          <button type="submit" className="flex items-center justify-center gap-1 rounded-lg bg-cyan-500 px-3 py-1.5 text-xs font-semibold text-slate-950">
            <Plus className="h-3.5 w-3.5" />
            Save Formula
          </button>
        </form>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <AnimatePresence initial={false}>
            {gate.formulas.map((f) => (
              <AnimatedListItem key={f.id} className="rounded-lg bg-slate-900/80 p-3 border border-slate-800 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[11px] text-cyan-300">{f.subject} · {f.title}</p>
                  <button
                    type="button"
                    onClick={() => deleteFormula(f.id)}
                    aria-label={`Delete formula ${f.title}`}
                    className="text-slate-500 hover:text-rose-400"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
                <p className="font-mono-num text-sm font-semibold text-white">{f.expression}</p>
                <p className="text-xs text-slate-400">{f.note}</p>
              </AnimatedListItem>
            ))}
          </AnimatePresence>
        </div>
      </AnimatedSection>
    </div>
  );
};

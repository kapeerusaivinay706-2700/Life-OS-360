import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  BookOpen,
  CheckCircle2,
  Circle,
  FileText,
  Plus,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  AnimatedListItem,
  AnimatedSection,
  FeatureGuideBanner,
} from '../components/common/MotionPrimitives';
import { generateEducationQuiz, uploadWorkspaceFile } from '../services/api';
import type { AssignmentItem, LifeOSState } from '../types/lifeos';

interface EducationViewProps {
  state: LifeOSState;
  onUpdate: (updater: (prev: LifeOSState) => LifeOSState) => void;
}

export const EducationView: React.FC<EducationViewProps> = ({ state, onUpdate }) => {
  const { education } = state;
  const [selectedCourseId, setSelectedCourseId] = useState(
    education.courses[0]?.id || ''
  );

  const [courseCode, setCourseCode] = useState('');
  const [courseName, setCourseName] = useState('');
  const [unitDraftByCourse, setUnitDraftByCourse] = useState<Record<string, string>>({});

  const [assignmentTitle, setAssignmentTitle] = useState('');
  const [assignmentKind, setAssignmentKind] = useState<AssignmentItem['kind']>('Assignment');
  const [assignmentDue, setAssignmentDue] = useState(() => new Date().toISOString().slice(0, 10));

  const [noteTitle, setNoteTitle] = useState('');
  const [noteContent, setNoteContent] = useState('');
  const [showNoteComposer, setShowNoteComposer] = useState(false);

  const [quizAnswers, setQuizAnswers] = useState<Record<string, number>>({});
  const [quizTopicDraft, setQuizTopicDraft] = useState('');
  const [generatingQuiz, setGeneratingQuiz] = useState(false);
  const [quizError, setQuizError] = useState<string | null>(null);

  const handleAddCourse = (e: React.FormEvent) => {
    e.preventDefault();
    if (!courseName.trim()) return;
    const id = `course-${Date.now().toString(36)}`;
    onUpdate((prev) => ({
      ...prev,
      education: {
        ...prev.education,
        courses: [
          ...prev.education.courses,
          {
            id,
            code: courseCode.trim() || 'AIML-NEW',
            name: courseName.trim(),
            credits: 4,
            units: [
              { id: `u-${Date.now().toString(36)}`, title: 'Unit 1: Core Foundations', topics: [], completed: false },
            ],
          },
        ],
      },
    }));
    setSelectedCourseId(id);
    setCourseCode('');
    setCourseName('');
  };

  const deleteCourse = (courseId: string) => {
    onUpdate((prev) => ({
      ...prev,
      education: {
        ...prev.education,
        courses: prev.education.courses.filter((c) => c.id !== courseId),
      },
    }));
  };

  const handleAddUnit = (courseId: string) => {
    const title = (unitDraftByCourse[courseId] || '').trim();
    if (!title) return;
    onUpdate((prev) => ({
      ...prev,
      education: {
        ...prev.education,
        courses: prev.education.courses.map((c) =>
          c.id !== courseId
            ? c
            : {
                ...c,
                units: [
                  ...c.units,
                  { id: `u-${Date.now().toString(36)}`, title, topics: [], completed: false },
                ],
              }
        ),
      },
    }));
    setUnitDraftByCourse((prev) => ({ ...prev, [courseId]: '' }));
  };

  const toggleUnit = (courseId: string, unitId: string) => {
    onUpdate((prev) => ({
      ...prev,
      education: {
        ...prev.education,
        courses: prev.education.courses.map((c) =>
          c.id !== courseId
            ? c
            : {
                ...c,
                units: c.units.map((u) => (u.id === unitId ? { ...u, completed: !u.completed } : u)),
              }
        ),
      },
    }));
  };

  const handleUploadMaterial = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      const content = String(reader.result || '').slice(0, 24000);
      uploadWorkspaceFile(file.name, content).catch(() => {});

      const parsedNoteTitle = file.name.replace(/\.[^.]+$/, '');
      const lines = content
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter((l) => l.length > 2);
      const unitLines = lines
        .filter((l) => /^(unit|module|chapter|week|topic|#|\d+[.)])/i.test(l))
        .slice(0, 10)
        .map((l) => l.replace(/^#+\s*/, ''));

      const parsedUnits = (unitLines.length > 0 ? unitLines : lines.slice(0, 4)).map((title, idx) => ({
        id: `u-${Date.now().toString(36)}-${idx}`,
        title: title.slice(0, 100),
        topics: [],
        completed: false,
      }));

      const autoCourseId = `course-${Date.now().toString(36)}`;
      onUpdate((prev) => {
        const shouldCreateCourse = prev.education.courses.length === 0 || unitLines.length > 0;
        const targetCourseId = shouldCreateCourse
          ? autoCourseId
          : selectedCourseId || prev.education.courses[0]?.id || 'general';
        return {
          ...prev,
          education: {
            ...prev.education,
            courses: shouldCreateCourse
              ? [
                  ...prev.education.courses,
                  {
                    id: autoCourseId,
                    code: 'UPLOAD',
                    name: parsedNoteTitle,
                    credits: 4,
                    units:
                      parsedUnits.length > 0
                        ? parsedUnits
                        : [{ id: `u-${Date.now().toString(36)}`, title: 'Unit 1: Uploaded Content', topics: [], completed: false }],
                  },
                ]
              : prev.education.courses,
            notes: [
              {
                id: `note-${Date.now().toString(36)}`,
                courseId: targetCourseId,
                title: parsedNoteTitle,
                content: content || 'Uploaded syllabus / study material.',
                sourceName: file.name,
                updatedAt: new Date().toISOString().slice(0, 10),
              },
              ...prev.education.notes,
            ],
          },
        };
      });
      if (unitLines.length > 0 || education.courses.length === 0) {
        setSelectedCourseId(autoCourseId);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleSaveManualNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteTitle.trim() || !noteContent.trim()) return;
    onUpdate((prev) => ({
      ...prev,
      education: {
        ...prev.education,
        notes: [
          {
            id: `note-${Date.now().toString(36)}`,
            courseId: selectedCourseId || prev.education.courses[0]?.id || 'general',
            title: noteTitle.trim(),
            content: noteContent.trim(),
            sourceName: 'Manual Note',
            updatedAt: new Date().toISOString().slice(0, 10),
          },
          ...prev.education.notes,
        ],
      },
    }));
    setNoteTitle('');
    setNoteContent('');
    setShowNoteComposer(false);
  };

  const deleteNote = (noteId: string) => {
    onUpdate((prev) => ({
      ...prev,
      education: {
        ...prev.education,
        notes: prev.education.notes.filter((n) => n.id !== noteId),
      },
    }));
  };

  const handleAddAssignment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!assignmentTitle.trim()) return;
    onUpdate((prev) => ({
      ...prev,
      education: {
        ...prev.education,
        assignments: [
          {
            id: `asg-${Date.now().toString(36)}`,
            courseId: selectedCourseId || prev.education.courses[0]?.id || 'general',
            title: assignmentTitle.trim(),
            kind: assignmentKind,
            dueDate: assignmentDue,
            status: 'pending',
          },
          ...prev.education.assignments,
        ],
      },
    }));
    setAssignmentTitle('');
  };

  const cycleAssignmentStatus = (id: string) => {
    const order = ['pending', 'in_progress', 'submitted'] as const;
    onUpdate((prev) => ({
      ...prev,
      education: {
        ...prev.education,
        assignments: prev.education.assignments.map((a) => {
          if (a.id !== id) return a;
          const next = order[(order.indexOf(a.status) + 1) % order.length];
          return { ...a, status: next };
        }),
      },
    }));
  };

  const deleteAssignment = (id: string) => {
    onUpdate((prev) => ({
      ...prev,
      education: {
        ...prev.education,
        assignments: prev.education.assignments.filter((a) => a.id !== id),
      },
    }));
  };

  const handleGenerateQuiz = async () => {
    setQuizError(null);
    setGeneratingQuiz(true);
    try {
      const questions = await generateEducationQuiz({
        courseId: selectedCourseId || undefined,
        topicOrNotes: quizTopicDraft.trim() || undefined,
      });
      if (questions.length > 0) {
        onUpdate((prev) => ({
          ...prev,
          education: {
            ...prev.education,
            quizzes: [...questions, ...prev.education.quizzes].slice(0, 12),
          },
        }));
        setQuizTopicDraft('');
      }
    } catch (err) {
      setQuizError(err instanceof Error ? err.message : 'Unable to generate quiz questions.');
    } finally {
      setGeneratingQuiz(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-white">Education · {education.program}</h1>
          <p className="text-xs text-slate-400">
            {education.currentSemester} · Upload your actual college syllabus & notes (never auto-fabricated)
          </p>
        </div>

        <label className="flex cursor-pointer items-center gap-2 rounded-lg bg-cyan-500 px-3.5 py-2 text-xs font-semibold text-slate-950 hover:bg-cyan-400">
          <Upload className="h-3.5 w-3.5" />
          Upload Syllabus / Notes (.txt, .md)
          <input type="file" accept=".txt,.md,.csv,.json" onChange={handleUploadMaterial} className="sr-only" />
        </label>
      </div>

      <FeatureGuideBanner
        title="How to use Education & Study Workspace"
        summary="Organize semester courses, write or upload notes, track labs/exams, and generate concept quizzes"
        steps={[
          {
            title: 'Subjects & Units',
            detail: 'Add subjects manually or upload a syllabus file to parse units automatically. Add extra units inside any course card.',
          },
          {
            title: 'Assignments & Study Notes',
            detail: 'Track Assignments, Labs, or Exams (click status pill to cycle Pending -> In Progress -> Submitted), and write or upload study notes.',
          },
          {
            title: 'Quick Concept Check',
            detail: 'Enter a topic or select a course with notes and click "Generate Quiz with ARIA" to test your understanding.',
          },
        ]}
      />

      {/* Subjects & Units */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <AnimatedSection className="control-surface rounded-xl p-4 space-y-3">
          <h2 className="font-display text-sm font-semibold text-white">Semester Subjects & Units</h2>

          <form onSubmit={handleAddCourse} className="flex flex-wrap gap-2">
            <input
              type="text"
              value={courseCode}
              onChange={(e) => setCourseCode(e.target.value)}
              placeholder="Code (e.g. AIML-305)"
              className="w-32 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-white"
            />
            <input
              type="text"
              value={courseName}
              onChange={(e) => setCourseName(e.target.value)}
              placeholder="Subject name from your syllabus..."
              className="flex-1 min-w-[160px] rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-white"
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
            {education.courses.length === 0 ? (
              <p className="rounded-lg border border-dashed border-slate-800 bg-slate-900/50 p-3 text-xs text-slate-400">
                No courses added yet. Add a subject above or upload your syllabus file to auto-create units.
              </p>
            ) : (
              <AnimatePresence initial={false}>
                {education.courses.map((course) => (
                  <AnimatedListItem
                    key={course.id}
                    className={`rounded-lg border p-3 ${
                      selectedCourseId === course.id
                        ? 'border-cyan-400/40 bg-slate-900/90'
                        : 'border-slate-800 bg-slate-900/50'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2 mb-2">
                      <button
                        type="button"
                        onClick={() => setSelectedCourseId(course.id)}
                        className="text-left"
                      >
                        <p className="text-xs font-mono-num text-cyan-300">
                          {course.code} · {course.credits} Credits
                        </p>
                        <h3 className="text-sm font-semibold text-white">{course.name}</h3>
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteCourse(course.id)}
                        aria-label={`Delete course ${course.name}`}
                        className="text-slate-500 hover:text-rose-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <div className="space-y-1.5">
                      {course.units.map((u) => (
                        <button
                          key={u.id}
                          type="button"
                          onClick={() => toggleUnit(course.id, u.id)}
                          className="flex w-full items-center gap-2 text-left text-xs text-slate-300 hover:text-white"
                        >
                          {u.completed ? (
                            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                          ) : (
                            <Circle className="h-3.5 w-3.5 text-slate-500 shrink-0" />
                          )}
                          <span className={u.completed ? 'line-through text-slate-500' : ''}>{u.title}</span>
                        </button>
                      ))}
                    </div>

                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        handleAddUnit(course.id);
                      }}
                      className="mt-2.5 flex gap-1.5"
                    >
                      <input
                        type="text"
                        value={unitDraftByCourse[course.id] || ''}
                        onChange={(e) =>
                          setUnitDraftByCourse((prev) => ({ ...prev, [course.id]: e.target.value }))
                        }
                        placeholder="Add unit or topic..."
                        className="flex-1 rounded border border-slate-700/80 bg-slate-950/70 px-2 py-1 text-[11px] text-white"
                      />
                      <button
                        type="submit"
                        className="rounded border border-cyan-500/30 bg-cyan-500/15 px-2 py-1 text-[11px] text-cyan-200 hover:bg-cyan-500/25"
                      >
                        + Unit
                      </button>
                    </form>
                  </AnimatedListItem>
                ))}
              </AnimatePresence>
            )}
          </div>
        </AnimatedSection>

        {/* Assignments, Labs & Uploaded Study Notes */}
        <div className="space-y-4">
          <AnimatedSection delay={0.04} className="control-surface rounded-xl p-4 space-y-3">
            <h2 className="font-display text-sm font-semibold text-white">Assignments, Labs & Exams</h2>
            <form onSubmit={handleAddAssignment} className="flex flex-wrap gap-2">
              <input
                type="text"
                value={assignmentTitle}
                onChange={(e) => setAssignmentTitle(e.target.value)}
                placeholder="Lab or assignment title..."
                className="flex-1 min-w-[140px] rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-white"
              />
              <select
                aria-label="Assignment kind"
                value={assignmentKind}
                onChange={(e) => setAssignmentKind(e.target.value as AssignmentItem['kind'])}
                className="rounded-lg border border-slate-700 bg-slate-900 px-2 py-1.5 text-xs text-slate-200"
              >
                <option value="Assignment">Assignment</option>
                <option value="Lab">Lab</option>
                <option value="Exam">Exam</option>
              </select>
              <input
                type="date"
                aria-label="Assignment due date"
                value={assignmentDue}
                onChange={(e) => setAssignmentDue(e.target.value)}
                className="rounded-lg border border-slate-700 bg-slate-900 px-2 py-1.5 text-xs text-white"
              />
              <button type="submit" className="rounded-lg bg-cyan-500 px-3 py-1.5 text-xs font-semibold text-slate-950">
                Add
              </button>
            </form>

            <div className="space-y-2">
              {education.assignments.length === 0 ? (
                <p className="rounded-lg border border-dashed border-slate-800 bg-slate-900/50 p-3 text-xs text-slate-400">
                  No assignments or labs added yet.
                </p>
              ) : (
                <AnimatePresence initial={false}>
                  {education.assignments.map((a) => (
                    <AnimatedListItem
                      key={a.id}
                      className="flex items-center justify-between gap-2 rounded-lg bg-slate-900/75 px-3 py-2 border border-slate-800 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-medium text-slate-200 truncate">{a.title}</p>
                        <p className="text-slate-400">
                          {a.kind} · Due <span className="font-mono-num">{a.dueDate}</span>
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => cycleAssignmentStatus(a.id)}
                          className="rounded-md border border-slate-700 bg-slate-800 px-2.5 py-1 text-[11px] font-medium capitalize text-cyan-200 hover:border-cyan-400"
                        >
                          {a.status.replace('_', ' ')}
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteAssignment(a.id)}
                          aria-label={`Delete assignment ${a.title}`}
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

          <AnimatedSection delay={0.08} className="control-surface rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <FileText className="h-4 w-4 text-cyan-400" />
                <h2 className="font-display text-sm font-semibold text-white">Study Material & Notes</h2>
              </div>
              <button
                type="button"
                onClick={() => setShowNoteComposer((v) => !v)}
                className="flex items-center gap-1 rounded-md border border-cyan-500/30 bg-cyan-500/10 px-2.5 py-1 text-[11px] font-medium text-cyan-200 hover:bg-cyan-500/20"
              >
                <Plus className="h-3 w-3" />
                {showNoteComposer ? 'Close' : 'Write Note'}
              </button>
            </div>

            {showNoteComposer && (
              <form onSubmit={handleSaveManualNote} className="space-y-2 rounded-lg border border-slate-800 bg-slate-950/60 p-3">
                <input
                  type="text"
                  value={noteTitle}
                  onChange={(e) => setNoteTitle(e.target.value)}
                  placeholder="Note title..."
                  className="w-full rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-white"
                />
                <textarea
                  rows={3}
                  value={noteContent}
                  onChange={(e) => setNoteContent(e.target.value)}
                  placeholder="Write key concepts, formulas, or lecture summary..."
                  className="w-full rounded border border-slate-700 bg-slate-900 p-2 text-xs text-white"
                />
                <button
                  type="submit"
                  className="rounded bg-cyan-500 px-3 py-1 text-xs font-semibold text-slate-950 hover:bg-cyan-400"
                >
                  Save Note
                </button>
              </form>
            )}

            <div className="space-y-2 max-h-56 overflow-y-auto">
              {education.notes.length === 0 ? (
                <p className="rounded-lg border border-dashed border-slate-800 bg-slate-900/50 p-3 text-xs text-slate-400">
                  No study materials added yet. Upload a file or click &quot;Write Note&quot;.
                </p>
              ) : (
                <AnimatePresence initial={false}>
                  {education.notes.map((n) => (
                    <AnimatedListItem key={n.id} className="rounded-lg bg-slate-900/80 p-3 border border-slate-800 text-xs space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-white truncate">{n.title}</span>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="font-mono-num text-[11px] text-slate-400">{n.sourceName}</span>
                          <button
                            type="button"
                            onClick={() => deleteNote(n.id)}
                            aria-label={`Delete note ${n.title}`}
                            className="text-slate-500 hover:text-rose-400"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                      <p className="text-slate-300 whitespace-pre-wrap line-clamp-4">{n.content}</p>
                    </AnimatedListItem>
                  ))}
                </AnimatePresence>
              )}
            </div>
          </AnimatedSection>
        </div>
      </div>

      {/* Practice Quiz */}
      <AnimatedSection delay={0.12} className="control-surface rounded-xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <BookOpen className="h-4 w-4 text-cyan-400" />
            <h2 className="font-display text-sm font-semibold text-white">Quick Concept Check</h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={quizTopicDraft}
              onChange={(e) => setQuizTopicDraft(e.target.value)}
              placeholder="Optional topic (or uses notes/course)..."
              className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-white"
            />
            <motion.button
              type="button"
              disabled={generatingQuiz}
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.96 }}
              onClick={handleGenerateQuiz}
              className="flex items-center gap-1.5 rounded-lg bg-cyan-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-cyan-400 disabled:opacity-50"
            >
              <Sparkles className="h-3.5 w-3.5" />
              {generatingQuiz ? 'Generating...' : 'Generate Quiz with ARIA'}
            </motion.button>
          </div>
        </div>

        {quizError && <p className="text-xs text-amber-300">{quizError}</p>}

        {education.quizzes.length === 0 ? (
          <p className="rounded-lg border border-dashed border-slate-800 bg-slate-900/50 p-3 text-xs text-slate-400">
            No concept checks loaded yet. Add a course/note or enter a topic above and click &quot;Generate Quiz with ARIA&quot;.
          </p>
        ) : (
          <div className="space-y-4">
            {education.quizzes.map((q) => {
              const picked = quizAnswers[q.id];
              return (
                <div key={q.id} className="space-y-2 text-xs rounded-lg bg-slate-900/60 p-3 border border-slate-800">
                  <p className="text-sm font-medium text-slate-100">{q.question}</p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                    {q.options.map((opt, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setQuizAnswers((prev) => ({ ...prev, [q.id]: idx }))}
                        className={`rounded-lg border px-3 py-2 text-left transition-colors ${
                          picked === idx
                            ? idx === q.correctIndex
                              ? 'border-emerald-400 bg-emerald-500/20 text-emerald-100'
                              : 'border-rose-400 bg-rose-500/20 text-rose-100'
                            : 'border-slate-700 bg-slate-900 text-slate-200 hover:border-cyan-400/50'
                        }`}
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                  {picked !== undefined && (
                    <p className="text-xs text-cyan-300">{q.explanation}</p>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </AnimatedSection>
    </div>
  );
};

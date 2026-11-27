import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Briefcase,
  CheckCircle2,
  Circle,
  Code2,
  FolderGit2,
  Plus,
  Trash2,
} from 'lucide-react';
import {
  AnimatedListItem,
  AnimatedProgressBar,
  AnimatedSection,
  FeatureGuideBanner,
} from '../components/common/MotionPrimitives';
import type { LifeOSState, OpportunityItem, ProjectItem, SkillTrack } from '../types/lifeos';

interface CareerSkillsViewProps {
  initialTab: 'career' | 'skills' | 'projects';
  state: LifeOSState;
  onUpdate: (updater: (prev: LifeOSState) => LifeOSState) => void;
}

export const CareerSkillsView: React.FC<CareerSkillsViewProps> = ({
  initialTab,
  state,
  onUpdate,
}) => {
  const [tab, setTab] = useState<'career' | 'skills' | 'projects'>(initialTab);
  React.useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  const { career } = state;

  const [skillName, setSkillName] = useState('');
  const [skillGroup, setSkillGroup] = useState<SkillTrack['group']>('AI & ML');

  const [projTitle, setProjTitle] = useState('');
  const [projDomain, setProjDomain] = useState('Applied AI');
  const [projStack, setProjStack] = useState('Python, PyTorch');
  const [milestoneDraftByProj, setMilestoneDraftByProj] = useState<Record<string, string>>({});

  const [oppTitle, setOppTitle] = useState('');
  const [oppOrg, setOppOrg] = useState('');
  const [oppKind, setOppKind] = useState<OpportunityItem['kind']>('Internship');

  const [interviewTopicDraft, setInterviewTopicDraft] = useState('');

  const logSkillHours = (id: string, hrs: number) => {
    onUpdate((prev) => ({
      ...prev,
      career: {
        ...prev.career,
        skills: prev.career.skills.map((s) => {
          if (s.id !== id) return s;
          const loggedHours = s.loggedHours + hrs;
          const proficiency = Math.min(100, Math.round((loggedHours / Math.max(1, s.targetHours)) * 100));
          return { ...s, loggedHours, proficiency };
        }),
      },
    }));
  };

  const handleAddSkill = (e: React.FormEvent) => {
    e.preventDefault();
    if (!skillName.trim()) return;
    onUpdate((prev) => ({
      ...prev,
      career: {
        ...prev.career,
        skills: [
          ...prev.career.skills,
          {
            id: `sk-${Date.now().toString(36)}`,
            name: skillName.trim(),
            group: skillGroup,
            proficiency: 10,
            targetHours: 50,
            loggedHours: 5,
            nextMilestone: 'Complete foundational exercises',
          },
        ],
      },
    }));
    setSkillName('');
  };

  const deleteSkill = (id: string) => {
    onUpdate((prev) => ({
      ...prev,
      career: {
        ...prev.career,
        skills: prev.career.skills.filter((s) => s.id !== id),
      },
    }));
  };

  const handleAddProject = (e: React.FormEvent) => {
    e.preventDefault();
    if (!projTitle.trim()) return;
    const newProj: ProjectItem = {
      id: `proj-${Date.now().toString(36)}`,
      title: projTitle.trim(),
      domain: projDomain.trim() || 'AI Engineering',
      techStack: projStack
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      status: 'active',
      progress: 0,
      repoUrl: career.githubHandle ? `https://github.com/${career.githubHandle}` : '',
      milestones: [
        { id: `ms-${Date.now().toString(36)}-1`, title: 'Architecture & Dataset Spec', done: false },
        { id: `ms-${Date.now().toString(36)}-2`, title: 'Core Implementation & Tests', done: false },
      ],
    };
    onUpdate((prev) => ({
      ...prev,
      career: { ...prev.career, projects: [newProj, ...prev.career.projects] },
    }));
    setProjTitle('');
  };

  const deleteProject = (id: string) => {
    onUpdate((prev) => ({
      ...prev,
      career: {
        ...prev.career,
        projects: prev.career.projects.filter((p) => p.id !== id),
      },
    }));
  };

  const handleAddMilestone = (projectId: string) => {
    const title = (milestoneDraftByProj[projectId] || '').trim();
    if (!title) return;
    onUpdate((prev) => ({
      ...prev,
      career: {
        ...prev.career,
        projects: prev.career.projects.map((p) => {
          if (p.id !== projectId) return p;
          const milestones = [...p.milestones, { id: `ms-${Date.now().toString(36)}`, title, done: false }];
          const doneCount = milestones.filter((m) => m.done).length;
          const progress = Math.round((doneCount / milestones.length) * 100);
          return { ...p, milestones, progress, status: progress === 100 ? 'completed' : 'active' };
        }),
      },
    }));
    setMilestoneDraftByProj((prev) => ({ ...prev, [projectId]: '' }));
  };

  const toggleProjectMilestone = (projectId: string, milestoneId: string) => {
    onUpdate((prev) => ({
      ...prev,
      career: {
        ...prev.career,
        projects: prev.career.projects.map((p) => {
          if (p.id !== projectId) return p;
          const milestones = p.milestones.map((m) =>
            m.id === milestoneId ? { ...m, done: !m.done } : m
          );
          const doneCount = milestones.filter((m) => m.done).length;
          const progress = milestones.length > 0 ? Math.round((doneCount / milestones.length) * 100) : p.progress;
          return {
            ...p,
            milestones,
            progress,
            status: progress === 100 ? 'completed' : 'active',
          };
        }),
      },
    }));
  };

  const handleAddInterviewTopic = (e: React.FormEvent) => {
    e.preventDefault();
    if (!interviewTopicDraft.trim()) return;
    onUpdate((prev) => ({
      ...prev,
      career: {
        ...prev.career,
        interviewTopics: [
          ...prev.career.interviewTopics,
          { id: `iv-${Date.now().toString(36)}`, topic: interviewTopicDraft.trim(), confidence: 40 },
        ],
      },
    }));
    setInterviewTopicDraft('');
  };

  const updateInterviewConfidence = (id: string, confidence: number) => {
    onUpdate((prev) => ({
      ...prev,
      career: {
        ...prev.career,
        interviewTopics: prev.career.interviewTopics.map((iv) =>
          iv.id === id ? { ...iv, confidence } : iv
        ),
      },
    }));
  };

  const deleteInterviewTopic = (id: string) => {
    onUpdate((prev) => ({
      ...prev,
      career: {
        ...prev.career,
        interviewTopics: prev.career.interviewTopics.filter((iv) => iv.id !== id),
      },
    }));
  };

  const handleAddOpportunity = (e: React.FormEvent) => {
    e.preventDefault();
    if (!oppTitle.trim()) return;
    onUpdate((prev) => ({
      ...prev,
      career: {
        ...prev.career,
        opportunities: [
          {
            id: `opp-${Date.now().toString(36)}`,
            title: oppTitle.trim(),
            org: oppOrg.trim() || 'Tech Org',
            kind: oppKind,
            deadline: '2026-12-20',
            status: 'Researching',
          },
          ...prev.career.opportunities,
        ],
      },
    }));
    setOppTitle('');
    setOppOrg('');
  };

  const cycleOppStatus = (id: string) => {
    const order: OpportunityItem['status'][] = ['Researching', 'Applied', 'Shortlisted', 'Submitted'];
    onUpdate((prev) => ({
      ...prev,
      career: {
        ...prev.career,
        opportunities: prev.career.opportunities.map((o) =>
          o.id === id ? { ...o, status: order[(order.indexOf(o.status) + 1) % order.length] } : o
        ),
      },
    }));
  };

  const deleteOpportunity = (id: string) => {
    onUpdate((prev) => ({
      ...prev,
      career: {
        ...prev.career,
        opportunities: prev.career.opportunities.filter((o) => o.id !== id),
      },
    }));
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-white">AI Career, Skills & Projects</h1>
          <p className="text-xs text-slate-400">
            Python, C, C++, Java, DSA, AI/ML/DL roadmaps, GitHub portfolio, internships, hackathons & projects
          </p>
        </div>

        <div className="flex items-center gap-1 rounded-lg bg-slate-900 p-1 border border-slate-800">
          {([
            { id: 'career', label: 'AI Career' },
            { id: 'skills', label: 'Skills' },
            { id: 'projects', label: 'Projects' },
          ] as const).map((t) => {
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`relative rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  active ? 'text-slate-950' : 'text-slate-300 hover:text-white'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="career-tab-active"
                    transition={{ type: 'spring', stiffness: 440, damping: 32 }}
                    className="absolute inset-0 rounded-md bg-cyan-500"
                  />
                )}
                <span className="relative z-10">{t.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      <FeatureGuideBanner
        title="How to track AI Career, Skills & Projects"
        summary="Manage your developer identity, interview readiness, practice hours, and project milestones"
        steps={[
          {
            title: 'AI Career & Interview Prep',
            detail: 'Save your resume headline, GitHub, and portfolio link, add interview topics with confidence sliders, and track internship applications.',
          },
          {
            title: 'Skills Practice Tracker',
            detail: 'Create language or AI/ML skill tracks and tap "+2h Practice" to automatically compute proficiency toward your target hours.',
          },
          {
            title: 'Project Milestones',
            detail: 'Create engineering builds, add custom milestones, and check them off to update project completion percentage automatically.',
          },
        ]}
      />

      {tab === 'skills' && (
        <AnimatedSection className="control-surface rounded-xl p-4 space-y-4">
          <div className="flex items-center gap-2">
            <Code2 className="h-4 w-4 text-cyan-400" />
            <h2 className="font-display text-sm font-semibold text-white">Technical Learning Paths</h2>
          </div>

          <form onSubmit={handleAddSkill} className="flex flex-wrap gap-2">
            <input
              type="text"
              value={skillName}
              onChange={(e) => setSkillName(e.target.value)}
              placeholder="Add language or AI skill track..."
              className="flex-1 min-w-[180px] rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-white"
            />
            <select
              aria-label="Skill group"
              value={skillGroup}
              onChange={(e) => setSkillGroup(e.target.value as SkillTrack['group'])}
              className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-200"
            >
              <option value="Languages">Languages</option>
              <option value="CS Core">CS Core</option>
              <option value="AI & ML">AI & ML</option>
              <option value="Tooling">Tooling</option>
            </select>
            <button type="submit" className="rounded-lg bg-cyan-500 px-3 py-1.5 text-xs font-semibold text-slate-950">
              Add Track
            </button>
          </form>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {career.skills.length === 0 ? (
              <p className="md:col-span-2 rounded-lg border border-dashed border-slate-800 bg-slate-900/50 p-3 text-xs text-slate-400">
                No skill tracks added yet. Add a language or technical track above.
              </p>
            ) : (
              <AnimatePresence initial={false}>
                {career.skills.map((s) => (
                  <AnimatedListItem key={s.id} className="rounded-lg bg-slate-900/75 p-3.5 border border-slate-800 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-[11px] text-cyan-300">{s.group}</p>
                        <h3 className="text-sm font-semibold text-white">{s.name}</h3>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => logSkillHours(s.id, 2)}
                          className="rounded-md bg-cyan-500/20 border border-cyan-400/30 px-2.5 py-1 text-[11px] font-medium text-cyan-200 hover:bg-cyan-500/30"
                        >
                          +2h Practice
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteSkill(s.id)}
                          aria-label={`Delete skill ${s.name}`}
                          className="p-1 text-slate-500 hover:text-rose-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                    <AnimatedProgressBar
                      pct={s.proficiency}
                      barClassName="bg-cyan-400"
                      trackClassName="h-2 w-full rounded-full bg-slate-800 overflow-hidden"
                    />
                    <div className="flex items-center justify-between text-[11px] text-slate-400">
                      <span>Next: {s.nextMilestone}</span>
                      <span className="font-mono-num text-slate-200">
                        {s.loggedHours}/{s.targetHours}h ({s.proficiency}%)
                      </span>
                    </div>
                  </AnimatedListItem>
                ))}
              </AnimatePresence>
            )}
          </div>
        </AnimatedSection>
      )}

      {tab === 'projects' && (
        <AnimatedSection className="control-surface rounded-xl p-4 space-y-4">
          <div className="flex items-center gap-2">
            <FolderGit2 className="h-4 w-4 text-cyan-400" />
            <h2 className="font-display text-sm font-semibold text-white">Engineering Projects & Milestones</h2>
          </div>

          <form onSubmit={handleAddProject} className="grid grid-cols-1 sm:grid-cols-4 gap-2">
            <input
              type="text"
              value={projTitle}
              onChange={(e) => setProjTitle(e.target.value)}
              placeholder="Project title..."
              className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-white"
            />
            <input
              type="text"
              value={projDomain}
              onChange={(e) => setProjDomain(e.target.value)}
              placeholder="Domain (e.g. Computer Vision)"
              className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-white"
            />
            <input
              type="text"
              value={projStack}
              onChange={(e) => setProjStack(e.target.value)}
              placeholder="Tech stack (comma separated)"
              className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-white"
            />
            <button type="submit" className="flex items-center justify-center gap-1 rounded-lg bg-cyan-500 px-3 py-1.5 text-xs font-semibold text-slate-950">
              <Plus className="h-3.5 w-3.5" />
              Create Project
            </button>
          </form>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {career.projects.length === 0 ? (
              <p className="lg:col-span-2 rounded-lg border border-dashed border-slate-800 bg-slate-900/50 p-3 text-xs text-slate-400">
                No engineering projects added yet. Create your first project above.
              </p>
            ) : (
              <AnimatePresence initial={false}>
                {career.projects.map((p) => (
                  <AnimatedListItem key={p.id} className="rounded-lg bg-slate-900/80 p-4 border border-slate-800 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-xs text-cyan-300">
                          {p.domain} · {p.techStack.join(' · ')}
                        </p>
                        <h3 className="text-base font-semibold text-white mt-0.5">{p.title}</h3>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="font-mono-num text-xs font-semibold text-cyan-300">{p.progress}%</span>
                        <button
                          type="button"
                          onClick={() => deleteProject(p.id)}
                          aria-label={`Delete project ${p.title}`}
                          className="text-slate-500 hover:text-rose-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                    <AnimatedProgressBar
                      pct={p.progress}
                      trackClassName="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden"
                    />
                    <div className="space-y-1.5">
                      {p.milestones.map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => toggleProjectMilestone(p.id, m.id)}
                          className="flex w-full items-center gap-2 text-left text-xs text-slate-300 hover:text-white"
                        >
                          {m.done ? (
                            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                          ) : (
                            <Circle className="h-3.5 w-3.5 text-slate-500 shrink-0" />
                          )}
                          <span className={m.done ? 'line-through text-slate-500' : ''}>{m.title}</span>
                        </button>
                      ))}
                    </div>
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        handleAddMilestone(p.id);
                      }}
                      className="flex gap-1.5"
                    >
                      <input
                        type="text"
                        value={milestoneDraftByProj[p.id] || ''}
                        onChange={(e) =>
                          setMilestoneDraftByProj((prev) => ({ ...prev, [p.id]: e.target.value }))
                        }
                        placeholder="Add milestone..."
                        className="flex-1 rounded border border-slate-700 bg-slate-950/70 px-2 py-1 text-[11px] text-white"
                      />
                      <button
                        type="submit"
                        className="rounded border border-cyan-500/30 bg-cyan-500/15 px-2 py-1 text-[11px] text-cyan-200"
                      >
                        + Milestone
                      </button>
                    </form>
                  </AnimatedListItem>
                ))}
              </AnimatePresence>
            )}
          </div>
        </AnimatedSection>
      )}

      {tab === 'career' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <AnimatedSection className="control-surface rounded-xl p-4 space-y-3">
            <div className="flex items-center gap-2">
              <Briefcase className="h-4 w-4 text-cyan-400" />
              <h2 className="font-display text-sm font-semibold text-white">Resume & Portfolio Identity</h2>
            </div>

            <div className="space-y-2 text-xs">
              <label className="block text-slate-400">
                Resume Headline
                <input
                  type="text"
                  value={career.resumeHeadline}
                  onChange={(e) =>
                    onUpdate((prev) => ({
                      ...prev,
                      career: { ...prev.career, resumeHeadline: e.target.value },
                    }))
                  }
                  placeholder="e.g. B.Tech AI/ML Student · PyTorch & Full-Stack Builder"
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white"
                />
              </label>

              <label className="block text-slate-400">
                GitHub Handle
                <input
                  type="text"
                  value={career.githubHandle}
                  onChange={(e) =>
                    onUpdate((prev) => ({
                      ...prev,
                      career: { ...prev.career, githubHandle: e.target.value },
                    }))
                  }
                  placeholder="your-github-username"
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white"
                />
              </label>

              <label className="block text-slate-400">
                Portfolio Link
                <input
                  type="url"
                  value={career.portfolioUrl}
                  onChange={(e) =>
                    onUpdate((prev) => ({
                      ...prev,
                      career: { ...prev.career, portfolioUrl: e.target.value },
                    }))
                  }
                  placeholder="https://your-portfolio.dev"
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-cyan-200 font-mono-num"
                />
              </label>
            </div>

            <div className="pt-3 border-t border-slate-800 space-y-2.5">
              <h3 className="text-xs font-semibold text-white">Interview Prep Confidence</h3>
              <form onSubmit={handleAddInterviewTopic} className="flex gap-2">
                <input
                  type="text"
                  value={interviewTopicDraft}
                  onChange={(e) => setInterviewTopicDraft(e.target.value)}
                  placeholder="Add topic (e.g. Graphs & DP, Transformers)..."
                  className="flex-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-white"
                />
                <button
                  type="submit"
                  className="rounded-lg bg-cyan-500/20 border border-cyan-400/30 px-3 py-1.5 text-xs font-medium text-cyan-200"
                >
                  Add
                </button>
              </form>
              {career.interviewTopics.length === 0 ? (
                <p className="text-xs text-slate-400">No interview topics added yet.</p>
              ) : (
                <div className="space-y-2">
                  {career.interviewTopics.map((iv) => (
                    <div key={iv.id} className="rounded-lg bg-slate-900/60 p-2 border border-slate-800 space-y-1 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-slate-200 font-medium">{iv.topic}</span>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="font-mono-num text-cyan-300">{iv.confidence}%</span>
                          <button
                            type="button"
                            onClick={() => deleteInterviewTopic(iv.id)}
                            aria-label={`Delete interview topic ${iv.topic}`}
                            className="text-slate-500 hover:text-rose-400"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      </div>
                      <input
                        type="range"
                        aria-label={`Confidence for ${iv.topic}`}
                        min={0}
                        max={100}
                        value={iv.confidence}
                        onChange={(e) => updateInterviewConfidence(iv.id, Number(e.target.value))}
                        className="w-full accent-cyan-400"
                      />
                    </div>
                  ))}
                </div>
              )}
            </div>
          </AnimatedSection>

          <AnimatedSection delay={0.05} className="control-surface rounded-xl p-4 space-y-3">
            <h2 className="font-display text-sm font-semibold text-white">Internships & Hackathons Tracker</h2>
            <form onSubmit={handleAddOpportunity} className="grid grid-cols-1 sm:grid-cols-4 gap-2">
              <input
                type="text"
                value={oppTitle}
                onChange={(e) => setOppTitle(e.target.value)}
                placeholder="Role or Hackathon..."
                className="sm:col-span-2 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-white"
              />
              <input
                type="text"
                value={oppOrg}
                onChange={(e) => setOppOrg(e.target.value)}
                placeholder="Org"
                className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-white"
              />
              <div className="flex gap-1.5">
                <select
                  aria-label="Opportunity kind"
                  value={oppKind}
                  onChange={(e) => setOppKind(e.target.value as OpportunityItem['kind'])}
                  className="flex-1 min-w-0 rounded-lg border border-slate-700 bg-slate-900 px-2 py-1.5 text-xs text-slate-200"
                >
                  <option value="Internship">Internship</option>
                  <option value="Hackathon">Hackathon</option>
                </select>
                <button type="submit" className="rounded-lg bg-cyan-500 px-2.5 py-1.5 text-xs font-semibold text-slate-950">
                  Add
                </button>
              </div>
            </form>

            <div className="space-y-2">
              {career.opportunities.length === 0 ? (
                <p className="text-xs text-slate-400 py-2">No internships or hackathons tracked yet.</p>
              ) : (
                <AnimatePresence initial={false}>
                  {career.opportunities.map((o) => (
                    <AnimatedListItem key={o.id} className="flex items-center justify-between gap-2 rounded-lg bg-slate-900/75 px-3 py-2 border border-slate-800 text-xs">
                      <div className="min-w-0">
                        <p className="font-medium text-white truncate">{o.title}</p>
                        <p className="text-slate-400">
                          {o.org} · {o.kind} · Due <span className="font-mono-num">{o.deadline}</span>
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => cycleOppStatus(o.id)}
                          className="rounded-md border border-slate-700 bg-slate-800 px-2.5 py-1 text-[11px] font-medium text-cyan-200 hover:border-cyan-400"
                        >
                          {o.status}
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteOpportunity(o.id)}
                          aria-label={`Delete opportunity ${o.title}`}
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
      )}
    </div>
  );
};

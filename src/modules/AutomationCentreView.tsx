import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  CheckCircle2,
  Cpu,
  Eye,
  FileText,
  Folder,
  Play,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  X,
  XCircle,
  Zap,
} from 'lucide-react';
import {
  AnimatedListItem,
  AnimatedSection,
  FeatureGuideBanner,
} from '../components/common/MotionPrimitives';
import {
  createAutomationPlan,
  executeAutomationPlan,
  fetchSandboxFileContent,
  fetchSandboxFiles,
} from '../services/api';
import type {
  AutomationPlan,
  AutomationPlanStatus,
  LifeOSState,
  SandboxFileItem,
} from '../types/lifeos';

interface AutomationCentreViewProps {
  state: LifeOSState;
  onPlanStateSync: (nextState: LifeOSState) => void;
  onAddLocalPlan: (plan: AutomationPlan) => void;
  onCancelPlan: (planId: string) => void;
  onDeletePlan?: (planId: string) => void;
}

const STATUS_LABELS: Record<AutomationPlanStatus, { label: string; tone: string }> = {
  planned: { label: 'Planned', tone: 'text-sky-300' },
  awaiting_approval: { label: 'Awaiting Approval', tone: 'text-amber-300' },
  running: { label: 'Running', tone: 'text-cyan-300' },
  completed_verified: { label: 'Completed & Verified', tone: 'text-emerald-300' },
  failed: { label: 'Failed', tone: 'text-rose-300' },
  cancelled: { label: 'Cancelled', tone: 'text-slate-400' },
};

export const AutomationCentreView: React.FC<AutomationCentreViewProps> = ({
  state,
  onPlanStateSync,
  onAddLocalPlan,
  onCancelPlan,
  onDeletePlan,
}) => {
  const [commandInput, setCommandInput] = useState('');
  const [files, setFiles] = useState<SandboxFileItem[]>([]);
  const [busyPlanId, setBusyPlanId] = useState<string | null>(null);
  const [quickBusyIdx, setQuickBusyIdx] = useState<number | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [previewFile, setPreviewFile] = useState<{
    relativePath: string;
    size: number;
    content: string;
  } | null>(null);

  const loadFiles = async () => {
    try {
      const list = await fetchSandboxFiles();
      setFiles(list);
    } catch {
      // ignore initial error
    }
  };

  useEffect(() => {
    loadFiles();
  }, []);

  const handlePlanCommand = async (e: React.FormEvent) => {
    e.preventDefault();
    const cmd = commandInput.trim();
    if (!cmd) return;
    setErrorMsg(null);
    try {
      const plan = await createAutomationPlan(cmd);
      onAddLocalPlan(plan);
      setCommandInput('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to parse command.');
    }
  };

  const handleQuickRunNow = async (cmd: string, idx: number) => {
    setErrorMsg(null);
    setQuickBusyIdx(idx);
    try {
      const plan = await createAutomationPlan(cmd);
      const result = await executeAutomationPlan(plan, true);
      setFiles(result.files);
      onPlanStateSync(result.state);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Quick execution failed.');
    } finally {
      setQuickBusyIdx(null);
    }
  };

  const handleExecute = async (plan: AutomationPlan, approved: boolean) => {
    setBusyPlanId(plan.id);
    setErrorMsg(null);
    try {
      const result = await executeAutomationPlan(plan, approved);
      setFiles(result.files);
      onPlanStateSync(result.state);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Execution failed.');
    } finally {
      setBusyPlanId(null);
    }
  };

  const handleInspectFile = async (relativePath: string) => {
    setErrorMsg(null);
    try {
      const data = await fetchSandboxFileContent(relativePath);
      setPreviewFile(data);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to read file content.');
    }
  };

  const quickActions = [
    {
      label: 'Create AI Project Folder & README',
      command: 'ARIA, create a folder for my AI project and organize my notes',
    },
    {
      label: 'Add GATE Revision Task',
      command: 'Add a task to revise GATE Linear Algebra eigenvalues',
    },
    {
      label: 'Set 18:00 Study Reminder',
      command: 'Add a reminder at 18:00 for deep study focus session',
    },
    {
      label: 'List Sandbox Files',
      command: 'List files inside workspace sandbox',
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-white">Safe Automation Centre</h1>
          <p className="text-xs text-slate-400">
            Allowlisted operations only · Confined to <span className="font-mono-num text-cyan-300">workspace_sandbox/</span> · Disk verification after every step
          </p>
        </div>
        <motion.button
          type="button"
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.96 }}
          onClick={loadFiles}
          className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-cyan-400"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Refresh Sandbox
        </motion.button>
      </div>

      <FeatureGuideBanner
        title="How to execute safe automations easily"
        summary="1-click quick templates, custom commands, step verification, and file preview"
        steps={[
          {
            title: '1-Click Quick Templates',
            detail: 'Click any Quick Action pill below to immediately plan, execute, and verify common workspace tasks with zero typing.',
          },
          {
            title: 'Natural-Language Commands',
            detail: 'Type commands like "create a folder my-notes", "add a task Finish Lab 3", or "add a reminder at 19:00 Review flashcards", then click Approve & Execute.',
          },
          {
            title: 'Inspect Verified Files',
            detail: 'Click any created file under Verified Sandbox Files on the right to preview its real contents saved on disk.',
          },
        ]}
      />

      {/* Command Parser + 1-Click Quick Templates */}
      <AnimatedSection className="control-surface rounded-xl p-4 space-y-3">
        <div className="flex items-center gap-2">
          <Cpu className="h-4 w-4 text-cyan-400" />
          <h2 className="font-display text-sm font-semibold text-white">Natural-Language Task Planner & 1-Click Actions</h2>
        </div>

        <form onSubmit={handlePlanCommand} className="flex flex-wrap gap-2">
          <input
            type="text"
            aria-label="Automation command"
            value={commandInput}
            onChange={(e) => setCommandInput(e.target.value)}
            placeholder='e.g. "ARIA, create a folder for my AI project and organize my notes"'
            className="flex-1 min-w-[240px] rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-2 text-sm text-white focus:border-cyan-400 focus:outline-none"
          />
          <motion.button
            type="submit"
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.96 }}
            className="rounded-lg bg-cyan-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-cyan-400"
          >
            Generate Execution Plan
          </motion.button>
        </form>

        <div className="space-y-1.5">
          <p className="text-[11px] font-medium text-slate-400">1-Click Instant Actions (Plan + Execute + Verify):</p>
          <div className="flex flex-wrap gap-2">
            {quickActions.map((qa, idx) => (
              <motion.button
                key={qa.label}
                type="button"
                disabled={quickBusyIdx !== null}
                whileHover={{ y: -1 }}
                whileTap={{ scale: 0.96 }}
                onClick={() => handleQuickRunNow(qa.command, idx)}
                className="flex items-center gap-1.5 rounded-lg bg-slate-900 border border-cyan-500/25 px-2.5 py-1.5 text-[11px] font-medium text-cyan-200 hover:border-cyan-400 hover:bg-cyan-500/15 disabled:opacity-50"
              >
                <Zap className="h-3 w-3 text-cyan-400" />
                <span>{quickBusyIdx === idx ? 'Executing...' : qa.label}</span>
              </motion.button>
            ))}
          </div>
        </div>

        {errorMsg && (
          <p className="rounded-lg bg-rose-950/70 border border-rose-500/40 px-3 py-2 text-xs text-rose-200">
            {errorMsg}
          </p>
        )}
      </AnimatedSection>

      {/* Plans Queue + Sandboxed File Explorer */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <section className="lg:col-span-7 control-surface rounded-xl p-4 space-y-3">
          <h2 className="font-display text-sm font-semibold text-white">
            Structured Plans & Permission Queue ({state.automationPlans.length})
          </h2>

          {state.automationPlans.length === 0 ? (
            <p className="text-xs text-slate-400 py-6 text-center">
              No automation plans queued yet. Click a 1-Click Instant Action or enter a command above.
            </p>
          ) : (
            <div className="space-y-3">
              <AnimatePresence initial={false}>
                {state.automationPlans.map((plan) => {
                  const statusInfo = STATUS_LABELS[plan.status];
                  const isBusy = busyPlanId === plan.id;
                  const needsApproval = plan.status === 'awaiting_approval';
                  const canRun = plan.status === 'planned' || needsApproval;
                  const canRetry = plan.status === 'failed' || plan.status === 'cancelled';

                  return (
                    <AnimatedListItem
                      key={plan.id}
                      className="rounded-lg bg-slate-900/85 p-3.5 border border-slate-800 space-y-3"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <p className="text-xs text-cyan-300">{plan.intent}</p>
                          <h3 className="text-sm font-semibold text-white">&quot;{plan.command}&quot;</h3>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className={`text-xs font-semibold ${statusInfo.tone}`}>
                            {statusInfo.label}
                          </span>
                          {onDeletePlan && (
                            <button
                              type="button"
                              onClick={() => onDeletePlan(plan.id)}
                              aria-label={`Remove plan ${plan.intent}`}
                              className="text-slate-500 hover:text-rose-400"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="space-y-2">
                        {plan.steps.map((step, i) => (
                          <div
                            key={step.id}
                            className="rounded-md bg-slate-950/70 px-3 py-2 border border-slate-800/90 text-xs space-y-1"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-medium text-slate-200">
                                {i + 1}. {step.label}
                              </span>
                              <span className="font-mono-num text-[11px] text-slate-400">
                                {step.action} · {step.riskLevel} risk
                              </span>
                            </div>
                            {step.verificationDetail && (
                              <p className="flex items-center gap-1.5 text-emerald-300">
                                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                                {step.verificationDetail}
                              </p>
                            )}
                            {step.error && (
                              <p className="flex items-center gap-1.5 text-rose-300">
                                <XCircle className="h-3.5 w-3.5 shrink-0" />
                                {step.error}
                              </p>
                            )}
                          </div>
                        ))}
                      </div>

                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        {needsApproval && (
                          <motion.button
                            type="button"
                            disabled={isBusy}
                            whileHover={{ scale: 1.02 }}
                            whileTap={{ scale: 0.96 }}
                            onClick={() => handleExecute(plan, true)}
                            className="flex items-center gap-1.5 rounded-lg bg-cyan-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-cyan-400 disabled:opacity-50"
                          >
                            <ShieldCheck className="h-3.5 w-3.5" />
                            {isBusy ? 'Running...' : 'Approve & Execute'}
                          </motion.button>
                        )}
                        {plan.status === 'planned' && (
                          <motion.button
                            type="button"
                            disabled={isBusy}
                            whileHover={{ scale: 1.02 }}
                            whileTap={{ scale: 0.96 }}
                            onClick={() => handleExecute(plan, true)}
                            className="flex items-center gap-1.5 rounded-lg bg-cyan-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-cyan-400 disabled:opacity-50"
                          >
                            <Play className="h-3.5 w-3.5" />
                            Execute & Verify
                          </motion.button>
                        )}
                        {canRun && (
                          <button
                            type="button"
                            onClick={() => onCancelPlan(plan.id)}
                            className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs text-slate-300 hover:text-white"
                          >
                            Cancel
                          </button>
                        )}
                        {canRetry && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleExecute(plan, true)}
                            className="flex items-center gap-1.5 rounded-lg border border-cyan-500/40 bg-cyan-500/15 px-3 py-1.5 text-xs font-medium text-cyan-200 hover:bg-cyan-500/25"
                          >
                            <RotateCcw className="h-3.5 w-3.5" />
                            Retry Plan
                          </button>
                        )}
                        {needsApproval && (
                          <span className="flex items-center gap-1 text-[11px] text-amber-300">
                            <ShieldAlert className="h-3.5 w-3.5" />
                            Explicit user approval required before filesystem mutation
                          </span>
                        )}
                      </div>
                    </AnimatedListItem>
                  );
                })}
              </AnimatePresence>
            </div>
          )}
        </section>

        {/* Right: Sandboxed Files + File Preview + Verification Logs */}
        <div className="lg:col-span-5 space-y-4">
          <section className="control-surface rounded-xl p-4 space-y-3">
            <h2 className="font-display text-sm font-semibold text-white">
              Verified Sandbox Files (<span className="font-mono-num">workspace_sandbox/</span>)
            </h2>
            {files.length === 0 ? (
              <p className="text-xs text-slate-400">Sandbox directory is currently empty.</p>
            ) : (
              <div className="space-y-1.5 max-h-60 overflow-y-auto text-xs">
                {files.map((f) => (
                  <div
                    key={f.relativePath}
                    className="flex items-center justify-between gap-2 rounded-md bg-slate-900/75 px-2.5 py-1.5 border border-slate-800"
                  >
                    <span className="flex items-center gap-2 truncate text-slate-200">
                      {f.type === 'folder' ? (
                        <Folder className="h-3.5 w-3.5 text-cyan-400 shrink-0" />
                      ) : (
                        <FileText className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                      )}
                      <span className="font-mono-num truncate">{f.relativePath}</span>
                    </span>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-mono-num text-[11px] text-slate-400">
                        {f.type === 'folder' ? 'DIR' : `${f.size} B`}
                      </span>
                      {f.type === 'file' && (
                        <button
                          type="button"
                          onClick={() => handleInspectFile(f.relativePath)}
                          aria-label={`Inspect ${f.relativePath}`}
                          className="rounded border border-slate-700 bg-slate-800 px-1.5 py-0.5 text-[10px] text-cyan-300 hover:border-cyan-400 flex items-center gap-1"
                        >
                          <Eye className="h-3 w-3" />
                          View
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}

            <AnimatePresence>
              {previewFile && (
                <motion.div
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  className="rounded-lg border border-cyan-500/35 bg-slate-950/90 p-3 space-y-2"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-mono-num font-semibold text-cyan-300 truncate">
                      {previewFile.relativePath} ({previewFile.size} B)
                    </span>
                    <button
                      type="button"
                      onClick={() => setPreviewFile(null)}
                      aria-label="Close file preview"
                      className="text-slate-400 hover:text-white"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <pre className="max-h-40 overflow-auto whitespace-pre-wrap rounded bg-slate-900/90 p-2 font-mono-num text-[11px] text-slate-200">
                    {previewFile.content || '(Empty file)'}
                  </pre>
                </motion.div>
              )}
            </AnimatePresence>
          </section>

          <section className="control-surface rounded-xl p-4 space-y-3">
            <h2 className="font-display text-sm font-semibold text-white">
              Execution & Verification Logs ({state.executionLogs.length})
            </h2>
            <div className="space-y-2 max-h-64 overflow-y-auto text-xs">
              {state.executionLogs.length === 0 ? (
                <p className="text-slate-400">No executions recorded yet.</p>
              ) : (
                state.executionLogs.map((log) => (
                  <div key={log.id} className="rounded-lg bg-slate-900/80 p-2.5 border border-slate-800 space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-mono-num text-cyan-300">{log.action}</span>
                      <span className={log.verified ? 'text-emerald-300' : 'text-rose-300'}>
                        {log.verified ? 'Verified' : 'Failed'}
                      </span>
                    </div>
                    <p className="text-slate-300">{log.detail}</p>
                  </div>
                ))
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};

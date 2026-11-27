import React, { useState } from 'react';
import { motion } from 'motion/react';
import { Bell, Cpu, Download, KeyRound, LogOut, RefreshCw, RotateCcw, Upload } from 'lucide-react';
import { AnimatedSection, FeatureGuideBanner } from '../components/common/MotionPrimitives';
import { changeWorkspacePassword, exportLifeOSBackup } from '../services/api';
import type { AIEngineStatus, LifeOSState, SupportedLanguage } from '../types/lifeos';
import type { AuthUser } from '../utils/auth';

interface SettingsViewProps {
  state: LifeOSState;
  aiStatus: AIEngineStatus | null;
  authUser: AuthUser | null;
  onUpdate: (updater: (prev: LifeOSState) => LifeOSState) => void;
  onRefreshAIStatus: () => void;
  onImportState: (imported: LifeOSState) => void;
  onResetWorkspace: () => void;
  onReplayIntro?: () => void;
  onSignOut: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  state,
  aiStatus,
  authUser,
  onUpdate,
  onRefreshAIStatus,
  onImportState,
  onResetWorkspace,
  onReplayIntro,
  onSignOut,
}) => {
  const [notifStatus, setNotifStatus] = useState<string>(() =>
    typeof Notification !== 'undefined' ? Notification.permission : 'unsupported'
  );
  const [confirmReset, setConfirmReset] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [pwdMsg, setPwdMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const requestNotificationPermission = async () => {
    if (typeof Notification === 'undefined') {
      setNotifStatus('unsupported');
      return;
    }
    const perm = await Notification.requestPermission();
    setNotifStatus(perm);
    onUpdate((prev) => ({
      ...prev,
      settings: { ...prev.settings, browserNotificationsEnabled: perm === 'granted' },
    }));
    if (perm === 'granted') {
      new Notification('LIFE OS 360', {
        body: 'ARIA desktop reminders are now active.',
      });
    }
  };

  const handleExportBackup = async () => {
    setExporting(true);
    setStatusNotice(null);
    try {
      await exportLifeOSBackup();
      setStatusNotice('Backup JSON downloaded cleanly.');
    } catch (err) {
      setStatusNotice(err instanceof Error ? err.message : 'Export failed.');
    } finally {
      setExporting(false);
    }
  };

  const handleRestoreBackup = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || '{}')) as { state?: LifeOSState } & LifeOSState;
        const nextState = parsed.state ? parsed.state : parsed;
        if (nextState && nextState.settings && Array.isArray(nextState.tasks)) {
          onImportState(nextState);
          setStatusNotice('Backup restored into your workspace.');
        } else {
          setStatusNotice('Selected JSON file is not a valid LIFE OS 360 backup.');
        }
      } catch {
        setStatusNotice('Unable to parse JSON backup file.');
      }
    };
    reader.readAsText(file);
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwdMsg(null);
    try {
      await changeWorkspacePassword({ currentPassword, newPassword });
      setCurrentPassword('');
      setNewPassword('');
      setPwdMsg({ ok: true, text: 'Password updated cleanly.' });
    } catch (err) {
      setPwdMsg({ ok: false, text: err instanceof Error ? err.message : 'Password update failed.' });
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-2xl font-bold text-white">System Settings & Backup</h1>
        <p className="text-xs text-slate-400">
          Account security, AI Brain endpoints, voice & bilingual preferences, notifications, and data backup/recovery
        </p>
      </div>

      <FeatureGuideBanner
        title="How to configure LIFE OS 360 & Backups"
        summary="Manage voice settings, local Ollama or server Gemini AI, password security, and JSON backups"
        steps={[
          {
            title: 'Voice & Language',
            detail: 'Switch between English (en-IN) and Telugu (te-IN) and toggle spoken ARIA responses.',
          },
          {
            title: 'Local or Cloud AI Brain',
            detail: 'LIFE OS 360 automatically prefers local Ollama if running on localhost, otherwise uses server-side Gemini.',
          },
          {
            title: 'Backup & Restore',
            detail: 'Download a full snapshot of your tasks, syllabus notes, finance ledger, and sandbox files at any time.',
          },
        ]}
      />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Profile & Voice */}
        <AnimatedSection className="control-surface rounded-xl p-4 space-y-3">
          <h2 className="font-display text-sm font-semibold text-white">Profile & Voice System</h2>

          <label className="block text-xs text-slate-400">
            Display Name
            <input
              type="text"
              value={state.settings.userName}
              onChange={(e) =>
                onUpdate((prev) => ({
                  ...prev,
                  settings: { ...prev.settings, userName: e.target.value },
                }))
              }
              className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white"
            />
          </label>

          <label className="block text-xs text-slate-400">
            Preferred Voice & AI Language
            <select
              value={state.settings.preferredLanguage}
              onChange={(e) =>
                onUpdate((prev) => ({
                  ...prev,
                  settings: {
                    ...prev.settings,
                    preferredLanguage: e.target.value as SupportedLanguage,
                  },
                }))
              }
              className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white"
            >
              <option value="en-IN">English (en-IN)</option>
              <option value="te-IN">Telugu (te-IN)</option>
            </select>
          </label>

          <label className="flex items-center justify-between rounded-lg bg-slate-900/75 px-3 py-2.5 border border-slate-800 text-xs text-slate-200 cursor-pointer">
            <span>Speak ARIA responses aloud (Text-to-Speech + Lip-Sync)</span>
            <input
              type="checkbox"
              checked={state.settings.voiceOutputEnabled}
              onChange={(e) =>
                onUpdate((prev) => ({
                  ...prev,
                  settings: { ...prev.settings, voiceOutputEnabled: e.target.checked },
                }))
              }
              className="accent-cyan-400"
            />
          </label>

          {onReplayIntro && (
            <button
              type="button"
              onClick={onReplayIntro}
              className="w-full rounded-lg border border-cyan-500/35 bg-cyan-500/10 px-3 py-2 text-xs font-medium text-cyan-200 hover:bg-cyan-500/20 transition-colors"
            >
              Replay ARIA Voice Introduction &amp; Setup
            </button>
          )}
        </AnimatedSection>

        {/* Account & Security */}
        <AnimatedSection delay={0.04} className="control-surface rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <KeyRound className="h-4 w-4 text-cyan-400" />
              <h2 className="font-display text-sm font-semibold text-white">Account & Security</h2>
            </div>
            <motion.button
              type="button"
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.96 }}
              onClick={onSignOut}
              className="flex items-center gap-1.5 rounded-lg border border-rose-500/35 bg-rose-500/10 px-2.5 py-1 text-xs font-medium text-rose-200 hover:bg-rose-500/20"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign Out
            </motion.button>
          </div>

          <div className="rounded-lg bg-slate-900/80 p-3 border border-slate-800 text-xs space-y-1">
            <p className="text-slate-400">
              Signed in as <strong className="text-white">{authUser?.email || 'Workspace Owner'}</strong>
            </p>
          </div>

          <form onSubmit={handleChangePassword} className="space-y-2">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="Current password"
                className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-white"
              />
              <input
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="New password (8+ chars)"
                className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-white"
              />
            </div>
            <button
              type="submit"
              className="rounded-lg bg-cyan-500/20 border border-cyan-400/30 px-3 py-1.5 text-xs font-medium text-cyan-200 hover:bg-cyan-500/30"
            >
              Update Password
            </button>
            {pwdMsg && (
              <p className={`text-xs ${pwdMsg.ok ? 'text-emerald-300' : 'text-rose-300'}`}>
                {pwdMsg.text}
              </p>
            )}
          </form>
        </AnimatedSection>

        {/* AI Brain Engine */}
        <AnimatedSection delay={0.08} className="control-surface rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Cpu className="h-4 w-4 text-cyan-400" />
              <h2 className="font-display text-sm font-semibold text-white">AI Brain Configuration</h2>
            </div>
            <button
              type="button"
              onClick={onRefreshAIStatus}
              className="flex items-center gap-1 rounded-md border border-slate-700 px-2.5 py-1 text-xs text-cyan-300 hover:border-cyan-400"
            >
              <RefreshCw className="h-3 w-3" />
              Probe Engines
            </button>
          </div>

          <div className="rounded-lg bg-slate-900/80 p-3 border border-slate-800 text-xs space-y-1.5">
            <div className="flex justify-between">
              <span className="text-slate-400">Active Brain</span>
              <span className="font-semibold text-cyan-300 uppercase">{aiStatus?.activeEngine || 'checking'}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Local Ollama ({state.settings.ollamaEndpoint})</span>
              <span className={aiStatus?.ollamaReachable ? 'text-emerald-300' : 'text-amber-300'}>
                {aiStatus?.ollamaReachable
                  ? aiStatus.ollamaModelAvailable
                    ? `Ready (${state.settings.ollamaModel})`
                    : 'Reachable (model not pulled)'
                  : 'Unreachable in current container'}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Server Gemini Brain</span>
              <span className={aiStatus?.geminiConfigured ? 'text-emerald-300' : 'text-amber-300'}>
                {aiStatus?.geminiConfigured ? 'Configured & Ready' : 'Not configured'}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <label className="block text-xs text-slate-400">
              Local Ollama URL
              <input
                type="text"
                value={state.settings.ollamaEndpoint}
                onChange={(e) =>
                  onUpdate((prev) => ({
                    ...prev,
                    settings: { ...prev.settings, ollamaEndpoint: e.target.value },
                  }))
                }
                className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-white font-mono-num"
              />
            </label>
            <label className="block text-xs text-slate-400">
              Ollama Model Tag
              <input
                type="text"
                value={state.settings.ollamaModel}
                onChange={(e) =>
                  onUpdate((prev) => ({
                    ...prev,
                    settings: { ...prev.settings, ollamaModel: e.target.value },
                  }))
                }
                className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-white font-mono-num"
              />
            </label>
          </div>
        </AnimatedSection>

        {/* Notifications + Backup */}
        <AnimatedSection delay={0.12} className="control-surface rounded-xl p-4 space-y-4">
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <Bell className="h-4 w-4 text-cyan-400" />
              <h2 className="font-display text-sm font-semibold text-white">Notifications & Reminders</h2>
            </div>
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs text-slate-400">
                Permission: <strong className="text-slate-200">{notifStatus}</strong>
              </p>
              <button
                type="button"
                onClick={requestNotificationPermission}
                className="rounded-lg bg-cyan-500/20 border border-cyan-400/30 px-3 py-1.5 text-xs font-medium text-cyan-200 hover:bg-cyan-500/30"
              >
                Enable Browser Notifications
              </button>
            </div>
          </div>

          <div className="pt-3 border-t border-slate-800 space-y-3">
            <h2 className="font-display text-sm font-semibold text-white">Data Persistence, Export & Recovery</h2>
            <p className="text-xs text-slate-400">
              Last server sync: <span className="font-mono-num text-slate-200">{state.lastUpdated}</span>
            </p>
            <div className="flex flex-wrap gap-2.5">
              <motion.button
                type="button"
                disabled={exporting}
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.96 }}
                onClick={handleExportBackup}
                className="flex items-center gap-1.5 rounded-lg bg-cyan-500 px-3.5 py-2 text-xs font-semibold text-slate-950 hover:bg-cyan-400 disabled:opacity-50"
              >
                <Download className="h-3.5 w-3.5" />
                {exporting ? 'Exporting...' : 'Export Backup JSON'}
              </motion.button>

              <label className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-medium text-slate-200 hover:border-cyan-400">
                <Upload className="h-3.5 w-3.5" />
                Restore Backup
                <input type="file" accept=".json" onChange={handleRestoreBackup} className="sr-only" />
              </label>

              {!confirmReset ? (
                <button
                  type="button"
                  onClick={() => setConfirmReset(true)}
                  className="flex items-center gap-1.5 rounded-lg border border-rose-500/40 bg-rose-500/10 px-3.5 py-2 text-xs font-medium text-rose-200 hover:bg-rose-500/20"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Reset Workspace
                </button>
              ) : (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onResetWorkspace();
                      setConfirmReset(false);
                    }}
                    className="rounded-lg bg-rose-600 px-3 py-2 text-xs font-semibold text-white"
                  >
                    Confirm Reset
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmReset(false)}
                    className="rounded-lg border border-slate-700 px-3 py-2 text-xs text-slate-300"
                  >
                    Cancel
                  </button>
                </div>
              )}
            </div>
            {statusNotice && <p className="text-xs text-cyan-300">{statusNotice}</p>}
          </div>
        </AnimatedSection>
      </div>
    </div>
  );
};

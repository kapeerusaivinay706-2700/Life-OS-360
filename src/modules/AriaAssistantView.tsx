import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Bot,
  Brain,
  CheckCircle2,
  Mic,
  MicOff,
  PhoneCall,
  Play,
  Plus,
  Send,
  ShieldCheck,
  Trash2,
  Upload,
} from 'lucide-react';
import { AriaAvatar3D } from '../components/avatar/AriaAvatar3D';
import {
  AnimatedListItem,
  AnimatedSection,
  FeatureGuideBanner,
} from '../components/common/MotionPrimitives';
import { transcribeUserAudio, uploadWorkspaceFile } from '../services/api';
import { blobToBase64 } from '../services/voice';
import { isAudioFileName, normalizeAudioMimeType } from '../utils/audioValidation';
import type {
  AIEngineStatus,
  AriaAvatarMode,
  AriaState,
  AutomationPlan,
  LifeOSState,
  NavSectionId,
  SupportedLanguage,
} from '../types/lifeos';

interface AriaAssistantViewProps {
  state: LifeOSState;
  aiStatus: AIEngineStatus | null;
  ariaState: AriaState;
  speechPulse: number;
  audioLevel: number;
  voiceInputSupported: boolean;
  isListening: boolean;
  isTranscribing: boolean;
  voiceLoopEnabled: boolean;
  interimTranscript: string;
  onAvatarModeChange: (mode: AriaAvatarMode) => void;
  onToggleVoiceOutput: () => void;
  onTestAudio: () => void;
  onToggleVoice: () => void;
  onToggleVoiceLoop: () => void;
  onLanguageChange: (lang: SupportedLanguage) => void;
  onSendMessage: (text: string, inputMode?: 'text' | 'voice' | 'file') => void;
  onAddMemory: (memory: string) => void;
  onDeleteMemory: (index: number) => void;
  onNavigate: (section: NavSectionId) => void;
  onExecutePlan?: (plan: AutomationPlan) => Promise<void> | void;
}

export const AriaAssistantView: React.FC<AriaAssistantViewProps> = ({
  state,
  aiStatus,
  ariaState,
  speechPulse,
  audioLevel,
  voiceInputSupported,
  isListening,
  isTranscribing,
  voiceLoopEnabled,
  interimTranscript,
  onAvatarModeChange,
  onToggleVoiceOutput,
  onTestAudio,
  onToggleVoice,
  onToggleVoiceLoop,
  onLanguageChange,
  onSendMessage,
  onAddMemory,
  onDeleteMemory,
  onNavigate,
  onExecutePlan,
}) => {
  const [promptText, setPromptText] = useState('');
  const [memoryDraft, setMemoryDraft] = useState('');
  const [uploadNotice, setUploadNotice] = useState<string | null>(null);
  const [uploadingAudio, setUploadingAudio] = useState(false);
  const [executingPlanId, setExecutingPlanId] = useState<string | null>(null);

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!promptText.trim() || ariaState === 'thinking' || isTranscribing) return;
    onSendMessage(promptText.trim(), 'text');
    setPromptText('');
  };

  const handleAddMemory = (e: React.FormEvent) => {
    e.preventDefault();
    if (!memoryDraft.trim()) return;
    onAddMemory(memoryDraft.trim());
    setMemoryDraft('');
  };

  const handleRunInlinePlan = async (plan: AutomationPlan) => {
    if (!onExecutePlan) return;
    setExecutingPlanId(plan.id);
    try {
      await onExecutePlan(plan);
    } finally {
      setExecutingPlanId(null);
    }
  };

  const handleUploadAndRun = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (isAudioFileName(file.name) || file.type.startsWith('audio/')) {
      setUploadingAudio(true);
      setUploadNotice(`Transcribing voice note "${file.name}"...`);
      try {
        const audioBase64 = await blobToBase64(file);
        const mimeType = normalizeAudioMimeType(file.type, file.name) || 'audio/webm';
        const langShort = state.settings.preferredLanguage.startsWith('te') ? 'te' : 'en';
        const { transcript } = await transcribeUserAudio({
          audioBase64,
          mimeType,
          fileName: file.name,
          language: langShort,
        });
        setUploadNotice(`Transcribed "${file.name}" -> sent to ARIA chat`);
        onSendMessage(transcript, 'voice');
      } catch (err) {
        setUploadNotice(err instanceof Error ? err.message : 'Audio transcription failed.');
      } finally {
        setUploadingAudio(false);
      }
      return;
    }

    const reader = new FileReader();
    reader.onload = async () => {
      const content = String(reader.result || '');
      try {
        const res = await uploadWorkspaceFile(file.name, content);
        setUploadNotice(`Uploaded ${res.relativePath} (${res.size} bytes)`);
        onSendMessage(
          `I uploaded "${file.name}" to ${res.relativePath}. Analyze its contents and run/summarize the key tasks or insights from it:\n\n${res.contentPreview.slice(0, 2200)}`,
          'file'
        );
      } catch (err) {
        setUploadNotice(err instanceof Error ? err.message : 'Upload failed.');
      }
    };
    reader.readAsText(file);
  };

  const quickPrompts = [
    'Create a folder for my project and organize my uploaded files',
    'Help me build a focus schedule for Today’s Focus',
    'నా లక్ష్యాలకు అనుగుణంగా ఈరోజు ప్రణాళిక రూపొందించండి',
  ];

  const busyVoiceOrChat = ariaState === 'thinking' || isTranscribing || uploadingAudio;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-white">ARIA Neural Assistant</h1>
          <p className="text-xs text-slate-400">
            Bilingual English & Telugu AI Brain · Active Engine:{' '}
            <span className="text-cyan-300 font-medium">
              {aiStatus?.activeEngine === 'ollama'
                ? `Local Ollama (${aiStatus.ollamaModel})`
                : aiStatus?.activeEngine === 'gemini'
                  ? 'Server Gemini (gemini-3.1-flash-lite)'
                  : 'Offline'}
            </span>
          </p>
        </div>
        <div className="flex items-center gap-2">
          <motion.button
            type="button"
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.96 }}
            onClick={onToggleVoiceLoop}
            disabled={!voiceInputSupported}
            className={`flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
              voiceLoopEnabled
                ? 'border-emerald-400/60 bg-emerald-500/20 text-emerald-200'
                : 'border-cyan-500/30 bg-slate-900 text-cyan-200 hover:bg-cyan-500/15'
            } disabled:opacity-45`}
          >
            <PhoneCall className={`h-3.5 w-3.5 ${voiceLoopEnabled ? 'animate-pulse text-emerald-300' : ''}`} />
            {voiceLoopEnabled ? 'Voice Call Active' : 'Start Voice-to-Voice Call'}
          </motion.button>
          <button
            type="button"
            onClick={() => onNavigate('automation')}
            className="flex items-center gap-1.5 rounded-lg border border-cyan-500/30 bg-cyan-500/10 px-3 py-1.5 text-xs font-medium text-cyan-200 hover:bg-cyan-500/20"
          >
            <ShieldCheck className="h-4 w-4" />
            Automation Plans ({state.automationPlans.length})
          </button>
        </div>
      </div>

      <FeatureGuideBanner
        title="How to use ARIA Voice-to-Voice & Assistant"
        summary="Seamless speech conversation, bilingual support, file analysis, and 1-click plan execution"
        steps={[
          {
            title: 'Voice-to-Voice Mode',
            detail: 'Click "Start Voice-to-Voice Call" above. Speak naturally -> ARIA answers aloud -> ARIA automatically listens for your follow-up until you stop the call.',
          },
          {
            title: 'Upload Notes or Voice Memos',
            detail: 'Use "Upload & Run" to analyze `.txt/.md` syllabus files or transcribe `.mp3/.wav/.webm` audio notes directly into chat.',
          },
          {
            title: 'Run Actions Inline',
            detail: 'Whenever ARIA generates an automation plan (create folder, task, reminder), click "Execute Plan Now" right inside the chat bubble.',
          },
        ]}
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Avatar + Approved Memories */}
        <div className="lg:col-span-5 space-y-4">
          <AriaAvatar3D
            ariaState={ariaState}
            avatarMode={state.settings.avatarMode}
            onAvatarModeChange={onAvatarModeChange}
            speechPulse={speechPulse}
            audioLevel={audioLevel}
            voiceEnabled={state.settings.voiceOutputEnabled}
            onToggleVoiceOutput={onToggleVoiceOutput}
            onTestAudio={onTestAudio}
            compact
          />

          <AnimatedSection delay={0.05} className="control-surface rounded-xl p-4 space-y-3">
            <div className="flex items-center gap-2">
              <Brain className="h-4 w-4 text-cyan-400" />
              <h2 className="font-display text-sm font-semibold text-white">Approved ARIA Memory</h2>
            </div>
            <ul className="space-y-2 text-xs text-slate-300">
              {state.memories.length === 0 ? (
                <li className="rounded-lg border border-dashed border-slate-800 bg-slate-900/50 p-2.5 text-slate-400">
                  No saved memories yet. ARIA starts completely fresh—add context only if you want her to remember it.
                </li>
              ) : (
                <AnimatePresence initial={false}>
                  {state.memories.map((mem, idx) => (
                    <AnimatedListItem
                      key={`${idx}-${mem.slice(0, 12)}`}
                      className="flex items-start justify-between gap-2 rounded-lg bg-slate-900/80 p-2.5 border border-slate-800"
                    >
                      <span>{mem}</span>
                      <button
                        type="button"
                        onClick={() => onDeleteMemory(idx)}
                        aria-label={`Remove memory ${idx + 1}`}
                        className="text-slate-500 hover:text-rose-400 shrink-0"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </AnimatedListItem>
                  ))}
                </AnimatePresence>
              )}
            </ul>
            <form onSubmit={handleAddMemory} className="flex gap-2">
              <input
                type="text"
                value={memoryDraft}
                onChange={(e) => setMemoryDraft(e.target.value)}
                placeholder="Add user-approved context memory..."
                className="flex-1 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-white focus:border-cyan-400 focus:outline-none"
              />
              <button
                type="submit"
                aria-label="Save memory"
                className="rounded-lg bg-cyan-500/20 border border-cyan-400/30 px-3 py-1.5 text-xs font-medium text-cyan-200 hover:bg-cyan-500/30"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </form>
          </AnimatedSection>
        </div>

        {/* Right: Conversation Thread */}
        <section className="lg:col-span-7 control-surface rounded-xl p-4 flex flex-col h-[620px]">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-800/80">
            <div className="flex flex-wrap gap-2">
              {quickPrompts.map((qp, i) => (
                <motion.button
                  key={i}
                  type="button"
                  whileHover={{ y: -1 }}
                  whileTap={{ scale: 0.97 }}
                  onClick={() => onSendMessage(qp, 'text')}
                  className="rounded-lg bg-slate-900 border border-slate-700/80 px-2.5 py-1 text-[11px] text-slate-300 hover:border-cyan-400/50 hover:text-white text-left"
                >
                  {qp}
                </motion.button>
              ))}
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <label className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-[11px] font-medium text-cyan-200 hover:border-cyan-400 whitespace-nowrap">
                <Upload className="h-3 w-3" />
                <span>Upload & Run</span>
                <input
                  type="file"
                  accept=".txt,.md,.csv,.json,.py,.ts,.tsx,.js,.jsx,.mp3,.wav,.webm,.ogg,.m4a,audio/*"
                  onChange={handleUploadAndRun}
                  className="sr-only"
                />
              </label>
              <select
                aria-label="Chat voice language"
                value={state.settings.preferredLanguage}
                onChange={(e) => onLanguageChange(e.target.value as SupportedLanguage)}
                className="rounded-lg border border-slate-700/80 bg-slate-900 px-2.5 py-1 text-[11px] font-medium text-slate-200 focus:border-cyan-400 focus:outline-none shrink-0"
              >
                <option value="en-IN">Voice: English</option>
                <option value="te-IN">Voice: తెలుగు</option>
              </select>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto py-4 space-y-3 pr-1">
            <AnimatePresence initial={false}>
              {state.conversations.map((msg) => {
                const linkedPlan = msg.planId
                  ? state.automationPlans.find((p) => p.id === msg.planId)
                  : undefined;
                const isPlanCompleted = linkedPlan?.status === 'completed_verified';
                const canRunInline =
                  linkedPlan &&
                  (linkedPlan.status === 'planned' || linkedPlan.status === 'awaiting_approval');

                return (
                  <AnimatedListItem
                    key={msg.id}
                    className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
                  >
                    <div
                      className={`max-w-[88%] rounded-xl px-4 py-3 text-sm leading-relaxed ${
                        msg.role === 'user'
                          ? 'bg-cyan-500/20 border border-cyan-400/30 text-cyan-50'
                          : 'bg-slate-900/90 border border-slate-800 text-slate-200'
                      }`}
                    >
                      <div className="flex items-center gap-2 text-[11px] text-slate-400 mb-1">
                        {msg.role === 'aria' && <Bot className="h-3.5 w-3.5 text-cyan-400" />}
                        {msg.role === 'user' && msg.inputMode === 'voice' && (
                          <Mic className="h-3 w-3 text-cyan-300" aria-label="Sent by voice" />
                        )}
                        <span className="font-medium text-slate-300">
                          {msg.role === 'user' ? state.settings.userName : 'ARIA'}
                        </span>
                        {msg.role === 'user' && msg.inputMode === 'voice' && (
                          <span className="text-cyan-300">· Voice</span>
                        )}
                        {msg.engine && <span>· {msg.engine}</span>}
                        {msg.intent && <span>· {msg.intent}</span>}
                      </div>
                      <p className="whitespace-pre-wrap">{msg.text}</p>
                      {msg.planId && (
                        <div className="mt-2.5 flex flex-wrap items-center gap-2">
                          {canRunInline && onExecutePlan && (
                            <motion.button
                              type="button"
                              whileHover={{ scale: 1.02 }}
                              whileTap={{ scale: 0.96 }}
                              disabled={executingPlanId === linkedPlan.id}
                              onClick={() => handleRunInlinePlan(linkedPlan)}
                              className="inline-flex items-center gap-1.5 rounded-md bg-cyan-500 px-3 py-1 text-xs font-semibold text-slate-950 hover:bg-cyan-400 disabled:opacity-50"
                            >
                              <Play className="h-3.5 w-3.5" />
                              {executingPlanId === linkedPlan.id ? 'Executing...' : 'Execute Plan Now'}
                            </motion.button>
                          )}
                          {isPlanCompleted && (
                            <span className="inline-flex items-center gap-1.5 rounded-md bg-emerald-500/15 border border-emerald-400/35 px-2.5 py-1 text-xs font-medium text-emerald-200">
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              Executed & Verified
                            </span>
                          )}
                          <button
                            type="button"
                            onClick={() => onNavigate('automation')}
                            className="inline-flex items-center gap-1.5 rounded-md bg-cyan-500/15 border border-cyan-400/35 px-2.5 py-1 text-xs font-medium text-cyan-200 hover:bg-cyan-500/25"
                          >
                            <ShieldCheck className="h-3.5 w-3.5" />
                            Automation Centre
                          </button>
                        </div>
                      )}
                    </div>
                  </AnimatedListItem>
                );
              })}
            </AnimatePresence>
          </div>

          {(isListening || isTranscribing || uploadNotice || voiceLoopEnabled) && (
            <div className="pt-2 flex items-center justify-between gap-2 text-[11px] text-cyan-300">
              <span>
                {isTranscribing
                  ? 'Transcribing your voice message with Gemini...'
                  : isListening
                    ? interimTranscript
                      ? `Hearing: "${interimTranscript}"`
                      : 'Listening to your microphone... Speak naturally.'
                    : voiceLoopEnabled
                      ? 'Voice-to-Voice loop active: ARIA will listen automatically after speaking.'
                      : uploadNotice}
              </span>
              {isListening && (
                <div className="flex items-center gap-1" aria-hidden="true">
                  {[0.4, 0.85, 0.6, 1].map((mult, idx) => (
                    <span
                      key={idx}
                      className="w-1 rounded-sm bg-cyan-400 transition-all duration-75"
                      style={{ height: `${Math.max(6, Math.round(6 + audioLevel * 12 * mult))}px` }}
                    />
                  ))}
                </div>
              )}
            </div>
          )}

          <form onSubmit={handleSend} className="pt-3 border-t border-slate-800/80 flex items-center gap-2">
            <motion.button
              type="button"
              onClick={onToggleVoice}
              disabled={!voiceInputSupported || isTranscribing || uploadingAudio}
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.95 }}
              aria-label={isListening ? 'Stop recording and send voice to chat' : 'Speak voice message to chat'}
              title={
                isTranscribing
                  ? 'Transcribing voice...'
                  : isListening
                    ? 'Stop listening & send to chat'
                    : voiceInputSupported
                      ? 'Speak to Chat (English / Telugu)'
                      : 'Microphone input unavailable in this browser'
              }
              className={`flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                isListening
                  ? 'bg-rose-500/25 border-rose-400 text-rose-200 animate-pulse'
                  : isTranscribing
                    ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
                    : voiceInputSupported
                      ? 'bg-slate-900 border-cyan-500/35 text-cyan-200 hover:bg-cyan-500/15'
                      : 'bg-slate-900/50 border-slate-800 text-slate-600 cursor-not-allowed'
              }`}
            >
              {isListening ? <MicOff className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />}
              <span>{isTranscribing ? 'Transcribing...' : isListening ? 'Stop & Send' : 'Speak'}</span>
            </motion.button>

            <input
              type="text"
              value={
                isTranscribing
                  ? 'Transcribing your voice...'
                  : isListening && interimTranscript
                    ? interimTranscript
                    : promptText
              }
              onChange={(e) => setPromptText(e.target.value)}
              placeholder={
                isListening
                  ? 'Listening... speak now or click Stop & Send'
                  : 'Type or tap Speak to chat in English or Telugu...'
              }
              className="flex-1 min-w-0 rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-2 text-sm text-white focus:border-cyan-400 focus:outline-none"
            />
            <motion.button
              type="submit"
              disabled={busyVoiceOrChat}
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.96 }}
              className="flex items-center gap-2 rounded-lg bg-cyan-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-cyan-400 disabled:opacity-50 shrink-0"
            >
              <Send className="h-3.5 w-3.5" />
              Send
            </motion.button>
          </form>
        </section>
      </div>
    </div>
  );
};

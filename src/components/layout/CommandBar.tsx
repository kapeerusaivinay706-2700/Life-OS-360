import React, { useState } from 'react';
import { motion } from 'motion/react';
import { Mic, MicOff, PhoneCall, Send, VolumeX } from 'lucide-react';
import type { AriaState, SupportedLanguage } from '../../types/lifeos';

interface CommandBarProps {
  ariaState: AriaState;
  language: SupportedLanguage;
  speechRecognitionSupported: boolean;
  isListening: boolean;
  isTranscribing?: boolean;
  voiceLoopEnabled: boolean;
  interimTranscript: string;
  onLanguageChange: (lang: SupportedLanguage) => void;
  onToggleVoice: () => void;
  onToggleVoiceLoop: () => void;
  onStopSpeaking: () => void;
  onSubmitCommand: (text: string) => void;
}

export const CommandBar: React.FC<CommandBarProps> = ({
  ariaState,
  language,
  speechRecognitionSupported,
  isListening,
  isTranscribing = false,
  voiceLoopEnabled,
  interimTranscript,
  onLanguageChange,
  onToggleVoice,
  onToggleVoiceLoop,
  onStopSpeaking,
  onSubmitCommand,
}) => {
  const [input, setInput] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || ariaState === 'thinking' || isTranscribing) return;
    onSubmitCommand(trimmed);
    setInput('');
  };

  const stateBadgeText: Record<AriaState, string> = {
    offline: 'Offline',
    ready: voiceLoopEnabled ? 'Live Voice' : 'Ready',
    listening: 'Listening',
    thinking: isTranscribing ? 'Transcribing' : 'Thinking',
    speaking: 'Speaking',
    error: 'Error',
  };

  return (
    <footer className="border-t border-cyan-500/20 bg-[#060A15]/95 backdrop-blur-md px-4 py-3">
      <form
        onSubmit={handleSubmit}
        className="mx-auto flex max-w-6xl flex-wrap items-center gap-2 sm:flex-nowrap"
      >
        <div className="flex items-center gap-2 shrink-0">
          <motion.button
            type="button"
            onClick={onToggleVoice}
            disabled={!speechRecognitionSupported || isTranscribing}
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.94 }}
            aria-label={
              isTranscribing
                ? 'Transcribing voice input'
                : isListening
                  ? 'Stop voice listening'
                  : 'Start voice command'
            }
            title={
              isTranscribing
                ? 'Transcribing your voice...'
                : isListening
                  ? 'Click to stop & send voice message'
                  : speechRecognitionSupported
                    ? 'Speak to ARIA (English / Telugu)'
                    : 'Microphone input unavailable in this browser'
            }
            className={`flex h-10 w-10 items-center justify-center rounded-lg border transition-colors ${
              isListening
                ? 'bg-rose-500/25 border-rose-400 text-rose-200 animate-pulse'
                : isTranscribing
                  ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
                  : speechRecognitionSupported
                    ? 'bg-slate-900 border-cyan-500/30 text-cyan-300 hover:bg-cyan-500/15'
                    : 'bg-slate-900/50 border-slate-800 text-slate-600 cursor-not-allowed'
            }`}
          >
            {isListening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
          </motion.button>

          <motion.button
            type="button"
            onClick={onToggleVoiceLoop}
            disabled={!speechRecognitionSupported}
            whileHover={{ scale: 1.03 }}
            whileTap={{ scale: 0.95 }}
            aria-pressed={voiceLoopEnabled}
            title="Hands-Free Voice-to-Voice: automatically listens again after ARIA finishes speaking"
            className={`flex h-10 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium whitespace-nowrap transition-colors ${
              voiceLoopEnabled
                ? 'bg-emerald-500/20 border-emerald-400/60 text-emerald-200 shadow-[0_0_16px_-4px_rgba(16,185,129,0.45)]'
                : 'bg-slate-900 border-slate-700/80 text-slate-300 hover:border-cyan-400/50 hover:text-white'
            } disabled:opacity-45`}
          >
            <PhoneCall className={`h-3.5 w-3.5 ${voiceLoopEnabled ? 'animate-pulse text-emerald-300' : 'text-cyan-400'}`} />
            <span className="hidden md:inline">{voiceLoopEnabled ? 'Live Call On' : 'Voice Call'}</span>
          </motion.button>

          <select
            aria-label="Voice and AI language"
            value={language}
            onChange={(e) => onLanguageChange(e.target.value as SupportedLanguage)}
            className="h-10 rounded-lg border border-slate-700/80 bg-slate-900 px-2.5 text-xs font-medium text-slate-200 focus:border-cyan-400 focus:outline-none"
          >
            <option value="en-IN">English</option>
            <option value="te-IN">తెలుగు (Telugu)</option>
          </select>
        </div>

        <div className="relative flex-1 min-w-[180px]">
          <input
            type="text"
            aria-label="Command ARIA"
            value={
              isTranscribing
                ? 'Transcribing your voice message...'
                : isListening && interimTranscript
                  ? interimTranscript
                  : input
            }
            onChange={(e) => setInput(e.target.value)}
            placeholder={
              isListening
                ? 'Listening... speak now (tap mic again to stop & send)'
                : voiceLoopEnabled
                  ? 'Hands-Free Voice Call active · Or type any command...'
                  : language === 'te-IN'
                    ? 'ARIA కు ఆదేశం లేదా ప్రశ్న టైప్ చేయండి...'
                    : 'Command ARIA or tap mic to speak...'
            }
            className="h-10 w-full rounded-lg border border-slate-700/80 bg-slate-900/90 px-3.5 text-sm text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none transition-colors"
          />
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {ariaState === 'speaking' && (
            <motion.button
              type="button"
              onClick={onStopSpeaking}
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.95 }}
              aria-label="Interrupt ARIA speech"
              className="flex h-10 items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/15 px-3 text-xs font-medium text-amber-200 hover:bg-amber-500/25 whitespace-nowrap"
            >
              <VolumeX className="h-3.5 w-3.5" />
              Stop
            </motion.button>
          )}

          <motion.button
            type="submit"
            disabled={ariaState === 'thinking'}
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.96 }}
            className="flex h-10 items-center gap-2 rounded-lg bg-cyan-500 px-4 text-xs font-semibold text-slate-950 hover:bg-cyan-400 disabled:opacity-50 whitespace-nowrap transition-colors"
          >
            <Send className="h-3.5 w-3.5" />
            <span>{ariaState === 'thinking' ? 'Thinking...' : 'Send'}</span>
          </motion.button>

          <span
            data-testid="aria-status-label"
            className={`hidden sm:inline-block min-w-[74px] text-right text-xs font-medium ${
              voiceLoopEnabled ? 'text-emerald-300' : 'text-slate-400'
            }`}
          >
            {stateBadgeText[ariaState]}
          </span>
        </div>
      </form>
    </footer>
  );
};

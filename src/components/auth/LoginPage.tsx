import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowRight,
  Bot,
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
  Mail,
  Mic,
  ShieldCheck,
  Sparkles,
  User,
} from 'lucide-react';
import {
  loginWorkspaceAccount,
  registerWorkspaceAccount,
  setupWorkspaceAccount,
} from '../../services/api';
import {
  validateDisplayName,
  validateEmail,
  validatePassword,
  type AuthUser,
} from '../../utils/auth';
import { ParticleField } from '../common/ParticleField';
import { crispEase } from '../common/MotionPrimitives';

const ARIA_PORTRAIT_URL = '/assets/aistudio/Screenshot_2026-11-26_134841_4c3bf38e.png';

interface LoginPageProps {
  hasUsers: boolean;
  onAuthenticated: (user: AuthUser, isNewSetup: boolean) => void;
}

export const LoginPage: React.FC<LoginPageProps> = ({ hasUsers, onAuthenticated }) => {
  const [authMode, setAuthMode] = useState<'login' | 'register'>(hasUsers ? 'login' : 'register');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const isRegisterMode = authMode === 'register';

  const switchMode = (nextMode: 'login' | 'register') => {
    setAuthMode(nextMode);
    setErrorMsg(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const emailCheck = validateEmail(email);
    if (!emailCheck.valid) {
      setErrorMsg(emailCheck.reason || 'Enter a valid email.');
      return;
    }

    if (isRegisterMode) {
      const nameCheck = validateDisplayName(name);
      if (!nameCheck.valid) {
        setErrorMsg(nameCheck.reason || 'Enter your name.');
        return;
      }
      const pwdCheck = validatePassword(password);
      if (!pwdCheck.valid) {
        setErrorMsg(pwdCheck.reason || 'Password does not meet security requirements.');
        return;
      }
    } else if (!password) {
      setErrorMsg('Password is required to unlock your workspace.');
      return;
    }

    setSubmitting(true);
    try {
      if (isRegisterMode) {
        const res = hasUsers
          ? await registerWorkspaceAccount({
              name: name.trim(),
              email: email.trim(),
              password,
            })
          : await setupWorkspaceAccount({
              name: name.trim(),
              email: email.trim(),
              password,
            });
        onAuthenticated(res.user, true);
      } else {
        const res = await loginWorkspaceAccount({
          email: email.trim(),
          password,
        });
        onAuthenticated(res.user, false);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setSubmitting(false);
    }
  };

  const highlights = [
    {
      icon: Mic,
      title: 'Voice-to-Voice ARIA Loop',
      desc: 'Hands-free bilingual English & Telugu speech conversation with neural audio.',
    },
    {
      icon: ShieldCheck,
      title: 'Verified Workspace Automation',
      desc: 'Run 1-click sandboxed folder, note, task, and reminder actions safely.',
    },
    {
      icon: Sparkles,
      title: 'Unified Life, Study & Career OS',
      desc: 'Track planner tasks, health, coursework, GATE prep, finance, and growth.',
    },
  ];

  return (
    <div className="control-grid-bg relative flex min-h-screen items-center justify-center overflow-hidden px-4 py-8 text-slate-100">
      <ParticleField />

      {/* Subtle ambient glow accents */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 left-1/4 h-96 w-96 rounded-full bg-cyan-500/12 blur-[120px]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-24 right-1/4 h-96 w-96 rounded-full bg-blue-600/12 blur-[120px]"
      />

      <motion.div
        initial={{ opacity: 0, y: 18, scale: 0.985 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.35, ease: crispEase }}
        className="relative z-10 grid w-full max-w-5xl grid-cols-1 overflow-hidden rounded-2xl border border-cyan-500/25 bg-[#070D1D]/90 shadow-[0_24px_80px_-20px_rgba(2,6,23,0.95)] backdrop-blur-xl lg:grid-cols-12"
      >
        {/* Left Brand & Companion Showcase */}
        <div className="relative flex flex-col justify-between border-b border-cyan-500/15 bg-gradient-to-br from-[#081229] via-[#060B18] to-[#050811] p-6 sm:p-8 lg:col-span-6 lg:border-b-0 lg:border-r">
          <div className="space-y-4">
            <motion.div
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.3, delay: 0.05, ease: crispEase }}
              className="flex items-center gap-2.5"
            >
              <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-cyan-400/40 bg-cyan-500/15 text-cyan-300 shadow-[0_0_20px_rgba(34,211,238,0.2)]">
                <Bot className="h-5 w-5" />
              </div>
              <div>
                <p className="font-display text-lg font-bold tracking-tight text-white">LIFE OS 360</p>
                <p className="text-[11px] text-cyan-300">ARIA Personal AI Operating System</p>
              </div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, delay: 0.1, ease: crispEase }}
              className="space-y-2"
            >
              <h1 className="font-display text-2xl sm:text-3xl font-bold leading-tight text-white">
                {isRegisterMode
                  ? 'Initialize your private AI command workspace.'
                  : 'Welcome back to your private AI workspace.'}
              </h1>
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                {isRegisterMode
                  ? 'Create your private credentials to unlock your own tasks, notes, study tracks, finance ledger, and ARIA assistant.'
                  : 'Sign in to access your persistent workspace, continuous voice assistant, and verified automation hub.'}
              </p>
            </motion.div>
          </div>

          {/* Animated ARIA Holographic Portrait Frame */}
          <motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.4, delay: 0.14, ease: crispEase }}
            className="my-5 relative overflow-hidden rounded-xl border border-cyan-500/25 bg-[#050811] p-3 flex items-center gap-4"
          >
            <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-xl border border-cyan-400/35">
              <img
                src={ARIA_PORTRAIT_URL}
                alt="ARIA AI companion"
                className="h-full w-[124%] max-w-none object-cover object-top -translate-x-[2%]"
              />
              <motion.div
                aria-hidden="true"
                animate={{ opacity: [0.3, 0.75, 0.3] }}
                transition={{ duration: 2.6, repeat: Infinity, ease: 'easeInOut' }}
                className="pointer-events-none absolute inset-0 ring-2 ring-inset ring-cyan-400/40 rounded-xl"
              />
            </div>
            <div className="min-w-0 space-y-1">
              <p className="text-xs font-semibold text-cyan-300">ARIA Core Ready</p>
              <p className="text-xs text-slate-300 leading-snug">
                “Sign in or create your workspace account to pick up where we left off — by voice or text, in English or Telugu.”
              </p>
            </div>
          </motion.div>

          {/* Key Capabilities */}
          <div className="space-y-2.5">
            {highlights.map((item, idx) => {
              const Icon = item.icon;
              return (
                <motion.div
                  key={item.title}
                  initial={{ opacity: 0, x: -8 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.26, delay: 0.18 + idx * 0.05, ease: crispEase }}
                  className="flex items-start gap-2.5 text-xs"
                >
                  <div className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-cyan-500/25 bg-cyan-500/10 text-cyan-300">
                    <Icon className="h-3.5 w-3.5" />
                  </div>
                  <div>
                    <p className="font-semibold text-slate-100">{item.title}</p>
                    <p className="text-[11px] text-slate-400">{item.desc}</p>
                  </div>
                </motion.div>
              );
            })}
          </div>
        </div>

        {/* Right Authentication Form */}
        <div className="flex flex-col justify-center p-6 sm:p-8 lg:col-span-6">
          <div className="mx-auto w-full max-w-md space-y-5">
            {/* Sign In / Create Account Mode Switcher */}
            <div
              role="tablist"
              aria-label="Authentication mode"
              className="grid grid-cols-2 gap-1.5 rounded-xl border border-slate-800 bg-slate-950/80 p-1"
            >
              <button
                type="button"
                role="tab"
                aria-selected={!isRegisterMode}
                onClick={() => switchMode('login')}
                className={`rounded-lg py-2 text-xs font-semibold transition-colors ${
                  !isRegisterMode
                    ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-400/40'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={isRegisterMode}
                onClick={() => switchMode('register')}
                className={`rounded-lg py-2 text-xs font-semibold transition-colors ${
                  isRegisterMode
                    ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-400/40'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Create Account
              </button>
            </div>

            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-500/30 bg-cyan-500/10 px-2.5 py-1 text-[11px] font-medium text-cyan-200">
                <Lock className="h-3 w-3" />
                <span>
                  {isRegisterMode
                    ? hasUsers
                      ? 'New Private Workspace'
                      : 'First-Run Workspace Setup'
                    : 'Workspace Sign In'}
                </span>
              </div>
              <h2 className="font-display text-xl font-bold text-white">
                {isRegisterMode ? 'Create Account' : 'Sign In to Continue'}
              </h2>
              <p className="text-xs text-slate-400">
                {isRegisterMode
                  ? 'Your password is securely salted & hashed on the server; you will use these credentials to sign in.'
                  : 'Enter your registered email and password to unlock LIFE OS 360.'}
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-3.5" noValidate>
              {isRegisterMode && (
                <motion.label
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.22 }}
                  className="block space-y-1 text-xs"
                >
                  <span className="font-medium text-slate-300">Your Name</span>
                  <div className="relative">
                    <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      name="name"
                      autoComplete="name"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="e.g. Sai Vinay"
                      className="w-full rounded-xl border border-slate-700/80 bg-slate-900/90 py-2.5 pl-10 pr-3.5 text-sm text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none transition-colors"
                    />
                  </div>
                </motion.label>
              )}

              <label className="block space-y-1 text-xs">
                <span className="font-medium text-slate-300">Email Address</span>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="email"
                    name="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full rounded-xl border border-slate-700/80 bg-slate-900/90 py-2.5 pl-10 pr-3.5 text-sm text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none transition-colors"
                  />
                </div>
              </label>

              <label className="block space-y-1 text-xs">
                <span className="font-medium text-slate-300">Password</span>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    name="password"
                    autoComplete={isRegisterMode ? 'new-password' : 'current-password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={isRegisterMode ? 'Min 8 chars, letters + numbers/symbols' : 'Enter your password'}
                    className="w-full rounded-xl border border-slate-700/80 bg-slate-900/90 py-2.5 pl-10 pr-10 text-sm text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none transition-colors"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:text-white"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </label>

              {isRegisterMode && (
                <div className="rounded-lg border border-slate-800 bg-slate-900/60 px-3 py-2 text-[11px] text-slate-400 flex items-center gap-2">
                  <CheckCircle2 className={`h-3.5 w-3.5 shrink-0 ${validatePassword(password).valid ? 'text-emerald-400' : 'text-slate-500'}`} />
                  <span>Use at least 8 characters including letters and numbers or symbols.</span>
                </div>
              )}

              <AnimatePresence>
                {errorMsg && (
                  <motion.div
                    initial={{ opacity: 0, y: -4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    role="alert"
                    className="rounded-xl border border-rose-500/40 bg-rose-950/60 px-3.5 py-2.5 text-xs text-rose-200"
                  >
                    {errorMsg}
                  </motion.div>
                )}
              </AnimatePresence>

              <motion.button
                type="submit"
                disabled={submitting}
                whileHover={{ scale: 1.01 }}
                whileTap={{ scale: 0.985 }}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-cyan-500 px-4 py-3 text-sm font-semibold text-slate-950 shadow-[0_8px_24px_-6px_rgba(34,211,238,0.5)] hover:bg-cyan-400 disabled:opacity-60 transition-colors"
              >
                <span>
                  {submitting
                    ? isRegisterMode
                      ? 'Creating Workspace...'
                      : 'Unlocking Workspace...'
                    : isRegisterMode
                      ? 'Create Account & Enter LIFE OS 360'
                      : 'Sign In to Workspace'}
                </span>
                <ArrowRight className="h-4 w-4" />
              </motion.button>
            </form>

            <div className="text-center text-xs text-slate-400">
              {isRegisterMode ? (
                <button
                  type="button"
                  onClick={() => switchMode('login')}
                  className="text-cyan-300 hover:text-cyan-200 underline underline-offset-4"
                >
                  Already have an account? Sign In
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => switchMode('register')}
                  className="text-cyan-300 hover:text-cyan-200 underline underline-offset-4"
                >
                  New to LIFE OS 360? Create a new account
                </button>
              )}
            </div>

            <p className="text-[11px] text-slate-500 text-center">
              Protected session · All personal notes, tasks, and automation logs remain private to your workspace.
            </p>
          </div>
        </div>
      </motion.div>
    </div>
  );
};

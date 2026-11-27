import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ChevronDown, HelpCircle, Sparkles } from 'lucide-react';

export const crispEase = [0.22, 1, 0.36, 1] as const;

export const PageTransition: React.FC<{
  routeKey: string;
  children: React.ReactNode;
}> = ({ routeKey, children }) => (
  <AnimatePresence mode="wait">
    <motion.div
      key={routeKey}
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -6 }}
      transition={{ duration: 0.22, ease: crispEase }}
    >
      {children}
    </motion.div>
  </AnimatePresence>
);

export const AnimatedSection: React.FC<{
  children: React.ReactNode;
  className?: string;
  delay?: number;
}> = ({ children, className = '', delay = 0 }) => (
  <motion.section
    initial={{ opacity: 0, y: 12 }}
    animate={{ opacity: 1, y: 0 }}
    transition={{ duration: 0.28, delay, ease: crispEase }}
    className={className}
  >
    {children}
  </motion.section>
);

export const AnimatedCard: React.FC<{
  children: React.ReactNode;
  className?: string;
  delay?: number;
  hoverLift?: boolean;
}> = ({ children, className = '', delay = 0, hoverLift = true }) => (
  <motion.div
    initial={{ opacity: 0, y: 10, scale: 0.99 }}
    animate={{ opacity: 1, y: 0, scale: 1 }}
    whileHover={hoverLift ? { y: -2, transition: { duration: 0.16, ease: crispEase } } : undefined}
    transition={{ duration: 0.24, delay, ease: crispEase }}
    className={className}
  >
    {children}
  </motion.div>
);

export const AnimatedListItem: React.FC<{
  children: React.ReactNode;
  className?: string;
}> = ({ children, className = '' }) => (
  <motion.div
    layout
    initial={{ opacity: 0, y: 8, scale: 0.985 }}
    animate={{ opacity: 1, y: 0, scale: 1 }}
    exit={{ opacity: 0, x: -10, scale: 0.97 }}
    transition={{ duration: 0.2, ease: crispEase }}
    className={className}
  >
    {children}
  </motion.div>
);

export const AnimatedProgressBar: React.FC<{
  pct: number;
  barClassName?: string;
  trackClassName?: string;
}> = ({
  pct,
  barClassName = 'bg-gradient-to-r from-cyan-500 to-blue-500',
  trackClassName = 'h-2 w-full overflow-hidden rounded-full bg-slate-800/90',
}) => {
  const clamped = Math.max(0, Math.min(100, pct));
  return (
    <div className={trackClassName}>
      <motion.div
        className={`h-full rounded-full ${barClassName}`}
        initial={{ width: 0 }}
        animate={{ width: `${clamped}%` }}
        transition={{ duration: 0.45, ease: crispEase }}
      />
    </div>
  );
};

export interface FeatureGuideStep {
  title: string;
  detail: string;
}

export const FeatureGuideBanner: React.FC<{
  title: string;
  summary: string;
  steps: FeatureGuideStep[];
  defaultOpen?: boolean;
}> = ({ title, summary, steps, defaultOpen = false }) => {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <div className="rounded-xl border border-cyan-500/20 bg-[#081022]/85 overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-3 px-4 py-2.5 text-left hover:bg-cyan-500/5 transition-colors"
      >
        <span className="flex items-center gap-2 min-w-0">
          <HelpCircle className="h-4 w-4 text-cyan-400 shrink-0" />
          <span className="text-xs font-semibold text-cyan-200 truncate">{title}</span>
          <span className="hidden sm:inline text-xs text-slate-400 truncate">— {summary}</span>
        </span>
        <motion.span
          animate={{ rotate: open ? 180 : 0 }}
          transition={{ duration: 0.2 }}
          className="text-slate-400 shrink-0"
        >
          <ChevronDown className="h-4 w-4" />
        </motion.span>
      </button>

      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.22, ease: crispEase }}
            className="overflow-hidden border-t border-cyan-500/15"
          >
            <div className="p-3.5 grid grid-cols-1 md:grid-cols-3 gap-2.5">
              {steps.map((step, i) => (
                <div
                  key={i}
                  className="rounded-lg bg-slate-900/75 border border-slate-800/90 p-2.5 space-y-1"
                >
                  <p className="flex items-center gap-1.5 text-xs font-semibold text-white">
                    <Sparkles className="h-3 w-3 text-cyan-400 shrink-0" />
                    <span>{i + 1}. {step.title}</span>
                  </p>
                  <p className="text-[11px] text-slate-300 leading-relaxed">{step.detail}</p>
                </div>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

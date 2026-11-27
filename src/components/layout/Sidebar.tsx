import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Activity,
  BookOpen,
  Bot,
  Briefcase,
  CheckSquare,
  Cpu,
  FolderGit2,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Settings,
  Sparkles,
  TrendingUp,
  Wallet,
  X,
} from 'lucide-react';
import { PomodoroTimer } from '../common/PomodoroTimer';
import { crispEase } from '../common/MotionPrimitives';
import type { NavSectionId } from '../../types/lifeos';

export interface NavItemConfig {
  id: NavSectionId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

export const SIDEBAR_NAV_ITEMS: NavItemConfig[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'aria', label: 'ARIA Assistant', icon: Bot },
  { id: 'life', label: 'My Life', icon: CheckSquare },
  { id: 'health', label: 'Health', icon: Activity },
  { id: 'education', label: 'Education', icon: GraduationCap },
  { id: 'gate', label: 'GATE Preparation', icon: BookOpen },
  { id: 'career', label: 'AI Career', icon: Briefcase },
  { id: 'skills', label: 'Skills', icon: TrendingUp },
  { id: 'finance', label: 'Finance', icon: Wallet },
  { id: 'growth', label: 'Personal Growth', icon: Sparkles },
  { id: 'projects', label: 'Projects', icon: FolderGit2 },
  { id: 'automation', label: 'Automation Centre', icon: Cpu },
  { id: 'settings', label: 'Settings', icon: Settings },
];

interface SidebarProps {
  activeSection: NavSectionId;
  onSelect: (id: NavSectionId) => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  todayFocus: string;
  pomodoroSessions: number;
  onCompletePomodoro: () => void;
  userName?: string;
  onSignOut?: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeSection,
  onSelect,
  mobileOpen,
  onCloseMobile,
  todayFocus,
  pomodoroSessions,
  onCompletePomodoro,
  userName,
  onSignOut,
}) => {
  const handlePick = (id: NavSectionId) => {
    onSelect(id);
    onCloseMobile();
  };

  const renderNavContent = (isMobileDrawer: boolean) => (
    <div className="flex h-full flex-col bg-[#070B16] border-r border-cyan-500/15">
      <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800/80">
        <div>
          <span className="font-display text-base font-bold tracking-tight text-white whitespace-nowrap">
            LIFE OS 360
          </span>
          <p className="text-[11px] text-slate-400">Personal AI Operating System</p>
        </div>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation menu"
          className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white lg:hidden"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <nav aria-label="Primary sections" className="min-h-0 flex-1 overflow-y-auto px-3 py-2 space-y-0.5">
        {SIDEBAR_NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeSection === item.id;
          return (
            <motion.button
              key={item.id}
              type="button"
              onClick={() => handlePick(item.id)}
              aria-current={active ? 'page' : undefined}
              whileHover={{ x: 3 }}
              whileTap={{ scale: 0.985 }}
              transition={{ duration: 0.14, ease: crispEase }}
              className={`relative flex w-full items-center gap-2.5 rounded-lg px-3 py-1.5 text-left text-[13px] font-medium transition-colors whitespace-nowrap ${
                active ? 'text-cyan-100' : 'text-slate-300 hover:text-white'
              }`}
            >
              {active && (
                <motion.span
                  layoutId={isMobileDrawer ? 'sidebar-active-mobile' : 'sidebar-active-desktop'}
                  transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                  className="absolute inset-0 rounded-lg bg-cyan-500/15 border border-cyan-400/35 shadow-[0_0_18px_-6px_rgba(34,211,238,0.45)]"
                />
              )}
              <Icon
                className={`relative z-10 h-4 w-4 shrink-0 transition-colors ${
                  active ? 'text-cyan-300' : 'text-slate-400'
                }`}
              />
              <span className="relative z-10 truncate">{item.label}</span>
            </motion.button>
          );
        })}
      </nav>

      <div className="shrink-0">
        <PomodoroTimer
          todayFocus={todayFocus}
          sessionsCompleted={pomodoroSessions}
          onCompleteFocusSession={onCompletePomodoro}
          onNavigateToDashboard={() => handlePick('dashboard')}
        />
      </div>

      {onSignOut && (
        <div className="shrink-0 border-t border-slate-800/80 px-3 py-2 flex items-center justify-between gap-2 bg-[#060913]">
          <span className="text-xs text-slate-400 truncate">{userName || 'Workspace User'}</span>
          <motion.button
            type="button"
            onClick={onSignOut}
            whileHover={{ scale: 1.03 }}
            whileTap={{ scale: 0.96 }}
            aria-label="Sign out"
            className="flex items-center gap-1 rounded-lg border border-slate-700/80 bg-slate-900 px-2.5 py-1 text-[11px] font-medium text-slate-300 hover:border-rose-400/50 hover:text-rose-200 whitespace-nowrap"
          >
            <LogOut className="h-3 w-3" />
            Sign Out
          </motion.button>
        </div>
      )}
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block lg:w-60 lg:h-full lg:shrink-0">{renderNavContent(false)}</aside>

      <AnimatePresence>
        {mobileOpen && (
          <div className="fixed inset-0 z-50 flex lg:hidden">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              className="fixed inset-0 bg-black/75 backdrop-blur-xs"
              onClick={onCloseMobile}
              aria-hidden="true"
            />
            <motion.aside
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ duration: 0.24, ease: crispEase }}
              className="relative z-10 w-64 max-w-[80vw] h-full"
            >
              {renderNavContent(true)}
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
    </>
  );
};

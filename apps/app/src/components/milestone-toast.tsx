'use client';

import { useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Dumbbell, PenLine, Zap, Award, Activity, Flame,
  Star, Trophy, BookOpen, Crown, TrendingUp, Target,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useAppStore } from '@/lib/store';

type IconDef = { icon: LucideIcon; color: string; glow: string };

const MILESTONE_ICONS: Record<string, IconDef> = {
  first_workout:   { icon: Dumbbell,   color: '#ef4444', glow: 'rgba(239,68,68,0.4)'   },
  first_journal:   { icon: PenLine,    color: '#3b82f6', glow: 'rgba(59,130,246,0.4)'  },
  locked_in:       { icon: Zap,        color: '#a855f7', glow: 'rgba(168,85,247,0.4)'  },
  week_workouts:   { icon: Award,      color: '#ef4444', glow: 'rgba(239,68,68,0.35)'  },
  steady_mind:     { icon: Activity,   color: '#3b82f6', glow: 'rgba(59,130,246,0.35)' },
  habit_builder:   { icon: Flame,      color: '#f97316', glow: 'rgba(249,115,22,0.4)'  },
  two_weeks:       { icon: Star,       color: '#eab308', glow: 'rgba(234,179,8,0.4)'   },
  month_strong:    { icon: Trophy,     color: '#f59e0b', glow: 'rgba(245,158,11,0.45)' },
  deep_reflection: { icon: BookOpen,   color: '#60a5fa', glow: 'rgba(96,165,250,0.35)' },
  unbroken:        { icon: Crown,      color: '#f59e0b', glow: 'rgba(245,158,11,0.5)'  },
  level_5:         { icon: TrendingUp, color: '#10b981', glow: 'rgba(16,185,129,0.4)'  },
  level_10:        { icon: Target,     color: '#f59e0b', glow: 'rgba(245,158,11,0.45)' },
};

export function MilestoneToast() {
  const pendingMilestone = useAppStore((s) => s.pendingMilestone);
  const dismissMilestone = useAppStore((s) => s.dismissMilestone);

  useEffect(() => {
    if (!pendingMilestone) return;
    const t = setTimeout(dismissMilestone, 8000);
    return () => clearTimeout(t);
  }, [pendingMilestone, dismissMilestone]);

  return (
    <AnimatePresence>
      {pendingMilestone && (
        <>
          {/* Backdrop */}
          <motion.div
            key="backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm"
            onClick={dismissMilestone}
          />

          {/* Card */}
          <motion.div
            key="card"
            initial={{ opacity: 0, scale: 0.88, y: 32 }}
            animate={{ opacity: 1, scale: 1,    y: 0  }}
            exit={{    opacity: 0, scale: 0.88, y: 32 }}
            transition={{ type: 'spring', damping: 22, stiffness: 300 }}
            className="fixed inset-x-4 bottom-24 z-50 mx-auto max-w-sm"
          >
            {(() => {
              const def   = MILESTONE_ICONS[pendingMilestone.id];
              const Icon  = def?.icon;
              const color = def?.color ?? '#f59e0b';
              const glow  = def?.glow  ?? 'rgba(245,158,11,0.4)';

              return (
                <div
                  className="rounded-2xl p-6 text-center"
                  style={{
                    background:    'rgba(255,255,255,0.05)',
                    backdropFilter:'blur(24px)',
                    WebkitBackdropFilter: 'blur(24px)',
                    border:        '1px solid rgba(255,255,255,0.10)',
                    boxShadow:     `0 0 0 1px rgba(255,255,255,0.04), 0 0 40px ${glow.replace(/[\d.]+\)$/, '0.12)')}, 0 24px 48px rgba(0,0,0,0.5)`,
                  }}
                >
                  {/* Icon badge */}
                  <div
                    className="w-16 h-16 rounded-2xl mx-auto mb-4 flex items-center justify-center"
                    style={{
                      background: `${color}18`,
                      border:     `1px solid ${color}30`,
                      boxShadow:  `0 0 24px ${glow}, inset 0 0 16px ${glow.replace(/[\d.]+\)$/, '0.10)')}`,
                    }}
                  >
                    {Icon && <Icon size={30} style={{ color, filter: `drop-shadow(0 0 6px ${glow})` }} />}
                  </div>

                  {/* Labels */}
                  <p
                    className="text-[11px] font-semibold uppercase tracking-widest mb-1"
                    style={{ color: '#f59e0b' }}
                  >
                    Achievement Unlocked
                  </p>
                  <h2 className="text-xl font-bold text-white mb-1">
                    {pendingMilestone.name}
                  </h2>
                  <p className="text-sm text-white/40 mb-5 leading-relaxed">
                    {pendingMilestone.description}
                  </p>

                  {/* Dismiss — glow-border style matching the rest of the app */}
                  <button
                    onClick={dismissMilestone}
                    className="w-full py-3 rounded-xl text-sm font-semibold transition-all"
                    style={{
                      background: 'rgba(245,158,11,0.08)',
                      border:     '1px solid rgba(245,158,11,0.35)',
                      color:      '#fcd34d',
                      boxShadow:  '0 0 16px rgba(245,158,11,0.15), inset 0 0 12px rgba(245,158,11,0.05)',
                    }}
                  >
                    Let's go
                  </button>
                </div>
              );
            })()}
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}

'use client';

import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import {
  Dumbbell,
  PenLine,
  Zap,
  Award,
  Activity,
  Flame,
  Star,
  Trophy,
  BookOpen,
  Crown,
  TrendingUp,
  Target,
} from 'lucide-react';
import { cn } from '@renova/ui/lib/utils';
import { useAppStore } from '@/lib/store';
import {
  getFlameColor,
  levelFromXP,
} from '@/lib/utils';
import { AnimatedFlame } from '@/components/animated-flame';
import type { FlameVariant } from '@/components/animated-flame';
import milestonesData from '@/data/milestones.json';
import type { LucideIcon } from 'lucide-react';

type MilestoneIcon = {
  icon: LucideIcon;
  color: string;
  glow: string;
};

const MILESTONE_ICONS: Record<
  string,
  MilestoneIcon
> = {
  first_workout: {
    icon: Dumbbell,
    color: '#ef4444',
    glow: 'rgba(239,68,68,0.35)',
  },
  first_journal: {
    icon: PenLine,
    color: '#3b82f6',
    glow: 'rgba(59,130,246,0.35)',
  },
  locked_in: {
    icon: Zap,
    color: '#a855f7',
    glow: 'rgba(168,85,247,0.35)',
  },
  week_workouts: {
    icon: Award,
    color: '#ef4444',
    glow: 'rgba(239,68,68,0.30)',
  },
  steady_mind: {
    icon: Activity,
    color: '#3b82f6',
    glow: 'rgba(59,130,246,0.30)',
  },
  habit_builder: {
    icon: Flame,
    color: '#f97316',
    glow: 'rgba(249,115,22,0.35)',
  },
  two_weeks: {
    icon: Star,
    color: '#eab308',
    glow: 'rgba(234,179,8,0.35)',
  },
  month_strong: {
    icon: Trophy,
    color: '#f59e0b',
    glow: 'rgba(245,158,11,0.40)',
  },
  deep_reflection: {
    icon: BookOpen,
    color: '#60a5fa',
    glow: 'rgba(96,165,250,0.30)',
  },
  unbroken: {
    icon: Crown,
    color: '#f59e0b',
    glow: 'rgba(245,158,11,0.45)',
  },
  level_5: {
    icon: TrendingUp,
    color: '#10b981',
    glow: 'rgba(16,185,129,0.35)',
  },
  level_10: {
    icon: Target,
    color: '#f59e0b',
    glow: 'rgba(245,158,11,0.40)',
  },
};

// Returns a red/blue opacity based on count — 0 workouts = very light, more = darker/richer
function goalColorOpacity(
  count: number,
  max = 30,
): number {
  return Math.min(
    0.12 + (count / max) * 0.55,
    0.67,
  );
}

export default function ProgressPage() {
  const [mounted, setMounted] = useState(false);
  const {
    totalXP,
    currentStreak,
    longestStreak,
    todayWorkoutDone,
    todayJournalDone,
    workoutLogs,
    journalEntries,
    achievements,
    profile,
  } = useAppStore();

  useEffect(() => {
    setMounted(true);
  }, []);
  if (!mounted) return null;

  const flameColor = getFlameColor(
    todayWorkoutDone,
    todayJournalDone,
  ) as FlameVariant;
  const { level, xpInLevel, xpToNext } =
    levelFromXP(totalXP);
  const xpPercent = Math.min(
    (xpInLevel / xpToNext) * 100,
    100,
  );
  const unlockedIds = new Set(
    achievements.map((a) => a.id),
  );

  const flameLabel = {
    red: 'Workout streak — keep going',
    blue: 'Journal streak — keep reflecting',
    purple:
      'STACK — body & mind both active today',
    none: 'Log a workout or journal to start your streak',
  }[flameColor];

  // Goal-based progress bar
  const primaryGoal =
    profile?.primaryGoal ??
    profile?.goal ??
    'general_health';
  const isWorkoutGoal = [
    'strength',
    'hypertrophy',
    'fat_loss',
    'endurance',
  ].includes(primaryGoal);
  const goalCount = isWorkoutGoal
    ? workoutLogs.length
    : journalEntries.length;
  const goalColor = isWorkoutGoal
    ? '#ef4444'
    : '#3b82f6';
  const goalOpacity = goalColorOpacity(goalCount);
  const goalLabel = isWorkoutGoal
    ? `${workoutLogs.length} workouts logged`
    : `${journalEntries.length} journal entries`;

  return (
    <div className="px-4 pt-10 pb-6 max-w-lg mx-auto space-y-5">
      <motion.div
        initial={{ opacity: 0, y: -8 }}
        animate={{ opacity: 1, y: 0 }}
      >
        <h1 className="text-xl font-bold text-foreground">
          Progress
        </h1>
      </motion.div>

      {/* Flame + streak */}
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ delay: 0.05 }}
        className="bg-white/3 border border-white/8 rounded-2xl p-6 text-center"
      >
        <div className="flex justify-center mb-3">
          <AnimatedFlame
            variant={flameColor}
            size="xl"
          />
        </div>
        <div>
          <span className="text-5xl font-black text-foreground">
            {currentStreak}
          </span>
          <span className="text-white/40 ml-2 text-lg">
            day streak
          </span>
        </div>
        <p className="text-xs text-white/40 mt-1">
          {flameLabel}
        </p>

        <div className="flex justify-center gap-6 mt-4">
          <div className="flex items-center gap-2">
            <div
              className={cn(
                'w-2.5 h-2.5 rounded-full',
                todayWorkoutDone
                  ? 'bg-red-500'
                  : 'bg-white/15',
              )}
            />
            <span className="text-xs text-white/40">
              Workout
            </span>
          </div>
          <div className="flex items-center gap-2">
            <div
              className={cn(
                'w-2.5 h-2.5 rounded-full',
                todayJournalDone
                  ? 'bg-blue-500'
                  : 'bg-white/15',
              )}
            />
            <span className="text-xs text-white/40">
              Journal
            </span>
          </div>
        </div>
      </motion.div>

      {/* Level & XP */}
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
        className="bg-white/3 border border-white/8 rounded-2xl p-5"
      >
        <div className="flex items-center justify-between mb-3">
          <div>
            <p className="text-xs text-white/40 uppercase tracking-widest font-medium">
              Level
            </p>
            <p className="text-4xl font-black text-foreground">
              {level}
            </p>
          </div>
          <div className="text-right">
            <p className="text-xs text-white/40">
              Total XP
            </p>
            <p className="text-xl font-bold text-amber-400">
              {totalXP}
            </p>
          </div>
        </div>
        <div className="h-2 bg-white/8 rounded-full overflow-hidden">
          <motion.div
            className="h-full rounded-full"
            style={{
              background:
                'linear-gradient(90deg, #f59e0b, #a855f7)',
            }}
            initial={{ width: 0 }}
            animate={{ width: `${xpPercent}%` }}
            transition={{
              duration: 0.8,
              delay: 0.3,
            }}
          />
        </div>
        <p className="text-xs text-white/30 mt-2">
          {xpInLevel} / {xpToNext} XP —{' '}
          {xpToNext - xpInLevel} to Level{' '}
          {level + 1}
        </p>
      </motion.div>

      {/* Goal progress bar */}
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.13 }}
        className="rounded-2xl p-5 border"
        style={{
          background: `rgba(${isWorkoutGoal ? '239,68,68' : '59,130,246'}, ${goalOpacity * 0.4})`,
          borderColor: `rgba(${isWorkoutGoal ? '239,68,68' : '59,130,246'}, ${goalOpacity})`,
        }}
      >
        <p
          className="text-xs uppercase tracking-widest font-medium mb-1"
          style={{ color: goalColor + 'aa' }}
        >
          Goal Progress
        </p>
        <p className="text-2xl font-black text-foreground">
          {goalCount}
        </p>
        <p
          className="text-xs mt-0.5"
          style={{ color: goalColor + '99' }}
        >
          {goalLabel}
        </p>
        <div
          className="h-1 rounded-full mt-3 overflow-hidden"
          style={{
            background: 'rgba(255,255,255,0.08)',
          }}
        >
          <motion.div
            className="h-full rounded-full"
            style={{ background: goalColor }}
            initial={{ width: 0 }}
            animate={{
              width: `${Math.min(goalColorOpacity(goalCount) * 120, 100)}%`,
            }}
            transition={{
              duration: 0.7,
              delay: 0.4,
            }}
          />
        </div>
      </motion.div>

      {/* Stats grid */}
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.15 }}
        className="grid grid-cols-3 gap-3"
      >
        <div className="bg-white/3 border border-red-500/15 rounded-2xl p-4 text-center">
          <p className="text-3xl font-black text-foreground">
            {workoutLogs.length}
          </p>
          <p className="text-xs text-white/40 mt-1">
            Workouts
          </p>
        </div>
        <div className="bg-white/3 border border-blue-500/15 rounded-2xl p-4 text-center">
          <p className="text-3xl font-black text-foreground">
            {journalEntries.length}
          </p>
          <p className="text-xs text-white/40 mt-1">
            Journals
          </p>
        </div>
        <div className="bg-white/3 border border-white/8 rounded-2xl p-4 text-center">
          <p className="text-3xl font-black text-foreground">
            {longestStreak}
          </p>
          <p className="text-xs text-white/40 mt-1">
            Best Streak
          </p>
        </div>
      </motion.div>

      {/* Achievements */}
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2 }}
      >
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-semibold text-foreground uppercase tracking-widest">
            Achievements
          </h2>
          <span className="text-xs text-white/30">
            {achievements.length}/
            {milestonesData.milestones.length}
          </span>
        </div>
        <div className="grid grid-cols-4 gap-2">
          {milestonesData.milestones.map((m) => {
            const unlocked = unlockedIds.has(
              m.id,
            );
            const iconDef = MILESTONE_ICONS[m.id];
            const IconComponent = iconDef?.icon;
            const color =
              iconDef?.color ?? '#f59e0b';
            const glow =
              iconDef?.glow ??
              'rgba(245,158,11,0.3)';

            return (
              <motion.div
                key={m.id}
                whileTap={{ scale: 0.92 }}
                className={cn(
                  'flex flex-col items-center gap-1.5 p-3 rounded-xl border text-center',
                  unlocked
                    ? 'bg-white/5 border-white/10'
                    : 'bg-white/2 border-white/4 opacity-30',
                )}
                style={
                  unlocked
                    ? {
                        boxShadow: `inset 0 0 20px ${glow}`,
                      }
                    : {}
                }
              >
                <div
                  className="w-7 h-7 rounded-lg flex items-center justify-center"
                  style={
                    unlocked
                      ? {
                          background: `${color}22`,
                          boxShadow: `0 0 10px ${glow}`,
                        }
                      : {
                          background:
                            'rgba(255,255,255,0.04)',
                        }
                  }
                >
                  {IconComponent && (
                    <IconComponent
                      size={14}
                      style={{
                        color: unlocked
                          ? color
                          : 'rgba(255,255,255,0.2)',
                      }}
                    />
                  )}
                </div>
                <span className="text-[9px] text-white/50 leading-tight">
                  {m.name}
                </span>
              </motion.div>
            );
          })}
        </div>
      </motion.div>
    </div>
  );
}

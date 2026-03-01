'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { motion } from 'motion/react';
import { CheckCircle2, TrendingUp, User, ChevronRight } from 'lucide-react';
import { cn } from '@renova/ui/lib/utils';
import { useAppStore } from '@/lib/store';
import { getFlameColor, levelFromXP } from '@/lib/utils';
import { AnimatedFlame } from '@/components/animated-flame';
import type { FlameVariant } from '@/components/animated-flame';
import { ActivityCalendar } from '@/components/activity-calendar';

export default function DashboardPage() {
  const [mounted, setMounted] = useState(false);
  const { profile, currentStreak, totalXP, todayWorkoutDone, todayJournalDone, workoutLogs, journalEntries, longestStreak, achievements } = useAppStore();

  useEffect(() => { setMounted(true); }, []);
  if (!mounted) return null;

  const flameColor = getFlameColor(todayWorkoutDone, todayJournalDone) as FlameVariant;
  const { level, xpInLevel, xpToNext } = levelFromXP(totalXP);
  const xpPercent = Math.min((xpInLevel / xpToNext) * 100, 100);

  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const dateStr = new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });

  const flameBorderStyle = {
    red: { borderColor: 'rgba(239,68,68,0.35)' },
    blue: { borderColor: 'rgba(59,130,246,0.35)' },
    purple: { borderColor: 'rgba(168,85,247,0.35)' },
    none: { borderColor: 'rgba(255,255,255,0.08)' },
  }[flameColor];

  const streakLabel = {
    red: 'Workout streak',
    blue: 'Journal streak',
    purple: 'FLARE streak — body & mind',
    none: 'Start a streak today',
  }[flameColor];

  return (
    <div className="px-4 pt-12 pb-4 space-y-4 max-w-lg mx-auto">
      {/* Header */}
      <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }}>
        <p className="text-xs text-white/40 uppercase tracking-widest">{dateStr}</p>
        <h1 className="text-2xl font-bold text-foreground mt-0.5">
          {greeting}, {profile?.name ?? 'there'}
        </h1>
      </motion.div>

      {/* Streak card */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.05 }}
        className="bg-white/5 backdrop-blur-xl border rounded-2xl p-5"
        style={flameBorderStyle}
      >
        <div className="flex items-center justify-between">
          <div className="flex-1">
            <p className="text-xs text-white/40 uppercase tracking-widest font-medium">Current Streak</p>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="text-5xl font-black text-foreground">{currentStreak}</span>
              <span className="text-white/50 text-base">{currentStreak === 1 ? 'day' : 'days'}</span>
            </div>
            <p className="text-xs text-white/40 mt-1">{streakLabel}</p>
          </div>
          <AnimatedFlame variant={flameColor} size="lg" />
        </div>

        <div className="flex gap-5 mt-4 pt-4 border-t border-white/8">
          <div className="flex items-center gap-2">
            {todayWorkoutDone
              ? <CheckCircle2 size={14} className="text-red-400" />
              : <div className="w-3.5 h-3.5 rounded-full border border-white/20" />}
            <span className="text-xs text-white/50">Workout</span>
          </div>
          <div className="flex items-center gap-2">
            {todayJournalDone
              ? <CheckCircle2 size={14} className="text-blue-400" />
              : <div className="w-3.5 h-3.5 rounded-full border border-white/20" />}
            <span className="text-xs text-white/50">Journal</span>
          </div>
        </div>
      </motion.div>

      {/* XP bar */}
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
        className="bg-white/5 border border-white/8 rounded-2xl p-4"
      >
        <div className="flex items-center justify-between mb-2.5">
          <span className="text-sm font-semibold text-foreground">Level {level}</span>
          <span className="text-xs text-amber-400 font-medium">{totalXP} XP</span>
        </div>
        <div className="h-1.5 bg-white/10 rounded-full overflow-hidden">
          <motion.div
            className="h-full rounded-full"
            style={{ background: 'linear-gradient(90deg, #f59e0b, #a855f7)' }}
            initial={{ width: 0 }}
            animate={{ width: `${xpPercent}%` }}
            transition={{ duration: 0.8, delay: 0.3 }}
          />
        </div>
        <p className="text-xs text-white/30 mt-1.5">{xpInLevel} / {xpToNext} XP to Level {level + 1}</p>
      </motion.div>

      {/* Quick action cards */}
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.15 }}
        className="grid grid-cols-2 gap-3"
      >
        <Link href="/workout" className="block">
          <div className={cn(
            'border rounded-2xl p-4 flex flex-col gap-2.5 transition-colors active:bg-white/10',
            todayWorkoutDone ? 'bg-red-500/10 border-red-500/30' : 'bg-white/5 border-white/8',
          )}>
            <div className="flex items-start justify-between">
              <AnimatedFlame variant="red" size="sm" />
              {todayWorkoutDone && <CheckCircle2 size={14} className="text-red-400 mt-0.5" />}
            </div>
            <div>
              <span className="text-sm font-semibold text-foreground block">
                {todayWorkoutDone ? 'Workout Done' : 'Start Training'}
              </span>
              <span className="text-xs text-white/40">+50 XP</span>
            </div>
          </div>
        </Link>

        <Link href="/journal" className="block">
          <div className={cn(
            'border rounded-2xl p-4 flex flex-col gap-2.5 transition-colors active:bg-white/10',
            todayJournalDone ? 'bg-blue-500/10 border-blue-500/30' : 'bg-white/5 border-white/8',
          )}>
            <div className="flex items-start justify-between">
              <AnimatedFlame variant="blue" size="sm" />
              {todayJournalDone && <CheckCircle2 size={14} className="text-blue-400 mt-0.5" />}
            </div>
            <div>
              <span className="text-sm font-semibold text-foreground block">
                {todayJournalDone ? 'Journal Done' : 'Open Journal'}
              </span>
              <span className="text-xs text-white/40">+30 XP</span>
            </div>
          </div>
        </Link>
      </motion.div>

      {/* FLARE bonus */}
      {(!todayWorkoutDone || !todayJournalDone) ? (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.2 }}
          className="bg-purple-500/8 border border-purple-500/15 rounded-2xl p-4"
        >
          <p className="text-xs text-purple-300 text-center leading-relaxed">
            Do both today → unlock FLARE and earn <span className="font-bold">+80 bonus XP</span>
          </p>
        </motion.div>
      ) : (
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="flex items-center justify-center gap-3 bg-purple-500/15 border border-purple-500/30 rounded-2xl p-4"
        >
          <AnimatedFlame variant="purple" size="sm" />
          <p className="text-sm text-purple-300 font-semibold">FLARE unlocked — crushing it today</p>
        </motion.div>
      )}

      {/* Activity calendar */}
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.22 }}
        className="bg-white/3 border border-white/8 rounded-2xl p-5"
      >
        <h2 className="text-xs font-semibold text-white/40 uppercase tracking-widest mb-4">Activity</h2>
        <ActivityCalendar />
      </motion.div>

      {/* Progress & Account quick links */}
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.25 }}
        className="grid grid-cols-2 gap-3 pt-1"
      >
        <Link href="/progress" className="flex items-center gap-3 bg-white/5 border border-white/8 rounded-2xl p-4">
          <TrendingUp size={18} className="text-amber-400 shrink-0" />
          <div className="min-w-0">
            <p className="text-xs font-semibold text-foreground">Progress</p>
            <p className="text-xs text-white/40 truncate">{workoutLogs.length}W · {journalEntries.length}J · {longestStreak}d best</p>
          </div>
          <ChevronRight size={14} className="text-white/20 shrink-0 ml-auto" />
        </Link>

        <Link href="/account" className="flex items-center gap-3 bg-white/5 border border-white/8 rounded-2xl p-4">
          <User size={18} className="text-white/50 shrink-0" />
          <div className="min-w-0">
            <p className="text-xs font-semibold text-foreground">Account</p>
            <p className="text-xs text-white/40 truncate">{achievements.length}/12 achievements</p>
          </div>
          <ChevronRight size={14} className="text-white/20 shrink-0 ml-auto" />
        </Link>
      </motion.div>
    </div>
  );
}

'use client';

import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import {
  RotateCcw, Trophy,
  Dumbbell, PenLine, Zap, Award, Activity, Flame,
  Star, BookOpen, Crown, TrendingUp, Target,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useAppStore } from '@/lib/store';
import { levelFromXP, goalLabel, experienceLabel } from '@/lib/utils';
import type { Profile } from '@/lib/types';

type IconDef = { icon: LucideIcon; color: string; glow: string };
const MILESTONE_ICONS: Record<string, IconDef> = {
  first_workout:   { icon: Dumbbell,   color: '#ef4444', glow: 'rgba(239,68,68,0.4)' },
  first_journal:   { icon: PenLine,    color: '#3b82f6', glow: 'rgba(59,130,246,0.4)' },
  locked_in:       { icon: Zap,        color: '#a855f7', glow: 'rgba(168,85,247,0.4)' },
  week_workouts:   { icon: Award,      color: '#ef4444', glow: 'rgba(239,68,68,0.35)' },
  steady_mind:     { icon: Activity,   color: '#3b82f6', glow: 'rgba(59,130,246,0.35)' },
  habit_builder:   { icon: Flame,      color: '#f97316', glow: 'rgba(249,115,22,0.4)' },
  two_weeks:       { icon: Star,       color: '#eab308', glow: 'rgba(234,179,8,0.4)' },
  month_strong:    { icon: Trophy,     color: '#f59e0b', glow: 'rgba(245,158,11,0.45)' },
  deep_reflection: { icon: BookOpen,   color: '#60a5fa', glow: 'rgba(96,165,250,0.35)' },
  unbroken:        { icon: Crown,      color: '#f59e0b', glow: 'rgba(245,158,11,0.5)' },
  level_5:         { icon: TrendingUp, color: '#10b981', glow: 'rgba(16,185,129,0.4)' },
  level_10:        { icon: Target,     color: '#f59e0b', glow: 'rgba(245,158,11,0.45)' },
};

function computeBMI(profile: Profile): { bmi: number; label: string } | null {
  const w = parseFloat(profile.weightValue);
  const h = parseFloat(profile.heightValue);
  if (isNaN(w) || isNaN(h) || w <= 0 || h <= 0) return null;
  const wKg = profile.weightUnit === 'kg' ? w : w * 0.453592;
  const hM = profile.heightUnit === 'cm' ? h / 100 : h * 0.3048;
  const bmi = wKg / (hM * hM);
  const label = bmi < 18.5 ? 'Underweight' : bmi < 25 ? 'Healthy' : bmi < 30 ? 'Overweight' : 'Obese';
  return { bmi, label };
}

export default function AccountPage() {
  const [mounted, setMounted] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const { profile, totalXP, workoutLogs, journalEntries, longestStreak, currentStreak, achievements, resetAll } = useAppStore();

  useEffect(() => { setMounted(true); }, []);
  if (!mounted) return null;

  const { level } = levelFromXP(totalXP);
  const bmiData = profile ? computeBMI(profile as NonNullable<typeof profile>) : null;

  function handleReset() {
    if (!confirmReset) { setConfirmReset(true); return; }
    resetAll();
    setConfirmReset(false);
    window.location.replace('/onboarding');
  }

  const heightDisplay = profile
    ? `${profile.heightValue} ${profile.heightUnit}`
    : '—';
  const weightDisplay = profile
    ? `${profile.weightValue} ${profile.weightUnit}`
    : '—';

  return (
    <div className="px-4 pt-10 pb-6 max-w-lg mx-auto space-y-5">
      <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }}>
        <h1 className="text-xl font-bold text-foreground">Account</h1>
      </motion.div>

      {/* Profile card */}
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.05 }}
        className="bg-white/5 border border-white/8 rounded-2xl p-6"
      >
        <div className="flex items-center gap-4">
          <div
            className="w-16 h-16 rounded-full flex items-center justify-center text-2xl font-black text-white shrink-0"
            style={{ background: 'linear-gradient(135deg, #ef4444, #a855f7, #3b82f6)' }}
          >
            {profile?.name?.charAt(0).toUpperCase() ?? '?'}
          </div>
          <div>
            <h2 className="text-xl font-bold text-foreground">{profile?.name ?? 'You'}</h2>
            <p className="text-sm text-white/40">Level {level} · {totalXP} XP</p>
          </div>
        </div>

        {profile && (
          <div className="grid grid-cols-3 gap-3 mt-5 pt-5 border-t border-white/8">
            {[
              { label: 'Age', value: profile.age || '—' },
              { label: 'Height', value: heightDisplay },
              { label: 'Weight', value: weightDisplay },
            ].map(({ label, value }) => (
              <div key={label} className="text-center">
                <p className="text-sm font-semibold text-foreground">{value}</p>
                <p className="text-xs text-white/40 mt-0.5">{label}</p>
              </div>
            ))}
          </div>
        )}

        {bmiData && (
          <div className={`mt-4 rounded-xl p-3 text-center text-xs border ${
            bmiData.bmi < 18.5 || bmiData.bmi >= 30
              ? 'bg-amber-500/10 border-amber-500/25 text-amber-300'
              : 'bg-white/5 border-white/8 text-white/40'
          }`}>
            BMI {bmiData.bmi.toFixed(1)} — {bmiData.label}
            {(bmiData.bmi < 18.5 || bmiData.bmi >= 30) && ' · Consider speaking with a healthcare provider'}
          </div>
        )}
      </motion.div>

      {/* Stats */}
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
        className="bg-white/5 border border-white/8 rounded-2xl p-5"
      >
        <h3 className="text-xs text-white/40 uppercase tracking-widest font-medium mb-4">Lifetime Stats</h3>
        <div className="space-y-3">
          {[
            { label: 'Total Workouts', value: workoutLogs.length },
            { label: 'Journal Entries', value: journalEntries.length },
            { label: 'Best Streak', value: `${longestStreak} days` },
            { label: 'Current Streak', value: `${currentStreak} days` },
            { label: 'Achievements', value: `${achievements.length} / 12` },
          ].map(({ label, value }) => (
            <div key={label} className="flex items-center justify-between">
              <span className="text-sm text-white/50">{label}</span>
              <span className="text-sm font-semibold text-foreground">{value}</span>
            </div>
          ))}
        </div>
      </motion.div>

      {/* Profile details */}
      {profile && (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.15 }}
          className="bg-white/5 border border-white/8 rounded-2xl p-5"
        >
          <h3 className="text-xs text-white/40 uppercase tracking-widest font-medium mb-4">Your Profile</h3>
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm text-white/50">Primary Goal</span>
              <span className="text-sm font-semibold text-foreground">{goalLabel(profile.primaryGoal ?? profile.goal)}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm text-white/50">Experience</span>
              <span className="text-sm font-semibold text-foreground">{experienceLabel(profile.experience)}</span>
            </div>
            {profile.why.length > 0 && (
              <div>
                <p className="text-sm text-white/50 mb-2">Motivations</p>
                <div className="flex flex-wrap gap-1.5">
                  {profile.why.map((w) => (
                    <span key={w} className="text-xs px-2.5 py-1 rounded-full bg-white/8 border border-white/8 text-white/40">{w}</span>
                  ))}
                </div>
              </div>
            )}
          </div>
        </motion.div>
      )}

      {/* Achievements */}
      {achievements.length > 0 && (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="bg-white/5 border border-white/8 rounded-2xl p-5"
        >
          <div className="flex items-center gap-2 mb-3">
            <Trophy size={14} className="text-amber-400" />
            <h3 className="text-xs text-white/40 uppercase tracking-widest font-medium">Recent Achievements</h3>
          </div>
          <div className="space-y-2.5">
            {achievements.slice(-3).reverse().map((a) => {
              const def = MILESTONE_ICONS[a.id];
              const IconComponent = def?.icon;
              const color = def?.color ?? '#f59e0b';
              const glow = def?.glow ?? 'rgba(245,158,11,0.4)';
              return (
                <div key={a.id} className="flex items-center gap-3">
                  <div
                    className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                    style={{ background: `${color}20`, boxShadow: `0 0 10px ${glow}` }}
                  >
                    {IconComponent && <IconComponent size={16} style={{ color }} />}
                  </div>
                  <div>
                    <p className="text-sm font-medium text-foreground">{a.name}</p>
                    <p className="text-xs text-white/40">{a.description}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </motion.div>
      )}

      {/* Reset */}
      <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.25 }}>
        <button
          onClick={handleReset}
          className="w-full flex items-center justify-center gap-2 py-3.5 rounded-2xl border border-red-500/15 bg-red-500/5 text-red-400/70 text-sm font-medium transition-colors hover:bg-red-500/10"
        >
          <RotateCcw size={14} />
          {confirmReset ? 'Tap again to confirm — this cannot be undone' : 'Reset All Data'}
        </button>
      </motion.div>
    </div>
  );
}

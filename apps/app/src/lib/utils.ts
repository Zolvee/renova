import type { FlameColor } from './types';

export function getTodayKey(): string {
  return new Date().toISOString().slice(0, 10);
}

export function daysBetween(a: string, b: string): number {
  const da = new Date(a).getTime();
  const db = new Date(b).getTime();
  return Math.abs(Math.round((da - db) / (1000 * 60 * 60 * 24)));
}

export function levelFromXP(xp: number): { level: number; xpInLevel: number; xpToNext: number } {
  const BASE = 100;
  const GROWTH = 1.2;
  let level = 1;
  let threshold = BASE;
  let cumulative = 0;
  while (xp >= cumulative + threshold) {
    cumulative += threshold;
    level++;
    threshold = Math.round(BASE * Math.pow(GROWTH, level - 1));
  }
  return { level, xpInLevel: xp - cumulative, xpToNext: threshold };
}

export function getFlameColor(workoutDone: boolean, journalDone: boolean): FlameColor {
  if (workoutDone && journalDone) return 'purple';
  if (workoutDone) return 'red';
  if (journalDone) return 'blue';
  return 'none';
}

export function getLastActiveDay(
  lastWorkoutDay: string | null,
  lastJournalDay: string | null,
): string | null {
  if (!lastWorkoutDay && !lastJournalDay) return null;
  if (!lastWorkoutDay) return lastJournalDay;
  if (!lastJournalDay) return lastWorkoutDay;
  return lastWorkoutDay > lastJournalDay ? lastWorkoutDay : lastJournalDay;
}

export function goalLabel(goal: string): string {
  const map: Record<string, string> = {
    strength: 'Build Strength',
    hypertrophy: 'Build Muscle',
    fat_loss: 'Fat Loss',
    general_health: 'General Health',
    endurance: 'Endurance',
  };
  return map[goal] ?? goal;
}

export function experienceLabel(exp: string): string {
  const map: Record<string, string> = {
    beginner: 'Beginner',
    intermediate: 'Intermediate',
    advanced: 'Advanced',
  };
  return map[exp] ?? exp;
}

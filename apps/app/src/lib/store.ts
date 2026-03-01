import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type {
  Profile, WorkoutLog, JournalEntry, Achievement, CoachSession,
  ExerciseBest, WorkoutPlan,
} from './types';
import { getTodayKey, daysBetween, getLastActiveDay, levelFromXP } from './utils';
import milestonesData from '@/data/milestones.json';

interface AppState {
  hasOnboarded: boolean;
  profile: Profile | null;
  selectedPlanId: string;
  customPlans: WorkoutPlan[];
  workoutLogs: WorkoutLog[];
  journalEntries: JournalEntry[];
  exerciseBests: Record<string, ExerciseBest>;   // key = exercise name normalized
  totalXP: number;
  achievements: Achievement[];
  pendingMilestone: Achievement | null;
  pendingLevelUp: number | null;
  todayKey: string;
  todayWorkoutDone: boolean;
  todayJournalDone: boolean;
  currentStreak: number;
  longestStreak: number;
  lastWorkoutDay: string | null;
  lastJournalDay: string | null;
  coachSessions: CoachSession[];
}

interface AppActions {
  completeOnboarding: (profile: Profile, planId: string) => void;
  setSelectedPlanId: (planId: string) => void;
  logWorkout: (exerciseSets?: Record<string, Array<{ weight: number; reps: number }>>) => void;
  logJournal: (entry: Omit<JournalEntry, 'id' | 'date' | 'xpEarned'>) => void;
  editJournalEntry: (id: string, updates: Partial<Pick<JournalEntry, 'content' | 'mood' | 'energy'>>) => void;
  dismissMilestone: () => void;
  dismissLevelUp: () => void;
  saveCoachSession: (messages: CoachSession['messages']) => void;
  addCustomPlan: (plan: WorkoutPlan) => void;
  syncDay: () => void;
  resetAll: () => void;
}

type AppStore = AppState & AppActions;

function findNewMilestone(state: AppState, overrides: Partial<AppState> = {}): Achievement | null {
  const merged = { ...state, ...overrides };
  const seenIds = new Set([
    ...merged.achievements.map((a) => a.id),
    ...(merged.pendingMilestone ? [merged.pendingMilestone.id] : []),
  ]);
  const totalWorkouts = merged.workoutLogs.length;
  const totalJournals = merged.journalEntries.length;
  const { currentStreak, todayWorkoutDone, todayJournalDone, totalXP } = merged;
  const { level } = levelFromXP(totalXP);
  for (const m of milestonesData.milestones) {
    if (seenIds.has(m.id)) continue;
    let met = false;
    if (m.trigger === 'workouts_1' && totalWorkouts >= 1) met = true;
    else if (m.trigger === 'journals_1' && totalJournals >= 1) met = true;
    else if (m.trigger === 'workouts_7' && totalWorkouts >= 7) met = true;
    else if (m.trigger === 'journals_7' && totalJournals >= 7) met = true;
    else if (m.trigger === 'streak_7' && currentStreak >= 7) met = true;
    else if (m.trigger === 'both_today' && todayWorkoutDone && todayJournalDone) met = true;
    else if (m.trigger === 'streak_14' && currentStreak >= 14) met = true;
    else if (m.trigger === 'streak_30' && currentStreak >= 30) met = true;
    else if (m.trigger === 'journals_30' && totalJournals >= 30) met = true;
    else if (m.trigger === 'streak_90' && currentStreak >= 90) met = true;
    else if (m.trigger === 'level_5' && level >= 5) met = true;
    else if (m.trigger === 'level_10' && level >= 10) met = true;
    if (met) return { id: m.id, name: m.name, description: m.description, icon: m.icon, unlockedAt: getTodayKey() };
  }
  return null;
}

function calcNewStreak(state: AppState, today: string, isNewDay: boolean): number {
  if (!isNewDay && state.currentStreak > 0) return state.currentStreak;
  const lastActive = getLastActiveDay(state.lastWorkoutDay, state.lastJournalDay);
  if (!lastActive) return 1;
  const gap = daysBetween(lastActive, today);
  return gap <= 1 ? state.currentStreak + 1 : 1;
}

// Normalize exercise name for keying
function normExercise(name: string) {
  return name.trim().toLowerCase();
}

const initialState: AppState = {
  hasOnboarded: false,
  profile: null,
  selectedPlanId: 'beginner-full-body',
  customPlans: [],
  workoutLogs: [],
  journalEntries: [],
  exerciseBests: {},
  totalXP: 0,
  achievements: [],
  pendingMilestone: null,
  pendingLevelUp: null,
  todayKey: getTodayKey(),
  todayWorkoutDone: false,
  todayJournalDone: false,
  currentStreak: 0,
  longestStreak: 0,
  lastWorkoutDay: null,
  lastJournalDay: null,
  coachSessions: [],
};

export const useAppStore = create<AppStore>()(
  persist(
    (set, get) => ({
      ...initialState,

      completeOnboarding: (profile, planId) => {
        set({ hasOnboarded: true, profile, selectedPlanId: planId });
      },

      setSelectedPlanId: (planId) => {
        set({ selectedPlanId: planId });
      },

      logWorkout: (exerciseSets) => {
        const state = get();
        const today = getTodayKey();
        if (state.todayWorkoutDone && state.todayKey === today) return;

        const isNewDay = state.todayKey !== today;
        const journalDoneToday = isNewDay ? false : state.todayJournalDone;
        const newStreak = calcNewStreak(state, today, isNewDay);
        const newLongest = Math.max(newStreak, state.longestStreak);

        const WORKOUT_XP = 50;
        const bonusXP = journalDoneToday ? 80 : 0;
        const newTotalXP = state.totalXP + WORKOUT_XP + bonusXP;

        const prevLevel = levelFromXP(state.totalXP).level;
        const newLevel = levelFromXP(newTotalXP).level;

        // Update exercise bests from session data
        const newBests = { ...state.exerciseBests };
        if (exerciseSets) {
          for (const [rawName, sets] of Object.entries(exerciseSets)) {
            if (!sets.length) continue;
            const key = normExercise(rawName);
            // Top set: highest weight; if tied, most reps
            const topSet = sets.reduce((best, s) =>
              s.weight > best.weight || (s.weight === best.weight && s.reps > best.reps) ? s : best
            );
            const existing = newBests[key];
            if (!existing || topSet.weight > existing.weight || (topSet.weight === existing.weight && topSet.reps > existing.reps)) {
              newBests[key] = { weight: topSet.weight, reps: topSet.reps, date: today };
            }
          }
        }

        const newLog: WorkoutLog = {
          id: `w-${Date.now()}`,
          date: today,
          planName: state.selectedPlanId,
          duration: 45,
          xpEarned: WORKOUT_XP + bonusXP,
          exerciseSets,
        };

        const nextState: AppState = {
          ...state,
          workoutLogs: [...state.workoutLogs, newLog],
          exerciseBests: newBests,
          totalXP: newTotalXP,
          todayKey: today,
          todayWorkoutDone: true,
          todayJournalDone: journalDoneToday,
          currentStreak: newStreak,
          longestStreak: newLongest,
          lastWorkoutDay: today,
        };

        const milestone = findNewMilestone(nextState, { todayWorkoutDone: true });
        set({
          ...nextState,
          pendingMilestone: milestone ?? state.pendingMilestone,
          pendingLevelUp: newLevel > prevLevel ? newLevel : state.pendingLevelUp,
        });
      },

      logJournal: (entryData) => {
        const state = get();
        const today = getTodayKey();
        if (state.todayJournalDone && state.todayKey === today) return;

        const isNewDay = state.todayKey !== today;
        const workoutDoneToday = isNewDay ? false : state.todayWorkoutDone;
        const newStreak = calcNewStreak(state, today, isNewDay);
        const newLongest = Math.max(newStreak, state.longestStreak);

        const JOURNAL_XP = 30;
        const bonusXP = workoutDoneToday ? 80 : 0;
        const newTotalXP = state.totalXP + JOURNAL_XP + bonusXP;
        const prevLevel = levelFromXP(state.totalXP).level;
        const newLevel = levelFromXP(newTotalXP).level;

        const newEntry: JournalEntry = {
          id: `j-${Date.now()}`,
          date: today,
          ...entryData,
          xpEarned: JOURNAL_XP + bonusXP,
        };

        const nextState: AppState = {
          ...state,
          journalEntries: [...state.journalEntries, newEntry],
          totalXP: newTotalXP,
          todayKey: today,
          todayWorkoutDone: workoutDoneToday,
          todayJournalDone: true,
          currentStreak: newStreak,
          longestStreak: newLongest,
          lastJournalDay: today,
        };

        const milestone = findNewMilestone(nextState, { todayJournalDone: true });
        set({
          ...nextState,
          pendingMilestone: milestone ?? state.pendingMilestone,
          pendingLevelUp: newLevel > prevLevel ? newLevel : state.pendingLevelUp,
        });
      },

      editJournalEntry: (id, updates) => {
        set((state) => ({
          journalEntries: state.journalEntries.map((e) =>
            e.id === id ? { ...e, ...updates } : e
          ),
        }));
      },

      dismissMilestone: () => {
        const { pendingMilestone, achievements } = get();
        if (!pendingMilestone) return;
        set({ pendingMilestone: null, achievements: [...achievements, pendingMilestone] });
      },

      dismissLevelUp: () => {
        set({ pendingLevelUp: null });
      },

      saveCoachSession: (messages) => {
        const { coachSessions } = get();
        const session: CoachSession = { id: `cs-${Date.now()}`, date: getTodayKey(), messages };
        set({ coachSessions: [session, ...coachSessions].slice(0, 20) });
      },

      addCustomPlan: (plan) => {
        set((state) => ({ customPlans: [...state.customPlans, plan] }));
      },

      syncDay: () => {
        const { todayKey } = get();
        const today = getTodayKey();
        if (todayKey !== today) {
          set({ todayKey: today, todayWorkoutDone: false, todayJournalDone: false });
        }
      },

      resetAll: () => {
        set({ ...initialState, todayKey: getTodayKey() });
      },
    }),
    { name: 'renova-store' },
  ),
);

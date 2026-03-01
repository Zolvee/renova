export type Goal = 'strength' | 'hypertrophy' | 'fat_loss' | 'general_health' | 'endurance';
export type Experience = 'beginner' | 'intermediate' | 'advanced';
export type FlameColor = 'red' | 'blue' | 'purple' | 'none';

export interface Profile {
  name: string;
  age: string;
  heightValue: string;
  heightUnit: 'cm' | 'ft';
  weightValue: string;
  weightUnit: 'kg' | 'lbs';
  goal: Goal;
  experience: Experience;
  why: string[];
  primaryGoal: Goal;
  specificGoal?: string;        // e.g. "squat 3x8" or "bench press 3x5"
  limitations: string[];
  limitationsOther: string;
}

export interface CoachSession {
  id: string;
  date: string;
  messages: { role: 'user' | 'assistant'; content: string }[];
}

export interface ExerciseBest {
  weight: number;
  reps: number;
  date: string;
}

export interface WorkoutExercise {
  name: string;
  sets: number;
  reps: string;
  rest: string;
  target: string;
  cue: string;
}

export interface WorkoutDay {
  dayNumber: number;
  name: string;
  exercises: WorkoutExercise[];
}

export interface WorkoutPlan {
  id: string;
  name: string;
  goal: string;
  experience: string;
  daysPerWeek: number;
  isCustom?: boolean;
  days: WorkoutDay[];
}

export interface WorkoutLog {
  id: string;
  date: string;
  planName: string;
  duration: number;
  xpEarned: number;
  // optional: logged set data per exercise  key = normalized exercise name
  exerciseSets?: Record<string, Array<{ weight: number; reps: number }>>;
}

export interface JournalEntry {
  id: string;
  date: string;
  mood: number;
  energy: number;
  content: string;
  prompt?: string;
  xpEarned: number;
}

export interface Achievement {
  id: string;
  name: string;
  description: string;
  icon: string;
  unlockedAt: string;
}

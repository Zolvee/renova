'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  ChevronDown, ChevronLeft, ChevronRight, ChevronUp,
  CheckCircle2, Plus, Video, Trophy, Trash2, Sparkles,
  FileText, X, Send,
} from 'lucide-react';
import { Button } from '@renova/ui/components/button';
import { cn } from '@renova/ui/lib/utils';
import { useAppStore } from '@/lib/store';
import type { WorkoutPlan } from '@/lib/types';
import workoutsData from '@/data/workouts.json';
import quotesData from '@/data/quotes.json';

type Exercise = { name: string; sets: number; reps: string; rest: string; target: string; cue: string };
type Day = { dayNumber: number; name: string; exercises: Exercise[] };
type Plan = { id: string; name: string; daysPerWeek: number; days: Day[] };

type SessionExercise = {
  name: string;
  plannedSets: number;
  plannedReps: string;
  target: string;
  cue: string;
  sets: Array<{ weight: string; reps: string }>;
  notes: string;
};

type View = 'main' | 'choose' | 'session' | 'blank' | 'saved' | 'critique' | 'routine' | 'import' | 'aiRoutine' | 'savedRoutine' | 'savedDay' | 'savedExercise';

type AiMessage = { role: 'user' | 'assistant'; content: string };

const CRITIQUE_EXERCISES = [
  { name: 'Barbell Back Squat', cues: ['Brace core tight', 'Break at hips and knees together', 'Drive through heels', 'Keep chest up'] },
  { name: 'Straight-Leg Deadlift', cues: ['Hinge at hips — not the lower back', 'Soft bend in knees', 'Bar stays close to legs', 'Neutral spine throughout'] },
  { name: 'Dumbbell Shoulder Press', cues: ['Stack bar/dumbbells over spine', 'Don\'t flare elbows wide', 'Full lockout overhead', 'Brace core — no lower-back arch'] },
];

function normExercise(name: string) {
  return name.trim().toLowerCase();
}

function getWorkoutQuote(): string {
  const gymQuotes = quotesData.quotes.filter((q) => q.category === 'gym');
  const now = new Date();
  const dayOfYear = Math.floor(
    (now.getTime() - new Date(now.getFullYear(), 0, 0).getTime()) / 86400000,
  );
  return gymQuotes[dayOfYear % gymQuotes.length]?.text ?? '';
}

// ── SetRow: weight + reps inputs for a single set ──────────────────────────
function SetRow({
  setIndex,
  value,
  onChange,
  isPR,
}: {
  setIndex: number;
  value: { weight: string; reps: string };
  onChange: (val: { weight: string; reps: string }) => void;
  isPR: boolean;
}) {
  return (
    <div className="flex items-center gap-2">
      <span className="text-xs text-white/30 w-6 shrink-0 text-center">{setIndex + 1}</span>
      <div className="flex-1 flex gap-2">
        <div className="flex-1 relative">
          <input
            type="number"
            inputMode="decimal"
            placeholder="lbs"
            value={value.weight}
            onChange={(e) => onChange({ ...value, weight: e.target.value })}
            className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm text-foreground placeholder:text-white/20 focus:outline-none focus:border-red-500/50 text-center"
          />
        </div>
        <div className="flex-1 relative">
          <input
            type="number"
            inputMode="numeric"
            placeholder="reps"
            value={value.reps}
            onChange={(e) => onChange({ ...value, reps: e.target.value })}
            className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm text-foreground placeholder:text-white/20 focus:outline-none focus:border-red-500/50 text-center"
          />
        </div>
      </div>
      {isPR && (
        <motion.div
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          className="shrink-0"
        >
          <Trophy size={14} className="text-amber-400" />
        </motion.div>
      )}
      {!isPR && <div className="w-[14px] shrink-0" />}
    </div>
  );
}

// ── SessionExerciseCard: full set-tracking card ─────────────────────────────
function SessionExerciseCard({
  exercise,
  exerciseBests,
  onChange,
}: {
  exercise: SessionExercise;
  exerciseBests: Record<string, { weight: number; reps: number; date: string }>;
  onChange: (updated: SessionExercise) => void;
}) {
  const [open, setOpen] = useState(true);
  const key = normExercise(exercise.name);
  const best = exerciseBests[key];

  function updateSet(i: number, val: { weight: string; reps: string }) {
    const newSets = [...exercise.sets];
    newSets[i] = val;
    onChange({ ...exercise, sets: newSets });
  }

  function addSet() {
    onChange({ ...exercise, sets: [...exercise.sets, { weight: '', reps: '' }] });
  }

  function removeSet(i: number) {
    if (exercise.sets.length <= 1) return;
    const newSets = exercise.sets.filter((_, idx) => idx !== i);
    onChange({ ...exercise, sets: newSets });
  }

  function isSetPR(set: { weight: string; reps: string }): boolean {
    if (!best || !set.weight || !set.reps) return false;
    const w = parseFloat(set.weight);
    const r = parseInt(set.reps);
    if (isNaN(w) || isNaN(r)) return false;
    return w > best.weight || (w === best.weight && r > best.reps);
  }

  return (
    <div className="bg-white/5 border border-white/8 rounded-xl overflow-hidden">
      <button
        onClick={() => setOpen(!open)}
        className="w-full flex items-start justify-between p-4 text-left gap-3"
      >
        <div className="flex-1 min-w-0">
          <p className="font-semibold text-foreground text-sm">{exercise.name}</p>
          <p className="text-xs text-white/40 mt-0.5">
            {exercise.plannedSets} sets × {exercise.plannedReps}
            {exercise.target ? ` · ${exercise.target}` : ''}
          </p>
          {best ? (
            <p className="text-xs text-white/30 mt-0.5">
              Best: <span className="text-amber-400/70">{best.weight} lbs × {best.reps}</span>
            </p>
          ) : (
            <p className="text-xs text-white/20 mt-0.5">No previous record</p>
          )}
        </div>
        {open
          ? <ChevronUp size={15} className="text-white/30 shrink-0 mt-0.5" />
          : <ChevronDown size={15} className="text-white/30 shrink-0 mt-0.5" />}
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <div className="px-4 pb-4 space-y-2 border-t border-white/5 pt-3">
              {/* Column headers */}
              <div className="flex items-center gap-2 text-[10px] text-white/25 uppercase tracking-widest mb-1">
                <span className="w-6" />
                <span className="flex-1 text-center">Weight (lbs)</span>
                <span className="flex-1 text-center">Reps</span>
                <span className="w-[14px]" />
              </div>

              {exercise.sets.map((set, i) => (
                <div key={i} className="flex items-center gap-1">
                  <div className="flex-1">
                    <SetRow
                      setIndex={i}
                      value={set}
                      onChange={(val) => updateSet(i, val)}
                      isPR={isSetPR(set)}
                    />
                  </div>
                  {exercise.sets.length > 1 && (
                    <button
                      onClick={() => removeSet(i)}
                      className="p-1 text-white/20 hover:text-red-400 transition-colors shrink-0"
                    >
                      <X size={12} />
                    </button>
                  )}
                </div>
              ))}

              <button
                onClick={addSet}
                className="flex items-center gap-1.5 text-xs text-white/30 hover:text-white/50 transition-colors mt-1 pl-7"
              >
                <Plus size={11} /> Add Set
              </button>

              {exercise.cue && (
                <p className="text-xs text-white/30 leading-relaxed mt-1 pl-7">
                  <span className="text-white/40">Cue: </span>{exercise.cue}
                </p>
              )}

              {/* Per-exercise notes */}
              <textarea
                value={exercise.notes}
                onChange={(e) => onChange({ ...exercise, notes: e.target.value })}
                placeholder="Notes (e.g. close grip, felt tight)..."
                rows={2}
                className="w-full bg-white/4 border border-white/8 rounded-lg px-3 py-2 text-xs text-foreground placeholder:text-white/20 focus:outline-none focus:border-red-500/30 resize-none leading-relaxed"
              />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// ── BlankExerciseCard: for blank workouts ────────────────────────────────────
function BlankExerciseCard({
  exercise,
  exerciseBests,
  onChange,
  onRemove,
}: {
  exercise: SessionExercise;
  exerciseBests: Record<string, { weight: number; reps: number; date: string }>;
  onChange: (updated: SessionExercise) => void;
  onRemove: () => void;
}) {
  const [open, setOpen] = useState(true);
  const key = normExercise(exercise.name);
  const best = exerciseBests[key];

  function updateSet(i: number, val: { weight: string; reps: string }) {
    const newSets = [...exercise.sets];
    newSets[i] = val;
    onChange({ ...exercise, sets: newSets });
  }

  function addSet() {
    onChange({ ...exercise, sets: [...exercise.sets, { weight: '', reps: '' }] });
  }

  function isSetPR(set: { weight: string; reps: string }): boolean {
    if (!best || !set.weight || !set.reps) return false;
    const w = parseFloat(set.weight);
    const r = parseInt(set.reps);
    if (isNaN(w) || isNaN(r)) return false;
    return w > best.weight || (w === best.weight && r > best.reps);
  }

  return (
    <div className="bg-white/5 border border-white/8 rounded-xl overflow-hidden">
      <div className="flex items-center gap-3 p-4 border-b border-white/5">
        <button onClick={() => setOpen(!open)} className="flex-1 text-left">
          <p className="font-semibold text-foreground text-sm">{exercise.name}</p>
          {best ? (
            <p className="text-xs text-white/30 mt-0.5">
              Best: <span className="text-amber-400/70">{best.weight} lbs × {best.reps}</span>
            </p>
          ) : (
            <p className="text-xs text-white/20 mt-0.5">No previous record</p>
          )}
        </button>
        <div className="flex items-center gap-2">
          {open
            ? <ChevronUp size={14} className="text-white/30" onClick={() => setOpen(false)} />
            : <ChevronDown size={14} className="text-white/30" onClick={() => setOpen(true)} />}
          <button onClick={onRemove} className="text-white/20 hover:text-red-400 transition-colors">
            <Trash2 size={14} />
          </button>
        </div>
      </div>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <div className="px-4 py-3 space-y-2">
              <div className="flex items-center gap-2 text-[10px] text-white/25 uppercase tracking-widest mb-1">
                <span className="w-6" />
                <span className="flex-1 text-center">Weight (lbs)</span>
                <span className="flex-1 text-center">Reps</span>
                <span className="w-[14px]" />
              </div>
              {exercise.sets.map((set, i) => (
                <SetRow
                  key={i}
                  setIndex={i}
                  value={set}
                  onChange={(val) => updateSet(i, val)}
                  isPR={isSetPR(set)}
                />
              ))}
              <button
                onClick={addSet}
                className="flex items-center gap-1.5 text-xs text-white/30 hover:text-white/50 transition-colors pl-7"
              >
                <Plus size={11} /> Add Set
              </button>

              {/* Notes */}
              <textarea
                value={exercise.notes}
                onChange={(e) => onChange({ ...exercise, notes: e.target.value })}
                placeholder="Notes (e.g. close grip, new weight)..."
                rows={2}
                className="w-full bg-white/4 border border-white/8 rounded-lg px-3 py-2 text-xs text-foreground placeholder:text-white/20 focus:outline-none focus:border-red-500/30 resize-none leading-relaxed"
              />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// ── Main page component ──────────────────────────────────────────────────────
export default function WorkoutPage() {
  const [mounted, setMounted] = useState(false);
  const [view, setView] = useState<View>('main');
  const [selectedDay, setSelectedDay] = useState(0);
  const [critiqueExercise, setCritiqueExercise] = useState<number | null>(null);
  const [xpGained, setXpGained] = useState<number | null>(null);

  // Routine inspection state (drill-down: routine → day → exercise)
  const [inspectedPlanId,  setInspectedPlanId]  = useState<string | null>(null);
  const [inspectedDayIdx,  setInspectedDayIdx]  = useState<number>(0);
  const [inspectedExName,  setInspectedExName]  = useState<string | null>(null);

  // Session state (planned workout)
  const [sessionExercises, setSessionExercises] = useState<SessionExercise[]>([]);

  // Blank workout state
  const [blankExercises, setBlankExercises] = useState<SessionExercise[]>([]);
  const [newExerciseName, setNewExerciseName] = useState('');
  const addExerciseInputRef = useRef<HTMLInputElement>(null);

  // Import routine state
  const [importText, setImportText] = useState('');
  const [importedExercises, setImportedExercises] = useState<string[]>([]);
  const [importError, setImportError] = useState('');

  // AI routine maker state
  const AI_GREETING = "Hey! I'm your AI fitness coach. I'll build you a personalized weekly routine — just answer 5 quick questions. What are your fitness goals?";
  const [aiMessages, setAiMessages] = useState<AiMessage[]>([{ role: 'assistant', content: AI_GREETING }]);
  const [aiInput, setAiInput] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [pendingAiPlan, setPendingAiPlan] = useState<WorkoutPlan | null>(null);
  const aiScrollRef = useRef<HTMLDivElement>(null);

  const {
    selectedPlanId, todayWorkoutDone, todayKey,
    logWorkout, exerciseBests, workoutLogs, customPlans,
    setSelectedPlanId, addCustomPlan,
  } = useAppStore();

  useEffect(() => { setMounted(true); }, []);

  const today = new Date().toISOString().slice(0, 10);
  const alreadyDoneToday = todayWorkoutDone && todayKey === today;
  const allPlans = [...(workoutsData.plans as Plan[]), ...(customPlans as Plan[])];
  const plan = allPlans.find((p) => p.id === selectedPlanId) ?? (workoutsData.plans[0] as Plan);
  const currentDay = (plan.days[selectedDay] ?? plan.days[0]) as Day;

  function initSessionFromDay(day: Day): SessionExercise[] {
    return day.exercises.map((ex) => ({
      name: ex.name,
      plannedSets: ex.sets,
      plannedReps: ex.reps,
      target: ex.target,
      cue: ex.cue,
      notes: '',
      sets: Array.from({ length: ex.sets }, () => ({ weight: '', reps: '' })),
    }));
  }

  function startPlannedSession() {
    setSessionExercises(initSessionFromDay(currentDay));
    setView('session');
  }

  function startBlankWorkout() {
    setBlankExercises([]);
    setNewExerciseName('');
    setView('blank');
  }

  function buildExerciseSets(exercises: SessionExercise[]): Record<string, Array<{ weight: number; reps: number }>> {
    const result: Record<string, Array<{ weight: number; reps: number }>> = {};
    for (const ex of exercises) {
      const validSets = ex.sets
        .filter((s) => s.weight !== '' && s.reps !== '')
        .map((s) => ({ weight: parseFloat(s.weight), reps: parseInt(s.reps) }))
        .filter((s) => !isNaN(s.weight) && !isNaN(s.reps));
      if (validSets.length > 0) {
        result[ex.name] = validSets;
      }
    }
    return result;
  }

  function handleComplete(exercises: SessionExercise[]) {
    const prevXP = useAppStore.getState().totalXP;
    const exerciseSets = buildExerciseSets(exercises);
    logWorkout(Object.keys(exerciseSets).length > 0 ? exerciseSets : undefined);
    const newXP = useAppStore.getState().totalXP;
    setXpGained(newXP - prevXP);
    setView('main');
  }

  // ── Routine inspection helpers ─────────────────────────────────────────
  function normEx(name: string) { return name.trim().toLowerCase(); }

  /** Last N workout logs that contain a given exercise, newest first. */
  function getExerciseHistory(exName: string, limit = 5) {
    const key = normEx(exName);
    return [...workoutLogs]
      .reverse()
      .filter((log) => log.exerciseSets?.[key] !== undefined)
      .slice(0, limit)
      .map((log) => ({ date: log.date, sets: log.exerciseSets![key]! }));
  }

  function addBlankExercise() {
    const name = newExerciseName.trim();
    if (!name) return;
    setBlankExercises((prev) => [
      ...prev,
      { name, plannedSets: 3, plannedReps: '', target: '', cue: '', notes: '', sets: [{ weight: '', reps: '' }] },
    ]);
    setNewExerciseName('');
    addExerciseInputRef.current?.focus();
  }

  function parseImportText(text: string): string[] {
    const lines = text.split('\n').map((l) => l.trim()).filter(Boolean);
    const exercises: string[] = [];
    for (const line of lines) {
      // Skip lines that are purely numeric or very short
      if (/^\d+$/.test(line) || line.length < 3) continue;
      // Skip lines that look like set/rep specs only (e.g. "3x10", "3 sets × 10")
      if (/^\d+\s*[×x]\s*\d+/.test(line)) continue;
      if (/^(set|rep|rest|day|week|\d+\s*(set|rep|min|sec))/i.test(line)) continue;
      // Remove leading bullets/numbers/dashes
      const cleaned = line.replace(/^[\d\.\-\*\•\s]+/, '').trim();
      // Remove trailing set specs like " - 3x10" or " (3 sets)"
      const exerciseName = cleaned.replace(/[\-\–]\s*\d+[x×]\d+.*$/i, '').replace(/\(\d+\s*(sets?|reps?).*\)/i, '').trim();
      if (exerciseName.length >= 3) {
        exercises.push(exerciseName);
      }
    }
    return [...new Set(exercises)]; // deduplicate
  }

  function handleImport() {
    const exercises = parseImportText(importText);
    if (exercises.length === 0) {
      setImportError('No exercises found. Paste a workout list with one exercise per line.');
      return;
    }
    setImportError('');
    setImportedExercises(exercises);
  }

  function useImportedRoutine() {
    // Convert imported exercises to a custom plan and start a blank session
    setBlankExercises(
      importedExercises.map((name) => ({
        name,
        plannedSets: 3,
        plannedReps: '',
        target: '',
        cue: '',
        notes: '',
        sets: [{ weight: '', reps: '' }],
      })),
    );
    setView('blank');
  }

  async function sendAiMessage() {
    const text = aiInput.trim();
    if (!text || aiLoading) return;
    const next: AiMessage[] = [...aiMessages, { role: 'user', content: text }];
    setAiMessages(next);
    setAiInput('');
    setAiLoading(true);
    setTimeout(() => aiScrollRef.current?.scrollTo({ top: 99999, behavior: 'smooth' }), 50);
    try {
      const res = await fetch('/api/workout-ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: next.map((m) => ({ role: m.role, content: m.content })) }),
      });
      const data = await res.json() as { reply?: string; workoutPlan?: WorkoutPlan; error?: string };
      // Guard: never add an empty bubble — fall back to error text if reply is missing/blank
      const reply = data.reply?.trim() || data.error?.trim() || 'Sorry, I couldn\'t generate a response. Please try again.';
      setAiMessages([...next, { role: 'assistant', content: reply }]);
      if (data.workoutPlan) setPendingAiPlan(data.workoutPlan);
      setTimeout(() => aiScrollRef.current?.scrollTo({ top: 99999, behavior: 'smooth' }), 100);
    } catch {
      setAiMessages([...next, { role: 'assistant', content: 'Sorry, something went wrong. Please try again.' }]);
    } finally {
      setAiLoading(false);
      setTimeout(() => aiScrollRef.current?.scrollTo({ top: 99999, behavior: 'smooth' }), 150);
    }
  }

  function saveAiRoutine() {
    if (!pendingAiPlan) return;
    addCustomPlan(pendingAiPlan);
    setSelectedPlanId(pendingAiPlan.id);
    setPendingAiPlan(null);
    setAiMessages([{ role: 'assistant', content: AI_GREETING }]);
    setView('saved');
  }

  function openAiRoutine() {
    setPendingAiPlan(null);
    setAiMessages([{ role: 'assistant', content: AI_GREETING }]);
    setView('aiRoutine');
  }

  const openCamera = useCallback(async () => {
    const { Capacitor } = await import('@capacitor/core');
    if (!Capacitor.isNativePlatform()) {
      alert('Form critique camera is available on the iOS app.');
      return;
    }
    const { FormCamera } = await import('@renova/form-camera');
    await FormCamera.start({ camera: 'front' });
  }, []);

  if (!mounted) return null;

  const workoutQuote = getWorkoutQuote();

  return (
    <div className="min-h-svh max-w-lg mx-auto">
      <AnimatePresence mode="wait">

        {/* ── MAIN view ─────────────────────────────────────────────────── */}
        {view === 'main' && (
          <motion.div
            key="main"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="px-4 pt-10 pb-6 space-y-4"
          >
            <div>
              <h1 className="text-xl font-bold text-foreground">Train</h1>
              <p className="text-xs text-white/40 mt-0.5">{plan.name}</p>
            </div>

            {/* XP toast */}
            <AnimatePresence>
              {xpGained !== null && (
                <motion.div
                  initial={{ opacity: 0, y: -8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  className="bg-amber-500/15 border border-amber-500/30 rounded-xl p-3 text-center"
                >
                  <p className="text-sm font-bold text-amber-400">+{xpGained} XP earned!</p>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Daily quote */}
            <div className="bg-white/3 border border-white/6 rounded-2xl px-4 py-3">
              <p className="text-[10px] text-white/30 uppercase tracking-widest mb-1.5">Today's motivation</p>
              <p className="text-sm text-white/60 leading-relaxed italic">"{workoutQuote}"</p>
            </div>

            {/* Start workout CTA */}
            <button
              onClick={() => setView('choose')}
              className="w-full rounded-2xl overflow-hidden relative group"
              style={{ background: 'linear-gradient(135deg, rgba(239,68,68,0.2), rgba(239,68,68,0.08))' }}
            >
              <div className="border border-red-500/30 rounded-2xl p-6 flex items-center justify-between">
                <div className="text-left">
                  <p className="text-white/50 text-xs uppercase tracking-widest font-medium">
                    {alreadyDoneToday ? 'Workout Logged' : 'Ready to work?'}
                  </p>
                  <p className="text-2xl font-black text-foreground mt-1">
                    {alreadyDoneToday ? 'Start Another' : 'Start Workout'}
                  </p>
                </div>
                {alreadyDoneToday
                  ? <CheckCircle2 size={36} className="text-red-400 opacity-80" />
                  : <ChevronRight size={28} className="text-red-400" />}
              </div>
            </button>

            {/* Secondary actions */}
            <div className="grid grid-cols-2 gap-3">
              <button
                onClick={() => setView('saved')}
                className="bg-white/3 border border-white/8 rounded-2xl p-4 text-left"
              >
                <p className="text-xs text-white/40 uppercase tracking-widest">Plans</p>
                <p className="font-semibold text-foreground mt-1">Saved Routines</p>
                <p className="text-xs text-white/30 mt-0.5">{allPlans.length} plan{allPlans.length !== 1 ? 's' : ''}</p>
              </button>

              <button
                onClick={() => setView('critique')}
                className="bg-white/3 border border-white/8 rounded-2xl p-4 text-left"
              >
                <Video size={16} className="text-red-400 mb-1" />
                <p className="font-semibold text-foreground">Form Check</p>
                <p className="text-xs text-white/30 mt-0.5">AI-powered feedback</p>
              </button>
            </div>

            {/* Make a Routine */}
            <button
              onClick={() => setView('routine')}
              className="w-full bg-white/3 border border-white/8 rounded-2xl p-4 text-left"
            >
              <div className="flex items-center gap-2">
                <Plus size={14} className="text-red-400" />
                <p className="text-sm font-semibold text-foreground">Make a Routine</p>
                <ChevronRight size={14} className="text-white/30 ml-auto" />
              </div>
              <p className="text-xs text-white/30 mt-1 ml-5">Import or build with AI</p>
            </button>
          </motion.div>
        )}

        {/* ── CHOOSE view ───────────────────────────────────────────────── */}
        {view === 'choose' && (
          <motion.div
            key="choose"
            initial={{ x: '100%', opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: '-100%', opacity: 0 }}
            transition={{ duration: 0.25 }}
            className="px-4 pt-10 pb-6 space-y-4"
          >
            <button onClick={() => setView('main')} className="flex items-center gap-1.5 text-white/50 text-sm mb-2">
              <ChevronLeft size={16} /> Back
            </button>
            <h2 className="text-xl font-bold text-foreground">Start Workout</h2>

            {/* Day selector */}
            <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-none">
              {plan.days.map((day, i) => (
                <button
                  key={day.dayNumber}
                  onClick={() => setSelectedDay(i)}
                  className={cn(
                    'shrink-0 px-4 py-2 rounded-xl text-sm font-medium transition-colors',
                    selectedDay === i ? 'bg-red-500 text-white' : 'bg-white/5 border border-white/8 text-white/50',
                  )}
                >
                  Day {day.dayNumber}
                </button>
              ))}
            </div>

            {/* Today's routine */}
            <button
              onClick={startPlannedSession}
              className="w-full bg-red-500/10 border border-red-500/30 rounded-2xl p-5 text-left"
            >
              <p className="font-semibold text-foreground">{currentDay.name}</p>
              <p className="text-xs text-white/40 mt-1">
                Day {currentDay.dayNumber} · {currentDay.exercises.length} exercises
              </p>
              <p className="text-xs text-red-400 mt-2 font-medium">Use this routine →</p>
            </button>

            {/* Blank workout */}
            <button
              onClick={startBlankWorkout}
              className="w-full bg-white/3 border border-white/8 rounded-2xl p-5 text-left"
            >
              <p className="font-semibold text-foreground">Blank Workout</p>
              <p className="text-xs text-white/40 mt-1">Add exercises as you go</p>
              <p className="text-xs text-white/40 mt-2 font-medium">Start fresh →</p>
            </button>
          </motion.div>
        )}

        {/* ── SESSION view (planned workout with set tracking) ───────────── */}
        {view === 'session' && (
          <motion.div
            key="session"
            initial={{ x: '100%', opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: '-100%', opacity: 0 }}
            transition={{ duration: 0.25 }}
            className="px-4 pt-10 pb-8 space-y-4"
          >
            <button onClick={() => setView('choose')} className="flex items-center gap-1.5 text-white/50 text-sm">
              <ChevronLeft size={16} /> Back
            </button>

            <div className="bg-white/3 border border-white/8 rounded-2xl px-4 py-3">
              <p className="text-xs text-white/40 uppercase tracking-widest">Today</p>
              <p className="font-semibold text-foreground mt-0.5">{currentDay.name}</p>
            </div>

            {/* Header row for sets */}
            <p className="text-xs text-white/30 px-1">
              Tap an exercise to expand · Enter weight & reps per set · <Trophy size={10} className="inline text-amber-400 mb-0.5" /> = new personal record
            </p>

            <div className="space-y-2">
              {sessionExercises.map((ex, i) => (
                <SessionExerciseCard
                  key={ex.name}
                  exercise={ex}
                  exerciseBests={exerciseBests}
                  onChange={(updated) => {
                    const newList = [...sessionExercises];
                    newList[i] = updated;
                    setSessionExercises(newList);
                  }}
                />
              ))}
            </div>

            {alreadyDoneToday ? (
              <div className="bg-red-500/10 border border-red-500/30 rounded-2xl p-5 text-center">
                <CheckCircle2 size={28} className="text-red-400 mx-auto mb-2" />
                <p className="font-semibold text-foreground">Workout logged!</p>
                <p className="text-xs text-white/40 mt-1">
                  +{workoutLogs[workoutLogs.length - 1]?.xpEarned ?? 50} XP
                </p>
              </div>
            ) : (
              <Button
                size="lg"
                className="w-full rounded-2xl py-6 text-base font-bold"
                style={{ background: 'linear-gradient(135deg, #ef4444, #dc2626)' }}
                onClick={() => handleComplete(sessionExercises)}
              >
                Complete Workout · +50 XP
              </Button>
            )}

            {/* Previous sessions */}
            {workoutLogs.length > 0 && (
              <div className="pt-2">
                <p className="text-xs text-white/30 uppercase tracking-widest font-medium mb-2">Previous Sessions</p>
                <div className="space-y-2">
                  {[...workoutLogs].reverse().slice(0, 3).map((log) => (
                    <div key={log.id} className="bg-white/3 border border-white/6 rounded-xl p-3">
                      <div className="flex items-center justify-between">
                        <p className="text-xs font-medium text-foreground">{log.date}</p>
                        <span className="text-xs text-amber-400/70">+{log.xpEarned} XP</span>
                      </div>
                      {log.exerciseSets && Object.keys(log.exerciseSets).length > 0 && (
                        <div className="mt-1.5 space-y-0.5">
                          {Object.entries(log.exerciseSets).slice(0, 4).map(([name, sets]) => {
                            if (!sets.length) return null;
                            const topSet = sets.reduce((b, s) => s.weight > b.weight ? s : b, sets[0]!);
                            return (
                              <p key={name} className="text-xs text-white/35">
                                {name} — {topSet.weight} lbs × {topSet.reps}
                              </p>
                            );
                          })}
                          {Object.keys(log.exerciseSets).length > 4 && (
                            <p className="text-xs text-white/20">+{Object.keys(log.exerciseSets).length - 4} more</p>
                          )}
                        </div>
                      )}
                      {!log.exerciseSets && (
                        <p className="text-xs text-white/30 mt-1">{log.planName}</p>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </motion.div>
        )}

        {/* ── BLANK WORKOUT view ────────────────────────────────────────── */}
        {view === 'blank' && (
          <motion.div
            key="blank"
            initial={{ x: '100%', opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: '-100%', opacity: 0 }}
            transition={{ duration: 0.25 }}
            className="px-4 pt-10 pb-8 space-y-4"
          >
            <button onClick={() => setView('choose')} className="flex items-center gap-1.5 text-white/50 text-sm">
              <ChevronLeft size={16} /> Back
            </button>

            <div>
              <h2 className="text-xl font-bold text-foreground">Blank Workout</h2>
              <p className="text-xs text-white/40 mt-0.5">Add exercises as you go</p>
            </div>

            {/* Add exercise input */}
            <div className="flex gap-2">
              <input
                ref={addExerciseInputRef}
                type="text"
                placeholder="Exercise name..."
                value={newExerciseName}
                onChange={(e) => setNewExerciseName(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter') addBlankExercise(); }}
                className="flex-1 bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-sm text-foreground placeholder:text-white/25 focus:outline-none focus:border-red-500/40"
              />
              <button
                onClick={addBlankExercise}
                disabled={!newExerciseName.trim()}
                className="bg-red-500/20 border border-red-500/30 rounded-xl px-4 py-3 text-red-400 disabled:opacity-40 transition-opacity"
              >
                <Plus size={18} />
              </button>
            </div>

            {blankExercises.length === 0 ? (
              <div className="bg-white/3 border border-white/6 border-dashed rounded-2xl p-8 text-center">
                <p className="text-white/30 text-sm">Type an exercise name above and tap + to add it</p>
              </div>
            ) : (
              <div className="space-y-2">
                {blankExercises.map((ex, i) => (
                  <BlankExerciseCard
                    key={`${ex.name}-${i}`}
                    exercise={ex}
                    exerciseBests={exerciseBests}
                    onChange={(updated) => {
                      const newList = [...blankExercises];
                      newList[i] = updated;
                      setBlankExercises(newList);
                    }}
                    onRemove={() => setBlankExercises((prev) => prev.filter((_, idx) => idx !== i))}
                  />
                ))}
              </div>
            )}

            {blankExercises.length > 0 && (
              alreadyDoneToday ? (
                <div className="bg-red-500/10 border border-red-500/30 rounded-2xl p-5 text-center">
                  <CheckCircle2 size={28} className="text-red-400 mx-auto mb-2" />
                  <p className="font-semibold text-foreground">Workout logged!</p>
                  <p className="text-xs text-white/40 mt-1">
                    +{workoutLogs[workoutLogs.length - 1]?.xpEarned ?? 50} XP
                  </p>
                </div>
              ) : (
                <Button
                  size="lg"
                  className="w-full rounded-2xl py-6 text-base font-bold"
                  style={{ background: 'linear-gradient(135deg, #ef4444, #dc2626)' }}
                  onClick={() => handleComplete(blankExercises)}
                >
                  Complete Workout · +50 XP
                </Button>
              )
            )}
          </motion.div>
        )}

        {/* ── SAVED ROUTINES view ───────────────────────────────────────── */}
        {view === 'saved' && (
          <motion.div
            key="saved"
            initial={{ x: '100%', opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: '-100%', opacity: 0 }}
            transition={{ duration: 0.25 }}
            className="px-4 pt-10 pb-6 space-y-4"
          >
            <button onClick={() => setView('main')} className="flex items-center gap-1.5 text-white/50 text-sm">
              <ChevronLeft size={16} /> Back
            </button>
            <h2 className="text-xl font-bold text-foreground">Saved Routines</h2>

            {allPlans.map((p) => (
              <button
                key={p.id}
                onClick={() => { setInspectedPlanId(p.id); setView('savedRoutine'); }}
                className={cn(
                  'w-full text-left bg-white/3 border rounded-2xl p-4 transition-colors active:bg-white/6',
                  p.id === selectedPlanId ? 'border-red-500/40' : 'border-white/8',
                )}
              >
                <div className="flex items-start justify-between">
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="font-semibold text-foreground">{p.name}</p>
                      {(p as Plan & { isCustom?: boolean }).isCustom && (
                        <span className="text-[10px] text-white/30 bg-white/5 px-1.5 py-0.5 rounded">Custom</span>
                      )}
                    </div>
                    <p className="text-xs text-white/40 mt-0.5">
                      {p.daysPerWeek} days/week · {p.days.length} workouts
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {p.id === selectedPlanId && (
                      <span className="text-xs text-red-400 bg-red-500/10 px-2 py-0.5 rounded-full font-medium">Active</span>
                    )}
                    <ChevronRight size={16} className="text-white/25 shrink-0" />
                  </div>
                </div>
                <div className="mt-3 flex gap-1.5 flex-wrap">
                  {p.days.map((d) => (
                    <span key={d.dayNumber} className="text-xs text-white/30 bg-white/5 border border-white/8 px-2 py-0.5 rounded-lg">
                      {d.name}
                    </span>
                  ))}
                </div>
              </button>
            ))}

            {/* Create new routine */}
            <button
              onClick={() => setView('routine')}
              className="w-full bg-white/3 border border-white/8 border-dashed rounded-2xl p-4 text-left"
            >
              <div className="flex items-center gap-2">
                <Plus size={14} className="text-red-400" />
                <p className="text-sm font-medium text-white/60">Create New Routine</p>
                <ChevronRight size={14} className="text-white/30 ml-auto" />
              </div>
              <p className="text-xs text-white/30 mt-0.5 ml-5">Import or build with AI</p>
            </button>
          </motion.div>
        )}

        {/* ── SAVED ROUTINE detail (days list) ─────────────────────────── */}
        {view === 'savedRoutine' && (() => {
          const rPlan = allPlans.find((p) => p.id === inspectedPlanId);
          if (!rPlan) return null;
          return (
            <motion.div
              key="savedRoutine"
              initial={{ x: '100%', opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ x: '-100%', opacity: 0 }}
              transition={{ duration: 0.25 }}
              className="px-4 pt-10 pb-6 space-y-4"
            >
              <button onClick={() => setView('saved')} className="flex items-center gap-1.5 text-white/50 text-sm">
                <ChevronLeft size={16} /> Saved Routines
              </button>
              <div className="flex items-start justify-between">
                <div>
                  <h2 className="text-xl font-bold text-foreground">{rPlan.name}</h2>
                  <p className="text-xs text-white/40 mt-0.5">{rPlan.daysPerWeek} days/week · {rPlan.days.length} workouts</p>
                </div>
                {rPlan.id !== selectedPlanId && (
                  <button
                    onClick={(e) => { e.stopPropagation(); setSelectedPlanId(rPlan.id); }}
                    className="text-xs text-white/40 border border-white/12 px-2.5 py-1 rounded-full font-medium hover:text-white/70 hover:border-white/25 transition-colors shrink-0"
                  >
                    Set Active
                  </button>
                )}
                {rPlan.id === selectedPlanId && (
                  <span className="text-xs text-red-400 bg-red-500/10 px-2.5 py-1 rounded-full font-medium shrink-0">Active</span>
                )}
              </div>

              <p className="text-[11px] text-white/35 uppercase tracking-widest font-medium pt-1">Workouts</p>
              {rPlan.days.map((d, i) => (
                <button
                  key={d.dayNumber}
                  onClick={() => { setInspectedDayIdx(i); setView('savedDay'); }}
                  className="w-full text-left bg-white/3 border border-white/8 rounded-2xl p-4 flex items-center justify-between active:bg-white/6 transition-colors"
                >
                  <div>
                    <p className="font-semibold text-foreground text-sm">{d.name}</p>
                    <p className="text-xs text-white/40 mt-0.5">{d.exercises.length} exercises</p>
                    <div className="mt-2 flex gap-1 flex-wrap">
                      {d.exercises.slice(0, 4).map((ex) => (
                        <span key={ex.name} className="text-[10px] text-white/30 bg-white/5 border border-white/8 px-1.5 py-0.5 rounded">
                          {ex.name}
                        </span>
                      ))}
                      {d.exercises.length > 4 && (
                        <span className="text-[10px] text-white/20 px-1">+{d.exercises.length - 4} more</span>
                      )}
                    </div>
                  </div>
                  <ChevronRight size={16} className="text-white/25 shrink-0 ml-3" />
                </button>
              ))}
            </motion.div>
          );
        })()}

        {/* ── SAVED DAY detail (exercise list) ─────────────────────────── */}
        {view === 'savedDay' && (() => {
          const rPlan = allPlans.find((p) => p.id === inspectedPlanId);
          const rDay  = rPlan?.days[inspectedDayIdx];
          if (!rPlan || !rDay) return null;
          return (
            <motion.div
              key="savedDay"
              initial={{ x: '100%', opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ x: '-100%', opacity: 0 }}
              transition={{ duration: 0.25 }}
              className="px-4 pt-10 pb-6 space-y-3"
            >
              <button onClick={() => setView('savedRoutine')} className="flex items-center gap-1.5 text-white/50 text-sm">
                <ChevronLeft size={16} /> {rPlan.name}
              </button>
              <div>
                <h2 className="text-xl font-bold text-foreground">{rDay.name}</h2>
                <p className="text-xs text-white/40 mt-0.5">{rDay.exercises.length} exercises</p>
              </div>

              <p className="text-[11px] text-white/35 uppercase tracking-widest font-medium pt-1">Exercises</p>
              {rDay.exercises.map((ex) => {
                const best = exerciseBests[normEx(ex.name)];
                return (
                  <button
                    key={ex.name}
                    onClick={() => { setInspectedExName(ex.name); setView('savedExercise'); }}
                    className="w-full text-left bg-white/3 border border-white/8 rounded-2xl p-4 flex items-center justify-between active:bg-white/6 transition-colors"
                  >
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-foreground text-sm">{ex.name}</p>
                      <p className="text-xs text-white/40 mt-0.5">{ex.target} · {ex.sets} sets × {ex.reps}</p>
                      {best && (
                        <p className="text-xs text-red-400/80 mt-1 font-medium">
                          Best: {best.weight} kg × {best.reps} reps
                        </p>
                      )}
                    </div>
                    <ChevronRight size={16} className="text-white/25 shrink-0 ml-3" />
                  </button>
                );
              })}

              {/* Start this day as a session */}
              <div className="pt-2">
                <Button
                  size="lg"
                  className="w-full rounded-2xl py-5 text-sm font-bold"
                  style={{ background: 'linear-gradient(135deg, #ef4444, #dc2626)' }}
                  onClick={() => {
                    setSelectedDay(inspectedDayIdx);
                    setSessionExercises(initSessionFromDay(rDay as Day));
                    setView('session');
                  }}
                >
                  Start {rDay.name}
                </Button>
              </div>
            </motion.div>
          );
        })()}

        {/* ── SAVED EXERCISE detail (set history) ──────────────────────── */}
        {view === 'savedExercise' && (() => {
          const rPlan   = allPlans.find((p) => p.id === inspectedPlanId);
          const rDay    = rPlan?.days[inspectedDayIdx];
          const planEx  = rDay?.exercises.find((e) => e.name === inspectedExName);
          if (!rDay || !planEx || !inspectedExName) return null;

          const best    = exerciseBests[normEx(inspectedExName)];
          const history = getExerciseHistory(inspectedExName);

          return (
            <motion.div
              key="savedExercise"
              initial={{ x: '100%', opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ x: '-100%', opacity: 0 }}
              transition={{ duration: 0.25 }}
              className="px-4 pt-10 pb-6 space-y-4"
            >
              <button onClick={() => setView('savedDay')} className="flex items-center gap-1.5 text-white/50 text-sm">
                <ChevronLeft size={16} /> {rDay.name}
              </button>
              <div>
                <h2 className="text-xl font-bold text-foreground">{inspectedExName}</h2>
                <p className="text-xs text-white/40 mt-0.5">{planEx.target}</p>
              </div>

              {/* Plan prescription */}
              <div className="bg-white/3 border border-white/8 rounded-2xl p-4">
                <p className="text-[11px] text-white/35 uppercase tracking-widest font-medium mb-3">Prescription</p>
                <div className="flex gap-4">
                  <div>
                    <p className="text-2xl font-thin text-foreground">{planEx.sets}</p>
                    <p className="text-xs text-white/35 mt-0.5">sets</p>
                  </div>
                  <div className="w-px bg-white/8" />
                  <div>
                    <p className="text-2xl font-thin text-foreground">{planEx.reps}</p>
                    <p className="text-xs text-white/35 mt-0.5">reps</p>
                  </div>
                  <div className="w-px bg-white/8" />
                  <div>
                    <p className="text-2xl font-thin text-foreground">{planEx.rest}</p>
                    <p className="text-xs text-white/35 mt-0.5">rest</p>
                  </div>
                </div>
                {planEx.cue && (
                  <p className="text-xs text-white/30 mt-3 leading-relaxed border-t border-white/6 pt-3">
                    {planEx.cue}
                  </p>
                )}
              </div>

              {/* Personal best */}
              {best && (
                <div className="bg-red-500/8 border border-red-500/20 rounded-2xl p-4 flex items-center gap-3">
                  <Trophy size={18} className="text-red-400 shrink-0" />
                  <div>
                    <p className="text-[11px] text-white/35 uppercase tracking-widest font-medium">Personal Best</p>
                    <p className="text-foreground font-semibold mt-0.5">
                      {best.weight} kg × {best.reps} reps
                      <span className="text-white/30 font-normal text-xs ml-2">{best.date}</span>
                    </p>
                  </div>
                </div>
              )}

              {/* Workout history */}
              <p className="text-[11px] text-white/35 uppercase tracking-widest font-medium">History</p>
              {history.length === 0 ? (
                <div className="bg-white/3 border border-white/8 rounded-2xl p-5 text-center">
                  <p className="text-sm text-white/30">No logged sets yet.</p>
                  <p className="text-xs text-white/20 mt-1">Complete a workout to see your history here.</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {history.map((session, si) => {
                    const topSet = session.sets.reduce<{ weight: number; reps: number } | null>(
                      (best, s) => (!best || s.weight > best.weight || (s.weight === best.weight && s.reps > best.reps)) ? s : best,
                      null,
                    );
                    return (
                      <div key={si} className="bg-white/3 border border-white/8 rounded-2xl p-4">
                        <p className="text-xs text-white/35 mb-3">{session.date}</p>
                        <div className="space-y-1.5">
                          {session.sets.map((s, i) => {
                            const isTop = topSet && s.weight === topSet.weight && s.reps === topSet.reps;
                            return (
                              <div key={i} className={cn('flex items-center gap-3 py-1.5 px-2 rounded-lg', isTop ? 'bg-red-500/8' : '')}>
                                <span className="text-xs text-white/25 w-6 shrink-0">S{i + 1}</span>
                                <span className="text-sm text-foreground font-medium tabular-nums">
                                  {s.weight} kg
                                </span>
                                <span className="text-white/25">×</span>
                                <span className="text-sm text-foreground font-medium tabular-nums">
                                  {s.reps} reps
                                </span>
                                {isTop && <Trophy size={11} className="text-red-400 ml-auto" />}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </motion.div>
          );
        })()}

        {/* ── FORM CRITIQUE view ────────────────────────────────────────── */}
        {view === 'critique' && (
          <motion.div
            key="critique"
            initial={{ x: '100%', opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: '-100%', opacity: 0 }}
            transition={{ duration: 0.25 }}
            className="px-4 pt-10 pb-6 space-y-4"
          >
            <button onClick={() => setView('main')} className="flex items-center gap-1.5 text-white/50 text-sm">
              <ChevronLeft size={16} /> Back
            </button>
            <div>
              <h2 className="text-xl font-bold text-foreground">Form Check</h2>
              <p className="text-xs text-white/40 mt-1">Select an exercise, then record your set</p>
            </div>

            <div className="space-y-3">
              {CRITIQUE_EXERCISES.map((ex, i) => (
                <button
                  key={ex.name}
                  onClick={() => setCritiqueExercise(critiqueExercise === i ? null : i)}
                  className={cn(
                    'w-full text-left bg-white/3 border rounded-2xl p-4 transition-all',
                    critiqueExercise === i ? 'border-red-500/40 bg-red-500/8' : 'border-white/8',
                  )}
                >
                  <p className="font-semibold text-foreground">{ex.name}</p>
                  <AnimatePresence>
                    {critiqueExercise === i && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        className="overflow-hidden"
                      >
                        <ul className="mt-3 space-y-1">
                          {ex.cues.map((cue) => (
                            <li key={cue} className="text-xs text-white/50 flex gap-2">
                              <span className="text-red-400 shrink-0">·</span>{cue}
                            </li>
                          ))}
                        </ul>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </button>
              ))}
            </div>

            <Button
              size="lg"
              className="w-full rounded-2xl py-6 text-base font-bold"
              style={{ background: 'linear-gradient(135deg, #ef4444, #dc2626)' }}
              onClick={openCamera}
              disabled={critiqueExercise === null}
            >
              <Video size={18} className="mr-2" />
              {critiqueExercise !== null
                ? `Record ${CRITIQUE_EXERCISES[critiqueExercise]?.name ?? 'exercise'}`
                : 'Select an exercise first'}
            </Button>

            <p className="text-xs text-white/30 text-center">Available on the iOS app · requires camera access</p>
          </motion.div>
        )}

        {/* ── MAKE A ROUTINE view ───────────────────────────────────────── */}
        {view === 'routine' && (
          <motion.div
            key="routine"
            initial={{ x: '100%', opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: '-100%', opacity: 0 }}
            transition={{ duration: 0.25 }}
            className="px-4 pt-10 pb-6 space-y-4"
          >
            <button onClick={() => setView('main')} className="flex items-center gap-1.5 text-white/50 text-sm">
              <ChevronLeft size={16} /> Back
            </button>
            <div>
              <h2 className="text-xl font-bold text-foreground">Make a Routine</h2>
              <p className="text-xs text-white/40 mt-1">Choose how to build your workout</p>
            </div>

            <button
              onClick={() => { setImportText(''); setImportedExercises([]); setImportError(''); setView('import'); }}
              className="w-full bg-white/3 border border-white/8 rounded-2xl p-5 text-left"
            >
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-xl bg-red-500/15 flex items-center justify-center shrink-0">
                  <FileText size={18} className="text-red-400" />
                </div>
                <div>
                  <p className="font-semibold text-foreground">Import Routine</p>
                  <p className="text-xs text-white/40 mt-0.5">Paste a workout list and we'll parse it into exercises</p>
                  <p className="text-xs text-red-400 mt-2 font-medium">Get started →</p>
                </div>
              </div>
            </button>

            <button
              onClick={openAiRoutine}
              className="w-full bg-white/3 border border-white/8 rounded-2xl p-5 text-left"
            >
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-xl bg-purple-500/15 flex items-center justify-center shrink-0">
                  <Sparkles size={18} className="text-purple-400" />
                </div>
                <div>
                  <p className="font-semibold text-foreground">AI Routine Maker</p>
                  <p className="text-xs text-white/40 mt-0.5">Answer 5 questions and get a personalized weekly plan</p>
                  <p className="text-xs text-purple-400 mt-2 font-medium">Get started →</p>
                </div>
              </div>
            </button>
          </motion.div>
        )}

        {/* ── IMPORT ROUTINE view ───────────────────────────────────────── */}
        {view === 'import' && (
          <motion.div
            key="import"
            initial={{ x: '100%', opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: '-100%', opacity: 0 }}
            transition={{ duration: 0.25 }}
            className="px-4 pt-10 pb-8 space-y-4"
          >
            <button onClick={() => setView('routine')} className="flex items-center gap-1.5 text-white/50 text-sm">
              <ChevronLeft size={16} /> Back
            </button>
            <div>
              <h2 className="text-xl font-bold text-foreground">Import Routine</h2>
              <p className="text-xs text-white/40 mt-1">Paste your workout — one exercise per line</p>
            </div>

            <textarea
              value={importText}
              onChange={(e) => { setImportText(e.target.value); setImportedExercises([]); setImportError(''); }}
              placeholder={"Bench Press\nSquat - 3x8\nOverhead Press\nDeadlift\nPull-ups"}
              rows={8}
              className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-sm text-foreground placeholder:text-white/20 focus:outline-none focus:border-red-500/40 resize-none font-mono"
            />

            {importError && (
              <p className="text-xs text-red-400">{importError}</p>
            )}

            {importedExercises.length > 0 && (
              <div className="bg-white/3 border border-white/8 rounded-xl p-4 space-y-2">
                <p className="text-xs text-white/40 uppercase tracking-widest mb-2">
                  Detected {importedExercises.length} exercise{importedExercises.length !== 1 ? 's' : ''}
                </p>
                {importedExercises.map((name, i) => (
                  <div key={i} className="flex items-center gap-2">
                    <div className="w-1.5 h-1.5 rounded-full bg-red-500/60 shrink-0" />
                    <p className="text-sm text-foreground">{name}</p>
                  </div>
                ))}
              </div>
            )}

            {importedExercises.length === 0 ? (
              <Button
                size="lg"
                className="w-full rounded-2xl py-5 text-sm font-bold"
                style={{ background: 'linear-gradient(135deg, #ef4444, #dc2626)' }}
                onClick={handleImport}
                disabled={!importText.trim()}
              >
                Parse Exercises
              </Button>
            ) : (
              <Button
                size="lg"
                className="w-full rounded-2xl py-5 text-sm font-bold"
                style={{ background: 'linear-gradient(135deg, #ef4444, #dc2626)' }}
                onClick={useImportedRoutine}
              >
                Start Workout with These Exercises →
              </Button>
            )}
          </motion.div>
        )}

        {/* ── AI ROUTINE MAKER view ─────────────────────────────────────── */}
        {view === 'aiRoutine' && (
          <motion.div
            key="aiRoutine"
            initial={{ x: '100%', opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: '-100%', opacity: 0 }}
            transition={{ duration: 0.25 }}
            className="flex flex-col bg-black"
            style={{
              position: 'fixed',
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              zIndex: 50,
              paddingTop: 'env(safe-area-inset-top, 0px)',
            }}
          >
            {/* Header */}
            <div className="px-4 pt-10 pb-3 shrink-0">
              <button onClick={() => setView('routine')} className="flex items-center gap-1.5 text-white/50 text-sm mb-3">
                <ChevronLeft size={16} /> Back
              </button>
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-purple-500/15 flex items-center justify-center shrink-0">
                  <Sparkles size={16} className="text-purple-400" />
                </div>
                <div>
                  <h2 className="text-lg font-bold text-foreground leading-tight">AI Routine Maker</h2>
                  <p className="text-[11px] text-white/35">Powered by fitness research</p>
                </div>
              </div>
            </div>

            {/* Messages */}
            <div
              ref={aiScrollRef}
              className="flex-1 overflow-y-auto px-4 py-3 space-y-3"
              style={{ overscrollBehavior: 'contain' }}
            >
              {aiMessages.map((msg, i) => (
                <div
                  key={i}
                  className={cn('flex', msg.role === 'user' ? 'justify-end' : 'justify-start')}
                >
                  <div
                    className={cn(
                      'max-w-[82%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed',
                      msg.role === 'user'
                        ? 'bg-red-500/20 border border-red-500/25 text-foreground rounded-br-sm'
                        : 'bg-white/6 border border-white/8 text-white/80 rounded-bl-sm',
                    )}
                  >
                    {msg.content}
                  </div>
                </div>
              ))}

              {aiLoading && (
                <div className="flex justify-start">
                  <div className="bg-white/6 border border-white/8 rounded-2xl rounded-bl-sm px-4 py-3">
                    <div className="flex gap-1 items-center">
                      {[0, 1, 2].map((d) => (
                        <motion.div
                          key={d}
                          className="w-1.5 h-1.5 rounded-full bg-white/40"
                          animate={{ opacity: [0.3, 1, 0.3] }}
                          transition={{ repeat: Infinity, duration: 1.2, delay: d * 0.2 }}
                        />
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Pending plan preview + save */}
            {pendingAiPlan && (
              <div className="mx-4 mb-3 bg-purple-500/10 border border-purple-500/25 rounded-2xl p-4 shrink-0">
                <p className="text-xs text-purple-300 uppercase tracking-widest font-medium mb-1">Plan ready</p>
                <p className="font-semibold text-foreground">{pendingAiPlan.name}</p>
                <p className="text-xs text-white/40 mt-0.5">
                  {pendingAiPlan.daysPerWeek} days/week ·{' '}
                  {pendingAiPlan.days.reduce((n, d) => n + d.exercises.length, 0)} total exercises
                </p>
                <div className="flex gap-1.5 flex-wrap mt-2">
                  {pendingAiPlan.days.map((d) => (
                    <span key={d.dayNumber} className="text-[10px] text-purple-300 bg-purple-500/10 border border-purple-500/20 px-2 py-0.5 rounded-lg">
                      {d.name}
                    </span>
                  ))}
                </div>
                <button
                  onClick={saveAiRoutine}
                  className="w-full mt-3 py-2.5 rounded-xl text-sm font-bold transition-all"
                  style={{
                    background: 'rgba(168,85,247,0.10)',
                    border:     '1px solid rgba(168,85,247,0.40)',
                    color:      '#d8b4fe',
                    boxShadow:  '0 0 16px rgba(168,85,247,0.18), inset 0 0 10px rgba(168,85,247,0.06)',
                  }}
                >
                  Save to My Routines →
                </button>
              </div>
            )}

            {/* Input row — padded bottom clears the floating nav pill */}
            <div
              className="border-t border-white/8 px-3 pt-3 flex gap-2 items-end shrink-0"
              style={{ paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 84px)' }}
            >
              <textarea
                rows={1}
                value={aiInput}
                onChange={(e) => {
                  setAiInput(e.target.value);
                  e.target.style.height = 'auto';
                  e.target.style.height = Math.min(e.target.scrollHeight, 120) + 'px';
                }}
                onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendAiMessage(); } }}
                placeholder={aiLoading ? 'Thinking…' : 'Type your answer…'}
                disabled={aiLoading}
                className="flex-1 rounded-xl bg-white/6 border border-white/10 px-3 py-2.5 text-sm text-foreground placeholder:text-white/30 outline-none focus:border-red-500/40 resize-none leading-relaxed disabled:opacity-40 transition-colors"
                style={{ minHeight: 40, maxHeight: 120 }}
              />
              <button
                onClick={sendAiMessage}
                disabled={!aiInput.trim() || aiLoading}
                className="shrink-0 w-9 h-9 rounded-xl flex items-center justify-center transition-all disabled:opacity-30"
                style={{ background: 'linear-gradient(135deg, #ef4444, #dc2626)' }}
              >
                <Send size={15} className="text-white" />
              </button>
            </div>
          </motion.div>
        )}

      </AnimatePresence>
    </div>
  );
}

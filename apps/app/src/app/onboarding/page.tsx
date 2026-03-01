'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { AnimatePresence, motion } from 'motion/react';
import { ChevronRight, ChevronLeft } from 'lucide-react';
import { cn } from '@renova/ui/lib/utils';
import { useAppStore } from '@/lib/store';
import type { Goal, Experience } from '@/lib/types';
import { AnimatedFlame } from '@/components/animated-flame';

// color: 'red' = workout focus, 'blue' = mental/health focus
const WHY_OPTIONS: { label: string; color: 'red' | 'blue' }[] = [
  { label: 'Build muscle',          color: 'red' },
  { label: 'Lose weight',           color: 'red' },
  { label: 'Build strength',        color: 'red' },
  { label: 'Improve fitness',       color: 'red' },
  { label: 'Feel better mentally',  color: 'blue' },
  { label: 'Build confidence',      color: 'blue' },
  { label: 'Manage stress',         color: 'blue' },
  { label: 'Better sleep',          color: 'blue' },
  { label: 'Develop healthy habits',color: 'blue' },
  { label: 'More energy',           color: 'blue' },
  { label: 'Prove something to myself', color: 'blue' },
];

const GOAL_OPTIONS: { value: Goal; label: string; desc: string; color: 'red' | 'blue' }[] = [
  { value: 'strength',      label: 'Build Strength',  desc: 'Get stronger on key lifts',            color: 'red' },
  { value: 'hypertrophy',   label: 'Build Muscle',    desc: 'Maximize muscle size',                  color: 'red' },
  { value: 'fat_loss',      label: 'Fat Loss',        desc: 'Burn fat, keep muscle',                 color: 'red' },
  { value: 'general_health',label: 'General Health',  desc: 'Feel better, move more, live longer',   color: 'blue' },
  { value: 'endurance',     label: 'Endurance',       desc: 'Improve cardio capacity',               color: 'red' },
];

const EXPERIENCE_OPTIONS: { value: Experience; label: string; desc: string }[] = [
  { value: 'beginner',     label: 'Beginner',     desc: 'New to structured training or returning after a long break' },
  { value: 'intermediate', label: 'Intermediate', desc: '1–3 years of consistent training' },
  { value: 'advanced',     label: 'Advanced',     desc: '3+ years, comfortable with complex movements' },
];

const LIMITATION_OPTIONS = [
  'Knee issues', 'Shoulder issues', 'Back issues',
  'No equipment', 'Limited time', 'Balance problems', 'None',
];

function selectPlan(experience: Experience, primaryGoal: Goal): string {
  if (experience === 'beginner') return 'beginner-full-body';
  if (primaryGoal === 'general_health') return 'general-health';
  return 'intermediate-ppl';
}

function computeBMI(
  heightValue: string, heightUnit: 'cm' | 'ft',
  weightValue: string, weightUnit: 'kg' | 'lbs',
): number | null {
  const w = parseFloat(weightValue);
  const hRaw = parseFloat(heightValue);
  if (isNaN(w) || isNaN(hRaw) || w <= 0 || hRaw <= 0) return null;
  const weightKg = weightUnit === 'kg' ? w : w * 0.453592;
  const heightM = heightUnit === 'cm' ? hRaw / 100 : hRaw * 0.3048;
  return weightKg / (heightM * heightM);
}

// Parse "squat 3x8" → { exercise: "squat", sets: 3, reps: 8 }
function parseSpecificGoal(text: string): string | null {
  if (!text.trim()) return null;
  const match = text.match(/^(.+?)\s+(\d+)\s*[x×]\s*(\d+)\s*$/i);
  if (match) {
    const [, exercise, sets, reps] = match;
    return `${exercise!.trim()} — ${sets} sets × ${reps} reps`;
  }
  // "bench press 3 for 4"
  const match2 = text.match(/^(.+?)\s+(\d+)\s+(?:for|×|x)\s+(\d+)\s*$/i);
  if (match2) {
    const [, exercise, sets, reps] = match2;
    return `${exercise!.trim()} — ${sets} sets × ${reps} reps`;
  }
  return text.trim();
}

const TOTAL_STEPS = 6;

// ── GlowButton: transparent button with animated color glow ─────────────────
function GlowButton({
  onClick, disabled = false, children, color = 'purple',
}: {
  onClick: () => void;
  disabled?: boolean;
  children: React.ReactNode;
  color?: 'red' | 'blue' | 'purple';
}) {
  const colors = {
    red:    { border: 'rgba(239,68,68,0.6)',  shadow: 'rgba(239,68,68,0.3)',  text: '#fca5a5' },
    blue:   { border: 'rgba(59,130,246,0.6)', shadow: 'rgba(59,130,246,0.3)', text: '#93c5fd' },
    purple: { border: 'rgba(168,85,247,0.6)', shadow: 'rgba(168,85,247,0.3)', text: '#d8b4fe' },
  }[color];

  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={cn(
        'flex-1 flex items-center justify-center gap-2 rounded-xl py-3.5 text-sm font-bold transition-all duration-300',
        disabled && 'opacity-25 pointer-events-none',
      )}
      style={disabled ? {
        background: 'rgba(255,255,255,0.03)',
        border: '1px solid rgba(255,255,255,0.08)',
        color: 'rgba(255,255,255,0.3)',
      } : {
        background: `${colors.shadow.replace('0.3', '0.08')}`,
        border: `1px solid ${colors.border}`,
        color: colors.text,
        boxShadow: `0 0 16px ${colors.shadow}, inset 0 0 12px ${colors.shadow.replace('0.3', '0.06')}`,
      }}
    >
      {children}
    </button>
  );
}

export default function OnboardingPage() {
  const router = useRouter();
  const { hasOnboarded, completeOnboarding } = useAppStore();
  const [mounted, setMounted] = useState(false);
  const [step, setStep] = useState(0);
  const [direction, setDirection] = useState(1);

  const [selectedWhy, setSelectedWhy] = useState<string[]>([]);
  const [name, setName] = useState('');
  const [age, setAge] = useState('');
  const [heightValue, setHeightValue] = useState('');
  const [heightUnit, setHeightUnit] = useState<'cm' | 'ft'>('cm');
  // ft-mode display string, e.g. "5'11" — heightValue holds decimal feet for BMI
  const [heightFtDisplay, setHeightFtDisplay] = useState('');
  const [weightValue, setWeightValue] = useState('');
  const [weightUnit, setWeightUnit] = useState<'kg' | 'lbs'>('kg');
  const [experience, setExperience] = useState<Experience | null>(null);
  const [selectedGoals, setSelectedGoals] = useState<Goal[]>([]);
  const [primaryGoal, setPrimaryGoal] = useState<Goal | null>(null);
  const [specificGoal, setSpecificGoal] = useState('');
  const [limitations, setLimitations] = useState<string[]>([]);
  const [limitationsOther, setLimitationsOther] = useState('');

  useEffect(() => { setMounted(true); }, []);
  useEffect(() => { if (mounted && hasOnboarded) router.replace('/dashboard'); }, [mounted, hasOnboarded, router]);

  useEffect(() => {
    if (primaryGoal && !selectedGoals.includes(primaryGoal)) setPrimaryGoal(null);
  }, [selectedGoals, primaryGoal]);

  function goNext() { setDirection(1); setStep((s) => Math.min(s + 1, TOTAL_STEPS - 1)); }
  function goPrev() { setDirection(-1); setStep((s) => Math.max(s - 1, 0)); }

  function toggleChip<T extends string>(value: T, list: T[], setList: (v: T[]) => void) {
    setList(list.includes(value) ? list.filter((x) => x !== value) : [...list, value]);
  }

  // ── Sanitized input handlers ────────────────────────────────────────────
  function handleAge(val: string) {
    setAge(val.replace(/\D/g, '').slice(0, 3));
  }

  function handleHeightCm(val: string) {
    setHeightValue(val.replace(/\D/g, '').slice(0, 3));
  }

  function handleHeightFt(val: string) {
    // Strip everything except digits, keep max 3 (1 feet + 2 inches)
    const digits = val.replace(/\D/g, '').slice(0, 3);
    const feetDigit = digits[0] ?? '';
    let inchStr    = digits.slice(1);

    // Clamp inches to 11 — "512" → clamp to "511"
    if (inchStr.length > 0 && parseInt(inchStr) > 11) inchStr = '11';

    // Format: "5'" after first digit, "5'8" or "5'11" after more
    const display = feetDigit ? `${feetDigit}'${inchStr}` : '';
    setHeightFtDisplay(display);

    // Store as decimal feet for BMI
    if (feetDigit) {
      const f = parseInt(feetDigit);
      const i = inchStr ? parseInt(inchStr) : 0;
      setHeightValue((f + i / 12).toFixed(4));
    } else {
      setHeightValue('');
    }
  }

  function handleHeightUnitChange(unit: string) {
    setHeightUnit(unit as 'cm' | 'ft');
    setHeightValue('');
    setHeightFtDisplay('');
  }

  function handleWeight(val: string) {
    // Digits + at most one decimal point, 1 decimal place max
    let clean = val.replace(/[^\d.]/g, '');
    const dot = clean.indexOf('.');
    if (dot !== -1) {
      clean = clean.slice(0, dot + 1) + clean.slice(dot + 1).replace(/\./g, '').slice(0, 1);
    }
    setWeightValue(clean.slice(0, 6));
  }

  function handleWeightUnitChange(unit: string) {
    setWeightUnit(unit as 'kg' | 'lbs');
    setWeightValue('');
  }

  function handleComplete() {
    if (!experience || !primaryGoal) return;
    completeOnboarding(
      {
        name: name.trim() || 'You',
        age,
        heightValue,
        heightUnit,
        weightValue,
        weightUnit,
        goal: primaryGoal,
        primaryGoal,
        specificGoal: parseSpecificGoal(specificGoal) ?? undefined,
        experience,
        why: selectedWhy,
        limitations,
        limitationsOther,
      },
      selectPlan(experience, primaryGoal),
    );
    router.replace('/dashboard');
  }

  if (!mounted) return null;

  const bmi = computeBMI(heightValue, heightUnit, weightValue, weightUnit);

  const variants = {
    enter: (dir: number) => ({ x: dir > 0 ? '100%' : '-100%', opacity: 0 }),
    center: { x: 0, opacity: 1 },
    exit: (dir: number) => ({ x: dir > 0 ? '-100%' : '100%', opacity: 0 }),
  };

  // Determine glow color for continue buttons based on current step context
  const redCount  = selectedWhy.filter((w) => WHY_OPTIONS.find((o) => o.label === w)?.color === 'red').length;
  const blueCount = selectedWhy.filter((w) => WHY_OPTIONS.find((o) => o.label === w)?.color === 'blue').length;
  const whyGlow: 'red' | 'blue' | 'purple' =
    redCount > blueCount ? 'red' : blueCount > redCount ? 'blue' : 'purple';

  // Goal glow: depends on primary goal type
  const primaryGoalOption = GOAL_OPTIONS.find((o) => o.value === primaryGoal);
  const goalGlow: 'red' | 'blue' | 'purple' = primaryGoalOption?.color ?? 'purple';

  return (
    <div className="flex flex-col min-h-svh bg-background overflow-hidden">
      {/* Progress bar */}
      {step > 0 && (
        <div className="fixed top-0 left-0 right-0 z-10 h-0.5 bg-white/10">
          <motion.div
            className="h-full"
            style={{ background: 'linear-gradient(to right, #ef4444, #a855f7, #3b82f6)' }}
            animate={{ width: `${(step / (TOTAL_STEPS - 1)) * 100}%` }}
            transition={{ duration: 0.4 }}
          />
        </div>
      )}

      <AnimatePresence mode="wait" custom={direction}>
        <motion.div
          key={step}
          custom={direction}
          variants={variants}
          initial="enter"
          animate="center"
          exit="exit"
          transition={{ duration: 0.28, ease: 'easeInOut' }}
          className="flex flex-col flex-1 min-h-svh"
        >
          {/* ── Step 0: Welcome ── */}
          {step === 0 && (
            <div className="flex flex-col flex-1 items-center justify-center text-center gap-8 px-6">
              <motion.div
                initial={{ scale: 0.7, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ delay: 0.1, type: 'spring', damping: 14 }}
                className="flex flex-col items-center gap-4"
              >
                <AnimatedFlame variant="purple" size="xl" />
                <div>
                  <h1 className="text-5xl font-black tracking-tighter text-foreground">RENOVA</h1>
                  <p className="mt-2 text-muted-foreground max-w-xs leading-relaxed">
                    Train your body. Strengthen your mind.
                  </p>
                </div>
              </motion.div>
              <button
                onClick={goNext}
                className="px-10 py-4 text-base font-bold rounded-2xl text-white transition-all"
                style={{
                  background: 'rgba(168,85,247,0.08)',
                  border: '1.5px solid rgba(168,85,247,0.6)',
                  boxShadow: '0 0 24px rgba(168,85,247,0.3), inset 0 0 16px rgba(168,85,247,0.06)',
                  color: '#d8b4fe',
                }}
              >
                Begin Your Journey <ChevronRight className="inline ml-1" size={18} />
              </button>
            </div>
          )}

          {/* ── Step 1: Why / motivations ── */}
          {step === 1 && (
            <div className="flex flex-col gap-5 px-5 pt-14 min-h-svh">
              <div>
                <h2 className="text-2xl font-bold text-foreground">What can we help you with?</h2>
                <p className="text-sm text-muted-foreground mt-1">Select everything that feels true right now</p>
              </div>

              <div className="flex flex-wrap gap-2 pb-2">
                {WHY_OPTIONS.map((opt) => {
                  const active = selectedWhy.includes(opt.label);
                  return (
                    <button
                      key={opt.label}
                      onClick={() => toggleChip(opt.label, selectedWhy, setSelectedWhy)}
                      className={cn(
                        'px-4 py-2 rounded-full border text-sm font-medium transition-all duration-150',
                        active && opt.color === 'red'  && 'bg-red-500/20 border-red-500 text-red-300',
                        active && opt.color === 'blue' && 'bg-blue-500/20 border-blue-500 text-blue-300',
                        !active && 'border-white/15 text-white/50 bg-white/4',
                      )}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>

              <div className="mt-auto pb-8">
                <NavButtons onPrev={goPrev} onNext={goNext} nextDisabled={selectedWhy.length === 0} glowColor={whyGlow} />
              </div>
            </div>
          )}

          {/* ── Step 2: About you ── */}
          {step === 2 && (
            <div className="flex flex-col gap-5 px-5 pt-14 pb-8 min-h-svh">
              <div>
                <h2 className="text-2xl font-bold text-foreground">Let's get to know you</h2>
                <p className="text-sm text-muted-foreground mt-1">We'll use this to personalize your experience</p>
              </div>

              <div className="flex flex-col gap-4">
                <Field label="Your name">
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="What should we call you?"
                    className="input-base"
                  />
                </Field>

                <Field label="Age">
                  <input
                    type="text"
                    inputMode="numeric"
                    value={age}
                    onChange={(e) => handleAge(e.target.value)}
                    placeholder="24"
                    maxLength={3}
                    className="input-base"
                  />
                </Field>

                <Field label="Height">
                  <div className="flex gap-2">
                    {heightUnit === 'cm' ? (
                      <input
                        type="text"
                        inputMode="numeric"
                        value={heightValue}
                        onChange={(e) => handleHeightCm(e.target.value)}
                        placeholder="178"
                        maxLength={3}
                        className="input-base flex-1"
                      />
                    ) : (
                      // ft mode — single masked input: "5'" → "5'8" → "5'11"
                      <input
                        type="text"
                        inputMode="numeric"
                        value={heightFtDisplay}
                        onChange={(e) => handleHeightFt(e.target.value)}
                        placeholder="5'10"
                        maxLength={4}
                        className="input-base flex-1"
                      />
                    )}
                    <UnitToggle
                      value={heightUnit}
                      options={[{ value: 'cm', label: 'cm' }, { value: 'ft', label: 'ft' }]}
                      onChange={handleHeightUnitChange}
                    />
                  </div>
                </Field>

                <Field label="Weight">
                  <div className="flex gap-2">
                    <input
                      type="text"
                      inputMode="decimal"
                      value={weightValue}
                      onChange={(e) => handleWeight(e.target.value)}
                      placeholder={weightUnit === 'kg' ? '75' : '165'}
                      className="input-base flex-1"
                    />
                    <UnitToggle
                      value={weightUnit}
                      options={[{ value: 'kg', label: 'kg' }, { value: 'lbs', label: 'lbs' }]}
                      onChange={handleWeightUnitChange}
                    />
                  </div>
                </Field>

                {bmi !== null && (
                  <motion.div
                    initial={{ opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    className={cn(
                      'rounded-xl p-3 text-sm border',
                      bmi < 15 || bmi > 40
                        ? 'bg-red-500/10 border-red-500/30 text-red-300'
                        : bmi < 18.5
                          ? 'bg-amber-500/10 border-amber-500/30 text-amber-300'
                          : 'bg-white/5 border-white/10 text-muted-foreground',
                    )}
                  >
                    {bmi < 15 || bmi > 40
                      ? `BMI ${bmi.toFixed(1)} — please consult a healthcare provider before starting.`
                      : bmi < 18.5
                        ? `BMI ${bmi.toFixed(1)} — you may be underweight. We'll keep this in mind.`
                        : bmi < 25
                          ? `BMI ${bmi.toFixed(1)} — healthy range.`
                          : `BMI ${bmi.toFixed(1)} — your workouts will be tailored accordingly.`}
                  </motion.div>
                )}
              </div>

              <div className="mt-auto">
                <NavButtons onPrev={goPrev} onNext={goNext} nextDisabled={!name.trim()} glowColor={whyGlow} />
              </div>
            </div>
          )}

          {/* ── Step 3: Experience ── */}
          {step === 3 && (
            <div className="flex flex-col gap-5 px-5 pt-14 pb-8 min-h-svh">
              <div>
                <h2 className="text-2xl font-bold text-foreground">Experience level</h2>
                <p className="text-sm text-muted-foreground mt-1">We'll match you to the right workout plan</p>
              </div>
              <div className="flex flex-col gap-3 flex-1">
                {EXPERIENCE_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    onClick={() => setExperience(opt.value)}
                    className={cn(
                      'text-left p-4 rounded-2xl border transition-all',
                      experience === opt.value
                        ? 'border-red-500/50 bg-red-500/10'
                        : 'border-white/10 bg-white/4',
                    )}
                  >
                    <div className="font-semibold text-foreground">{opt.label}</div>
                    <div className="text-sm text-muted-foreground mt-0.5">{opt.desc}</div>
                  </button>
                ))}
              </div>
              <div className="mt-auto">
                <NavButtons onPrev={goPrev} onNext={goNext} nextDisabled={!experience} glowColor="red" />
              </div>
            </div>
          )}

          {/* ── Step 4: Goals (multi + pick primary + specific target) ── */}
          {step === 4 && (
            <div className="flex flex-col gap-5 px-5 pt-14 pb-8 min-h-svh">
              <div>
                <h2 className="text-2xl font-bold text-foreground">What are your goals?</h2>
                <p className="text-sm text-muted-foreground mt-1">
                  {selectedGoals.length === 0
                    ? 'Select all that apply'
                    : primaryGoal
                      ? 'Add a specific target below'
                      : 'Now tap one to set as your primary goal'}
                </p>
              </div>
              <div className="flex flex-col gap-3">
                {GOAL_OPTIONS.map((opt) => {
                  const selected = selectedGoals.includes(opt.value);
                  const isPrimary = primaryGoal === opt.value;
                  return (
                    <button
                      key={opt.value}
                      onClick={() => {
                        if (!selected) {
                          setSelectedGoals([...selectedGoals, opt.value]);
                        } else if (!isPrimary) {
                          setPrimaryGoal(opt.value);
                        } else {
                          setSelectedGoals(selectedGoals.filter((g) => g !== opt.value));
                          setPrimaryGoal(null);
                        }
                      }}
                      className={cn(
                        'text-left p-4 rounded-2xl border transition-all',
                        isPrimary
                          ? opt.color === 'red' ? 'border-red-500/60 bg-red-500/12' : 'border-blue-500/60 bg-blue-500/12'
                          : selected
                            ? 'border-white/30 bg-white/8'
                            : 'border-white/10 bg-white/4',
                      )}
                    >
                      <div className="flex items-center justify-between">
                        <div>
                          <div className="font-semibold text-foreground">{opt.label}</div>
                          <div className="text-sm text-muted-foreground mt-0.5">{opt.desc}</div>
                        </div>
                        {isPrimary && (
                          <span
                            className="text-xs font-semibold px-2 py-0.5 rounded-full"
                            style={{
                              color: opt.color === 'red' ? '#fca5a5' : '#93c5fd',
                              background: opt.color === 'red' ? 'rgba(239,68,68,0.15)' : 'rgba(59,130,246,0.15)',
                            }}
                          >
                            Primary
                          </span>
                        )}
                        {selected && !isPrimary && (
                          <span className="text-xs text-white/40 font-medium">Selected</span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Specific goal input — shown when primary is selected */}
              <AnimatePresence>
                {primaryGoal && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    className="overflow-hidden"
                  >
                    <div className="bg-white/3 border border-white/10 rounded-xl p-4">
                      <label className="block text-xs text-white/50 font-medium mb-2">
                        Set a specific target (optional)
                      </label>
                      <input
                        type="text"
                        value={specificGoal}
                        onChange={(e) => setSpecificGoal(e.target.value)}
                        placeholder="e.g. squat 3x8 or bench press 3x5"
                        className="input-base"
                      />
                      {specificGoal && parseSpecificGoal(specificGoal) && (
                        <p className="text-xs text-white/40 mt-2">
                          Target: <span className="text-white/60">{parseSpecificGoal(specificGoal)}</span>
                        </p>
                      )}
                      <p className="text-xs text-white/25 mt-1">
                        Format: exercise + sets × reps (e.g. "deadlift 3x5")
                      </p>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              <div className="mt-auto">
                <NavButtons onPrev={goPrev} onNext={goNext} nextDisabled={!primaryGoal} glowColor={goalGlow} />
              </div>
            </div>
          )}

          {/* ── Step 5: Limitations ── */}
          {step === 5 && (
            <div className="flex flex-col gap-5 px-5 pt-14 pb-8 min-h-svh">
              <div>
                <h2 className="text-2xl font-bold text-foreground">Any limitations?</h2>
                <p className="text-sm text-muted-foreground mt-1">
                  We'll adapt exercise recommendations around these
                </p>
              </div>

              <div className="flex flex-wrap gap-2">
                {LIMITATION_OPTIONS.map((opt) => (
                  <button
                    key={opt}
                    onClick={() => toggleChip(opt, limitations, setLimitations)}
                    className={cn(
                      'px-4 py-2 rounded-full border text-sm font-medium transition-all',
                      limitations.includes(opt)
                        ? 'bg-blue-500/20 border-blue-500/60 text-blue-300'
                        : 'border-white/15 text-white/50 bg-white/4',
                    )}
                  >
                    {opt}
                  </button>
                ))}
              </div>

              <div>
                <label className="text-xs text-muted-foreground mb-1.5 block">Other limitations (optional)</label>
                <input
                  type="text"
                  value={limitationsOther}
                  onChange={(e) => setLimitationsOther(e.target.value)}
                  placeholder="Describe any other physical limitations..."
                  className="input-base"
                />
              </div>

              <div className="mt-auto space-y-3">
                {/* Final glow button for start */}
                <button
                  onClick={handleComplete}
                  disabled={!experience || !primaryGoal}
                  className="w-full py-5 text-base font-bold rounded-2xl transition-all"
                  style={(!experience || !primaryGoal) ? {
                    background: 'rgba(255,255,255,0.03)',
                    border: '1px solid rgba(255,255,255,0.08)',
                    color: 'rgba(255,255,255,0.2)',
                  } : {
                    background: 'rgba(168,85,247,0.1)',
                    border: '1.5px solid rgba(168,85,247,0.65)',
                    color: '#d8b4fe',
                    boxShadow: '0 0 24px rgba(168,85,247,0.35), inset 0 0 20px rgba(168,85,247,0.08)',
                  }}
                >
                  Start Renova →
                </button>
                <button onClick={goPrev} className="w-full text-sm text-white/30 text-center py-2">
                  Back
                </button>
              </div>
            </div>
          )}
        </motion.div>
      </AnimatePresence>

      <style>{`
        .input-base {
          width: 100%;
          background: rgba(255,255,255,0.04);
          border: 1px solid rgba(255,255,255,0.1);
          border-radius: 12px;
          padding: 12px 14px;
          font-size: 14px;
          color: white;
          outline: none;
          transition: border-color 0.15s;
        }
        .input-base::placeholder { color: rgba(255,255,255,0.3); }
        .input-base:focus { border-color: rgba(168,85,247,0.5); }
        .bg-white\\/4 { background: rgba(255,255,255,0.04); }
        .bg-white\\/8 { background: rgba(255,255,255,0.08); }
      `}</style>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="block text-sm font-medium text-white/70 mb-1.5">{label}</label>
      {children}
    </div>
  );
}

function UnitToggle({
  value, options, onChange,
}: {
  value: string;
  options: { value: string; label: string }[];
  onChange: (v: string) => void;
}) {
  return (
    <div className="flex bg-white/5 border border-white/10 rounded-xl overflow-hidden shrink-0">
      {options.map((opt) => (
        <button
          key={opt.value}
          onClick={() => onChange(opt.value)}
          className={cn(
            'px-3 py-2 text-xs font-semibold transition-colors',
            value === opt.value ? 'bg-white/15 text-foreground' : 'text-white/40',
          )}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}

function NavButtons({
  onPrev, onNext, nextDisabled = false, glowColor = 'purple',
}: {
  onPrev: () => void;
  onNext: () => void;
  nextDisabled?: boolean;
  glowColor?: 'red' | 'blue' | 'purple';
}) {
  return (
    <div className="flex gap-3">
      <button
        onClick={onPrev}
        className="flex items-center gap-1 px-4 py-3 rounded-xl border border-white/10 text-white/50 text-sm"
      >
        <ChevronLeft size={16} /> Back
      </button>
      <GlowButton onClick={onNext} disabled={nextDisabled} color={glowColor}>
        Continue <ChevronRight size={16} />
      </GlowButton>
    </div>
  );
}

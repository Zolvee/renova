'use client';

import { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Minus, Plus } from 'lucide-react';
import { cn } from '@renova/ui/lib/utils';

// ── Breathing cycle timing ─────────────────────────────────────────────────
const BREATHE_IN_S  = 4;
const HOLD_IN_S     = 1;
const BREATHE_OUT_S = 4;
const HOLD_OUT_S    = 1;
const CYCLE_S       = BREATHE_IN_S + HOLD_IN_S + BREATHE_OUT_S + HOLD_OUT_S; // 10s
const CYCLE_MS      = CYCLE_S * 1000;
const BREATHE_IN_MS  = BREATHE_IN_S  * 1000;
const HOLD_IN_MS     = HOLD_IN_S     * 1000;
const BREATHE_OUT_MS = BREATHE_OUT_S * 1000;
const GUIDED_CYCLES  = 10;

// ── Animation math ─────────────────────────────────────────────────────────
const MIN_SCALE = 0.22;

function easeInOut(t: number): number {
  return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
}

function getScale(cycleElapsedMs: number): number {
  const pos = cycleElapsedMs % CYCLE_MS;
  if (pos < BREATHE_IN_MS) {
    return MIN_SCALE + easeInOut(pos / BREATHE_IN_MS) * (1 - MIN_SCALE);
  } else if (pos < BREATHE_IN_MS + HOLD_IN_MS) {
    return 1.0;
  } else if (pos < BREATHE_IN_MS + HOLD_IN_MS + BREATHE_OUT_MS) {
    return 1 - easeInOut((pos - BREATHE_IN_MS - HOLD_IN_MS) / BREATHE_OUT_MS) * (1 - MIN_SCALE);
  }
  return MIN_SCALE;
}

// ── Types ─────────────────────────────────────────────────────────────────
type AudioChoice = 'none' | 'white' | 'rain' | 'bowl';
type Phase       = 'breatheIn' | 'holdIn' | 'breatheOut' | 'holdOut';

const PHASE_TEXT: Record<Phase, string> = {
  breatheIn:  'Breathe in',
  holdIn:     'Breathe out',  // cue at peak, before retraction
  breatheOut: 'Breathe out',
  holdOut:    'Breathe in',   // cue at trough, before expansion
};

const AUDIO_OPTIONS: { id: AudioChoice; label: string; desc: string }[] = [
  { id: 'none',  label: 'Silence',     desc: 'No sound'       },
  { id: 'white', label: 'White Noise', desc: 'Steady ambient' },
  { id: 'rain',  label: 'Rain',        desc: 'Soft pattering' },
  { id: 'bowl',  label: 'Bowl',        desc: '432 Hz harmony' },
];

// ── Web Audio engine ──────────────────────────────────────────────────────
function startAudio(choice: AudioChoice): (() => void) | null {
  if (choice === 'none' || typeof window === 'undefined') return null;
  try {
    const ctx    = new AudioContext();
    const master = ctx.createGain();
    master.gain.setValueAtTime(0, ctx.currentTime);
    master.gain.linearRampToValueAtTime(0.07, ctx.currentTime + 2.5);
    master.connect(ctx.destination);

    const stops: Array<() => void> = [];

    if (choice === 'white' || choice === 'rain') {
      const sr  = ctx.sampleRate;
      const len = sr * 4;
      const buf = ctx.createBuffer(1, len, sr);
      const d   = buf.getChannelData(0);

      if (choice === 'white') {
        for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      } else {
        let last = 0;
        for (let i = 0; i < len; i++) {
          const w = Math.random() * 2 - 1;
          const v = (last + 0.02 * w) / 1.02;
          d[i]    = v * 4;
          last    = v;
        }
      }

      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.loop   = true;

      if (choice === 'rain') {
        const lpf           = ctx.createBiquadFilter();
        lpf.type            = 'lowpass';
        lpf.frequency.value = 600;
        src.connect(lpf);
        lpf.connect(master);
      } else {
        src.connect(master);
      }
      src.start();
      stops.push(() => { try { src.stop(); } catch { /* already stopped */ } });
    }

    if (choice === 'bowl') {
      [216, 432, 648, 864].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const g   = ctx.createGain();
        osc.type            = 'sine';
        osc.frequency.value = freq;
        g.gain.value        = 0.2 / (i + 1);
        osc.connect(g);
        g.connect(master);
        osc.start();
        stops.push(() => { try { osc.stop(); } catch { /* already stopped */ } });
      });
    }

    return () => {
      master.gain.linearRampToValueAtTime(0, ctx.currentTime + 1.5);
      setTimeout(() => {
        stops.forEach(f => f());
        ctx.close().catch(() => {});
      }, 1700);
    };
  } catch {
    return null;
  }
}

// ── Component ─────────────────────────────────────────────────────────────
export function MeditationView({ onClose }: { onClose: () => void }) {
  const [step,          setStep]          = useState<'setup' | 'active' | 'complete'>('setup');
  const [duration,      setDuration]      = useState(5);
  const [audio,         setAudio]         = useState<AudioChoice>('none');
  const [phase,         setPhase]         = useState<Phase>('breatheIn');
  const [cycleCount,    setCycleCount]    = useState(0);
  const [showText,      setShowText]      = useState(true);
  const [timeRemaining, setTimeRemaining] = useState(0);

  const stopAudioRef = useRef<(() => void) | null>(null);

  // DOM refs — updated at 60 fps via RAF, bypassing React re-renders
  const sphereRef = useRef<HTMLDivElement>(null);
  const haloRef   = useRef<HTMLDivElement>(null);

  function handleStart() {
    stopAudioRef.current = startAudio(audio);
    setTimeRemaining(duration * 60);
    setPhase('breatheIn');
    setCycleCount(0);
    setShowText(true);
    setStep('active');
  }

  // ── RAF animation + throttled React tick ───────────────────────────────
  useEffect(() => {
    if (step !== 'active') return;

    const t0      = Date.now();
    const totalMs = duration * 60 * 1000;
    let lastTick  = -1;
    let rafId     = 0;

    const frame = () => {
      const elapsed = Date.now() - t0;

      if (elapsed >= totalMs) {
        stopAudioRef.current?.();
        setStep('complete');
        return;
      }

      const cycleMs = elapsed % CYCLE_MS;
      const s       = getScale(cycleMs);
      const bf      = (s - MIN_SCALE) / (1 - MIN_SCALE); // 0→1

      // ── Orb appearance — direct DOM, 60 fps ──────────────────────────
      // Highlight position slowly orbits, giving the sphere an animated
      // 3-D sheen without needing a canvas.
      const la  = elapsed * 0.000393; // ~16 s per revolution
      const hx  = (40 + Math.sin(la) * 16).toFixed(1);
      const hy  = (33 + Math.cos(la) * 12).toFixed(1);

      if (sphereRef.current) {
        const innerA = (0.50 + bf * 0.40).toFixed(2);
        sphereRef.current.style.transform  = `scale(${s.toFixed(4)})`;
        sphereRef.current.style.background =
          `radial-gradient(circle at ${hx}% ${hy}%, ` +
          `rgba(215,242,255,${innerA}) 0%, ` +
          `rgba(100,182,255,0.88) 18%, ` +
          `rgba(48,112,235,0.93) 40%, ` +
          `rgba(18,50,158,0.97) 66%, ` +
          `rgba(6,13,52,1) 86%)`;

        // Glow layers grow and brighten as the sphere expands
        const g    = s * 28;
        const ga   = (0.32 + bf * 0.45).toFixed(2);
        const ga2  = (0.18 + bf * 0.22).toFixed(2);
        const ga3  = (0.10 + bf * 0.12).toFixed(2);
        const inA  = (0.06 + bf * 0.18).toFixed(2);
        sphereRef.current.style.boxShadow =
          `inset 0 0 ${(g * 0.7)|0}px ${(g * 0.25)|0}px rgba(180,225,255,${inA}), ` +
          `0 0 ${g|0}px ${(g * 0.38)|0}px rgba(59,130,246,${ga}), ` +
          `0 0 ${(g * 2.2)|0}px ${(g * 0.55)|0}px rgba(59,130,246,${ga2}), ` +
          `0 0 ${(g * 4.5)|0}px ${(g * 0.8)|0}px rgba(29,62,175,${ga3})`;
      }

      // Ambient halo behind the orb
      if (haloRef.current) {
        haloRef.current.style.opacity = (0.12 + bf * 0.48).toFixed(3);
      }

      // ── React state throttled to ~10 fps for text/timer ──────────────
      const tick = Math.floor(elapsed / 100);
      if (tick !== lastTick) {
        lastTick = tick;
        setTimeRemaining(Math.ceil((totalMs - elapsed) / 1000));

        const currentCycle = Math.floor(elapsed / CYCLE_MS);
        setCycleCount(currentCycle);
        if (currentCycle >= GUIDED_CYCLES) setShowText(false);

        const pos = elapsed % CYCLE_MS;
        if      (pos < BREATHE_IN_MS)                                 setPhase('breatheIn');
        else if (pos < BREATHE_IN_MS + HOLD_IN_MS)                   setPhase('holdIn');
        else if (pos < BREATHE_IN_MS + HOLD_IN_MS + BREATHE_OUT_MS) setPhase('breatheOut');
        else                                                           setPhase('holdOut');
      }

      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(rafId);
  }, [step, duration]);

  useEffect(() => () => { stopAudioRef.current?.(); }, []);

  function handleClose() {
    stopAudioRef.current?.();
    onClose();
  }

  const mm = String(Math.floor(timeRemaining / 60)).padStart(2, '0');
  const ss = String(timeRemaining % 60).padStart(2, '0');

  return (
    <div
      className="fixed inset-0 z-[60] flex flex-col bg-black"
      style={{
        paddingTop:    'env(safe-area-inset-top, 0px)',
        paddingBottom: 'env(safe-area-inset-bottom, 0px)',
      }}
    >
      <AnimatePresence mode="wait">

        {/* ── SETUP ────────────────────────────────────────────────────── */}
        {step === 'setup' && (
          <motion.div
            key="setup"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -16 }}
            transition={{ duration: 0.4 }}
            className="flex flex-col flex-1 overflow-y-auto px-6 pt-10 pb-10"
          >
            <div className="flex items-center justify-between mb-8">
              <div>
                <h2 className="text-2xl font-bold text-white">Meditation</h2>
                <p className="text-sm text-white/40 mt-0.5">Set your session</p>
              </div>
              <button
                onClick={handleClose}
                className="w-10 h-10 rounded-xl bg-white/10 border border-white/12 flex items-center justify-center hover:bg-white/15 transition-colors"
              >
                <X size={18} className="text-white/40" />
              </button>
            </div>

            {/* Duration */}
            <p className="text-[11px] text-white/35 uppercase tracking-widest font-medium mb-3">Duration</p>
            <div className="bg-white/5 border border-white/10 rounded-2xl p-5 mb-6">
              <div className="flex items-center justify-between">
                <button
                  onClick={() => setDuration(d => Math.max(1, d - 1))}
                  className="w-11 h-11 rounded-xl bg-white/8 border border-white/10 flex items-center justify-center text-white/60 active:bg-white/15 transition-colors"
                >
                  <Minus size={18} />
                </button>
                <div className="text-center">
                  <p className="text-5xl font-thin text-white tabular-nums leading-none">{duration}</p>
                  <p className="text-xs text-white/35 mt-2">minutes</p>
                </div>
                <button
                  onClick={() => setDuration(d => Math.min(60, d + 1))}
                  className="w-11 h-11 rounded-xl bg-white/8 border border-white/10 flex items-center justify-center text-white/60 active:bg-white/15 transition-colors"
                >
                  <Plus size={18} />
                </button>
              </div>
              <div className="flex gap-2 mt-5">
                {[3, 5, 10, 15, 20].map(m => (
                  <button
                    key={m}
                    onClick={() => setDuration(m)}
                    className={cn(
                      'flex-1 py-2 rounded-xl text-xs font-medium transition-colors',
                      duration === m
                        ? 'bg-blue-500/20 border border-blue-500/40 text-blue-300'
                        : 'bg-white/5 border border-white/10 text-white/35',
                    )}
                  >
                    {m}m
                  </button>
                ))}
              </div>
            </div>

            {/* Audio */}
            <p className="text-[11px] text-white/35 uppercase tracking-widest font-medium mb-3">Background Audio</p>
            <div className="space-y-2 mb-8">
              {AUDIO_OPTIONS.map(opt => (
                <button
                  key={opt.id}
                  onClick={() => setAudio(opt.id)}
                  className={cn(
                    'w-full flex items-center justify-between px-4 py-3.5 rounded-xl border transition-colors text-left',
                    audio === opt.id ? 'bg-blue-500/10 border-blue-500/35' : 'bg-white/4 border-white/8',
                  )}
                >
                  <div>
                    <p className={cn('text-sm font-medium', audio === opt.id ? 'text-blue-200' : 'text-white/70')}>
                      {opt.label}
                    </p>
                    <p className="text-xs text-white/30 mt-0.5">{opt.desc}</p>
                  </div>
                  <div className={cn(
                    'w-4 h-4 rounded-full border-2 shrink-0 transition-colors',
                    audio === opt.id ? 'border-blue-400 bg-blue-400' : 'border-white/20',
                  )} />
                </button>
              ))}
            </div>

            <button
              onClick={handleStart}
              className="w-full py-5 rounded-2xl text-sm font-bold text-white tracking-wide hover:opacity-90 transition-opacity"
              style={{ background: 'linear-gradient(135deg, #3b82f6, #2563eb)' }}
            >
              Begin Session
            </button>
          </motion.div>
        )}

        {/* ── ACTIVE ───────────────────────────────────────────────────── */}
        {step === 'active' && (
          <motion.div
            key="active"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 1.2 }}
            className="flex flex-col flex-1 items-center justify-center relative select-none"
          >
            {/* Timer */}
            <p className="absolute top-5 left-5 text-white/15 text-sm font-light tabular-nums">
              {mm}:{ss}
            </p>

            {/* Close */}
            <button
              onClick={handleClose}
              className="absolute top-4 right-4 w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center hover:bg-white/18 transition-colors"
            >
              <X size={18} className="text-white/40" />
            </button>

            {/* Breathing text */}
            <motion.p
              animate={{ opacity: showText ? 1 : 0 }}
              transition={{ duration: 2.5, ease: 'easeInOut' }}
              className="text-white/70 text-sm font-light tracking-[0.3em] uppercase mb-14 h-5 text-center"
            >
              {PHASE_TEXT[phase]}
            </motion.p>

            {/* Glowing orb
                A 220 px div scaled by the breathing cycle [MIN_SCALE → 1.0].
                Background is a radial-gradient whose highlight position slowly
                orbits (simulating a rotating light source) — giving an animated
                3-D sheen.  Multiple box-shadow layers swell with expansion.
                All updates are RAF-driven via direct DOM refs (no React re-renders). */}
            <div
              style={{
                position:  'relative',
                width:     280,
                height:    280,
                flexShrink: 0,
                display:   'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              {/* Ambient halo */}
              <div
                ref={haloRef}
                aria-hidden
                style={{
                  position:     'absolute',
                  width:        320,
                  height:       320,
                  top:          -20,
                  left:         -20,
                  borderRadius: '50%',
                  background:   'radial-gradient(circle, rgba(59,130,246,0.50) 0%, rgba(30,64,175,0.16) 52%, transparent 72%)',
                  filter:       'blur(38px)',
                  opacity:      0.12,
                  pointerEvents: 'none',
                }}
              />

              {/* Orb */}
              <div
                ref={sphereRef}
                style={{
                  width:        220,
                  height:       220,
                  borderRadius: '50%',
                  transform:    `scale(${MIN_SCALE})`,
                  background:   'radial-gradient(circle at 40% 33%, rgba(215,242,255,0.50) 0%, rgba(100,182,255,0.88) 18%, rgba(48,112,235,0.93) 40%, rgba(18,50,158,0.97) 66%, rgba(6,13,52,1) 86%)',
                  willChange:   'transform, box-shadow, background',
                }}
              />
            </div>

            {/* Cycle counter */}
            {cycleCount > 0 && showText && (
              <p className="absolute bottom-8 text-white/12 text-xs tabular-nums">
                {cycleCount} / {GUIDED_CYCLES}
              </p>
            )}
          </motion.div>
        )}

        {/* ── COMPLETE ─────────────────────────────────────────────────── */}
        {step === 'complete' && (
          <motion.div
            key="complete"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 1.8 }}
            className="flex flex-col flex-1 items-center justify-center gap-5 px-8 select-none"
          >
            {/* Small static orb — same visual language */}
            <div
              style={{
                width:        80,
                height:       80,
                borderRadius: '50%',
                flexShrink:   0,
                background:   'radial-gradient(circle at 38% 35%, rgba(220,242,255,0.90) 0%, rgba(100,182,255,0.85) 26%, rgba(40,105,228,0.80) 54%, rgba(12,28,100,1) 82%)',
                boxShadow:    '0 0 26px 8px rgba(59,130,246,0.38), 0 0 9px 3px rgba(147,197,253,0.28)',
              }}
            />

            <div className="text-center mt-2">
              <p className="text-white/80 text-xl font-light tracking-wide">Session complete</p>
              <p className="text-white/35 text-sm mt-2">
                {duration} {duration === 1 ? 'minute' : 'minutes'} of mindfulness
              </p>
            </div>

            <button
              onClick={handleClose}
              className="mt-4 px-8 py-3.5 rounded-2xl text-sm font-medium text-white/60 bg-white/8 border border-white/12 hover:bg-white/10 transition-colors"
            >
              Done
            </button>
          </motion.div>
        )}

      </AnimatePresence>
    </div>
  );
}

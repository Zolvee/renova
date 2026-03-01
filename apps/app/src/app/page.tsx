'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'motion/react';
import { useAppStore } from '@/lib/store';

type Phase = 'ripple' | 'explode' | 'text' | 'out';

// Pre-computed at module level — deterministic, no hydration issues
// Each entry: [startX, startY, size_px, delay_s]
// Red particles start on left (negative x), blue on right (positive x)
// They animate toward center (x≈0, y≈0)
const RED_PARTICLES: readonly [number, number, number, number][] = [
  // Wave 1 — nearest, arrives first
  [-110, -90,  5, 0.00], [-110, -45, 4, 0.04], [-110,   0, 5, 0.08],
  [-110,  45,  4, 0.12], [-110,  90, 5, 0.16],
  // Wave 2 — mid distance
  [-185, -120, 4, 0.10], [-185, -60, 3, 0.14], [-185,   0, 4, 0.18],
  [-185,  60,  3, 0.22], [-185, 120, 4, 0.26],
  // Wave 3 — furthest, arrives last (ripple delay)
  [-260, -150, 3, 0.20], [-260, -90, 2, 0.25], [-260, -30, 3, 0.30],
  [-260,  30,  2, 0.35], [-260,  90, 3, 0.40], [-260, 150, 2, 0.45],
  // Fill dots
  [-140, -65, 3, 0.02], [-140, 65, 3, 0.06],
  [-210, -30, 2, 0.15], [-210, 30, 2, 0.21],
];

const BLUE_PARTICLES: readonly [number, number, number, number][] = [
  // Wave 1
  [ 110, -90,  5, 0.00], [ 110, -45, 4, 0.04], [ 110,   0, 5, 0.08],
  [ 110,  45,  4, 0.12], [ 110,  90, 5, 0.16],
  // Wave 2
  [ 185, -120, 4, 0.10], [ 185, -60, 3, 0.14], [ 185,   0, 4, 0.18],
  [ 185,  60,  3, 0.22], [ 185, 120, 4, 0.26],
  // Wave 3
  [ 260, -150, 3, 0.20], [ 260, -90, 2, 0.25], [ 260, -30, 3, 0.30],
  [ 260,  30,  2, 0.35], [ 260,  90, 3, 0.40], [ 260, 150, 2, 0.45],
  // Fill dots
  [ 140, -65, 3, 0.02], [ 140, 65, 3, 0.06],
  [ 210, -30, 2, 0.15], [ 210, 30, 2, 0.21],
];

// Expanding ripple ring data: [startRadius, delay_s, color]
const RIPPLE_RINGS: readonly [number, number, string][] = [
  [20,  0.00, 'rgba(239,68,68,0.35)'],
  [40,  0.15, 'rgba(239,68,68,0.22)'],
  [60,  0.30, 'rgba(168,85,247,0.20)'],
  [20,  0.00, 'rgba(59,130,246,0.35)'],
  [40,  0.15, 'rgba(59,130,246,0.22)'],
];

function Particle({
  sx, sy, size, delay, color, glow, active,
}: {
  sx: number; sy: number; size: number; delay: number;
  color: string; glow: string; active: boolean;
}) {
  return (
    <motion.div
      className="absolute rounded-full"
      style={{
        width: size * 2,
        height: size * 2,
        marginLeft: -size,
        marginTop: -size,
        top: '50%',
        left: '50%',
        background: color,
        boxShadow: `0 0 ${size * 2.5}px ${glow}`,
      }}
      initial={{ x: sx, y: sy, opacity: 0, scale: 0.6 }}
      animate={active ? {
        x: [sx, sx * 0.3, 0],
        y: [sy, sy * 0.15, sy * 0.05],
        opacity: [0, 0.9, 0.7, 0],
        scale: [0.6, 1, 0.8, 0],
      } : { x: sx, y: sy, opacity: 0 }}
      transition={{
        duration: 0.85,
        delay,
        ease: 'easeIn',
        times: [0, 0.3, 0.7, 1],
      }}
    />
  );
}

export default function RootPage() {
  const router = useRouter();
  const hasOnboarded = useAppStore((s) => s.hasOnboarded);
  const [phase, setPhase] = useState<Phase>('ripple');

  useEffect(() => {
    const t1 = setTimeout(() => setPhase('explode'), 950);
    const t2 = setTimeout(() => setPhase('text'),    1350);
    const t3 = setTimeout(() => setPhase('out'),     2750);
    return () => { clearTimeout(t1); clearTimeout(t2); clearTimeout(t3); };
  }, []);

  useEffect(() => {
    if (phase === 'out') {
      const t = setTimeout(() => router.replace(hasOnboarded ? '/dashboard' : '/onboarding'), 400);
      return () => clearTimeout(t);
    }
  }, [phase, hasOnboarded, router]);

  const isRipple = phase === 'ripple';

  return (
    <motion.div
      className="fixed inset-0 bg-black flex items-center justify-center overflow-hidden"
      animate={{ opacity: phase === 'out' ? 0 : 1 }}
      transition={{ duration: 0.4 }}
    >
      {/* Ambient purple glow at center — grows as particles arrive */}
      {isRipple && (
        <motion.div
          className="absolute rounded-full pointer-events-none"
          style={{
            width: 8, height: 8,
            top: '50%', left: '50%',
            marginLeft: -4, marginTop: -4,
            background: 'radial-gradient(circle, rgba(192,132,252,0.6) 0%, rgba(168,85,247,0.2) 50%, transparent 70%)',
          }}
          initial={{ scale: 1, opacity: 0 }}
          animate={{ scale: 30, opacity: [0, 0.6, 0.4] }}
          transition={{ duration: 0.9, ease: 'easeOut' }}
        />
      )}

      {/* Red particles — ripple from left */}
      {RED_PARTICLES.map(([sx, sy, size, delay], i) => (
        <Particle
          key={`r-${i}`}
          sx={sx} sy={sy} size={size} delay={delay}
          color="rgba(239,68,68,0.92)"
          glow="rgba(239,68,68,0.7)"
          active={isRipple}
        />
      ))}

      {/* Blue particles — ripple from right */}
      {BLUE_PARTICLES.map(([sx, sy, size, delay], i) => (
        <Particle
          key={`b-${i}`}
          sx={sx} sy={sy} size={size} delay={delay}
          color="rgba(59,130,246,0.92)"
          glow="rgba(59,130,246,0.7)"
          active={isRipple}
        />
      ))}

      {/* Purple explosion when particles meet */}
      <AnimatePresence>
        {(phase === 'explode' || phase === 'text') && (
          <motion.div
            key="explosion"
            className="absolute pointer-events-none"
            style={{
              width: 12, height: 12,
              top: '50%', left: '50%',
              marginLeft: -6, marginTop: -6,
              borderRadius: '50%',
              background: 'radial-gradient(circle, rgba(240,220,255,0.95) 0%, #c084fc 30%, #7c3aed 60%, rgba(76,29,149,0) 80%)',
            }}
            initial={{ scale: 0, opacity: 0.95 }}
            animate={{ scale: 40, opacity: 0 }}
            transition={{ duration: 0.85, ease: [0.16, 1, 0.3, 1] }}
          />
        )}
      </AnimatePresence>

      {/* Secondary smaller purple burst for depth */}
      <AnimatePresence>
        {phase === 'explode' && (
          <motion.div
            key="burst2"
            className="absolute pointer-events-none"
            style={{
              width: 6, height: 6,
              top: '50%', left: '50%',
              marginLeft: -3, marginTop: -3,
              borderRadius: '50%',
              background: 'rgba(233,213,255,0.9)',
              boxShadow: '0 0 20px 8px rgba(168,85,247,0.6)',
            }}
            initial={{ scale: 0, opacity: 1 }}
            animate={{ scale: 8, opacity: 0 }}
            transition={{ duration: 0.5, delay: 0.1, ease: 'easeOut' }}
          />
        )}
      </AnimatePresence>

      {/* RENOVA title */}
      <AnimatePresence>
        {(phase === 'text' || phase === 'out') && (
          <motion.div
            key="title"
            className="absolute flex flex-col items-center gap-1 z-10"
            initial={{ opacity: 0, scale: 0.5 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{ type: 'spring', damping: 16, stiffness: 200 }}
          >
            <h1
              className="text-[72px] font-black tracking-tighter text-white leading-none"
              style={{ textShadow: '0 0 40px rgba(168,85,247,0.5)' }}
            >
              RENOVA
            </h1>
            <p className="text-sm text-white/50 tracking-[0.3em] uppercase">Body &amp; Mind</p>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

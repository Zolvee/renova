'use client';

import { useId } from 'react';
import { motion } from 'motion/react';
import { cn } from '@renova/ui/lib/utils';

export type FlameVariant = 'red' | 'blue' | 'purple' | 'none';

interface AnimatedFlameProps {
  variant: FlameVariant;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

// ── SVG paths (viewBox 0 0 100 120) ───────────────────────────────────────
// All path pairs share the same command count so motion can morph them.
// Rendering order: wings (behind) → outer body → middle → inner → core → embers.

// Left wing lick — starts at the body edge, protrudes left, curves back
const LL_A = 'M 22 100 C 14 88 4 74 4 62 C 2 52 8 46 14 52 C 18 58 20 78 22 100 Z';
const LL_B = 'M 22 100 C 12 86 2 72 2 60 C 0 50 6 44 12 50 C 16 56 20 76 22 100 Z';

// Right wing lick — mirror, slightly smaller
const RL_A = 'M 78 100 C 86 88 96 74 96 62 C 98 52 92 46 86 52 C 82 58 80 78 78 100 Z';
const RL_B = 'M 78 100 C 88 86 98 72 98 60 C 100 50 94 44 88 50 C 84 56 80 76 78 100 Z';

// Outer body — widest; pointed tip, wide round base (dark red-orange)
const O_A = 'M 50 6 C 70 6 88 28 86 52 C 86 76 74 102 50 118 C 26 102 14 76 14 52 C 12 28 30 6 50 6 Z';
const O_B = 'M 50 4 C 68 4 86 26 84 50 C 84 74 72 100 50 118 C 28 100 16 74 16 50 C 14 26 32 4 50 4 Z';

// Middle body — tip starts at y=18 so outer tip stays visible above (orange → amber)
const M_A = 'M 50 18 C 66 18 78 36 78 58 C 78 80 66 106 50 118 C 34 106 22 80 22 58 C 22 36 34 18 50 18 Z';
const M_B = 'M 50 16 C 64 16 76 34 76 56 C 76 78 64 104 50 118 C 36 104 24 78 24 56 C 24 34 36 16 50 16 Z';

// Inner body — narrower, tip at y=32 (amber → bright yellow)
const I_A = 'M 50 32 C 62 32 70 46 70 66 C 70 84 62 106 50 118 C 38 106 30 84 30 66 C 30 46 38 32 50 32 Z';
const I_B = 'M 50 30 C 60 30 68 44 68 64 C 68 82 60 104 50 118 C 40 104 32 82 32 64 C 32 44 40 30 50 30 Z';

// Hot core — narrowest, only fills lower half of flame (bright yellow → near-white)
const C_A = 'M 50 50 C 56 50 62 62 62 76 C 62 90 58 106 50 118 C 42 106 38 90 38 76 C 38 62 44 50 50 50 Z';
const C_B = 'M 50 48 C 55 48 60 60 60 74 C 60 88 56 104 50 118 C 44 104 40 88 40 74 C 40 60 45 48 50 48 Z';

// ── Ember particles (float up from the tip area) ──────────────────────────
const EMBERS = [
  { cx: 47, cy: 12, r: 1.4, delay: 0.0, dur: 2.1, endX: -14, endY: -34 },
  { cx: 53, cy: 10, r: 1.1, delay: 0.9, dur: 1.8, endX:  13, endY: -28 },
  { cx: 48, cy:  8, r: 0.8, delay: 1.6, dur: 2.5, endX:  -6, endY: -40 },
  { cx: 52, cy: 14, r: 1.2, delay: 0.4, dur: 2.0, endX:  17, endY: -24 },
  { cx: 50, cy:  6, r: 0.7, delay: 1.3, dur: 2.8, endX:  -2, endY: -46 },
  { cx: 45, cy: 16, r: 1.0, delay: 0.7, dur: 1.9, endX: -20, endY: -30 },
  { cx: 55, cy: 18, r: 0.9, delay: 1.9, dur: 2.2, endX:  18, endY: -26 },
] as const;

// ── Color configs ─────────────────────────────────────────────────────────
// Each layer uses a top→bottom linear gradient (darkest/coolest at tip,
// brightest at base), matching how real flames look.
const CONFIGS = {
  red: {
    wing:     ['#bb2000', '#ff6600'] as const,
    outer:    ['#881000', '#ff7700'] as const,
    mid:      ['#cc3d00', '#ffbb00'] as const,
    inner:    ['#ff8800', '#ffee44'] as const,
    core:     ['#ffdd00', '#fffde0'] as const,
    ember:    '#ffaa22',
    rgb:      '255,68,0',
    rgbHot:   '255,155,0',
  },
  blue: {
    wing:     ['#001088', '#0055ff'] as const,
    outer:    ['#000b88', '#0077ff'] as const,
    mid:      ['#0038cc', '#00bbff'] as const,
    inner:    ['#0088ff', '#77eeff'] as const,
    core:     ['#33ddff', '#ddf8ff'] as const,
    ember:    '#44ccff',
    rgb:      '0,110,255',
    rgbHot:   '0,200,255',
  },
  purple: {
    wing:     ['#440077', '#aa00ff'] as const,
    outer:    ['#330077', '#bb00ff'] as const,
    mid:      ['#7700bb', '#dd55ff'] as const,
    inner:    ['#bb33ff', '#ffaaff'] as const,
    core:     ['#ee88ff', '#ffe0ff'] as const,
    ember:    '#dd88ff',
    rgb:      '148,0,255',
    rgbHot:   '210,90,255',
  },
  none: {
    wing:     ['#151515', '#2a2a2a'] as const,
    outer:    ['#0e0e0e', '#2a2a2a'] as const,
    mid:      ['#161616', '#383838'] as const,
    inner:    ['#1e1e1e', '#484848'] as const,
    core:     ['#282828', '#585858'] as const,
    ember:    '#383838',
    rgb:      '55,55,55',
    rgbHot:   '75,75,75',
  },
} as const;

const SIZES = {
  sm: { w: 28, h: 34  },
  md: { w: 46, h: 56  },
  lg: { w: 68, h: 82  },
  xl: { w: 100, h: 120 },
} as const;

export function AnimatedFlame({ variant, size = 'md', className }: AnimatedFlameProps) {
  const uid = useId().replace(/:/g, '');
  const cfg = CONFIGS[variant];
  const { w, h } = SIZES[size];

  if (variant === 'none') {
    return (
      <div
        className={cn('inline-flex items-center justify-center opacity-10', className)}
        style={{ width: w, height: h }}
      >
        <svg viewBox="0 0 100 120" width={w} height={h}>
          <path d={O_A} fill="#1e1e1e" />
        </svg>
      </div>
    );
  }

  // Build a linearGradient element — top of viewBox is tip (cool/dark), bottom is base (hot/bright)
  const lgrad = (id: string, c: readonly [string, string]) => (
    <linearGradient id={id} x1="50" y1="5" x2="50" y2="118" gradientUnits="userSpaceOnUse">
      <stop offset="0%"   stopColor={c[0]} />
      <stop offset="100%" stopColor={c[1]} />
    </linearGradient>
  );

  const glowFilter = [
    `drop-shadow(0 0 ${Math.round(w * 0.18)}px rgba(${cfg.rgb},0.60))`,
    `drop-shadow(0 0 ${Math.round(w * 0.08)}px rgba(${cfg.rgbHot},0.85))`,
  ].join(' ');

  return (
    <div
      className={cn('relative inline-flex items-center justify-center', className)}
      style={{ width: w, height: h, overflow: 'visible' }}
    >
      {/* Ambient base glow — soft radial halo beneath the flame */}
      <div
        aria-hidden
        style={{
          position:     'absolute',
          bottom:       `-${Math.round(h * 0.08)}px`,
          left:         '50%',
          transform:    'translateX(-50%)',
          width:        w * 1.7,
          height:       h * 0.52,
          background:   `radial-gradient(ellipse at 50% 78%, rgba(${cfg.rgb},0.40) 0%, rgba(${cfg.rgb},0.12) 52%, transparent 74%)`,
          filter:       'blur(10px)',
          borderRadius: '50%',
          pointerEvents:'none',
        }}
      />

      {/* Flame SVG */}
      <motion.svg
        viewBox="0 0 100 120"
        width={w}
        height={h}
        style={{ display: 'block', overflow: 'visible', filter: glowFilter }}
        // Gentle candle-like sway
        animate={{ rotate: [0, -2.0, 1.4, -0.9, 0.6, -0.2, 0] }}
        transition={{ repeat: Infinity, duration: 5.0, ease: 'easeInOut' }}
      >
        <defs>
          {lgrad(`wl-${uid}`, cfg.wing)}
          {lgrad(`wr-${uid}`, cfg.wing)}
          {lgrad(`oo-${uid}`, cfg.outer)}
          {lgrad(`mm-${uid}`, cfg.mid)}
          {lgrad(`ii-${uid}`, cfg.inner)}
          {lgrad(`cc-${uid}`, cfg.core)}
        </defs>

        {/* Left wing lick — behind the main body */}
        <motion.path
          fill={`url(#wl-${uid})`}
          animate={{ d: [LL_A, LL_B, LL_A] }}
          transition={{ repeat: Infinity, duration: 2.4, ease: 'easeInOut', delay: 0.3 }}
        />

        {/* Right wing lick */}
        <motion.path
          fill={`url(#wr-${uid})`}
          animate={{ d: [RL_A, RL_B, RL_A] }}
          transition={{ repeat: Infinity, duration: 2.1, ease: 'easeInOut', delay: 0.7 }}
        />

        {/* Outer body — slowest morph, sets the main silhouette */}
        <motion.path
          fill={`url(#oo-${uid})`}
          animate={{ d: [O_A, O_B, O_A] }}
          transition={{ repeat: Infinity, duration: 3.4, ease: 'easeInOut' }}
        />

        {/* Middle body — slightly faster, offset phase */}
        <motion.path
          fill={`url(#mm-${uid})`}
          animate={{ d: [M_A, M_B, M_A] }}
          transition={{ repeat: Infinity, duration: 2.5, ease: 'easeInOut', delay: 0.5 }}
        />

        {/* Inner body */}
        <motion.path
          fill={`url(#ii-${uid})`}
          animate={{ d: [I_A, I_B, I_A] }}
          transition={{ repeat: Infinity, duration: 1.9, ease: 'easeInOut', delay: 0.9 }}
        />

        {/* Hot core — fastest flicker */}
        <motion.path
          fill={`url(#cc-${uid})`}
          animate={{ d: [C_A, C_B, C_A] }}
          transition={{ repeat: Infinity, duration: 1.4, ease: 'easeInOut', delay: 0.2 }}
        />

        {/* Embers — tiny glowing specks that detach from the tip */}
        {EMBERS.map((e, i) => (
          <motion.circle
            key={i}
            cx={e.cx}
            cy={e.cy}
            r={e.r}
            fill={cfg.ember}
            style={{ filter: `drop-shadow(0 0 ${(e.r * 1.6 + 0.4).toFixed(1)}px ${cfg.ember})` }}
            animate={{
              x:       [0, e.endX * 0.38, e.endX],
              y:       [0, e.endY * 0.52, e.endY],
              opacity: [0, 0.92, 0.55, 0],
              scale:   [0.3, 1.05, 0.45, 0],
            }}
            transition={{
              repeat:   Infinity,
              duration: e.dur,
              delay:    e.delay,
              ease:     'easeOut',
            }}
          />
        ))}
      </motion.svg>
    </div>
  );
}

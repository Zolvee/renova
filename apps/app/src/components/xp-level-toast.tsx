'use client';

import { useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { TrendingUp, X } from 'lucide-react';
import { useAppStore } from '@/lib/store';

export function XPLevelToast() {
  const pendingLevelUp = useAppStore((s) => s.pendingLevelUp);
  const dismissLevelUp = useAppStore((s) => s.dismissLevelUp);

  useEffect(() => {
    if (!pendingLevelUp) return;
    const t = setTimeout(dismissLevelUp, 4000);
    return () => clearTimeout(t);
  }, [pendingLevelUp, dismissLevelUp]);

  return (
    <AnimatePresence>
      {pendingLevelUp && (
        <motion.div
          key="level-toast"
          initial={{ opacity: 0, y: -20, scale: 0.94 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -16, scale: 0.94 }}
          transition={{ type: 'spring', damping: 22, stiffness: 300 }}
          className="fixed top-12 left-0 right-0 z-50 flex justify-center px-4 pointer-events-none"
        >
          <div
            className="flex items-center gap-3 px-4 py-3 rounded-2xl pointer-events-auto"
            style={{
              background:    'rgba(255,255,255,0.05)',
              backdropFilter:'blur(24px)',
              WebkitBackdropFilter: 'blur(24px)',
              border:        '1px solid rgba(245,158,11,0.28)',
              boxShadow:     '0 0 24px rgba(245,158,11,0.12), 0 8px 32px rgba(0,0,0,0.4)',
            }}
          >
            {/* Icon */}
            <div
              className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
              style={{
                background: 'rgba(245,158,11,0.10)',
                boxShadow:  '0 0 14px rgba(245,158,11,0.30)',
              }}
            >
              <TrendingUp size={17} style={{ color: '#f59e0b' }} />
            </div>

            {/* Text */}
            <div className="min-w-0">
              <p
                className="text-[10px] font-semibold uppercase tracking-widest leading-none mb-0.5"
                style={{ color: '#f59e0b' }}
              >
                Level Up
              </p>
              <p className="text-base font-bold text-white leading-tight">
                Level {pendingLevelUp}
              </p>
            </div>

            {/* Dismiss */}
            <button
              onClick={dismissLevelUp}
              className="ml-3 shrink-0 text-white/25 hover:text-white/55 transition-colors"
            >
              <X size={15} />
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

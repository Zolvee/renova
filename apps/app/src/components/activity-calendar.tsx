'use client';

import { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '@renova/ui/lib/utils';
import { useAppStore } from '@/lib/store';

const DAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
const MONTH_NAMES = ['January','February','March','April','May','June','July','August','September','October','November','December'];

interface DayData {
  dateKey: string;
  hasWorkout: boolean;
  hasJournal: boolean;
  workoutName?: string;
  journalPreview?: string;
}

export function ActivityCalendar() {
  const { workoutLogs, journalEntries } = useAppStore();
  const [selected, setSelected] = useState<DayData | null>(null);

  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth();
  const today = now.toISOString().slice(0, 10);
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const firstDayOfWeek = new Date(year, month, 1).getDay(); // 0=Sun

  // Build lookup maps for this month
  const workoutByDay: Record<string, string> = {};
  const journalByDay: Record<string, string> = {};

  for (const log of workoutLogs) {
    const d = new Date(log.date + 'T12:00:00');
    if (d.getFullYear() === year && d.getMonth() === month) {
      workoutByDay[log.date] = log.planName;
    }
  }
  for (const entry of journalEntries) {
    const d = new Date(entry.date + 'T12:00:00');
    if (d.getFullYear() === year && d.getMonth() === month) {
      journalByDay[entry.date] = entry.content.slice(0, 80);
    }
  }

  const days: (DayData | null)[] = [
    ...Array(firstDayOfWeek).fill(null),
    ...Array.from({ length: daysInMonth }, (_, i) => {
      const day = i + 1;
      const dateKey = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      return {
        dateKey,
        hasWorkout: !!workoutByDay[dateKey],
        hasJournal: !!journalByDay[dateKey],
        workoutName: workoutByDay[dateKey],
        journalPreview: journalByDay[dateKey],
      };
    }),
  ];

  function getDotStyle(data: DayData): React.CSSProperties {
    if (data.hasWorkout && data.hasJournal) return { background: '#a855f7', boxShadow: '0 0 8px rgba(168,85,247,0.6)' };
    if (data.hasWorkout) return { background: '#ef4444', boxShadow: '0 0 8px rgba(239,68,68,0.5)' };
    if (data.hasJournal) return { background: '#3b82f6', boxShadow: '0 0 8px rgba(59,130,246,0.5)' };
    return {};
  }

  const isSelected = (dateKey: string) => selected?.dateKey === dateKey;

  return (
    <div>
      {/* Month header */}
      <p className="text-xs text-white/40 uppercase tracking-widest font-medium mb-3">
        {MONTH_NAMES[month]} {year}
      </p>

      {/* Day labels */}
      <div className="grid grid-cols-7 gap-1 mb-1">
        {DAYS.map((d) => (
          <div key={d} className="text-center text-[10px] text-white/25 font-medium">{d}</div>
        ))}
      </div>

      {/* Day circles */}
      <div className="grid grid-cols-7 gap-1">
        {days.map((data, idx) => {
          if (!data) return <div key={`e-${idx}`} />;
          const dayNum = parseInt(data.dateKey.slice(-2), 10);
          const isToday = data.dateKey === today;
          const isFuture = data.dateKey > today;
          const hasActivity = data.hasWorkout || data.hasJournal;

          return (
            <button
              key={data.dateKey}
              onClick={() => setSelected(isSelected(data.dateKey) ? null : data)}
              disabled={isFuture}
              className={cn(
                'aspect-square rounded-full flex items-center justify-center relative transition-all',
                isToday && 'ring-1 ring-white/30',
                isFuture && 'opacity-20 cursor-default',
                isSelected(data.dateKey) && 'ring-2 ring-white/50 scale-110',
              )}
              style={hasActivity ? getDotStyle(data) : { background: 'rgba(255,255,255,0.05)' }}
            >
              <span className={cn(
                'text-[10px] font-semibold leading-none',
                hasActivity ? 'text-white' : 'text-white/30',
                isToday && !hasActivity && 'text-white/60',
              )}>
                {dayNum}
              </span>
            </button>
          );
        })}
      </div>

      {/* Detail panel */}
      <AnimatePresence>
        {selected && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden"
          >
            <div className="mt-3 bg-white/5 border border-white/10 rounded-xl p-4 space-y-2">
              <p className="text-xs text-white/40 font-medium">
                {new Date(selected.dateKey + 'T12:00:00').toLocaleDateString('en-US', {
                  weekday: 'long', month: 'long', day: 'numeric',
                })}
              </p>
              {selected.hasWorkout && (
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 rounded-full bg-red-500 shrink-0" />
                  <p className="text-sm text-foreground">Workout — {selected.workoutName}</p>
                </div>
              )}
              {selected.hasJournal && (
                <div className="flex items-start gap-2">
                  <div className="w-2 h-2 rounded-full bg-blue-500 shrink-0 mt-1" />
                  <p className="text-sm text-white/60 leading-relaxed line-clamp-2">
                    {selected.journalPreview}…
                  </p>
                </div>
              )}
              {!selected.hasWorkout && !selected.hasJournal && (
                <p className="text-sm text-white/30">No activity logged</p>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Legend */}
      <div className="flex gap-4 mt-3">
        {[
          { color: '#ef4444', label: 'Workout' },
          { color: '#3b82f6', label: 'Journal' },
          { color: '#a855f7', label: 'Both' },
        ].map(({ color, label }) => (
          <div key={label} className="flex items-center gap-1.5">
            <div className="w-2 h-2 rounded-full" style={{ background: color }} />
            <span className="text-[10px] text-white/30">{label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

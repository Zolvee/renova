'use client';

import { useEffect, useState } from 'react';
import {
  motion,
  AnimatePresence,
} from 'motion/react';
import {
  RefreshCw,
  CheckCircle2,
  PenLine,
  ChevronDown,
  ChevronUp,
  ChevronLeft,
  Edit2,
  X,
  Wind,
} from 'lucide-react';
import { Button } from '@renova/ui/components/button';
import { cn } from '@renova/ui/lib/utils';
import { useAppStore } from '@/lib/store';
import { ChatInterface } from '@/components/chat-interface';
import promptsData from '@/data/prompts.json';
import quotesData from '@/data/quotes.json';
import type { JournalEntry } from '@/lib/types';
import { MeditationView } from '@/components/meditation-view';

type Tab = 'today' | 'history' | 'coach';

const MOOD_LABELS = [
  { value: 1, label: 'Low', color: '#6366f1' },
  { value: 2, label: 'Down', color: '#8b5cf6' },
  { value: 3, label: 'Okay', color: '#a855f7' },
  { value: 4, label: 'Good', color: '#7c3aed' },
  { value: 5, label: 'Great', color: '#3b82f6' },
];

function getDayOfYear() {
  return Math.floor(
    (Date.now() -
      new Date(
        new Date().getFullYear(),
        0,
        0,
      ).getTime()) /
      86400000,
  );
}

function getDayPrompt() {
  return promptsData.prompts[
    getDayOfYear() % promptsData.prompts.length
  ];
}

function getDayQuote() {
  return quotesData.quotes[
    getDayOfYear() % quotesData.quotes.length
  ];
}

function formatDate(dateKey: string): string {
  const d = new Date(dateKey + 'T12:00:00');
  return d.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
}

function MoodSelector({
  value,
  onChange,
}: {
  value: number;
  onChange: (v: number) => void;
}) {
  return (
    <div className="flex gap-1.5">
      {MOOD_LABELS.map((opt) => (
        <button
          key={opt.value}
          type="button"
          onClick={() => onChange(opt.value)}
          className="flex-1 flex flex-col items-center gap-1.5 py-3 rounded-xl border transition-all"
          style={{
            borderColor:
              value === opt.value
                ? opt.color
                : 'rgba(255,255,255,0.08)',
            background:
              value === opt.value
                ? `${opt.color}20`
                : 'rgba(255,255,255,0.03)',
          }}
        >
          <div
            className="w-3 h-3 rounded-full"
            style={{
              background: opt.color,
              opacity:
                value === opt.value ? 1 : 0.3,
              boxShadow:
                value === opt.value
                  ? `0 0 8px ${opt.color}80`
                  : 'none',
            }}
          />
          <span
            className="text-[10px] font-medium"
            style={{
              color:
                value === opt.value
                  ? opt.color
                  : 'rgba(255,255,255,0.3)',
            }}
          >
            {opt.label}
          </span>
        </button>
      ))}
    </div>
  );
}

function DailyAffirmation() {
  const quote = getDayQuote();
  return (
    <div className="bg-blue-500/8 border border-blue-500/15 rounded-2xl p-4">
      <p className="text-xs text-blue-300/60 uppercase tracking-widest font-medium mb-1.5">
        Today's Affirmation
      </p>
      <p className="text-sm text-foreground/80 leading-relaxed italic">
        "{quote?.text ?? ''}"
      </p>
    </div>
  );
}

// ── EntryCard: shows a past entry with edit capability ───────────────────────
function EntryCard({
  entry,
  onEdit,
}: {
  entry: JournalEntry;
  onEdit: () => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const moodLabel = MOOD_LABELS.find(
    (m) => m.value === entry.mood,
  );

  const toggle = () => setExpanded((v) => !v);
  const onHeaderKeyDown = (
    e: React.KeyboardEvent<HTMLDivElement>,
  ) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      toggle();
    }
  };

  return (
    <div className="bg-white/3 border border-white/8 rounded-2xl overflow-hidden">
      {/* NOTE: div role=button to avoid nested <button> inside <button> */}
      <div
        role="button"
        tabIndex={0}
        aria-expanded={expanded}
        onClick={toggle}
        onKeyDown={onHeaderKeyDown}
        className="w-full flex items-center justify-between px-4 py-3 text-left cursor-pointer select-none"
      >
        <div>
          <p className="text-sm font-medium text-foreground">
            {formatDate(entry.date)}
          </p>
          <div className="flex items-center gap-2 mt-0.5">
            {moodLabel && (
              <div className="flex items-center gap-1">
                <div
                  className="w-2 h-2 rounded-full"
                  style={{
                    background: moodLabel.color,
                  }}
                />
                <span className="text-xs text-white/40">
                  {moodLabel.label}
                </span>
              </div>
            )}
            <span className="text-xs text-white/30">
              ·
            </span>
            <span className="text-xs text-white/40">
              {entry.energy * 20}% energy
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onEdit();
            }}
            className="p-1.5 text-white/25 hover:text-blue-400 transition-colors"
            aria-label="Edit entry"
          >
            <Edit2 size={13} />
          </button>
          {expanded ? (
            <ChevronUp
              size={14}
              className="text-white/30"
            />
          ) : (
            <ChevronDown
              size={14}
              className="text-white/30"
            />
          )}
        </div>
      </div>

      <AnimatePresence>
        {expanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{
              height: 'auto',
              opacity: 1,
            }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <div className="px-4 pb-4 pt-2 border-t border-white/5 space-y-3">
              {entry.prompt && (
                <p className="text-xs text-white/30 italic">
                  "{entry.prompt}"
                </p>
              )}
              <p className="text-sm text-foreground/80 leading-relaxed whitespace-pre-wrap">
                {entry.content}
              </p>
              <p className="text-xs text-white/25">
                +{entry.xpEarned} XP
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// ── EditEntryModal: edit a past journal entry ────────────────────────────────
function EditEntryModal({
  entry,
  onClose,
}: {
  entry: JournalEntry;
  onClose: () => void;
}) {
  const { editJournalEntry } = useAppStore();
  const [mood, setMood] = useState(entry.mood);
  const [energy, setEnergy] = useState(
    entry.energy * 20,
  );
  const [content, setContent] = useState(
    entry.content,
  );

  function handleSave() {
    editJournalEntry(entry.id, {
      mood,
      energy: Math.round(energy / 20),
      content,
    });
    onClose();
  }

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget)
          onClose();
      }}
    >
      <motion.div
        initial={{ y: '100%' }}
        animate={{ y: 0 }}
        exit={{ y: '100%' }}
        transition={{
          type: 'spring',
          damping: 28,
          stiffness: 300,
        }}
        className="w-full max-w-lg bg-[oklch(0.16_0_0)] border-t border-white/10 rounded-t-3xl px-4 pt-5 pb-10 space-y-4 max-h-[85vh] overflow-y-auto"
      >
        <div className="flex items-center justify-between mb-2">
          <p className="text-sm font-semibold text-foreground">
            {formatDate(entry.date)}
          </p>
          <button
            type="button"
            onClick={onClose}
            className="text-white/30 hover:text-white/60 transition-colors p-1"
            aria-label="Close"
          >
            <X size={18} />
          </button>
        </div>

        <div>
          <p className="text-xs text-white/40 uppercase tracking-widest font-medium mb-3">
            Mood
          </p>
          <MoodSelector
            value={mood}
            onChange={setMood}
          />
        </div>

        <div>
          <div className="flex justify-between items-center mb-2">
            <p className="text-xs text-white/40 uppercase tracking-widest font-medium">
              Energy
            </p>
            <span className="text-sm font-bold text-blue-300">
              {energy}%
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={100}
            step={5}
            value={energy}
            onChange={(e) =>
              setEnergy(Number(e.target.value))
            }
            className="w-full accent-blue-500"
          />
        </div>

        <div>
          <p className="text-xs text-white/40 uppercase tracking-widest font-medium mb-2">
            Entry
          </p>
          <textarea
            value={content}
            onChange={(e) =>
              setContent(e.target.value)
            }
            rows={6}
            className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-sm text-foreground placeholder:text-white/20 focus:outline-none focus:border-blue-500/40 resize-none leading-relaxed"
          />
        </div>

        <Button
          size="lg"
          className="w-full rounded-2xl py-5 text-sm font-bold"
          style={{
            background:
              'linear-gradient(135deg, #3b82f6, #2563eb)',
          }}
          onClick={handleSave}
          disabled={content.trim().length < 3}
        >
          Update Entry
        </Button>
      </motion.div>
    </motion.div>
  );
}

// ── Main journal page ────────────────────────────────────────────────────────
export default function JournalPage() {
  const [mounted, setMounted] = useState(false);
  const [activeTab, setActiveTab] =
    useState<Tab>('today');
  const [editingEntry, setEditingEntry] =
    useState<JournalEntry | null>(null);

  const {
    todayJournalDone,
    todayKey,
    logJournal,
    journalEntries,
    saveCoachSession,
  } = useAppStore();

  const [mood, setMood] = useState(3);
  const [energy, setEnergy] = useState(50);
  const [content, setContent] = useState('');
  const [activePrompt, setActivePrompt] =
    useState(getDayPrompt);
  const [xpGained, setXpGained] = useState<
    number | null
  >(null);
  const [todayExpanded, setTodayExpanded] =
    useState(false);
  const [meditationOpen, setMeditationOpen] =
    useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);
  if (!mounted) return null;

  const today = new Date()
    .toISOString()
    .slice(0, 10);
  const alreadyDoneToday =
    todayJournalDone && todayKey === today;
  const todayEntry = journalEntries.find(
    (e) => e.date === today,
  );

  const pastEntries = [...journalEntries]
    .filter((e) => e.date !== today)
    .sort((a, b) => b.date.localeCompare(a.date));

  function shufflePrompt() {
    const remaining = promptsData.prompts.filter(
      (p) => p.id !== activePrompt?.id,
    );
    const next =
      remaining[
        Math.floor(
          Math.random() * remaining.length,
        )
      ];
    if (next) setActivePrompt(next);
  }

  function handleSave() {
    const prevXP = useAppStore.getState().totalXP;
    logJournal({
      mood,
      energy: Math.round(energy / 20),
      content,
      prompt: activePrompt?.text,
    });
    const newXP = useAppStore.getState().totalXP;
    setXpGained(newXP - prevXP);
  }

  const toggleToday = () =>
    setTodayExpanded((v) => !v);
  const onTodayHeaderKeyDown = (
    e: React.KeyboardEvent<HTMLDivElement>,
  ) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      toggleToday();
    }
  };

  return (
    <div className="flex flex-col min-h-svh max-w-lg mx-auto">
      {/* Header */}
      <div className="px-4 pt-10 pb-3">
        <div className="flex items-center gap-2">
          <PenLine
            size={18}
            className="text-blue-400"
          />
          <h1 className="text-xl font-bold text-foreground">
            Journal
          </h1>
        </div>
      </div>

      {/* Affirmation */}
      <div className="px-4 pb-3">
        <DailyAffirmation />
      </div>

      {/* Tabs */}
      <div className="flex gap-1 mx-4 mb-4 bg-white/5 border border-white/8 rounded-xl p-1">
        {[
          { id: 'today' as Tab, label: 'Today' },
          {
            id: 'history' as Tab,
            label: `Journal${journalEntries.length > 0 ? ` (${journalEntries.length})` : ''}`,
          },
          {
            id: 'coach' as Tab,
            label: 'Your Coach',
          },
        ].map(({ id, label }) => (
          <button
            key={id}
            type="button"
            onClick={() => setActiveTab(id)}
            className={cn(
              'flex-1 py-2 rounded-lg text-sm font-medium transition-colors leading-tight',
              activeTab === id
                ? 'bg-white/10 text-foreground'
                : 'text-white/40',
            )}
          >
            {label}
          </button>
        ))}
      </div>

      {/* TODAY TAB */}
      {activeTab === 'today' && (
        <div className="flex-1 px-4 pb-6 space-y-4 overflow-y-auto">
          {alreadyDoneToday && todayEntry ? (
            <motion.div
              initial={{
                opacity: 0,
                scale: 0.97,
              }}
              animate={{ opacity: 1, scale: 1 }}
              className="space-y-3"
            >
              <div className="bg-blue-500/10 border border-blue-500/30 rounded-2xl p-5 text-center">
                <CheckCircle2
                  size={26}
                  className="text-blue-400 mx-auto mb-2"
                />
                <p className="font-semibold text-foreground">
                  Entry saved
                </p>
                <p className="text-xs text-white/40 mt-1">
                  +{todayEntry.xpEarned} XP earned
                  · {formatDate(today)}
                </p>
              </div>

              {/* Expandable today's entry */}
              <div className="bg-white/3 border border-white/8 rounded-2xl overflow-hidden">
                {/* NOTE: div role=button to avoid nested <button> inside <button> */}
                <div
                  role="button"
                  tabIndex={0}
                  aria-expanded={todayExpanded}
                  onClick={toggleToday}
                  onKeyDown={onTodayHeaderKeyDown}
                  className="w-full flex items-center justify-between px-4 py-3 cursor-pointer select-none"
                >
                  <span className="text-sm font-medium text-foreground">
                    Journal
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setEditingEntry(
                          todayEntry,
                        );
                      }}
                      className="p-1.5 text-white/25 hover:text-blue-400 transition-colors"
                      aria-label="Edit today's entry"
                    >
                      <Edit2 size={13} />
                    </button>
                    {todayExpanded ? (
                      <ChevronUp
                        size={14}
                        className="text-white/30"
                      />
                    ) : (
                      <ChevronDown
                        size={14}
                        className="text-white/30"
                      />
                    )}
                  </div>
                </div>

                <AnimatePresence>
                  {todayExpanded && (
                    <motion.div
                      initial={{ height: 0 }}
                      animate={{ height: 'auto' }}
                      exit={{ height: 0 }}
                      className="overflow-hidden"
                    >
                      <div className="px-4 pb-4 space-y-3 border-t border-white/5 pt-3">
                        <div className="flex gap-3">
                          <div className="flex-1 text-center">
                            <p className="text-xs text-white/40">
                              Mood
                            </p>
                            <div
                              className="w-4 h-4 rounded-full mx-auto mt-1.5"
                              style={{
                                background:
                                  MOOD_LABELS.find(
                                    (m) =>
                                      m.value ===
                                      todayEntry.mood,
                                  )?.color,
                              }}
                            />
                            <p className="text-xs text-white/50 mt-1">
                              {
                                MOOD_LABELS.find(
                                  (m) =>
                                    m.value ===
                                    todayEntry.mood,
                                )?.label
                              }
                            </p>
                          </div>
                          <div className="flex-1 text-center">
                            <p className="text-xs text-white/40">
                              Energy
                            </p>
                            <p className="text-lg font-bold text-foreground mt-1">
                              {todayEntry.energy *
                                20}
                              %
                            </p>
                          </div>
                        </div>
                        {todayEntry.prompt && (
                          <p className="text-xs text-white/40 italic">
                            "{todayEntry.prompt}"
                          </p>
                        )}
                        <p className="text-sm text-foreground/80 leading-relaxed whitespace-pre-wrap">
                          {todayEntry.content}
                        </p>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </motion.div>
          ) : (
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              className="space-y-4"
            >
              {/* Mood */}
              <div className="bg-white/3 border border-white/8 rounded-2xl p-4">
                <p className="text-xs text-white/40 uppercase tracking-widest font-medium mb-3">
                  How are you feeling?
                </p>
                <MoodSelector
                  value={mood}
                  onChange={setMood}
                />
              </div>

              {/* Energy */}
              <div className="bg-white/3 border border-white/8 rounded-2xl p-4">
                <div className="flex justify-between items-center mb-3">
                  <p className="text-xs text-white/40 uppercase tracking-widest font-medium">
                    Energy level
                  </p>
                  <span className="text-sm font-bold text-blue-300">
                    {energy}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  value={energy}
                  onChange={(e) =>
                    setEnergy(
                      Number(e.target.value),
                    )
                  }
                  className="w-full accent-blue-500"
                />
                <div className="flex justify-between text-xs text-white/30 mt-1">
                  <span>0%</span>
                  <span>100%</span>
                </div>
              </div>

              {/* Prompt */}
              <div className="bg-white/3 border border-white/8 rounded-2xl p-4">
                <div className="flex items-center justify-between mb-2">
                  <p className="text-xs text-white/40 uppercase tracking-widest font-medium">
                    Prompt
                  </p>
                  <button
                    type="button"
                    onClick={shufflePrompt}
                    className="text-white/30 hover:text-white/60 transition-colors p-1"
                    aria-label="Shuffle prompt"
                  >
                    <RefreshCw size={13} />
                  </button>
                </div>
                <p className="text-sm text-foreground/80 italic leading-relaxed">
                  "{activePrompt?.text ?? ''}"
                </p>
              </div>

              {/* Write */}
              <div className="bg-white/3 border border-white/8 rounded-2xl p-4">
                <p className="text-xs text-white/40 uppercase tracking-widest font-medium mb-3">
                  Your thoughts
                </p>
                <textarea
                  value={content}
                  onChange={(e) =>
                    setContent(e.target.value)
                  }
                  placeholder="Write freely here — this is just for you..."
                  rows={6}
                  className="w-full bg-transparent text-sm text-foreground placeholder:text-white/20 outline-none resize-none leading-relaxed"
                />
              </div>

              <AnimatePresence>
                {xpGained !== null && (
                  <motion.div
                    initial={{
                      opacity: 0,
                      y: -6,
                    }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    className="bg-amber-500/10 border border-amber-500/25 rounded-xl p-3 text-center"
                  >
                    <p className="text-sm font-bold text-amber-400">
                      +{xpGained} XP earned!
                    </p>
                  </motion.div>
                )}
              </AnimatePresence>

              <Button
                size="lg"
                className="w-full rounded-2xl py-6 text-base font-bold"
                style={{
                  background:
                    'linear-gradient(135deg, #3b82f6, #2563eb)',
                }}
                onClick={handleSave}
                disabled={
                  content.trim().length < 3
                }
              >
                Save Entry · +30 XP
              </Button>
            </motion.div>
          )}

          {/* Meditation */}
          <button
            type="button"
            onClick={() =>
              setMeditationOpen(true)
            }
            className="w-full bg-blue-500/8 border border-blue-500/18 rounded-2xl p-4 text-left transition-colors hover:bg-blue-500/12"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-blue-500/15 flex items-center justify-center shrink-0">
                  <Wind
                    size={16}
                    className="text-blue-400"
                  />
                </div>
                <div>
                  <p className="text-sm font-semibold text-foreground">
                    Meditation
                  </p>
                  <p className="text-xs text-white/40 mt-0.5">
                    Guided breathing session
                  </p>
                </div>
              </div>
              <span className="text-xs text-blue-400/70 font-medium">
                Begin →
              </span>
            </div>
          </button>
        </div>
      )}

      {/* HISTORY TAB */}
      {activeTab === 'history' && (
        <div className="flex-1 px-4 pb-6 space-y-3 overflow-y-auto">
          {/* Today's entry at top if exists */}
          {todayEntry && (
            <div>
              <p className="text-xs text-white/30 uppercase tracking-widest font-medium mb-2">
                Today
              </p>
              <EntryCard
                entry={todayEntry}
                onEdit={() =>
                  setEditingEntry(todayEntry)
                }
              />
            </div>
          )}

          {pastEntries.length > 0 ? (
            <div>
              {todayEntry &&
                pastEntries.length > 0 && (
                  <p className="text-xs text-white/30 uppercase tracking-widest font-medium mb-2 mt-4">
                    Past Entries
                  </p>
                )}
              <div className="space-y-2">
                {pastEntries.map((entry) => (
                  <EntryCard
                    key={entry.id}
                    entry={entry}
                    onEdit={() =>
                      setEditingEntry(entry)
                    }
                  />
                ))}
              </div>
            </div>
          ) : !todayEntry ? (
            <div className="flex flex-col items-center justify-center py-16 text-center">
              <PenLine
                size={32}
                className="text-white/15 mb-3"
              />
              <p className="text-white/30 text-sm">
                No entries yet
              </p>
              <p className="text-white/20 text-xs mt-1">
                Your journal entries will appear
                here
              </p>
              <button
                type="button"
                onClick={() =>
                  setActiveTab('today')
                }
                className="mt-4 text-blue-400 text-sm font-medium"
              >
                Write your first entry →
              </button>
            </div>
          ) : null}
        </div>
      )}

      {/* AI COACH TAB — fixed overlay so input bar sits above nav */}
      {activeTab === 'coach' && (
        <div
          className="flex flex-col bg-background"
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom:
              'calc(env(safe-area-inset-bottom, 0px) + 72px)',
            zIndex: 50,
            paddingTop:
              'env(safe-area-inset-top, 0px)',
          }}
        >
          {/* Mini-header */}
          <div className="px-4 pt-10 pb-3 shrink-0 flex items-center gap-3 border-b border-white/8">
            <button
              type="button"
              onClick={() =>
                setActiveTab('today')
              }
              className="flex items-center gap-1.5 text-white/50 text-sm mr-1"
            >
              <ChevronLeft size={16} /> Back
            </button>
            <PenLine
              size={15}
              className="text-blue-400"
            />
            <span className="font-semibold text-foreground text-sm">
              Your Coach
            </span>
          </div>

          {/* Chat — fills remaining space */}
          <div className="flex-1 min-h-0 overflow-hidden">
            <ChatInterface
              onSessionEnd={(msgs) =>
                saveCoachSession(msgs)
              }
            />
          </div>
        </div>
      )}

      {/* Edit modal */}
      <AnimatePresence>
        {editingEntry && (
          <EditEntryModal
            entry={editingEntry}
            onClose={() => setEditingEntry(null)}
          />
        )}
      </AnimatePresence>

      {/* Meditation overlay */}
      {meditationOpen && (
        <MeditationView
          onClose={() => setMeditationOpen(false)}
        />
      )}
    </div>
  );
}

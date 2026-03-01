'use client';

import { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Send } from 'lucide-react';
import { MarkdownText } from './markdown-text';

type Message = { role: 'user' | 'assistant'; content: string };

interface ChatInterfaceProps {
  onSessionEnd?: (messages: Message[]) => void;
  initialMessage?: string;
}

export function ChatInterface({ onSessionEnd, initialMessage }: ChatInterfaceProps) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  async function handleSend() {
    const text = input.trim();
    if (!text || loading) return;

    const userMsg: Message = { role: 'user', content: text };
    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setLoading(true);

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: text }),
      });
      const data = await res.json();
      const reply = data.reply ?? data.error ?? 'Something went wrong.';
      setMessages((prev) => [...prev, { role: 'assistant', content: reply }]);
    } catch {
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', content: 'Failed to reach the server. Please try again.' },
      ]);
    } finally {
      setLoading(false);
    }
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  }

  function handleEndSession() {
    if (onSessionEnd && messages.length > 0) {
      onSessionEnd(messages);
    }
    setMessages([]);
  }

  // Auto-resize textarea
  function handleInput(e: React.ChangeEvent<HTMLTextAreaElement>) {
    setInput(e.target.value);
    e.target.style.height = 'auto';
    e.target.style.height = Math.min(e.target.scrollHeight, 120) + 'px';
  }

  return (
    <div className="flex flex-col h-full min-h-0">
      {/* Message list */}
      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4 min-h-0">
        {messages.length === 0 && !loading && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex flex-col items-center gap-4 pt-8 text-center"
          >
            {/* Coach avatar */}
            <div className="w-16 h-16 rounded-full flex items-center justify-center text-xl font-bold text-white relative overflow-hidden"
              style={{ background: 'linear-gradient(135deg, #3b82f6, #a855f7, #3b82f6)' }}>
              R
            </div>
            <div>
              <p className="font-semibold text-foreground">Your Personal Coach</p>
              <p className="text-sm text-white/40 mt-1 leading-relaxed max-w-xs">
                Ask me anything about fitness, mental health, or how you're feeling today.
              </p>
            </div>
          </motion.div>
        )}

        <AnimatePresence initial={false}>
          {messages.map((msg, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.2 }}
              className={`flex gap-2.5 ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              {msg.role === 'assistant' && (
                <div className="w-7 h-7 rounded-full shrink-0 mt-0.5 flex items-center justify-center text-xs font-bold text-white"
                  style={{ background: 'linear-gradient(135deg, #3b82f6, #a855f7)' }}>
                  R
                </div>
              )}

              <div
                className={`max-w-[82%] rounded-2xl px-4 py-3 text-sm ${
                  msg.role === 'user'
                    ? 'bg-blue-500/20 border border-blue-500/25 text-foreground rounded-br-sm'
                    : 'bg-white/8 border border-white/10 text-foreground rounded-bl-sm'
                }`}
              >
                {msg.role === 'assistant' ? (
                  <MarkdownText text={msg.content} className="text-sm leading-relaxed space-y-1.5" />
                ) : (
                  <p className="leading-relaxed">{msg.content}</p>
                )}
              </div>
            </motion.div>
          ))}
        </AnimatePresence>

        {loading && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="flex justify-start gap-2.5"
          >
            <div className="w-7 h-7 rounded-full shrink-0 flex items-center justify-center text-xs font-bold text-white"
              style={{ background: 'linear-gradient(135deg, #3b82f6, #a855f7)' }}>
              R
            </div>
            <div className="bg-white/8 border border-white/10 rounded-2xl rounded-bl-sm px-4 py-3 flex gap-1.5 items-center">
              {[0, 1, 2].map((i) => (
                <motion.div
                  key={i}
                  className="w-1.5 h-1.5 rounded-full bg-white/40"
                  animate={{ opacity: [0.3, 1, 0.3] }}
                  transition={{ repeat: Infinity, duration: 1.2, delay: i * 0.2 }}
                />
              ))}
            </div>
          </motion.div>
        )}

        <div ref={bottomRef} />
      </div>

      {/* End session button (if messages exist) */}
      {messages.length > 0 && onSessionEnd && (
        <div className="px-4 pb-2">
          <button
            onClick={handleEndSession}
            className="w-full text-xs text-white/30 hover:text-white/50 transition-colors py-1"
          >
            End session & save to journal
          </button>
        </div>
      )}

      {/* Input bar */}
      <div className="border-t border-white/8 px-3 py-3 flex gap-2 items-end shrink-0">
        <textarea
          ref={inputRef}
          rows={1}
          className="flex-1 rounded-xl bg-white/6 border border-white/10 px-3 py-2.5 text-sm text-foreground placeholder:text-white/30 outline-none focus:border-blue-500/40 resize-none leading-relaxed disabled:opacity-40 transition-colors"
          placeholder={loading ? 'Thinking…' : 'Message your coach…'}
          value={input}
          disabled={loading}
          onChange={handleInput}
          onKeyDown={handleKeyDown}
          style={{ minHeight: 40, maxHeight: 120 }}
        />
        <button
          onClick={handleSend}
          disabled={loading || !input.trim()}
          className="shrink-0 w-9 h-9 rounded-xl flex items-center justify-center transition-all disabled:opacity-30"
          style={{ background: 'linear-gradient(135deg, #3b82f6, #a855f7)' }}
        >
          <Send size={15} className="text-white" />
        </button>
      </div>
    </div>
  );
}

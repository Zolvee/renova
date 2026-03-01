'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Dumbbell, House, PenLine } from 'lucide-react';
import { cn } from '@renova/ui/lib/utils';

const TABS = [
  { href: '/workout', icon: Dumbbell, label: 'Train', activeColor: 'text-red-500', activeBg: 'bg-red-500/10' },
  { href: '/dashboard', icon: House, label: 'Home', activeColor: 'text-purple-400', activeBg: 'bg-purple-500/10' },
  { href: '/journal', icon: PenLine, label: 'Mind', activeColor: 'text-blue-400', activeBg: 'bg-blue-500/10' },
] as const;

export function BottomNav() {
  const pathname = usePathname();

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-40 flex justify-center pb-safe pointer-events-none">
      <div className="pointer-events-auto mb-4 bg-white/8 backdrop-blur-2xl border border-white/12 rounded-2xl shadow-2xl px-2 py-2 flex gap-1">
        {TABS.map(({ href, icon: Icon, label, activeColor, activeBg }) => {
          const active = pathname === href || (href !== '/dashboard' && pathname.startsWith(href));
          return (
            <Link
              key={href}
              href={href}
              className={cn(
                'flex flex-col items-center gap-1 px-6 py-2 rounded-xl transition-all duration-200',
                active ? activeBg : 'hover:bg-white/5',
              )}
            >
              <Icon
                size={20}
                strokeWidth={active ? 2.2 : 1.8}
                className={cn('transition-colors', active ? activeColor : 'text-white/40')}
              />
              <span
                className={cn(
                  'text-[10px] font-semibold tracking-wide transition-colors',
                  active ? activeColor : 'text-white/30',
                )}
              >
                {label}
              </span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

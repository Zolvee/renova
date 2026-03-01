'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { BottomNav } from '@/components/nav/bottom-nav';
import { MilestoneToast } from '@/components/milestone-toast';
import { XPLevelToast } from '@/components/xp-level-toast';
import { useAppStore } from '@/lib/store';

// Multi-angle ambient gradient per section
const SECTION_GRADIENTS: Record<string, string> = {
  workout: `
    radial-gradient(ellipse at 85% 10%, rgba(239,68,68,0.18) 0%, transparent 45%),
    radial-gradient(ellipse at 10% 85%, rgba(239,68,68,0.12) 0%, transparent 45%),
    radial-gradient(ellipse at 50% 50%, rgba(239,68,68,0.05) 0%, transparent 60%)
  `,
  journal: `
    radial-gradient(ellipse at 15% 10%, rgba(59,130,246,0.18) 0%, transparent 45%),
    radial-gradient(ellipse at 85% 85%, rgba(59,130,246,0.12) 0%, transparent 45%),
    radial-gradient(ellipse at 50% 50%, rgba(59,130,246,0.05) 0%, transparent 60%)
  `,
  dashboard: `
    radial-gradient(ellipse at 80% 5%, rgba(168,85,247,0.15) 0%, transparent 45%),
    radial-gradient(ellipse at 10% 70%, rgba(59,130,246,0.08) 0%, transparent 40%),
    radial-gradient(ellipse at 50% 100%, rgba(168,85,247,0.08) 0%, transparent 50%)
  `,
  default: `
    radial-gradient(ellipse at 80% 10%, rgba(168,85,247,0.08) 0%, transparent 40%),
    radial-gradient(ellipse at 20% 90%, rgba(59,130,246,0.06) 0%, transparent 40%)
  `,
};

function getSectionKey(pathname: string): string {
  if (pathname.startsWith('/workout')) return 'workout';
  if (pathname.startsWith('/journal')) return 'journal';
  if (pathname === '/dashboard') return 'dashboard';
  return 'default';
}

export default function MainLayout({ children }: { children: React.ReactNode }) {
  const syncDay = useAppStore((s) => s.syncDay);
  const pathname = usePathname();
  const sectionKey = getSectionKey(pathname);

  useEffect(() => {
    syncDay();
  }, [syncDay]);

  return (
    <div className="flex flex-col min-h-svh bg-background relative overflow-hidden">
      {/* Ambient background gradient */}
      <div
        className="fixed inset-0 pointer-events-none z-0 transition-all duration-700"
        style={{ background: SECTION_GRADIENTS[sectionKey] }}
      />

      <XPLevelToast />

      <main
        className="flex-1 overflow-y-auto pb-28 relative z-10"
        style={{ paddingTop: 'env(safe-area-inset-top, 0px)' }}
      >
        {children}
      </main>

      <BottomNav />
      <MilestoneToast />
    </div>
  );
}

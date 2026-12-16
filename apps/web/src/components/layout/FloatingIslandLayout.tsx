'use client';

import React, { useEffect, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { Topbar } from '@/components/topbar/Topbar';
import { Sidebar } from '@/components/sidebar/Sidebar';
import { CommandPaletteModal } from '@/components/command/CommandPaletteModal';
import { CreateBusinessModal } from '@/components/business/CreateBusinessModal';
import { useWorkspaceStore } from '@/stores/workspaceStore';

export function FloatingIslandLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { isAuthenticated, hydrateWorkspace } = useWorkspaceStore();
  const [mounted, setMounted] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    setMobileNavOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (mounted && isAuthenticated) {
      hydrateWorkspace();
    }
  }, [mounted, isAuthenticated, hydrateWorkspace]);

  const isAuthPage = pathname === '/login' || pathname === '/signup';

  useEffect(() => {
    if (mounted && !isAuthenticated && !isAuthPage) {
      router.replace('/login');
    }
  }, [mounted, isAuthenticated, isAuthPage, router]);

  if (isAuthPage) {
    return <div className="min-h-screen w-full bg-slate-50">{children}</div>;
  }

  // Never render workspace chrome or tenant pages when unauthenticated or logging out
  if (!mounted || !isAuthenticated) {
    return (
      <div className="min-h-screen w-full flex items-center justify-center bg-[#f5f6f8] text-xs font-medium text-slate-400">
        Redirecting to sign in...
      </div>
    );
  }

  return (
    <div className="flex flex-col h-screen w-screen bg-bg-app relative overflow-hidden select-none">
      {/* 1. Full-Width Sticky Floating Topbar */}
      <Topbar onOpenMobileNav={() => setMobileNavOpen(true)} />

      {/* 2. Main Body: Floating Sidebar + Scrollable View Canvas */}
      <div className="flex flex-1 relative min-h-0 overflow-hidden">
        {/* Floating Left Sidebar (Desktop) + Slide-over Drawer (Mobile) */}
        <Sidebar
          mobileOpen={mobileNavOpen}
          onCloseMobile={() => setMobileNavOpen(false)}
        />

        {/* Dynamic Main View Content Canvas */}
        <main
          id="main-content"
          className="flex-1 px-3 sm:px-7 pt-4 pb-8 min-w-0 overflow-y-auto overflow-x-hidden"
        >
          {children}
        </main>
      </div>

      {/* Global Interactive Modals */}
      <CommandPaletteModal />
      <CreateBusinessModal />
    </div>
  );
}

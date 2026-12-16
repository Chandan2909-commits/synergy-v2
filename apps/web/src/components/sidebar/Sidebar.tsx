'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard,
  PenTool,
  Calendar,
  Layers,
  Sparkles,
  BarChart3,
  Bot,
  History,
  Users,
  Share2,
  FolderOpen,
  Settings,
  CreditCard,
  PanelLeftClose,
  PanelLeftOpen,
  Command,
  Layout,
  AtSign,
} from 'lucide-react';
import { useWorkspaceStore } from '@/stores/workspaceStore';

interface NavSection {
  title: string;
  items: {
    label: string;
    path: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: string;
  }[];
}

const NAV_SECTIONS: NavSection[] = [
  {
    title: 'Workspace',
    items: [
      { label: 'Dashboard', path: '/dashboard', icon: LayoutDashboard },
      { label: 'Templates', path: '/templates', icon: Layout, badge: '10 Ready' },
      { label: 'Content Studio', path: '/content-studio', icon: PenTool },
      { label: 'Content Calendar', path: '/calendar', icon: Calendar },
      { label: 'Threads & X', path: '/threads-x', icon: AtSign },
    ],
  },
  {
    title: 'Intelligence',
    items: [
      { label: 'Analytics', path: '/analytics', icon: BarChart3 },
    ],
  },
  {
    title: 'Automation',
    items: [
      { label: 'Workflows', path: '/automation', icon: Sparkles },
      { label: 'Execution History', path: '/execution-history', icon: History },
    ],
  },
  {
    title: 'Management',
    items: [
      { label: 'Team & Roles', path: '/team', icon: Users },
      { label: 'Integrations', path: '/integrations', icon: Share2, badge: 'OAuth' },
    ],
  },
  {
    title: 'System',
    items: [
      { label: 'Settings', path: '/settings', icon: Settings },
      { label: 'Billing & Usage', path: '/billing', icon: CreditCard },
    ],
  },
];

export function Sidebar({
  mobileOpen = false,
  onCloseMobile,
}: {
  mobileOpen?: boolean;
  onCloseMobile?: () => void;
}) {
  const pathname = usePathname();
  const {
    isSidebarCollapsed,
    toggleSidebar,
    setCommandPaletteOpen,
    currentUser,
    businesses,
    currentBusinessId,
  } = useWorkspaceStore();
  const currentBusiness = businesses.find((b) => b.id === currentBusinessId) || businesses[0];

  const sidebarWidth = isSidebarCollapsed ? 'w-[64px]' : 'w-[224px]';

  return (
    <>
      {mobileOpen && (
        <div
          className="fixed inset-0 bg-neutral-950/50 backdrop-blur-[1px] z-[1100] lg:hidden"
          onClick={onCloseMobile}
        />
      )}
      <aside
        className={`${
          mobileOpen
            ? 'fixed inset-y-0 left-0 w-[260px] flex z-[1101] rounded-none m-0 h-screen'
            : `hidden lg:flex ${sidebarWidth} h-[calc(100vh-80px)] my-3 ml-4 rounded-lg z-10`
        } bg-white border border-border shadow-sm flex-col shrink-0 transition-all duration-250 ease-[cubic-bezier(0.16,1,0.3,1)] overflow-hidden`}
      >
      {/* Sidebar Header & Toggle */}
      <div
        className={`p-3 pb-2 flex items-center ${
          isSidebarCollapsed ? 'justify-center' : 'justify-between'
        }`}
      >
        {!isSidebarCollapsed && (
          <span className="font-heading font-extrabold text-[10px] text-slate-400 uppercase tracking-widest pl-2">
            Navigation
          </span>
        )}
        <button
          type="button"
          onClick={toggleSidebar}
          className="p-1 rounded-sm border border-border bg-slate-50 hover:bg-slate-100 text-slate-600 transition-colors"
          title={isSidebarCollapsed ? 'Expand Sidebar' : 'Collapse Sidebar'}
        >
          {isSidebarCollapsed ? (
            <PanelLeftOpen className="w-3.5 h-3.5" />
          ) : (
            <PanelLeftClose className="w-3.5 h-3.5" />
          )}
        </button>
      </div>

      {/* Workspace & Role Pill */}
      {!isSidebarCollapsed && (
        <div className="mx-3 mb-2 px-2.5 py-2 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-between gap-2">
          <span className="text-xs font-bold text-slate-800 truncate">
            {currentBusiness?.name || 'Workspace'}
          </span>
          <span className="text-[9px] font-bold px-2 py-0.5 rounded-full bg-neutral-900 text-white uppercase tracking-wider shrink-0">
            {(currentUser?.role || 'super_admin').replace('_', ' ')}
          </span>
        </div>
      )}

      {/* Navigation Sections */}
      <nav className="flex-1 px-2 pt-1 overflow-y-auto space-y-4">
        {NAV_SECTIONS.map((section) => (
          <div key={section.title} className="space-y-1">
            {!isSidebarCollapsed && (
              <div className="px-3 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                {section.title}
              </div>
            )}
            <ul className="space-y-0.5 list-none p-0 m-0">
              {section.items.map((item) => {
                const Icon = item.icon;
                const isActive = pathname === item.path || pathname.startsWith(`${item.path}/`);
                return (
                  <li key={item.path}>
                    <Link
                      href={item.path}
                      title={isSidebarCollapsed ? item.label : undefined}
                      className={`flex items-center gap-2.5 px-3 py-2 rounded-pill text-[13px] transition-all ${
                        isSidebarCollapsed ? 'justify-center px-0' : 'justify-between'
                      } ${
                        isActive
                          ? 'bg-neutral-900 text-white font-bold shadow-sm'
                          : 'text-slate-700 font-medium hover:bg-slate-100'
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-white' : 'text-slate-500'}`} />
                        {!isSidebarCollapsed && <span>{item.label}</span>}
                      </div>
                      {!isSidebarCollapsed && item.badge && !isActive && (
                        <span className="text-[9.5px] font-bold px-1.5 py-0.2 rounded-full bg-slate-100 text-slate-600 border border-slate-200">
                          {item.badge}
                        </span>
                      )}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      {/* Bottom Command Palette (⌘K) Trigger */}
      <div className="p-2 border-t border-border mt-auto bg-white">
        <button
          type="button"
          onClick={() => setCommandPaletteOpen(true)}
          className={`w-full flex items-center py-2 px-2.5 bg-slate-50 hover:bg-slate-100 border border-border rounded-sm text-xs text-slate-600 transition-colors ${
            isSidebarCollapsed ? 'justify-center' : 'justify-between'
          }`}
        >
          <div className="flex items-center gap-2">
            <Command className="w-3.5 h-3.5 text-slate-500" />
            {!isSidebarCollapsed && <span>Command Center</span>}
          </div>
          {!isSidebarCollapsed && (
            <kbd className="bg-white border border-border rounded px-1.5 py-0.5 text-[10px] font-mono text-slate-500">
              ⌘K
            </kbd>
          )}
        </button>
      </div>
      </aside>
    </>
  );
}


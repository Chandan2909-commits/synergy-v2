'use client';

import React, { useState, useRef, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Layers, ChevronDown, Bell, LogOut, Plus, Check, Building2, Menu } from 'lucide-react';
import { useWorkspaceStore } from '@/stores/workspaceStore';

export function Topbar({ onOpenMobileNav }: { onOpenMobileNav?: () => void }) {
  const router = useRouter();
  const {
    currentOrganization,
    currentUser,
    businesses,
    currentBusinessId,
    switchBusiness,
    isTopbarLoading,
    setCreateBusinessModalOpen,
    logout,
  } = useWorkspaceStore();

  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const currentBusiness = businesses.find((b) => b.id === currentBusinessId) || businesses[0];

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsDropdownOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const roleColorMap: Record<string, { bg: string; text: string; border: string }> = {
    super_admin: { bg: '#1e1e1e', text: '#ffffff', border: '#1e1e1e' },
    org_admin: { bg: '#eff6ff', text: '#1d4ed8', border: '#dbeafe' },
    business_admin: { bg: '#f4f5f7', text: '#374151', border: '#e5e7eb' },
    marketing_manager: { bg: '#ecfdf5', text: '#059669', border: '#a7f3d0' },
    content_creator: { bg: '#fef3c7', text: '#d97706', border: '#fde68a' },
    designer: { bg: '#f5f3ff', text: '#7c3aed', border: '#ddd6fe' },
    analyst: { bg: '#ecfeff', text: '#0891b2', border: '#a5f3fc' },
    viewer: { bg: '#f8fafc', text: '#64748b', border: '#e2e8f0' },
  };
  const roleBadgeStyle = roleColorMap[currentUser.role] || { bg: '#f4f5f7', text: '#374151', border: '#e5e7eb' };

  return (
    <header className="h-[64px] sm:h-[68px] border border-border rounded-md mx-2 sm:mx-4 mt-3 flex items-center justify-between px-2.5 sm:px-4 sticky top-3 z-[1000] shadow-sm bg-white shrink-0 relative overflow-visible">
      {/* Running Progress Loader Line */}
      <div className="absolute inset-0 rounded-md overflow-hidden pointer-events-none">
        <div id="topbar-loader-line" className={isTopbarLoading ? 'loading' : ''} />
      </div>

      {/* Left: Mobile Menu + Brand Logo & Business Workspace Switcher */}
      <div className="flex items-center gap-2 sm:gap-3 min-w-0">
        {onOpenMobileNav && (
          <button
            type="button"
            onClick={onOpenMobileNav}
            aria-label="Open navigation menu"
            className="lg:hidden p-1.5 rounded-md text-neutral-700 hover:bg-neutral-100 transition-colors shrink-0"
          >
            <Menu className="w-5 h-5" />
          </button>
        )}
        {/* Brand Mark */}
        <Link href="/dashboard" className="flex items-center text-decoration-none shrink-0">
          <img src="/uplySynergy.png" alt="Synergy" className="h-12 sm:h-14 w-auto object-contain shrink-0" />
        </Link>
      </div>

      {/* Right: User Profile Capsule */}
      <div className="flex items-center gap-2.5">

        <div className="flex items-center gap-2 py-1 px-3 bg-secondary border border-border rounded-pill">
          <div className="w-6 h-6 rounded-full bg-neutral-900 text-white flex items-center justify-center text-[10.5px] font-bold">
            {(currentUser.fullName || 'U').charAt(0).toUpperCase()}
          </div>
          <span className="text-[13px] font-semibold text-foreground max-w-[110px] truncate">
            {currentUser.fullName || 'Account'}
          </span>
          <button
            type="button"
            title="Logout"
            onClick={async () => {
              await logout();
              router.replace('/login');
            }}
            className="text-slate-400 hover:text-red-600 transition-colors ml-0.5 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </header>
  );
}


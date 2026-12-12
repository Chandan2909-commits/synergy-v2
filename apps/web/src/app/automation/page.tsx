'use client';

import React from 'react';
import Link from 'next/link';
import { Clock, Send, Calendar, Sparkles } from 'lucide-react';
import { SignatureHeroCard } from '@/components/hero/SignatureHeroCard';
import { useWorkspaceStore } from '@/stores/workspaceStore';

export default function AutomationPage() {
  const { getCurrentBusiness } = useWorkspaceStore();
  const business = getCurrentBusiness();

  return (
    <div className="animate-page-enter space-y-5">
      <SignatureHeroCard
        tagBadge={`${business?.name || 'CrossTech'} • Publishing Control`}
        title="Automated Background Posting Paused"
        description="Unattended automated posting and cron execution are turned off. Create, preview, and publish carousels manually via Official Social APIs from Templates, Content Studio, or Content Calendar."
      />

      <div className="card p-10 text-center max-w-xl mx-auto space-y-4">
        <div className="w-12 h-12 rounded-2xl bg-slate-100 border border-slate-200 flex items-center justify-center mx-auto text-slate-500">
          <Clock className="w-6 h-6" />
        </div>
        <h3 className="font-heading font-bold text-lg text-neutral-900">
          Manual Publishing &amp; Scheduled Records Active
        </h3>
        <p className="text-xs text-slate-500 leading-relaxed">
          All scheduled carousels, Brand Identity rules, and connected social profiles remain safely stored in Supabase. Use the studio or calendar whenever you want to publish directly.
        </p>

        <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
          <Link href="/templates" className="btn btn-primary text-xs flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Open Templates</span>
          </Link>
          <Link href="/content-studio" className="btn btn-secondary text-xs flex items-center gap-1.5">
            <Send className="w-3.5 h-3.5" />
            <span>Content Studio</span>
          </Link>
          <Link href="/calendar" className="btn btn-secondary text-xs flex items-center gap-1.5">
            <Calendar className="w-3.5 h-3.5" />
            <span>Content Calendar</span>
          </Link>
        </div>
      </div>
    </div>
  );
}

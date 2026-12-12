'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  Play,
  Clock,
  CheckCircle2,
  Zap,
  Plus,
  Workflow,
  Copy,
  Check,
  Power,
  Trash2,
  Loader2,
} from 'lucide-react';
import { SignatureHeroCard } from '@/components/hero/SignatureHeroCard';
import { useWorkspaceStore } from '@/stores/workspaceStore';
import { ApprovalMode } from '@synergy/types';

type PlatformFormatMode = 'carousel' | 'text_only' | 'both';

interface AutomationWorkflowItem {
  id: string;
  businessId: string;
  name: string;
  description: string;
  triggerType: string;
  slots: string[];
  targetPlatforms: string[];
  platformFormats: Record<string, PlatformFormatMode>;
  topics: string[];
  personas: string[];
  approvalMode: ApprovalMode;
  isActive: boolean;
  budgetUsd: number;
  currentSpendUsd: number;
  lastRunAt: string | null;
}

interface WorkflowProgressState {
  percent: number;
  label: string;
  status: 'running' | 'success' | 'error';
  logs: string[];
}

export default function AutomationPage() {
  const { getCurrentBusiness, setTopbarLoading } = useWorkspaceStore();
  const business = getCurrentBusiness();
  const bizId = business?.id || 'biz-crosstech';

  const [workflows, setWorkflows] = useState<AutomationWorkflowItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [runningId, setRunningId] = useState<string | null>(null);
  const [workflowProgress, setWorkflowProgress] = useState<
    Record<string, WorkflowProgressState>
  >({});
  const [expandedLogs, setExpandedLogs] = useState<Record<string, boolean>>({});
  const [copiedLogs, setCopiedLogs] = useState<Record<string, boolean>>({});
  const [triggerStatus, setTriggerStatus] = useState<string | null>(null);
  const [copiedWebhook, setCopiedWebhook] = useState(false);

  // Create Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [newWfName, setNewWfName] = useState('');
  const [newWfDesc, setNewWfDesc] = useState('');
  const [newWfSlots, setNewWfSlots] = useState('09:00, 12:00, 15:00, 18:00, 21:00');
  const [newWfTopics, setNewWfTopics] = useState(
    'Industry insights\nCommon mistakes\nGrowth framework\nCase study metrics\nFounder lesson'
  );
  const [selectedPlatforms, setSelectedPlatforms] = useState<string[]>(['instagram']);
  const [newPlatformFormats, setNewPlatformFormats] = useState<
    Record<string, PlatformFormatMode>
  >({
    instagram: 'carousel',
    threads: 'both',
    x: 'both',
    facebook: 'carousel',
    linkedin: 'text_only',
  });

  const loadWorkflows = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/automation?businessId=${encodeURIComponent(bizId)}`, {
        cache: 'no-store',
      });
      const data = await res.json();
      if (res.ok && data?.success && Array.isArray(data.workflows)) {
        setWorkflows(data.workflows);
      }
    } catch {} finally {
      setLoading(false);
    }
  }, [bizId]);

  useEffect(() => {
    loadWorkflows();
  }, [loadWorkflows]);

  const handleToggleActive = async (wf: AutomationWorkflowItem) => {
    const next = !wf.isActive;
    setWorkflows((prev) => prev.map((w) => (w.id === wf.id ? { ...w, isActive: next } : w)));
    await fetch('/api/automation', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: wf.id, isActive: next }),
    }).catch(() => {});
  };

  const handleChangeApprovalMode = async (mode: ApprovalMode) => {
    const primary = workflows[0];
    setWorkflows((prev) => prev.map((w) => ({ ...w, approvalMode: mode })));
    if (primary) {
      await fetch('/api/automation', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: primary.id, approvalMode: mode }),
      }).catch(() => {});
    }
  };

  const handleUpdateSlots = async (wf: AutomationWorkflowItem, rawSlots: string) => {
    const slots = rawSlots
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    setWorkflows((prev) => prev.map((w) => (w.id === wf.id ? { ...w, slots } : w)));
    await fetch('/api/automation', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: wf.id, slots }),
    }).catch(() => {});
  };

  const handleTogglePlatform = async (wf: AutomationWorkflowItem, platform: string) => {
    const exists = wf.targetPlatforms.includes(platform);
    const next = exists
      ? wf.targetPlatforms.filter((p) => p !== platform)
      : [...wf.targetPlatforms, platform];
    if (next.length === 0) return;

    setWorkflows((prev) =>
      prev.map((w) => (w.id === wf.id ? { ...w, targetPlatforms: next } : w))
    );
    await fetch('/api/automation', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: wf.id, targetPlatforms: next }),
    }).catch(() => {});
  };

  const handleChangePlatformFormat = async (
    wf: AutomationWorkflowItem,
    platform: string,
    mode: PlatformFormatMode
  ) => {
    if (platform === 'instagram') return; // Instagram always carousel
    const nextFormats = { ...(wf.platformFormats || {}), [platform]: mode };
    setWorkflows((prev) =>
      prev.map((w) => (w.id === wf.id ? { ...w, platformFormats: nextFormats } : w))
    );
    await fetch('/api/automation', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: wf.id, platformFormats: nextFormats }),
    }).catch(() => {});
  };

  const handleCreateWorkflow = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newWfName.trim()) return;

    const slots = newWfSlots
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const topics = newWfTopics
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);

    const res = await fetch('/api/automation', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        businessId: bizId,
        name: newWfName.trim(),
        description:
          newWfDesc.trim() ||
          'Autonomous AI copywriting, server slide rendering, and direct API publishing.',
        slots,
        topics,
        targetPlatforms: selectedPlatforms.length > 0 ? selectedPlatforms : ['instagram'],
        platformFormats: newPlatformFormats,
        approvalMode: 'full_auto',
        isActive: true,
      }),
    });
    if (res.ok) {
      setNewWfName('');
      setNewWfDesc('');
      setIsModalOpen(false);
      await loadWorkflows();
    }
  };

  const handleDeleteWorkflow = async (id: string) => {
    if (!confirm('Delete this automation workflow?')) return;
    setWorkflows((prev) => prev.filter((w) => w.id !== id));
    await fetch(`/api/automation?id=${encodeURIComponent(id)}`, { method: 'DELETE' }).catch(
      () => {}
    );
  };

  const handleTriggerManual = async (wf: AutomationWorkflowItem) => {
    setTriggerStatus(null);
    setRunningId(wf.id);
    setTopbarLoading(true);
    const logs: string[] = [];

    const setStep = (
      percent: number,
      label: string,
      status: 'running' | 'success' | 'error',
      logLine?: string
    ) => {
      if (logLine) logs.push(`[${new Date().toLocaleTimeString()}] ${logLine}`);
      setWorkflowProgress((prev) => ({
        ...prev,
        [wf.id]: { percent, label, status, logs: [...logs] },
      }));
    };

    try {
      setStep(
        20,
        'Step 1/3: Reading Brand Identity & generating AI carousel + text posts...',
        'running',
        `POST /api/cron/autopilot (step=generate, workflow=${wf.name})`
      );

      const genRes = await fetch('/api/cron/autopilot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ workflowId: wf.id, step: 'generate' }),
      });
      const genData = await genRes.json();
      if (!genRes.ok || !genData?.success) {
        logs.push(JSON.stringify(genData, null, 2));
        throw new Error(genData?.error || 'Failed to generate & render slides.');
      }

      setStep(
        60,
        `Step 2/3: Rendered ${genData.slidesCount} JPEG slides ("${genData.title}"). Publishing via API...`,
        'running',
        `Rendered ${genData.slidesCount} slides for topic "${genData.chosenTopic}".`
      );

      const pubRes = await fetch('/api/cron/autopilot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          workflowId: wf.id,
          step: 'publish',
          title: genData.title,
          caption: genData.caption,
          textPost: genData.textPost,
          jpegSlides: genData.jpegSlides,
          chosenTopic: genData.chosenTopic,
        }),
      });
      const pubData = await pubRes.json();
      logs.push(JSON.stringify(pubData, null, 2));

      if (!pubRes.ok || !pubData?.success) {
        throw new Error(pubData?.error || pubData?.message || 'Publishing failed.');
      }

      setStep(
        100,
        `Step 3/3: ${pubData.message || 'Posted successfully!'} Resetting progress...`,
        'success',
        `Completed: ${pubData.message}`
      );
      setTriggerStatus(pubData.message || `Executed "${wf.name}" — saved to Post History.`);
      await loadWorkflows();

      // Reset progress bar cleanly after showing 100% confirmation
      setTimeout(() => {
        setWorkflowProgress((prev) => {
          const copy = { ...prev };
          delete copy[wf.id];
          return copy;
        });
      }, 2800);
    } catch (err: any) {
      const msg = err?.message || 'Autopilot execution failed.';
      setStep(100, `Workflow error: ${msg}`, 'error', `ERROR: ${msg}`);
      setTriggerStatus(`Autopilot error: ${msg}`);
    } finally {
      setRunningId(null);
      setTopbarLoading(false);
    }
  };

  const activeApprovalMode: ApprovalMode = workflows[0]?.approvalMode || 'full_auto';
  const cronUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/api/cron/autopilot`
      : 'https://synergyapp.crosstechsolutions.in/api/cron/autopilot';

  const formatLabel = (mode: PlatformFormatMode) => {
    if (mode === 'carousel') return 'Carousel Only';
    if (mode === 'text_only') return 'Text Only';
    return 'Carousel + Text';
  };

  return (
    <div className="animate-page-enter space-y-5">
      <SignatureHeroCard
        tagBadge={`${business?.name || 'CrossTech'} • Autonomous Autopilot`}
        title="Autonomous 5x/Day Engine & Workflows"
        description="Run unattended 5 posts/day with Brand Kit context read from Supabase: Instagram gets Carousels, while Threads & X support both Carousels and Text-Only posts."
        primaryAction={
          <button
            type="button"
            onClick={() => setIsModalOpen(true)}
            className="btn-hero-primary cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Create Workflow</span>
          </button>
        }
      />

      {triggerStatus && (
        <div className="p-3.5 bg-blue-50 border border-blue-200 rounded-xl text-xs font-bold text-blue-900 animate-fade-in flex items-center gap-2">
          <Zap className="w-4 h-4 text-blue-600 shrink-0" />
          <span>{triggerStatus}</span>
        </div>
      )}

      {/* Unattended Cron Endpoint Banner */}
      <div className="card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-50/70">
        <div className="space-y-0.5">
          <div className="text-xs font-bold text-neutral-900 flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-purple-600" />
            <span>24/7 Unattended Cron Endpoint (for 5x/Day Posting Even When Browser Is Closed)</span>
          </div>
          <p className="text-[11px] text-slate-500">
            Ping this URL every 15–30 min via cron-job.org / Upstash QStash (in addition to Vercel&apos;s daily cron) to dispatch all due scheduled posts and 5x/day autopilot slots.
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <code className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 text-[11px] font-mono text-slate-700">
            {cronUrl}
          </code>
          <button
            type="button"
            onClick={() => {
              navigator.clipboard?.writeText(cronUrl);
              setCopiedWebhook(true);
              setTimeout(() => setCopiedWebhook(false), 1800);
            }}
            className="btn btn-secondary text-xs"
          >
            {copiedWebhook ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copiedWebhook ? 'Copied' : 'Copy URL'}</span>
          </button>
        </div>
      </div>

      {/* Global Safety & Approval Mode Selector Card */}
      <div className="card p-5 space-y-3">
        <div className="flex items-center justify-between border-b border-border pb-3">
          <div>
            <h3 className="font-heading font-bold text-base text-neutral-900">
              Autonomous Approval &amp; Safety Policy
            </h3>
            <p className="text-xs text-muted">
              Persisted in Supabase — controls whether generated 5x/day posts publish directly or wait for approval
            </p>
          </div>
          <span className="text-xs font-mono font-bold text-slate-500 uppercase">
            Mode: {activeApprovalMode.toUpperCase()}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-1">
          {[
            {
              id: 'manual',
              title: 'Mode A — Manual Approval',
              desc: 'AI generates & renders carousel slides into Supabase, holding them in pending_approval until reviewed.',
            },
            {
              id: 'conditional',
              title: 'Mode B — Conditional Autonomy',
              desc: 'Generates Brand Kit carousels on schedule and publishes automatically when tokens are healthy.',
            },
            {
              id: 'full_auto',
              title: 'Mode C — Full Auto-Publishing',
              desc: '100% unattended 5 posts/day: AI copy → server JPEG render → Supabase Storage → live social API.',
            },
          ].map((mode) => {
            const isSelected = activeApprovalMode === mode.id;
            return (
              <div
                key={mode.id}
                onClick={() => handleChangeApprovalMode(mode.id as ApprovalMode)}
                className={`p-4 rounded-lg border cursor-pointer transition-all ${
                  isSelected
                    ? 'border-neutral-900 bg-slate-50 shadow-sm'
                    : 'border-border bg-white hover:border-slate-300'
                }`}
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="font-heading font-bold text-sm text-neutral-900">
                    {mode.title}
                  </span>
                  {isSelected && <CheckCircle2 className="w-4 h-4 text-emerald-600" />}
                </div>
                <p className="text-xs text-slate-600 leading-relaxed font-normal">{mode.desc}</p>
              </div>
            );
          })}
        </div>
      </div>

      {/* Active Automation Pipelines */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="font-heading font-bold text-lg text-neutral-900">
            Active Marketing Pipelines
          </h3>
          <span className="text-xs text-muted font-medium">Synced with Supabase</span>
        </div>

        {loading ? (
          <div className="card p-10 text-center text-xs text-slate-500 flex items-center justify-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>Loading Supabase automation pipelines...</span>
          </div>
        ) : workflows.length === 0 ? (
          <div className="card p-12 text-center max-w-xl mx-auto space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-slate-100 border border-slate-200 flex items-center justify-center mx-auto text-slate-400">
              <Workflow className="w-6 h-6" />
            </div>
            <h3 className="font-heading font-bold text-lg text-neutral-900">
              No automated workflows yet
            </h3>
            <button
              type="button"
              onClick={() => setIsModalOpen(true)}
              className="btn btn-primary mt-2 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Create First Workflow</span>
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            {workflows.map((wf) => {
              const progress = workflowProgress[wf.id];
              const isExpanded = !!expandedLogs[wf.id];

              return (
                <div key={wf.id} className="card p-6 space-y-4">
                  <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                    <div>
                      <div className="flex items-center gap-3">
                        <h4 className="font-heading font-bold text-base text-neutral-900">
                          {wf.name}
                        </h4>
                        <button
                          type="button"
                          onClick={() => handleToggleActive(wf)}
                          className={`text-[10.5px] font-bold px-2.5 py-0.5 rounded-pill border inline-flex items-center gap-1 cursor-pointer ${
                            wf.isActive
                              ? 'text-emerald-700 bg-emerald-50 border-emerald-200'
                              : 'text-slate-600 bg-slate-100 border-slate-200'
                          }`}
                        >
                          <Power className="w-3 h-3" />
                          <span>{wf.isActive ? 'Autopilot ON' : 'Paused'}</span>
                        </button>
                      </div>
                      <p className="text-xs text-slate-600 mt-1 max-w-2xl leading-relaxed">
                        {wf.description}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={runningId === wf.id}
                        onClick={() => handleTriggerManual(wf)}
                        className="btn btn-primary text-xs cursor-pointer"
                      >
                        {runningId === wf.id ? (
                          <Loader2 className="w-3 h-3 animate-spin" />
                        ) : (
                          <Play className="w-3 h-3" />
                        )}
                        <span>
                          {runningId === wf.id ? 'Executing...' : 'Run 1 Slot Now'}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteWorkflow(wf.id)}
                        className="btn btn-secondary text-xs text-rose-700 hover:bg-rose-50"
                        title="Delete workflow"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Live Workflow Progress Bar (auto-resets once posted) */}
                  {progress && (
                    <div
                      className={`p-3 rounded-xl border text-xs space-y-2 ${
                        progress.status === 'success'
                          ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                          : progress.status === 'error'
                            ? 'bg-red-50 border-red-200 text-red-900'
                            : 'bg-blue-50 border-blue-200 text-blue-900'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 font-semibold">
                        <span className="truncate">{progress.label}</span>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="font-mono">{progress.percent}%</span>
                          {progress.logs.length > 0 && (
                            <>
                              <button
                                type="button"
                                onClick={() => {
                                  navigator.clipboard?.writeText(progress.logs.join('\n'));
                                  setCopiedLogs((prev) => ({ ...prev, [wf.id]: true }));
                                  setTimeout(
                                    () => setCopiedLogs((prev) => ({ ...prev, [wf.id]: false })),
                                    1800
                                  );
                                }}
                                className="px-2 py-0.5 rounded bg-white/80 hover:bg-white border border-current/20 text-[11px]"
                              >
                                {copiedLogs[wf.id] ? 'Copied!' : 'Copy Logs'}
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setExpandedLogs((prev) => ({
                                    ...prev,
                                    [wf.id]: !prev[wf.id],
                                  }))
                                }
                                className="px-2 py-0.5 rounded bg-white/80 hover:bg-white border border-current/20 text-[11px]"
                              >
                                {isExpanded ? 'Hide Logs' : 'Expand Logs'}
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                      <div className="w-full h-2 bg-white/80 rounded-full overflow-hidden border border-black/5">
                        <div
                          className={`h-full transition-all duration-300 ${
                            progress.status === 'success'
                              ? 'bg-emerald-500'
                              : progress.status === 'error'
                                ? 'bg-red-500'
                                : 'bg-blue-600'
                          }`}
                          style={{ width: `${progress.percent}%` }}
                        />
                      </div>
                      {isExpanded && progress.logs.length > 0 && (
                        <pre className="p-2.5 rounded bg-slate-900 text-slate-100 font-mono text-[11px] leading-relaxed overflow-x-auto max-h-56 overflow-y-auto whitespace-pre-wrap">
                          {progress.logs.join('\n')}
                        </pre>
                      )}
                    </div>
                  )}

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 p-3.5 bg-slate-50 rounded-xl border border-border text-xs">
                    <div className="space-y-1">
                      <span className="text-slate-400 font-bold uppercase text-[10px] block">
                        Daily Slots UTC ({wf.slots.length}/day)
                      </span>
                      <input
                        type="text"
                        defaultValue={wf.slots.join(', ')}
                        onBlur={(e) => handleUpdateSlots(wf, e.target.value)}
                        className="w-full px-2.5 py-1.5 rounded bg-white border border-slate-200 font-mono text-[11px] text-neutral-900"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <span className="text-slate-400 font-bold uppercase text-[10px] block">
                        Target Profiles &amp; Posting Format
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {['instagram', 'threads', 'x', 'facebook', 'linkedin'].map((plat) => {
                          const on = wf.targetPlatforms.includes(plat);
                          const fmt: PlatformFormatMode =
                            plat === 'instagram'
                              ? 'carousel'
                              : wf.platformFormats?.[plat] || 'carousel';
                          return (
                            <div key={plat} className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => handleTogglePlatform(wf, plat)}
                                className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase border ${
                                  on
                                    ? 'bg-neutral-900 text-white border-neutral-900'
                                    : 'bg-white text-slate-500 border-slate-200'
                                }`}
                              >
                                {plat}
                              </button>
                              {on && plat === 'instagram' && (
                                <span className="text-[10px] font-mono text-pink-700 bg-pink-50 px-1.5 py-0.5 rounded border border-pink-200">
                                  Carousel
                                </span>
                              )}
                              {on && (plat === 'threads' || plat === 'x' || plat === 'facebook' || plat === 'linkedin') && (
                                <select
                                  value={fmt}
                                  onChange={(e) =>
                                    handleChangePlatformFormat(
                                      wf,
                                      plat,
                                      e.target.value as PlatformFormatMode
                                    )
                                  }
                                  className="text-[10px] font-mono bg-white border border-slate-200 rounded px-1.5 py-0.5 text-slate-700"
                                >
                                  <option value="carousel">Carousel</option>
                                  <option value="text_only">Text Only</option>
                                  {(plat === 'threads' || plat === 'x') && (
                                    <option value="both">Carousel + Text</option>
                                  )}
                                </select>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    <div className="space-y-1">
                      <span className="text-slate-400 font-bold uppercase text-[10px] block">
                        Last Autopilot Run
                      </span>
                      <span className="font-semibold text-slate-800 block pt-1">
                        {wf.lastRunAt ? new Date(wf.lastRunAt).toLocaleString() : 'Never run yet'}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Create Workflow Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fade-in">
          <div className="bg-white rounded-2xl border border-slate-200 p-6 w-full max-w-lg shadow-2xl space-y-4">
            <h3 className="font-heading font-bold text-lg text-neutral-900">
              Create Autonomous Workflow
            </h3>
            <form onSubmit={handleCreateWorkflow} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Workflow Name
                </label>
                <input
                  type="text"
                  required
                  value={newWfName}
                  onChange={(e) => setNewWfName(e.target.value)}
                  placeholder="e.g. Daily 5x Instagram + Threads + X Engine"
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm text-neutral-900"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Daily UTC Time Slots (comma-separated for 5x/day)
                </label>
                <input
                  type="text"
                  value={newWfSlots}
                  onChange={(e) => setNewWfSlots(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm font-mono text-neutral-900"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Rotating Content Topics (one per line)
                </label>
                <textarea
                  rows={4}
                  value={newWfTopics}
                  onChange={(e) => setNewWfTopics(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs text-neutral-900"
                />
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-bold text-slate-700">
                  Target Social Profiles &amp; Formats
                </label>
                <div className="flex flex-wrap gap-2">
                  {['instagram', 'threads', 'x', 'facebook', 'linkedin'].map((plat) => {
                    const isChecked = selectedPlatforms.includes(plat);
                    const fmt =
                      plat === 'instagram' ? 'carousel' : newPlatformFormats[plat] || 'carousel';
                    return (
                      <div key={plat} className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedPlatforms((prev) =>
                              prev.includes(plat)
                                ? prev.filter((p) => p !== plat)
                                : [...prev, plat]
                            );
                          }}
                          className={`px-3 py-1.5 rounded-lg text-xs font-bold uppercase border cursor-pointer ${
                            isChecked
                              ? 'bg-neutral-900 text-white border-neutral-900'
                              : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                          }`}
                        >
                          {plat}
                        </button>
                        {isChecked && plat === 'instagram' && (
                          <span className="text-[10px] font-mono text-pink-700 bg-pink-50 px-2 py-1 rounded border border-pink-200">
                            Carousel Only
                          </span>
                        )}
                        {isChecked && plat !== 'instagram' && (
                          <select
                            value={fmt}
                            onChange={(e) =>
                              setNewPlatformFormats((prev) => ({
                                ...prev,
                                [plat]: e.target.value as PlatformFormatMode,
                              }))
                            }
                            className="text-[11px] font-mono bg-white border border-slate-300 rounded px-2 py-1 text-slate-800"
                            title={formatLabel(fmt)}
                          >
                            <option value="carousel">Carousel</option>
                            <option value="text_only">Text Only</option>
                            {(plat === 'threads' || plat === 'x') && (
                              <option value="both">Carousel + Text</option>
                            )}
                          </select>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-600"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-neutral-900 text-white text-xs font-semibold"
                >
                  Save &amp; Activate
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

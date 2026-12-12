'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  AtSign,
  Check,
  CheckCircle2,
  AlertCircle,
  ImagePlus,
  Layers,
  Loader2,
  MessageSquareText,
  RotateCcw,
  Send,
  Sparkles,
  Trash2,
  Twitter,
  UserCircle2,
  Wand2,
} from 'lucide-react';
import { SignatureHeroCard } from '@/components/hero/SignatureHeroCard';
import { CarouselStudio } from '@/components/templates/CarouselStudio';
import {
  RewriteSlideAiModal,
  RewriteLengthPreset,
  RewriteTonePreset,
} from '@/components/templates/RewriteSlideAiModal';
import { useWorkspaceStore } from '@/stores/workspaceStore';
import type { PublishPlatform } from '@/lib/server/socialPublisher';

type StudioMode = 'text' | 'carousel';
type ChannelScope = 'both' | 'threads' | 'x';

export default function ThreadsXPage() {
  const { isAuthenticated, getCurrentBusiness, currentOrganization, setTopbarLoading } =
    useWorkspaceStore();
  const business = getCurrentBusiness();
  const bizId = business?.id || '';
  const orgId = currentOrganization?.id || '';

  const [studioMode, setStudioMode] = useState<StudioMode>('text');

  // Text + Optional Temporary Image Studio State
  const [channelScope, setChannelScope] = useState<ChannelScope>('both');
  const [postText, setPostText] = useState<string>('');
  const [previousText, setPreviousText] = useState<string | null>(null);
  const [attachedImage, setAttachedImage] = useState<string>('');
  const [attachedFileName, setAttachedFileName] = useState<string>('');

  // AI & Brand Profile Sync
  const [isAiModalOpen, setIsAiModalOpen] = useState(false);
  const [isGeneratingAi, setIsGeneratingAi] = useState(false);
  const [globalAiKeys, setGlobalAiKeys] = useState<Record<string, string>>({});
  const [configuredEnvProviders, setConfiguredEnvProviders] = useState<Record<string, boolean>>({});
  const [aiPersonas, setAiPersonas] = useState<Array<Record<string, any>>>([]);
  const [brandIdentityBar, setBrandIdentityBar] = useState({
    name: business?.name || 'Brand',
    handle: '@brand',
    avatar: '',
  });
  const [connectedStatus, setConnectedStatus] = useState<{ threads: boolean; x: boolean }>({
    threads: false,
    x: false,
  });

  // Publish State
  const [publishTargets, setPublishTargets] = useState<PublishPlatform[]>(['threads', 'x']);
  const [isPublishing, setIsPublishing] = useState(false);
  const [publishResults, setPublishResults] = useState<any[] | null>(null);
  const [mediaWasDropped, setMediaWasDropped] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const showToast = (msg: string, ms = 4000) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), ms);
  };

  useEffect(() => {
    if (!isAuthenticated || !bizId || !orgId) return;

    try {
      const savedKeys = localStorage.getItem(`synergy_global_ai_keys_${orgId}`);
      if (savedKeys) setGlobalAiKeys(JSON.parse(savedKeys));
      const savedPersonas = localStorage.getItem(`synergy_personas_${bizId}`);
      if (savedPersonas) setAiPersonas(JSON.parse(savedPersonas));
      const savedBrand = localStorage.getItem(`synergy_brandkit_${bizId}`);
      if (savedBrand) {
        const bk = JSON.parse(savedBrand);
        const name = bk.brandName || business?.name || 'Brand';
        setBrandIdentityBar({
          name,
          handle: `@${name.toLowerCase().replace(/[^a-z0-9]/g, '') || 'brand'}`,
          avatar: bk.logoUrl || bk.iconUrl || '',
        });
      }
    } catch {}

    let cancelled = false;
    fetch(`/api/workspace/settings?businessId=${encodeURIComponent(bizId)}`, {
      cache: 'no-store',
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (cancelled || !data?.success) return;
        if (data.globalAiKeys) setGlobalAiKeys(data.globalAiKeys);
        if (Array.isArray(data.personas) && data.personas.length > 0) {
          setAiPersonas(data.personas);
        } else if (Array.isArray(data.defaultPersonas)) {
          setAiPersonas(data.defaultPersonas);
        }
        if (data.configuredEnvProviders) {
          setConfiguredEnvProviders(data.configuredEnvProviders);
        }
        if (data.brandKit) {
          const bk = data.brandKit;
          const name = bk.brandName || business?.name || 'Brand';
          setBrandIdentityBar({
            name,
            handle: `@${name.toLowerCase().replace(/[^a-z0-9]/g, '') || 'brand'}`,
            avatar: bk.logoUrl || bk.iconUrl || '',
          });
        }
        const sc = data.socialCreds || {};
        const threadsOk = Boolean(sc.threads?.accessToken || sc.threads?.isConnected);
        const xOk = Boolean(sc.x?.accessToken || sc.x?.isConnected);
        setConnectedStatus({ threads: threadsOk, x: xOk });
        if (threadsOk || xOk) {
          const nextTargets: PublishPlatform[] = [];
          if (threadsOk) nextTargets.push('threads');
          if (xOk) nextTargets.push('x');
          setPublishTargets(nextTargets);
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [isAuthenticated, bizId, orgId, business?.name]);

  const handleChannelScopeChange = (scope: ChannelScope) => {
    setChannelScope(scope);
    if (scope === 'both') setPublishTargets(['threads', 'x']);
    else if (scope === 'threads') setPublishTargets(['threads']);
    else setPublishTargets(['x']);
  };

  const togglePublishTarget = (p: 'threads' | 'x') => {
    setPublishTargets((prev) =>
      prev.includes(p) ? prev.filter((item) => item !== p) : [...prev, p]
    );
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 8 * 1024 * 1024) {
      setErrorMessage('Image must be under 8 MB.');
      return;
    }
    setErrorMessage(null);
    setAttachedFileName(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setAttachedImage(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleGenerateTextWithAi = async (params: {
    provider: string;
    model: string;
    apiKey?: string;
    systemInstructions?: string;
    prompt: string;
    tone: RewriteTonePreset;
    length: RewriteLengthPreset;
  }) => {
    setIsGeneratingAi(true);
    setTopbarLoading(true);
    setErrorMessage(null);

    try {
      let brandKit: any = { brandName: brandIdentityBar.name };
      try {
        const savedBrand = localStorage.getItem(`synergy_brandkit_${bizId}`);
        if (savedBrand) brandKit = JSON.parse(savedBrand);
      } catch {}

      const res = await fetch('/api/ai/carousel', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'generate_text_post',
          businessId: bizId,
          prompt: params.prompt,
          currentText: postText,
          platformTarget: channelScope,
          tone: params.tone,
          length: params.length,
          brandKit,
          aiConfig: {
            provider: params.provider,
            model: params.model,
            apiKey: params.apiKey || globalAiKeys[params.provider] || '',
            systemInstructions: params.systemInstructions || '',
            globalKeys: globalAiKeys,
          },
        }),
      });

      const data = await res.json();
      if (!res.ok || !data?.success) {
        throw new Error(data?.error || 'AI generation failed.');
      }

      if (postText.trim()) setPreviousText(postText);
      setPostText(data.text || '');
      setIsAiModalOpen(false);
      const savedTok = data.brandSummaryStats?.estimatedTokensSaved;
      const tokMsg =
        typeof savedTok === 'number' && savedTok > 0
          ? ` (Saved ~${savedTok} tokens via Brand Brief)`
          : '';
      showToast(`✨ Generated post via ${data.provider || params.model}!${tokMsg}`, 4500);
    } catch (err: any) {
      setErrorMessage(err?.message || 'Failed to generate text with AI.');
    } finally {
      setIsGeneratingAi(false);
      setTopbarLoading(false);
    }
  };

  const handlePublishTextPost = async () => {
    const cleanText = postText.trim();
    if (!cleanText && !attachedImage) {
      setErrorMessage('Write post text or attach an image first.');
      return;
    }
    if (publishTargets.length === 0) {
      setErrorMessage('Select at least one destination: Threads or X.');
      return;
    }

    setIsPublishing(true);
    setTopbarLoading(true);
    setErrorMessage(null);
    setPublishResults(null);
    setMediaWasDropped(false);

    try {
      const modeForPlatform = attachedImage ? 'carousel' : 'text_only';
      const res = await fetch('/api/social/publish', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          businessId: bizId,
          title: `Threads/X Post: ${cleanText.slice(0, 40) || 'Visual Update'}`,
          caption: cleanText,
          textPost: cleanText,
          slides: attachedImage ? [attachedImage] : [],
          platforms: publishTargets,
          platformFormats: {
            threads: modeForPlatform,
            x: modeForPlatform,
          },
          dropMediaAfterPublish: true,
        }),
      });

      const data = await res.json();
      setPublishResults(data.results || []);
      setMediaWasDropped(Boolean(data.mediaDroppedFromSupabase));

      if (res.ok && data.success) {
        showToast(
          data.mediaDroppedFromSupabase
            ? '🚀 Published! Temporary image was dropped from Supabase.'
            : '🚀 Published successfully to selected channels!',
          5000
        );
      } else {
        setErrorMessage(data.error || 'Publishing failed. Check Integrations credentials.');
      }
    } catch (err: any) {
      setErrorMessage(err?.message || 'Publishing request failed.');
    } finally {
      setIsPublishing(false);
      setTopbarLoading(false);
    }
  };

  const charCount = postText.length;
  const xLimitExceeded = publishTargets.includes('x') && charCount > 280;
  const threadsLimitExceeded = publishTargets.includes('threads') && charCount > 500;

  return (
    <div className="animate-page-enter space-y-6">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 bg-neutral-900 text-white text-xs font-semibold px-4 py-3 rounded-xl shadow-2xl border border-slate-700 animate-slide-up flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Signature Hero Card */}
      <SignatureHeroCard
        tagBadge={`${business?.name || 'Workspace'} • Real-Time Microblogging`}
        title="Threads & X Publishing Hub"
        description="Switch effortlessly between AI-powered short-form Text (+ optional ephemeral image) and full Multi-Slide Carousels with captions."
      />

      {/* ========================================================================
          BIG TWO-OPTION MODE SWITCHER: ONLY TEXT vs CAROUSEL WITH CAPTION
          ======================================================================== */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <button
          type="button"
          onClick={() => setStudioMode('text')}
          className={`p-6 rounded-2xl border-2 text-left transition-all flex items-start gap-4 cursor-pointer group ${
            studioMode === 'text'
              ? 'border-neutral-900 bg-white ring-4 ring-neutral-900/10 shadow-lg'
              : 'border-slate-200 bg-white hover:border-slate-300 hover:shadow-md'
          }`}
        >
          <div
            className={`w-14 h-14 rounded-2xl flex items-center justify-center shrink-0 transition-transform group-hover:scale-105 ${
              studioMode === 'text'
                ? 'bg-neutral-900 text-white shadow-md'
                : 'bg-slate-100 text-slate-700'
            }`}
          >
            <MessageSquareText className="w-7 h-7" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between gap-2">
              <span className="font-heading font-extrabold text-lg text-neutral-900">
                Only Text (+ Image)
              </span>
              {studioMode === 'text' && (
                <span className="px-2.5 py-0.5 rounded-full bg-neutral-900 text-white text-[10px] font-bold uppercase tracking-wider">
                  Active
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500 mt-1 leading-relaxed">
              Generate crisp Threads &amp; X copy using your Brand Brief, attach an optional image
              (auto-dropped from Supabase after posting), and publish directly.
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setStudioMode('carousel')}
          className={`p-6 rounded-2xl border-2 text-left transition-all flex items-start gap-4 cursor-pointer group ${
            studioMode === 'carousel'
              ? 'border-blue-600 bg-white ring-4 ring-blue-500/15 shadow-lg'
              : 'border-slate-200 bg-white hover:border-slate-300 hover:shadow-md'
          }`}
        >
          <div
            className={`w-14 h-14 rounded-2xl flex items-center justify-center shrink-0 transition-transform group-hover:scale-105 ${
              studioMode === 'carousel'
                ? 'bg-blue-600 text-white shadow-md'
                : 'bg-blue-50 text-blue-700'
            }`}
          >
            <Layers className="w-7 h-7" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between gap-2">
              <span className="font-heading font-extrabold text-lg text-neutral-900">
                Carousel with Caption
              </span>
              {studioMode === 'carousel' && (
                <span className="px-2.5 py-0.5 rounded-full bg-blue-600 text-white text-[10px] font-bold uppercase tracking-wider">
                  Active
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500 mt-1 leading-relaxed">
              Design multi-slide visual carousels using the full Template Studio, refine captions
              with AI, compile 2x Retina PNGs, and dispatch to Threads &amp; X.
            </p>
          </div>
        </button>
      </div>

      {/* ========================================================================
          MODE 1: ONLY TEXT GENERATOR STUDIO
          ======================================================================== */}
      {studioMode === 'text' && (
        <div className="grid grid-cols-12 gap-6 items-start">
          {/* Left Column: Generator Controls, Large Textarea, Optional Image */}
          <div className="col-span-12 lg:col-span-7 space-y-4">
            <div className="card-surface p-5 space-y-4">
              {/* Top Action Bar (mirrors Template Studio bar) */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3.5">
                <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl">
                  {[
                    { id: 'both', label: 'Threads + X' },
                    { id: 'threads', label: 'Threads Only' },
                    { id: 'x', label: 'X Only' },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => handleChannelScopeChange(opt.id as ChannelScope)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                        channelScope === opt.id
                          ? 'bg-neutral-900 text-white shadow-sm'
                          : 'text-slate-600 hover:text-neutral-900'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-2">
                  {previousText !== null && (
                    <button
                      type="button"
                      onClick={() => {
                        setPostText(previousText);
                        setPreviousText(null);
                      }}
                      className="px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 flex items-center gap-1"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Undo</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => setIsAiModalOpen(true)}
                    disabled={isGeneratingAi}
                    className="text-xs font-bold px-3.5 py-2 rounded-xl transition-colors flex items-center gap-1.5 border text-purple-700 hover:text-purple-800 bg-purple-50 hover:bg-purple-100 border-purple-200 shadow-xs"
                  >
                    <Wand2 className="w-3.5 h-3.5" />
                    <span>Generate with AI</span>
                  </button>
                </div>
              </div>

              {/* Large Textarea replacing Template Card Fields */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <label className="font-bold uppercase tracking-wider text-slate-600">
                    Post Content
                  </label>
                  <div className="flex items-center gap-3 font-mono text-[11px]">
                    <span className={xLimitExceeded ? 'text-red-600 font-bold' : 'text-slate-500'}>
                      X: {charCount} / 280
                    </span>
                    <span
                      className={threadsLimitExceeded ? 'text-red-600 font-bold' : 'text-slate-500'}
                    >
                      Threads: {charCount} / 500
                    </span>
                  </div>
                </div>

                <textarea
                  rows={8}
                  value={postText}
                  onChange={(e) => setPostText(e.target.value)}
                  placeholder="Write your Threads or X post here — or click 'Generate with AI' to pick a configured model and condense your Brand Settings automatically..."
                  className="w-full p-4 bg-white border border-slate-300 rounded-xl text-sm font-medium text-neutral-900 focus:border-blue-600 focus:ring-2 focus:ring-blue-500/20 outline-none leading-relaxed resize-y shadow-sm"
                />

                {xLimitExceeded && (
                  <p className="text-[11px] text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-1.5 font-medium">
                    X enforces a 280-character limit — publishing to X will automatically trim beyond 280 chars unless you switch to &ldquo;Threads Only&rdquo;.
                  </p>
                )}
              </div>

              {/* Optional Ephemeral Image Attachment */}
              <div className="pt-2 border-t border-slate-100 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="text-xs font-bold text-neutral-900">
                      Attach Image (Optional)
                    </span>
                    <p className="text-[11px] text-slate-500">
                      Used only for publishing to Threads / X, then dropped immediately from Supabase Storage.
                    </p>
                  </div>

                  <label className="btn btn-secondary text-xs cursor-pointer flex items-center gap-1.5">
                    <ImagePlus className="w-3.5 h-3.5" />
                    <span>{attachedImage ? 'Change Image' : 'Add Image'}</span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="hidden"
                      onChange={handleImageUpload}
                    />
                  </label>
                </div>

                {attachedImage && (
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={attachedImage}
                        alt="Attached temporary image"
                        className="w-16 h-16 rounded-lg object-cover border border-slate-300 shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-neutral-900 truncate">
                          {attachedFileName || 'Attached Image'}
                        </div>
                        <div className="text-[10px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-full px-2 py-0.5 inline-block mt-1">
                          Will auto-drop from Supabase after posting
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setAttachedImage('');
                        setAttachedFileName('');
                      }}
                      className="p-2 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                      title="Remove image"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Right Column: Live Post Preview + Target Profiles + Direct Publish */}
          <div className="col-span-12 lg:col-span-5 space-y-4">
            <div className="card-surface p-5 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <span className="text-xs font-extrabold uppercase tracking-wider text-neutral-900">
                  Live Post Preview
                </span>
                <span className="text-[10px] font-mono text-slate-500">
                  {attachedImage ? 'Text + Image' : 'Text Only'}
                </span>
              </div>

              {/* Social Card Preview */}
              <div className="p-4 rounded-2xl border border-slate-200 bg-slate-50/70 space-y-3">
                <div className="flex items-center gap-2.5">
                  {brandIdentityBar.avatar ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={brandIdentityBar.avatar}
                      alt={brandIdentityBar.name}
                      className="w-9 h-9 rounded-full object-cover border border-slate-300"
                    />
                  ) : (
                    <div className="w-9 h-9 rounded-full bg-neutral-900 text-white flex items-center justify-center">
                      <UserCircle2 className="w-5 h-5" />
                    </div>
                  )}
                  <div>
                    <div className="text-xs font-extrabold text-neutral-900">
                      {brandIdentityBar.name}
                    </div>
                    <div className="text-[11px] font-mono text-slate-500">
                      {brandIdentityBar.handle}
                    </div>
                  </div>
                </div>

                <div className="text-xs text-neutral-900 whitespace-pre-wrap leading-relaxed min-h-[72px]">
                  {postText.trim() ? (
                    postText
                  ) : (
                    <span className="text-slate-400 italic">
                      Your generated or typed post will preview here...
                    </span>
                  )}
                </div>

                {attachedImage && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={attachedImage}
                    alt="Post media preview"
                    className="w-full max-h-64 object-cover rounded-xl border border-slate-200"
                  />
                )}
              </div>

              {/* Target Platforms & Publish Action */}
              <div className="space-y-3 pt-2 border-t border-slate-100">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    Publish Destination
                  </span>
                  <Link
                    href="/integrations"
                    className="text-[11px] font-semibold text-blue-600 hover:underline"
                  >
                    Manage API Keys
                  </Link>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  {[
                    {
                      key: 'threads' as const,
                      label: 'Threads',
                      connected: connectedStatus.threads,
                      icon: <AtSign className="w-4 h-4" />,
                    },
                    {
                      key: 'x' as const,
                      label: 'X (Twitter)',
                      connected: connectedStatus.x,
                      icon: <Twitter className="w-4 h-4" />,
                    },
                  ].map((item) => {
                    const isChecked = publishTargets.includes(item.key);
                    return (
                      <button
                        key={item.key}
                        type="button"
                        onClick={() => togglePublishTarget(item.key)}
                        className={`p-3 rounded-xl border text-left transition-all flex items-center justify-between gap-2 ${
                          isChecked
                            ? 'border-neutral-900 bg-neutral-900/5 ring-2 ring-neutral-900/10'
                            : 'border-slate-200 bg-white hover:bg-slate-50'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          {item.icon}
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-neutral-900">{item.label}</div>
                            <div
                              className={`text-[10px] font-semibold ${
                                item.connected ? 'text-emerald-600' : 'text-amber-600'
                              }`}
                            >
                              {item.connected ? 'Connected' : 'Not Connected'}
                            </div>
                          </div>
                        </div>

                        <div
                          className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 ${
                            isChecked
                              ? 'bg-neutral-900 border-neutral-900 text-white'
                              : 'border-slate-300 bg-white'
                          }`}
                        >
                          {isChecked && <Check className="w-3 h-3 stroke-[3]" />}
                        </div>
                      </button>
                    );
                  })}
                </div>

                {errorMessage && (
                  <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-medium text-red-800 flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
                    <span>{errorMessage}</span>
                  </div>
                )}

                {publishResults && (
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5 text-xs">
                    {publishResults.map((r, i) => (
                      <div key={i} className="flex items-center justify-between gap-2">
                        <span className="font-bold uppercase text-neutral-900">{r.platform}</span>
                        {r.success ? (
                          <span className="text-emerald-700 font-semibold">
                            Published (ID: {r.externalPostId})
                          </span>
                        ) : (
                          <span className="text-red-600 truncate max-w-[230px]" title={r.error}>
                            {r.error || 'Failed'}
                          </span>
                        )}
                      </div>
                    ))}
                    {mediaWasDropped && (
                      <div className="text-[11px] font-semibold text-emerald-700 pt-1 border-t border-slate-200">
                        ✓ Temporary uploaded image dropped cleanly from Supabase Storage.
                      </div>
                    )}
                  </div>
                )}

                <button
                  type="button"
                  disabled={isPublishing || (!postText.trim() && !attachedImage)}
                  onClick={handlePublishTextPost}
                  className="btn btn-primary w-full py-3 flex items-center justify-center gap-2 text-xs font-bold shadow-md disabled:opacity-50"
                >
                  {isPublishing ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Publishing &amp; Cleaning Temporary Media...</span>
                    </>
                  ) : (
                    <>
                      <Send className="w-4 h-4" />
                      <span>Publish Now to Selected Channels</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================
          MODE 2: CAROUSEL WITH CAPTION (Full Template Studio Experience)
          ======================================================================== */}
      {studioMode === 'carousel' && (
        <div className="pt-2">
          <CarouselStudio defaultPlatforms={['threads', 'x']} hideHero />
        </div>
      )}

      {/* Shared AI Model Picker + Prompt + Token-Saving Brand Brief Modal */}
      <RewriteSlideAiModal
        isOpen={isAiModalOpen}
        onClose={() => setIsAiModalOpen(false)}
        slideNumber={1}
        currentSlideHeadline={postText.slice(0, 120)}
        modalTitle="Generate Threads / X Post with AI"
        contextPreviewLabel="Current Draft:"
        hideModeSelector
        promptPlaceholder="Write what you want posted (e.g., 'Write a sharp contrarian post about why most SaaS teams waste 10 hours/week on manual reporting, tied to our product')..."
        globalAiKeys={globalAiKeys}
        configuredEnvProviders={configuredEnvProviders}
        personas={aiPersonas}
        isGenerating={isGeneratingAi}
        onExecuteRewrite={handleGenerateTextWithAi}
      />
    </div>
  );
}

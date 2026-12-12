'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  Send,
  X,
  Sparkles,
  RotateCcw,
  Calendar as CalendarIcon,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
  Instagram,
  AtSign,
  Linkedin,
  Twitter,
  Check,
  Loader2,
} from 'lucide-react';
import type { PublishPlatform } from '@/lib/server/socialPublisher';
import { useWorkspaceStore } from '@/stores/workspaceStore';

interface SocialProfileInfo {
  platform: PublishPlatform;
  label: string;
  accountName: string;
  accountId: string;
  isConnected: boolean;
}

interface PublishCarouselModalProps {
  isOpen: boolean;
  onClose: () => void;
  businessId: string;
  businessName: string;
  postTitle: string;
  initialCaption: string;
  compiledImages: string[];
  totalSlidesCount: number;
  defaultPlatforms?: PublishPlatform[];
  onCompileRequired: () => Promise<string[] | undefined | void>;
  onPublishedSuccess?: (postRecord: any) => void;
}

const PLATFORM_META: Array<{
  key: PublishPlatform;
  label: string;
  colorClass: string;
}> = [
  { key: 'instagram', label: 'Instagram', colorClass: 'text-pink-600 bg-pink-50 border-pink-200' },
  { key: 'threads', label: 'Threads', colorClass: 'text-neutral-900 bg-neutral-100 border-neutral-300' },
  { key: 'facebook', label: 'Facebook Page', colorClass: 'text-blue-600 bg-blue-50 border-blue-200' },
  { key: 'linkedin', label: 'LinkedIn', colorClass: 'text-sky-700 bg-sky-50 border-sky-200' },
  { key: 'x', label: 'X (Twitter)', colorClass: 'text-slate-900 bg-slate-100 border-slate-300' },
];

function renderPlatformIcon(platform: PublishPlatform) {
  switch (platform) {
    case 'instagram':
      return <Instagram className="w-4 h-4" />;
    case 'threads':
      return <AtSign className="w-4 h-4" />;
    case 'facebook':
      return <span className="font-heading font-black text-sm leading-none">f</span>;
    case 'linkedin':
      return <Linkedin className="w-4 h-4" />;
    case 'x':
      return <Twitter className="w-4 h-4" />;
  }
}

async function convertSlideToJpeg(dataUrl: string): Promise<string> {
  if (typeof window === 'undefined' || !dataUrl.startsWith('data:image/')) {
    return dataUrl;
  }
  if (dataUrl.startsWith('data:image/jpeg')) {
    return dataUrl;
  }
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = img.naturalWidth || 1080;
        canvas.height = img.naturalHeight || 1350;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(dataUrl);
          return;
        }
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0);
        resolve(canvas.toDataURL('image/jpeg', 0.94));
      } catch {
        resolve(dataUrl);
      }
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}

export function PublishCarouselModal({
  isOpen,
  onClose,
  businessId,
  businessName,
  postTitle,
  initialCaption,
  compiledImages,
  totalSlidesCount,
  defaultPlatforms,
  onCompileRequired,
  onPublishedSuccess,
}: PublishCarouselModalProps) {
  const [profiles, setProfiles] = useState<SocialProfileInfo[]>([]);
  const [loadingProfiles, setLoadingProfiles] = useState(false);
  const [selectedPlatforms, setSelectedPlatforms] = useState<PublishPlatform[]>(
    defaultPlatforms && defaultPlatforms.length > 0 ? defaultPlatforms : ['instagram']
  );

  const [caption, setCaption] = useState(initialCaption);
  const [previousCaption, setPreviousCaption] = useState<string | null>(null);
  const [captionAgentBadge, setCaptionAgentBadge] = useState<string | null>(null);
  const [isRefiningCaption, setIsRefiningCaption] = useState(false);

  const [scheduleDate, setScheduleDate] = useState(() => {
    const d = new Date(Date.now() + 60 * 60 * 1000);
    return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  });

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [progressPercent, setProgressPercent] = useState(0);
  const [progressLabel, setProgressLabel] = useState('');
  const [results, setResults] = useState<any[] | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setCaption(initialCaption);
    setPreviousCaption(null);
    setCaptionAgentBadge(null);
    setResults(null);
    setErrorMsg(null);
    setSuccessMsg(null);
    setProgressPercent(0);
    setProgressLabel('');

    let cancelled = false;
    setLoadingProfiles(true);
    fetch(`/api/workspace/settings?businessId=${encodeURIComponent(businessId)}`, {
      cache: 'no-store',
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (cancelled) return;
        const sc = data?.socialCreds || {};
        const loaded: SocialProfileInfo[] = PLATFORM_META.map((meta) => {
          const entry = sc[meta.key] || {};
          const hasToken = Boolean(entry.accessToken || entry.isConnected);
          return {
            platform: meta.key,
            label: meta.label,
            accountName: entry.accountName || '',
            accountId: entry.accountId || entry.orgUrn || '',
            isConnected: hasToken,
          };
        });
        setProfiles(loaded);

        const connectedDefaults = loaded
          .filter((p) => p.isConnected)
          .map((p) => p.platform);
        if (defaultPlatforms && defaultPlatforms.length > 0) {
          const matchingConnected = defaultPlatforms.filter((p) => connectedDefaults.includes(p));
          setSelectedPlatforms(matchingConnected.length > 0 ? matchingConnected : defaultPlatforms);
        } else if (connectedDefaults.length > 0) {
          setSelectedPlatforms(
            connectedDefaults.includes('instagram') ? ['instagram'] : [connectedDefaults[0]]
          );
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoadingProfiles(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, businessId, initialCaption]);

  if (!isOpen) return null;

  const togglePlatform = (platform: PublishPlatform) => {
    setSelectedPlatforms((prev) =>
      prev.includes(platform) ? prev.filter((p) => p !== platform) : [...prev, platform]
    );
  };

  const handleRefineCaption = async () => {
    if (!caption.trim()) return;
    setPreviousCaption(caption);
    setIsRefiningCaption(true);
    setCaptionAgentBadge(null);

    try {
      const orgId = useWorkspaceStore.getState().currentOrganization?.id || 'org-crosstech';
      const savedGlobal = localStorage.getItem(`synergy_global_ai_keys_${orgId}`);
      const globalKeys = savedGlobal ? JSON.parse(savedGlobal) : {};
      const res = await fetch('/api/ai/refine-caption', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          businessId,
          caption,
          style: 'smart',
          brandName: businessName,
          globalKeys,
        }),
      });
      const data = await res.json();
      if (data?.success && data.refinedCaption) {
        setCaption(data.refinedCaption);
        setCaptionAgentBadge(data.agent || 'Content Writer');
      }
    } catch {
      // Ignore transient AI failure
    } finally {
      setIsRefiningCaption(false);
    }
  };

  const handleSubmit = async (immediate: boolean) => {
    if (selectedPlatforms.length === 0) {
      setErrorMsg('Please select at least one social profile above.');
      return;
    }

    setIsSubmitting(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    setResults(null);

    try {
      setProgressPercent(15);
      setProgressLabel('Preparing & compiling carousel slides...');
      let slidesToPublish = compiledImages;
      if (!slidesToPublish || slidesToPublish.length === 0) {
        const compiled = await onCompileRequired();
        if (Array.isArray(compiled)) slidesToPublish = compiled;
      }
      if (!slidesToPublish || slidesToPublish.length === 0) {
        throw new Error('No compiled slide images found. Please compile slides first.');
      }

      const postId = `post-${Date.now()}`;

      if (!immediate) {
        const scheduledDateObj = new Date(scheduleDate);
        if (Number.isNaN(scheduledDateObj.getTime())) {
          throw new Error('Please choose a valid schedule date and time.');
        }

        setProgressPercent(65);
        setProgressLabel('Saving scheduled carousel to Supabase...');

        const jpegSlides = await Promise.all(slidesToPublish.map(convertSlideToJpeg));
        const res = await fetch('/api/instagram/schedule', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            id: postId,
            businessId,
            title: postTitle,
            slides: jpegSlides,
            caption,
            scheduledFor: scheduledDateObj.toISOString(),
            platforms: selectedPlatforms,
            status: 'scheduled',
            runner: 'official_api',
          }),
        });
        const data = await res.json();
        if (!res.ok || !data?.success) {
          throw new Error(data?.error || 'Failed to schedule post.');
        }

        setProgressPercent(100);
        setProgressLabel('Scheduled & stored in Supabase!');
        setSuccessMsg(
          `Scheduled for ${scheduledDateObj.toLocaleString()} (${selectedPlatforms.join(', ').toUpperCase()})`
        );
        onPublishedSuccess?.(data.post);
        setTimeout(() => onClose(), 1800);
        return;
      }

      setProgressPercent(35);
      setProgressLabel('Optimizing slides to JPEG for Instagram & Meta Graph API...');
      const jpegSlides = await Promise.all(slidesToPublish.map(convertSlideToJpeg));

      setProgressPercent(65);
      setProgressLabel(
        `Uploading media & posting directly to ${selectedPlatforms.join(', ').toUpperCase()}...`
      );

      const res = await fetch('/api/social/publish', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: postId,
          businessId,
          title: postTitle,
          slides: jpegSlides,
          caption,
          platforms: selectedPlatforms,
        }),
      });
      const data = await res.json();

      setResults(Array.isArray(data.results) ? data.results : null);
      setProgressPercent(100);

      if (!res.ok || !data?.success) {
        setProgressLabel('Direct API publishing failed — inspect details below');
        throw new Error(data?.error || 'Publishing failed across selected profiles.');
      }

      // Also mirror latest status in browser localStorage for instant Calendar/Dashboard update
      if (typeof window !== 'undefined') {
        try {
          const key = `synergy_scheduled_posts_${businessId}`;
          const existing = JSON.parse(localStorage.getItem(key) || '[]');
          const record = {
            id: postId,
            businessId,
            title: postTitle,
            caption,
            platforms: selectedPlatforms,
            scheduledFor: new Date().toISOString(),
            publishedAt: new Date().toISOString(),
            status: 'published',
            slideCount: jpegSlides.length,
            previewUrl: data.publicSlideUrls?.[0] || jpegSlides[0] || null,
            slides: data.publicSlideUrls || jpegSlides,
            publishRecords: data.results || [],
            createdAt: new Date().toISOString(),
          };
          localStorage.setItem(
            key,
            JSON.stringify([record, ...(Array.isArray(existing) ? existing.filter((p: any) => p.id !== postId) : [])])
          );
          onPublishedSuccess?.(record);
        } catch {}
      }

      setProgressLabel('Published directly & recorded in Supabase!');
      setSuccessMsg('Carousel published directly and saved to your Post History & Calendar!');
    } catch (err: any) {
      setErrorMsg(err?.message || 'Publishing failed.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-sm animate-fade-in">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-300 max-w-xl w-full p-6 space-y-5 animate-scale-up max-h-[92vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-blue-50 border border-blue-200 flex items-center justify-center text-blue-600">
              <Send className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-heading font-bold text-base text-neutral-900">
                Select Social Profiles &amp; Publish Carousel
              </h3>
              <p className="text-xs text-slate-500">
                Post directly via official APIs and save full history to Supabase
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Profile Selector */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label className="settings-label mb-0">Choose Social Profiles to Post To</label>
            <Link
              href="/integrations"
              className="text-[11px] font-semibold text-blue-600 hover:text-blue-700"
            >
              Manage API Keys →
            </Link>
          </div>

          {loadingProfiles ? (
            <div className="p-3 rounded-xl border border-slate-200 bg-slate-50 text-xs text-slate-500 flex items-center gap-2">
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              <span>Loading linked profiles from Supabase...</span>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {profiles.map((prof) => {
                const isSelected = selectedPlatforms.includes(prof.platform);
                const meta = PLATFORM_META.find((m) => m.key === prof.platform)!;
                return (
                  <button
                    key={prof.platform}
                    type="button"
                    onClick={() => togglePlatform(prof.platform)}
                    className={`p-2.5 rounded-xl border text-left transition-all flex items-center justify-between gap-2 ${
                      isSelected
                        ? 'border-neutral-900 bg-neutral-900/5 ring-1 ring-neutral-900'
                        : 'border-slate-200 bg-white hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className={`w-8 h-8 rounded-lg border flex items-center justify-center shrink-0 ${meta.colorClass}`}
                      >
                        {renderPlatformIcon(prof.platform)}
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-neutral-900 truncate">
                          {prof.label}
                        </div>
                        <div className="text-[10px] truncate">
                          {prof.isConnected ? (
                            <span className="text-emerald-700 font-semibold">
                              ● Linked{prof.accountName ? ` (${prof.accountName})` : ''}
                            </span>
                          ) : (
                            <span className="text-amber-600 font-medium">
                              ○ Token not set
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                    <div
                      className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 ${
                        isSelected
                          ? 'bg-neutral-900 border-neutral-900 text-white'
                          : 'border-slate-300 bg-white'
                      }`}
                    >
                      {isSelected && <Check className="w-3 h-3" />}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Caption + Fix with AI */}
        <div className="space-y-1.5 text-xs">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <label className="settings-label mb-0">Post Caption / Accompanying Copy</label>
              {previousCaption && (
                <button
                  type="button"
                  onClick={() => {
                    setCaption(previousCaption);
                    setPreviousCaption(null);
                    setCaptionAgentBadge(null);
                  }}
                  className="text-[10px] font-semibold text-slate-500 hover:text-slate-800 flex items-center gap-1 px-1.5 py-0.5 rounded bg-slate-100 hover:bg-slate-200"
                >
                  <RotateCcw className="w-2.5 h-2.5" />
                  <span>Undo</span>
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={handleRefineCaption}
              disabled={isRefiningCaption}
              className="px-2.5 py-1 rounded-lg bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white text-[11px] font-bold flex items-center gap-1.5 shadow-xs disabled:opacity-50"
            >
              <Sparkles
                className={`w-3 h-3 text-amber-300 ${isRefiningCaption ? 'animate-spin' : ''}`}
              />
              <span>{isRefiningCaption ? 'Refining...' : '✨ Fix with AI'}</span>
            </button>
          </div>

          {captionAgentBadge && (
            <div className="px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-[11px] text-emerald-900 flex items-center gap-1.5">
              <Sparkles className="w-3 h-3 text-emerald-600" />
              <span>
                Refined by <strong>{captionAgentBadge}</strong>
              </span>
            </div>
          )}

          <textarea
            rows={4}
            value={caption}
            onChange={(e) => setCaption(e.target.value)}
            disabled={isRefiningCaption}
            className="settings-input !bg-white leading-relaxed"
            placeholder="Write the caption for your carousel..."
          />
        </div>

        {/* Schedule Date + Slides badge */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div>
            <label className="settings-label">Schedule Date &amp; Time (Optional)</label>
            <input
              type="datetime-local"
              value={scheduleDate}
              onChange={(e) => setScheduleDate(e.target.value)}
              className="settings-input !bg-white font-mono text-xs"
            />
          </div>
          <div className="flex flex-col justify-end">
            <div className="h-[38px] px-3 bg-slate-50 border border-slate-200 rounded-lg flex items-center justify-between text-slate-600">
              <span>Slides Attached:</span>
              <span className="font-mono font-bold text-neutral-900">
                {compiledImages.length || totalSlidesCount} Ready
              </span>
            </div>
          </div>
        </div>

        {/* Progress Bar */}
        {progressPercent > 0 && (
          <div
            className={`p-3 rounded-xl border text-xs space-y-2 ${
              errorMsg
                ? 'bg-red-50 border-red-200 text-red-800'
                : progressPercent === 100 && successMsg
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : 'bg-blue-50 border-blue-200 text-blue-800'
            }`}
          >
            <div className="flex items-center justify-between font-semibold">
              <span>{progressLabel}</span>
              <span className="font-mono">{progressPercent}%</span>
            </div>
            <div className="w-full h-2 bg-white/80 rounded-full overflow-hidden">
              <div
                className={`h-full transition-all duration-300 ${
                  errorMsg
                    ? 'bg-red-500'
                    : progressPercent === 100 && successMsg
                      ? 'bg-emerald-500'
                      : 'bg-blue-600'
                }`}
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          </div>
        )}

        {/* Per-Platform Results Record */}
        {results && results.length > 0 && (
          <div className="space-y-1.5">
            {results.map((r, idx) => (
              <div
                key={idx}
                className={`p-2.5 rounded-lg border text-xs flex items-center justify-between gap-2 ${
                  r.success
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                    : 'bg-rose-50 border-rose-200 text-rose-900'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  {r.success ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  ) : (
                    <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                  )}
                  <span className="font-bold uppercase">{r.platform}:</span>
                  <span className="truncate">
                    {r.success
                      ? `Posted (ID: ${r.externalPostId})`
                      : r.error || 'Failed'}
                  </span>
                </div>
                {r.permalink && (
                  <a
                    href={r.permalink}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 font-semibold underline shrink-0"
                  >
                    <span>View</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>
            ))}
          </div>
        )}

        {errorMsg && (
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium">
            {errorMsg}
          </div>
        )}

        {successMsg && (
          <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-bold">
            {successMsg}
          </div>
        )}

        {/* Footer Actions */}
        <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-200">
          <button type="button" onClick={onClose} className="btn btn-secondary text-xs">
            Close
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={isSubmitting || selectedPlatforms.length === 0}
              onClick={() => handleSubmit(false)}
              className="btn btn-secondary text-xs flex items-center gap-1.5 disabled:opacity-50"
            >
              <CalendarIcon className="w-3.5 h-3.5" />
              <span>Schedule</span>
            </button>

            <button
              type="button"
              disabled={isSubmitting || selectedPlatforms.length === 0}
              onClick={() => handleSubmit(true)}
              className="btn btn-primary text-xs flex items-center gap-1.5 disabled:opacity-50"
            >
              {isSubmitting ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Send className="w-3.5 h-3.5" />
              )}
              <span>{isSubmitting ? 'Posting...' : 'Post Now'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

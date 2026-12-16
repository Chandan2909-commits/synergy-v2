'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  BarChart3,
  TrendingUp,
  Users,
  Eye,
  Heart,
  MessageSquare,
  Share2,
  Calendar,
  Sparkles,
  RefreshCw,
  Instagram,
  AtSign,
  Facebook,
  Twitter,
  ExternalLink,
} from 'lucide-react';
import { SignatureHeroCard } from '@/components/hero/SignatureHeroCard';
import {
  DualBezierTrendChart,
  SentimentDonutRing,
  SpeedometerDialGauge,
} from '@/components/charts/PureSvgCharts';
import { useWorkspaceStore } from '@/stores/workspaceStore';

export default function AnalyticsPage() {
  const { getCurrentBusiness } = useWorkspaceStore();
  const business = getCurrentBusiness();

  const [selectedPlatform, setSelectedPlatform] = useState<'instagram' | 'threads' | 'facebook' | 'x'>('instagram');
  const [connectedPlatforms, setConnectedPlatforms] = useState<Array<{ id: 'instagram' | 'threads' | 'facebook' | 'x'; label: string; connected: boolean }>>([
    { id: 'instagram', label: 'Instagram', connected: false },
    { id: 'threads', label: 'Threads', connected: false },
    { id: 'facebook', label: 'Facebook', connected: false },
    { id: 'x', label: 'X (Twitter)', connected: false },
  ]);
  const [summary, setSummary] = useState({ views: 0, likes: 0, comments: 0, shares: 0, followers: 0, postsCount: 0 });
  const [profile, setProfile] = useState<{ name: string; username?: string; followers?: number } | null>(null);
  const [livePosts, setLivePosts] = useState<Array<{ id: string; caption: string; timestamp: string; permalink?: string; views: number; likes: number; comments: number; shares: number }>>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);

  const loadSocialAnalytics = async (platformOverride?: 'instagram' | 'threads' | 'facebook' | 'x') => {
    const plat = platformOverride || selectedPlatform;
    setIsLoading(true);
    setApiError(null);
    try {
      const bizParam = business?.id ? `businessId=${encodeURIComponent(business.id)}&` : '';
      const res = await fetch(`/api/analytics/social?${bizParam}platform=${plat}`);
      const data = await res.json();
      if (data.connectedPlatforms) setConnectedPlatforms(data.connectedPlatforms);
      if (data.activePlatform && !platformOverride) setSelectedPlatform(data.activePlatform);
      if (data.summary) setSummary(data.summary);
      setProfile(data.profile || null);
      setLivePosts(Array.isArray(data.posts) ? data.posts : []);
      if (data.error) setApiError(data.error);
    } catch (err: any) {
      setApiError(err?.message || 'Failed to fetch social analytics.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadSocialAnalytics();
  }, [business?.id]);

  const metrics = [
    {
      label: selectedPlatform === 'instagram' ? 'Reel Views' : 'Total Views',
      value: summary.views.toLocaleString(),
      change: `${summary.postsCount} posts`,
      icon: Eye,
    },
    { label: 'Followers', value: summary.followers.toLocaleString(), change: profile?.username || 'Account', icon: Users },
    { label: 'Total Likes', value: summary.likes.toLocaleString(), change: 'Live', icon: Heart },
    { label: 'Comments & Replies', value: summary.comments.toLocaleString(), change: `${summary.shares} shares`, icon: MessageSquare },
  ];

  const topPosts = livePosts.map((p) => ({
    id: p.id,
    title: p.caption,
    platform: selectedPlatform.toUpperCase(),
    impressions: p.views.toLocaleString(),
    engagement: `${p.likes} likes · ${p.comments} comments`,
    shares: p.shares.toLocaleString(),
    permalink: p.permalink,
  }));

  return (
    <div className="animate-page-enter space-y-5">
      <SignatureHeroCard
        tagBadge={`${business?.name || 'CrossTech'} • Performance Intelligence`}
        title="Cross-Platform Analytics & Audience Telemetry"
        description="Unified metrics across connected social platforms. Select a connected social channel below to inspect live views, likes, comments, and shares."
      />

      {/* Connected Social Channels Selector */}
      <div className="bg-white border border-border rounded-xl p-4 shadow-sm flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {connectedPlatforms.map((plat) => {
            const isSelected = selectedPlatform === plat.id;
            const IconComp =
              plat.id === 'instagram'
                ? Instagram
                : plat.id === 'threads'
                  ? AtSign
                  : plat.id === 'facebook'
                    ? Facebook
                    : Twitter;
            return (
              <button
                key={plat.id}
                type="button"
                onClick={() => {
                  setSelectedPlatform(plat.id);
                  loadSocialAnalytics(plat.id);
                }}
                className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold border transition-all ${
                  isSelected
                    ? 'bg-neutral-900 text-white border-neutral-900 shadow-sm'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                <IconComp className="w-4 h-4" />
                <span>{plat.label}</span>
                <span
                  className={`w-2 h-2 rounded-full ${
                    plat.connected ? 'bg-emerald-500' : 'bg-slate-300'
                  }`}
                  title={plat.connected ? 'Connected' : 'Not Connected'}
                />
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => loadSocialAnalytics(selectedPlatform)}
          disabled={isLoading}
          className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
          <span>{isLoading ? 'Fetching...' : 'Refresh Metrics'}</span>
        </button>
      </div>

      {apiError && (
        <div className="p-3.5 rounded-xl border border-amber-200 bg-amber-50 text-xs font-medium text-amber-800">
          {apiError}
        </div>
      )}

      {/* 4 Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {metrics.map((m) => {
          const Icon = m.icon;
          return (
            <div key={m.label} className="card p-5">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold text-slate-500">{m.label}</span>
                <Icon className="w-4 h-4 text-blue-600" />
              </div>
              <div className="font-heading font-extrabold text-2xl text-neutral-900 tracking-tight">
                {m.value}
              </div>
              <span className="text-[11px] font-medium text-slate-400 mt-1 inline-block">
                No telemetry data yet
              </span>
            </div>
          );
        })}
      </div>

      {/* Chart + Donut Split */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="card p-5 lg:col-span-2 space-y-3">
          <div className="flex items-center justify-between border-b border-border pb-3">
            <div>
              <h3 className="font-heading font-bold text-base text-neutral-900">
                Weekly Engagement Trajectory
              </h3>
              <p className="text-xs text-muted">
                Mathematical Cubic Bézier multi-curve comparison
              </p>
            </div>
            <span className="text-[11px] font-medium text-slate-600 bg-slate-50 px-2 py-0.5 rounded border border-slate-200">
              {livePosts.length > 0 ? `${selectedPlatform.toUpperCase()} Live` : 'Baseline Ready'}
            </span>
          </div>
          <div className="flex items-center gap-4 text-[11px] font-semibold text-slate-600">
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-blue-700 inline-block" />
              Views / Impressions
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 inline-block" />
              Interactions (Likes + Comments + Shares)
            </span>
          </div>
          <DualBezierTrendChart
            series1={
              livePosts.length > 0
                ? livePosts.slice(0, 7).reverse().map((p) => p.views || p.likes * 10)
                : [0, 0, 0, 0, 0, 0, 0]
            }
            series2={
              livePosts.length > 0
                ? livePosts.slice(0, 7).reverse().map((p) => p.likes + p.comments + p.shares)
                : [0, 0, 0, 0, 0, 0, 0]
            }
            labels={
              livePosts.length > 0
                ? livePosts
                    .slice(0, 7)
                    .reverse()
                    .map((p, i) =>
                      p.timestamp
                        ? new Date(p.timestamp).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
                        : `Post ${i + 1}`
                    )
                : ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
            }
          />
        </div>

        <div className="card p-5 space-y-3 flex flex-col justify-between">
          <div className="border-b border-border pb-3">
            <h3 className="font-heading font-bold text-base text-neutral-900">
              Engagement Breakdown
            </h3>
            <p className="text-xs text-muted">Distribution of audience interactions</p>
          </div>
          <div className="my-auto py-3 flex justify-center">
            <SentimentDonutRing
              data={[
                { label: 'Likes', value: summary.likes, color: '#e1306c' },
                { label: 'Comments', value: summary.comments, color: '#0a66c2' },
                { label: 'Shares', value: summary.shares, color: '#111827' },
              ]}
            />
          </div>
          <div className="pt-2 border-t border-border text-center text-xs text-slate-500">
            {summary.likes + summary.comments + summary.shares > 0
              ? `${(summary.likes + summary.comments + summary.shares).toLocaleString()} total interactions on ${selectedPlatform}`
              : 'Awaiting first social post interaction'}
          </div>
        </div>
      </div>

      {/* Top Performing Content Table */}
      <div className="card p-5 space-y-3">
        <div className="border-b border-border pb-3">
          <h3 className="font-heading font-bold text-base text-neutral-900">
            Top Performing Content
          </h3>
          <p className="text-xs text-muted">Ranked by organic reach and engagement rate</p>
        </div>

        {topPosts.length === 0 ? (
          <div className="py-12 text-center text-slate-500 space-y-2">
            <BarChart3 className="w-8 h-8 text-slate-300 mx-auto" />
            <p className="text-xs font-semibold text-slate-700">No content analytics available yet</p>
            <p className="text-[11px] text-slate-400 max-w-sm mx-auto">
              Publish posts through your connected platforms to begin tracking reach, impressions, and engagement metrics.
            </p>
            <Link
              href="/content-studio"
              className="inline-flex items-center gap-1.5 mt-2 px-3 py-1.5 rounded-lg bg-neutral-900 text-white text-xs font-semibold hover:bg-neutral-800 transition-colors"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Create First Post</span>
            </Link>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-border text-slate-400 font-bold uppercase text-[10px]">
                  <th className="py-2.5">Post Content / Headline</th>
                  <th className="py-2.5">Platform</th>
                  <th className="py-2.5">Impressions</th>
                  <th className="py-2.5">Engagement</th>
                  <th className="py-2.5">Shares</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {topPosts.map((post, idx) => (
                  <tr key={idx} className="hover:bg-slate-50">
                    <td className="py-3 font-semibold text-neutral-900">{post.title}</td>
                    <td className="py-3">
                      <span className="bg-slate-100 text-slate-700 px-2 py-0.5 rounded font-bold text-[10.5px]">
                        {post.platform}
                      </span>
                    </td>
                    <td className="py-3 font-mono font-medium">{post.impressions}</td>
                    <td className="py-3 font-mono font-bold text-emerald-600">{post.engagement}</td>
                    <td className="py-3 font-mono">{post.shares}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

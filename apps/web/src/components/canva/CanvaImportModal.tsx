'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { X, RefreshCw, Download, Palette, ExternalLink, Loader2, Sparkles } from 'lucide-react';

interface CanvaDesignItem {
  id: string;
  title: string;
  thumbnailUrl: string | null;
  editUrl: string | null;
  updatedAt?: string;
}

interface CanvaImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  businessId: string;
  onImported: (result: { title: string; slides: string[] }) => void;
}

export function CanvaImportModal({
  isOpen,
  onClose,
  businessId,
  onImported,
}: CanvaImportModalProps) {
  const [designs, setDesigns] = useState<CanvaDesignItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [exportingId, setExportingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadDesigns = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/canva/designs?businessId=${encodeURIComponent(businessId)}`,
        { cache: 'no-store' }
      );
      const data = await res.json();
      if (!res.ok || !data?.success) {
        throw new Error(data?.error || 'Could not load Canva designs.');
      }
      setDesigns(data.designs || []);
    } catch (err: any) {
      setError(err?.message || 'Failed to connect to Canva.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      loadDesigns();
    }
  }, [isOpen, businessId]);

  if (!isOpen) return null;

  const handleImportDesign = async (design: CanvaDesignItem) => {
    setExportingId(design.id);
    setError(null);
    try {
      const res = await fetch('/api/canva/designs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          businessId,
          designId: design.id,
          title: design.title,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.success || !Array.isArray(data.slides)) {
        throw new Error(data?.error || 'Canva export failed.');
      }
      onImported({ title: data.title || design.title, slides: data.slides });
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Failed to export Canva design.');
    } finally {
      setExportingId(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-sm animate-fade-in">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-300 max-w-2xl w-full p-6 space-y-5 animate-scale-up max-h-[88vh] overflow-y-auto">
        <div className="flex items-center justify-between border-b border-slate-200 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-cyan-500 to-purple-600 flex items-center justify-center text-white">
              <Palette className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-heading font-bold text-base text-neutral-900">
                Import Carousel from Canva
              </h3>
              <p className="text-xs text-slate-500">
                Export any multi-slide Canva design cleanly and post or schedule directly via Synergy
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={loadDesigns}
              disabled={loading}
              className="p-1.5 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-100"
              title="Refresh Canva designs"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-center justify-between gap-3">
            <span>{error}</span>
            <Link
              href="/integrations"
              className="font-bold underline shrink-0"
              onClick={onClose}
            >
              Configure Canva API →
            </Link>
          </div>
        )}

        {loading ? (
          <div className="py-12 text-center text-xs text-slate-500 flex flex-col items-center gap-2">
            <Loader2 className="w-6 h-6 animate-spin text-cyan-600" />
            <span>Loading your Canva workspace designs...</span>
          </div>
        ) : designs.length === 0 ? (
          <div className="py-12 text-center text-xs text-slate-500 space-y-2">
            <Sparkles className="w-6 h-6 text-slate-300 mx-auto" />
            <p className="font-semibold text-slate-700">No Canva designs loaded yet</p>
            <p>
              Connect your Canva OAuth Access Token in{' '}
              <Link href="/integrations" className="text-blue-600 underline" onClick={onClose}>
                Social Integrations
              </Link>{' '}
              to browse and export your designs directly here.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {designs.map((design) => (
              <div
                key={design.id}
                className="p-3 rounded-xl border border-slate-200 bg-white flex items-center gap-3 hover:border-slate-300 transition-colors"
              >
                {design.thumbnailUrl ? (
                  <img
                    src={design.thumbnailUrl}
                    alt={design.title}
                    className="w-16 h-20 rounded-lg object-cover border border-slate-200 shrink-0"
                  />
                ) : (
                  <div className="w-16 h-20 rounded-lg bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-400 shrink-0">
                    <Palette className="w-5 h-5" />
                  </div>
                )}

                <div className="flex-1 min-w-0 space-y-2">
                  <div className="font-bold text-xs text-neutral-900 truncate">
                    {design.title}
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={exportingId !== null}
                      onClick={() => handleImportDesign(design)}
                      className="px-2.5 py-1 rounded-lg bg-neutral-900 hover:bg-neutral-800 text-white text-[11px] font-bold inline-flex items-center gap-1 disabled:opacity-50"
                    >
                      {exportingId === design.id ? (
                        <Loader2 className="w-3 h-3 animate-spin" />
                      ) : (
                        <Download className="w-3 h-3" />
                      )}
                      <span>{exportingId === design.id ? 'Exporting...' : 'Export & Post'}</span>
                    </button>

                    {design.editUrl && (
                      <a
                        href={design.editUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="p-1 text-slate-400 hover:text-slate-700"
                        title="Open in Canva"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

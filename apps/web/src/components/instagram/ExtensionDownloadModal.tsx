'use client';

import React, { useState } from 'react';
import {
  X,
  Download,
  Puzzle,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  Copy,
  Check,
  Chrome,
  FolderArchive,
  ShieldCheck,
  ArrowRight,
  ExternalLink,
} from 'lucide-react';
import {
  ExtensionHealthResult,
  REQUIRED_EXTENSION_VERSION,
  checkExtensionHealth,
} from '@/lib/extensionBridge';

interface ExtensionDownloadModalProps {
  isOpen: boolean;
  onClose: () => void;
  health: ExtensionHealthResult | null;
  onVerifiedReady?: (health: ExtensionHealthResult) => void;
}

export const ExtensionDownloadModal: React.FC<ExtensionDownloadModalProps> = ({
  isOpen,
  onClose,
  health,
  onVerifiedReady,
}) => {
  const [isChecking, setIsChecking] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [liveHealth, setLiveHealth] = useState<ExtensionHealthResult | null>(null);
  const [verifyFeedback, setVerifyFeedback] = useState<string | null>(null);

  if (!isOpen) return null;

  const activeHealth = liveHealth || health;
  const isOutdated = activeHealth?.reason === 'outdated';
  const isContextInvalidated = activeHealth?.reason === 'context_invalidated';
  const isReady = activeHealth?.reason === 'ready';

  const handleCopyExtensionsUrl = () => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText('chrome://extensions');
      setCopiedUrl(true);
      setTimeout(() => setCopiedUrl(false), 2000);
    }
  };

  const handleRecheck = async () => {
    setIsChecking(true);
    setVerifyFeedback(null);
    const res = await checkExtensionHealth(1600);
    setLiveHealth(res);
    setIsChecking(false);

    if (res.upToDate && res.installed) {
      setVerifyFeedback(
        `✅ Verified! Synergy Social Assistant v${res.version} is active and ready.`
      );
      if (onVerifiedReady) {
        setTimeout(() => {
          onVerifiedReady(res);
        }, 700);
      }
    } else if (res.reason === 'outdated') {
      setVerifyFeedback(
        `⚠️ Found v${res.version}, but v${REQUIRED_EXTENSION_VERSION}+ is required. Click Download, overwrite/reload the unpacked folder, then refresh this page (F5).`
      );
    } else if (res.reason === 'context_invalidated') {
      setVerifyFeedback(
        '🔄 Extension was updated/reloaded. Please press F5 (Refresh) on this browser tab so it reconnects.'
      );
    } else {
      setVerifyFeedback(
        'Extension not detected yet. Download & load the unpacked folder in chrome://extensions, then refresh this tab.'
      );
    }
  };

  const handleOpenInstagramLogin = () => {
    window.postMessage(
      {
        source: 'SYNERGY_WEB_STUDIO',
        type: 'OPEN_LOGIN_WINDOW',
      },
      '*'
    );
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/65 backdrop-blur-sm animate-fade-in">
      <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 max-w-xl w-full overflow-hidden animate-scale-up">
        {/* Top Hero Banner */}
        <div className="relative bg-gradient-to-br from-slate-950 via-neutral-900 to-indigo-950 p-6 text-white">
          <button
            type="button"
            onClick={onClose}
            className="absolute top-4 right-4 p-2 rounded-xl text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
            title="Close"
          >
            <X className="w-5 h-5" />
          </button>

          <div className="flex items-start gap-4 pr-8">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-purple-500 via-rose-500 to-amber-500 flex items-center justify-center shadow-lg shrink-0">
              <Puzzle className="w-6 h-6 text-white" />
            </div>
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-white/15 border border-white/20 text-amber-200">
                  {isReady
                    ? `Extension Active • v${activeHealth?.version}`
                    : isOutdated
                    ? `Update Required • Found v${activeHealth?.version}`
                    : isContextInvalidated
                    ? 'Tab Refresh Needed'
                    : 'Extension Required'}
                </span>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-emerald-500/20 border border-emerald-400/30 text-emerald-300">
                  Latest v{REQUIRED_EXTENSION_VERSION}
                </span>
              </div>

              <h2 className="font-heading font-extrabold text-lg tracking-tight text-white">
                {isReady
                  ? 'Synergy Social Assistant Connected!'
                  : isOutdated
                  ? 'Update Synergy Social Assistant Extension'
                  : isContextInvalidated
                  ? 'Refresh Browser Tab to Reconnect'
                  : 'Install Synergy Social Assistant Extension'}
              </h2>

              <p className="text-xs text-slate-300 leading-relaxed">
                {isOutdated
                  ? `Your browser is running v${activeHealth?.version}. Update to v${REQUIRED_EXTENSION_VERSION} so Publish Immediately & scheduled posts run reliably with zero timeouts.`
                  : isContextInvalidated
                  ? 'The extension was recently updated or reloaded. Refresh this browser tab once to restore the secure messaging channel.'
                  : 'Automated Instagram carousel posting runs natively inside your own residential browser session via our lightweight Chrome Extension.'}
              </p>
            </div>
          </div>
        </div>

        {/* Modal Body */}
        <div className="p-6 space-y-5">
          {/* Primary Download Box */}
          <div className="p-4 rounded-2xl bg-gradient-to-r from-purple-50 via-indigo-50 to-blue-50 border border-indigo-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-white border border-indigo-200 flex items-center justify-center text-indigo-600 shadow-xs shrink-0">
                <FolderArchive className="w-5 h-5" />
              </div>
              <div>
                <div className="text-xs font-extrabold text-neutral-900">
                  Synergy Social Assistant v{REQUIRED_EXTENSION_VERSION}
                </div>
                <p className="text-[11px] text-slate-600 mt-0.5">
                  Includes popup window isolation, 4:5 uncropped carousel uploader, &amp; background alarm scheduler.
                </p>
              </div>
            </div>

            <a
              href="/api/extension/download"
              download="synergy-social-assistant.zip"
              className="btn btn-primary text-xs px-4 py-2.5 bg-gradient-to-r from-purple-600 via-indigo-600 to-blue-600 hover:from-purple-500 hover:to-blue-500 text-white font-bold shadow-md flex items-center justify-center gap-2 shrink-0"
            >
              <Download className="w-4 h-4" />
              <span>Download Extension (.zip)</span>
            </a>
          </div>

          {/* 3-Step Visual Setup Guide */}
          <div className="space-y-2.5">
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
              <Chrome className="w-3.5 h-3.5 text-blue-600" />
              <span>Quick 3-Step Chrome Setup (30 Seconds)</span>
            </div>

            <div className="grid grid-cols-1 gap-2.5">
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-start gap-3">
                <span className="w-5 h-5 rounded-full bg-neutral-900 text-white text-[11px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                  1
                </span>
                <div className="text-xs text-slate-700 leading-relaxed">
                  <strong className="text-neutral-900">Extract the ZIP folder:</strong> Right-click{' '}
                  <code className="px-1.5 py-0.5 bg-white border border-slate-200 rounded font-mono text-[11px]">
                    synergy-social-assistant.zip
                  </code>{' '}
                  and extract it anywhere on your computer.
                </div>
              </div>

              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <span className="w-5 h-5 rounded-full bg-neutral-900 text-white text-[11px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                    2
                  </span>
                  <div className="text-xs text-slate-700 leading-relaxed">
                    <strong className="text-neutral-900">Open Extensions &amp; enable Developer Mode:</strong> Paste{' '}
                    <code className="px-1.5 py-0.5 bg-white border border-slate-200 rounded font-mono text-[11px] text-blue-700">
                      chrome://extensions
                    </code>{' '}
                    into a new Chrome tab and turn on <strong>Developer mode</strong> (top-right).
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleCopyExtensionsUrl}
                  className="px-2.5 py-1 rounded-lg bg-white hover:bg-slate-100 border border-slate-300 text-[11px] font-bold text-slate-700 flex items-center gap-1 shrink-0"
                >
                  {copiedUrl ? (
                    <>
                      <Check className="w-3 h-3 text-emerald-600" />
                      <span className="text-emerald-700">Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3 h-3" />
                      <span>Copy URL</span>
                    </>
                  )}
                </button>
              </div>

              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-start gap-3">
                <span className="w-5 h-5 rounded-full bg-neutral-900 text-white text-[11px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                  3
                </span>
                <div className="text-xs text-slate-700 leading-relaxed">
                  <strong className="text-neutral-900">Load Unpacked &amp; Refresh:</strong> Click{' '}
                  <strong>Load unpacked</strong> (or <strong>🔄 Reload</strong> if updating), choose the extracted folder, then refresh this page (<strong>F5</strong>).
                </div>
              </div>
            </div>
          </div>

          {/* Live Feedback Banner */}
          {verifyFeedback && (
            <div
              className={`p-3 rounded-xl border text-xs font-semibold flex items-start gap-2 ${
                isReady
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : 'bg-amber-50 border-amber-200 text-amber-900'
              }`}
            >
              {isReady ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              ) : (
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              )}
              <span>{verifyFeedback}</span>
            </div>
          )}

          {/* Instagram Session Indicator (if connected) */}
          {isReady && activeHealth && !activeHealth.hasInstagramSession && (
            <div className="p-3 rounded-xl bg-blue-50 border border-blue-200 flex items-center justify-between gap-3">
              <div className="text-xs text-blue-900">
                <strong>Not logged into Instagram yet?</strong> Open the dedicated login popup once so your residential session is ready.
              </div>
              <button
                type="button"
                onClick={handleOpenInstagramLogin}
                className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center gap-1 shrink-0"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Login to IG</span>
              </button>
            </div>
          )}

          {/* Footer Actions */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-200">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="btn btn-secondary text-xs flex items-center gap-1.5"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Refresh Page</span>
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="btn btn-secondary text-xs"
              >
                Close
              </button>
              <button
                type="button"
                onClick={handleRecheck}
                disabled={isChecking}
                className="btn btn-primary text-xs px-4 py-2 flex items-center gap-1.5 bg-neutral-900 hover:bg-neutral-800 text-white font-bold shadow-sm"
              >
                <ShieldCheck className={`w-3.5 h-3.5 ${isChecking ? 'animate-spin' : ''}`} />
                <span>
                  {isChecking
                    ? 'Checking...'
                    : isReady
                    ? 'Continue & Publish'
                    : 'Verify Connection'}
                </span>
                {isReady && <ArrowRight className="w-3.5 h-3.5" />}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export const REQUIRED_EXTENSION_VERSION = '1.1.6';

export type ExtensionStatusReason =
  | 'ready'
  | 'not_installed'
  | 'outdated'
  | 'context_invalidated';

export interface ExtensionHealthResult {
  installed: boolean;
  upToDate: boolean;
  version: string | null;
  hasInstagramSession: boolean;
  isPostingRunning?: boolean;
  reason: ExtensionStatusReason;
  error?: string;
}

export function compareSemver(current: string, minimum: string): number {
  const a = String(current || '0.0.0')
    .replace(/^v/i, '')
    .split('.')
    .map((n) => parseInt(n, 10) || 0);
  const b = String(minimum || '0.0.0')
    .replace(/^v/i, '')
    .split('.')
    .map((n) => parseInt(n, 10) || 0);

  for (let i = 0; i < Math.max(a.length, b.length, 3); i++) {
    const x = a[i] || 0;
    const y = b[i] || 0;
    if (x > y) return 1;
    if (x < y) return -1;
  }
  return 0;
}

/**
 * Performs a real live handshake with the Synergy Social Assistant Extension
 * service worker rather than trusting a stale DOM attribute alone.
 */
export function checkExtensionHealth(
  timeoutMs: number = 1400
): Promise<ExtensionHealthResult> {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return Promise.resolve({
      installed: false,
      upToDate: false,
      version: null,
      hasInstagramSession: false,
      reason: 'not_installed',
    });
  }

  const domVersion = document.documentElement.getAttribute('data-synergy-extension');

  return new Promise((resolve) => {
    const requestId = `chk-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    let settled = false;

    const cleanup = (timer: ReturnType<typeof setTimeout>) => {
      clearTimeout(timer);
      window.removeEventListener('message', onMessage);
    };

    const onMessage = (event: MessageEvent) => {
      if (!event.data || event.data.source !== 'SYNERGY_EXTENSION') return;
      if (event.data.type !== 'VERIFY_RESULT') return;
      // Accept matching requestId or any immediate VERIFY_RESULT from older v1.1.0-v1.1.5 bridges
      if (event.data.requestId && event.data.requestId !== requestId) return;

      if (settled) return;
      settled = true;
      cleanup(timer);

      const err = String(event.data.error || '');
      if (err.toLowerCase().includes('invalidated') || err.toLowerCase().includes('refresh')) {
        resolve({
          installed: true,
          upToDate: false,
          version: domVersion,
          hasInstagramSession: false,
          reason: 'context_invalidated',
          error: err,
        });
        return;
      }

      if (!event.data.success || !event.data.installed) {
        resolve({
          installed: Boolean(domVersion),
          upToDate: false,
          version: domVersion,
          hasInstagramSession: false,
          reason: domVersion ? 'outdated' : 'not_installed',
          error: err || 'Extension service worker did not respond.',
        });
        return;
      }

      const detectedVer = String(event.data.version || domVersion || '1.0.0');
      const upToDate = compareSemver(detectedVer, REQUIRED_EXTENSION_VERSION) >= 0;

      resolve({
        installed: true,
        upToDate,
        version: detectedVer,
        hasInstagramSession: Boolean(event.data.hasInstagramSession),
        isPostingRunning: Boolean(event.data.isPostingRunning),
        reason: upToDate ? 'ready' : 'outdated',
      });
    };

    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      window.removeEventListener('message', onMessage);

      if (domVersion) {
        const upToDate = compareSemver(domVersion, REQUIRED_EXTENSION_VERSION) >= 0;
        resolve({
          installed: true,
          upToDate: false,
          version: domVersion,
          hasInstagramSession: false,
          reason: upToDate ? 'context_invalidated' : 'outdated',
          error:
            'Extension script detected on page, but background worker did not answer. Please reload the extension and refresh this page (F5).',
        });
      } else {
        resolve({
          installed: false,
          upToDate: false,
          version: null,
          hasInstagramSession: false,
          reason: 'not_installed',
        });
      }
    }, timeoutMs);

    window.addEventListener('message', onMessage);
    window.postMessage(
      {
        source: 'SYNERGY_WEB_STUDIO',
        type: 'VERIFY_FLOW',
        requestId,
      },
      '*'
    );
  });
}

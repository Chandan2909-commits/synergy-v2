/**
 * ============================================================================
 * SYNERGY BRIDGE CLIENT (Content Script)
 * Injected into Synergy Web App (synergy.vercel.app / localhost)
 * Handles bidirectional communication between Web UI and Chrome Extension.
 * ============================================================================
 */

(function () {
  const EXTENSION_VERSION = '1.1.6';

  // Mark document element for instant synchronous detection by Synergy Web UI
  document.documentElement.setAttribute('data-synergy-extension', EXTENSION_VERSION);

  // Dispatch custom event to notify React components immediately
  try {
    window.dispatchEvent(
      new CustomEvent('SYNERGY_EXTENSION_LOADED', {
        detail: { version: EXTENSION_VERSION, ready: true },
      })
    );
  } catch (e) {}

  function safeSendMessage(message, callback) {
    try {
      if (!chrome?.runtime?.id) {
        throw new Error('Extension context invalidated. Please refresh this browser tab (F5) or update the extension.');
      }
      chrome.runtime.sendMessage(message, (response) => {
        if (chrome.runtime.lastError) {
          if (callback) callback(null, chrome.runtime.lastError.message);
          return;
        }
        if (callback) callback(response, null);
      });
    } catch (err) {
      if (callback) callback(null, err?.message || 'Extension context invalidated. Please refresh this page tab (F5).');
    }
  }

  window.addEventListener('message', (event) => {
    if (!event.data || event.data.source !== 'SYNERGY_WEB_STUDIO') return;

    const { type, payload, requestId } = event.data;

    if (type === 'PING') {
      window.postMessage(
        {
          source: 'SYNERGY_EXTENSION',
          type: 'PONG',
          requestId,
          version: EXTENSION_VERSION,
          ready: Boolean(chrome?.runtime?.id),
        },
        '*'
      );
      return;
    }

    if (type === 'VERIFY_FLOW') {
      safeSendMessage({ action: 'VERIFY_FLOW' }, (response, errMsg) => {
        if (errMsg || !response) {
          window.postMessage(
            {
              source: 'SYNERGY_EXTENSION',
              type: 'VERIFY_RESULT',
              requestId,
              success: false,
              installed: false,
              error: errMsg || 'Failed to reach Extension Service Worker',
            },
            '*'
          );
          return;
        }
        window.postMessage(
          {
            source: 'SYNERGY_EXTENSION',
            type: 'VERIFY_RESULT',
            requestId,
            ...response,
          },
          '*'
        );
      });
      return;
    }

    if (type === 'OPEN_LOGIN_WINDOW') {
      safeSendMessage({ action: 'OPEN_LOGIN_WINDOW' }, (res, errMsg) => {
        if (errMsg || (res && !res.success)) {
          window.postMessage(
            {
              source: 'SYNERGY_EXTENSION',
              type: 'POST_RESULT',
              success: false,
              error: errMsg || res?.error || 'Could not open Instagram window',
            },
            '*'
          );
        }
      });
      return;
    }

    if (type === 'SCHEDULE_POST') {
      safeSendMessage({ action: 'SCHEDULE_POST', payload }, (res, errMsg) => {
        if (errMsg) {
          window.postMessage(
            {
              source: 'SYNERGY_EXTENSION',
              type: 'POST_RESULT',
              postId: payload?.id,
              success: false,
              error: errMsg,
            },
            '*'
          );
          return;
        }
        window.postMessage(
          {
            source: 'SYNERGY_EXTENSION',
            type: 'SCHEDULE_ACK',
            postId: payload?.id,
            success: Boolean(res?.success),
            version: res?.version || EXTENSION_VERSION,
          },
          '*'
        );
      });
      return;
    }

    if (type === 'TRIGGER_DUE_POST' || type === 'PUBLISH_INSTAGRAM') {
      safeSendMessage({ action: 'START_INSTAGRAM_POST', payload }, (res, errMsg) => {
        if (errMsg) {
          window.postMessage(
            {
              source: 'SYNERGY_EXTENSION',
              type: 'POST_RESULT',
              postId: payload?.id,
              success: false,
              error: errMsg,
            },
            '*'
          );
          return;
        }
        window.postMessage(
          {
            source: 'SYNERGY_EXTENSION',
            type: 'DISPATCH_ACK',
            postId: payload?.id,
            success: Boolean(res?.success),
            version: res?.version || EXTENSION_VERSION,
          },
          '*'
        );
      });
    }
  });

  try {
    chrome.runtime.onMessage.addListener((message) => {
      if (!message || message.target !== 'SYNERGY_WEB_STUDIO') return;
      window.postMessage(
        {
          source: 'SYNERGY_EXTENSION',
          type: message.type,
          postId: message.postId,
          message: message.message,
          payload: message.payload,
          success: message.success,
          error: message.error,
          result: message.result,
        },
        '*'
      );
    });
  } catch {}
})();

/**
 * ============================================================================
 * SYNERGY BRIDGE CLIENT (Content Script)
 * Injected into Synergy Web App (synergy.vercel.app / localhost)
 * Handles bidirectional communication between Web UI and Chrome Extension.
 * ============================================================================
 */

(function () {
  const EXTENSION_VERSION = '1.1.5';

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
        throw new Error('Extension was updated or reloaded. Please refresh this browser tab (F5) to reconnect.');
      }
      chrome.runtime.sendMessage(message, (response) => {
        if (chrome.runtime.lastError) {
          if (callback) callback(null, chrome.runtime.lastError.message);
          return;
        }
        if (callback) callback(response, null);
      });
    } catch (err) {
      if (callback) callback(null, err?.message || 'Extension context invalidated. Refresh the page tab to reconnect.');
    }
  }

  // Relay messages from Synergy Web App -> Extension Background Service Worker
  window.addEventListener('message', (event) => {
    if (!event.data || event.data.source !== 'SYNERGY_WEB_STUDIO') return;

    const { type, payload } = event.data;

    if (type === 'PING') {
      window.postMessage(
        {
          source: 'SYNERGY_EXTENSION',
          type: 'PONG',
          version: EXTENSION_VERSION,
          ready: true,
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
              success: false,
              error: errMsg || 'Failed to verify extension',
            },
            '*'
          );
          return;
        }
        window.postMessage(
          {
            source: 'SYNERGY_EXTENSION',
            type: 'VERIFY_RESULT',
            ...response,
          },
          '*'
        );
      });
      return;
    }

    if (type === 'OPEN_LOGIN_WINDOW') {
      safeSendMessage({ action: 'OPEN_LOGIN_WINDOW' }, (_res, errMsg) => {
        if (errMsg) {
          window.postMessage(
            {
              source: 'SYNERGY_EXTENSION',
              type: 'POST_RESULT',
              success: false,
              error: errMsg,
            },
            '*'
          );
        }
      });
      return;
    }

    if (type === 'SCHEDULE_POST') {
      safeSendMessage({ action: 'SCHEDULE_POST', payload }, (_res, errMsg) => {
        if (errMsg) {
          window.postMessage(
            {
              source: 'SYNERGY_EXTENSION',
              type: 'POST_RESULT',
              success: false,
              error: errMsg,
            },
            '*'
          );
        }
      });
      return;
    }

    if (type === 'TRIGGER_DUE_POST' || type === 'PUBLISH_INSTAGRAM') {
      safeSendMessage({ action: 'START_INSTAGRAM_POST', payload }, (_res, errMsg) => {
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
        }
      });
    }
  });

  // Listen for progress messages coming from background script -> relay to Web UI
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

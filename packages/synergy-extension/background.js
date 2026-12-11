/**
 * ============================================================================
 * SYNERGY SOCIAL ASSISTANT - BACKGROUND SERVICE WORKER (v1.1.6)
 * Manages floating popup windows, cookies, alarms, and exact-moment execution.
 * ============================================================================
 */

const EXTENSION_VERSION = '1.1.6';

let activePopupWindowId = null;
let activeInstagramTabId = null;
let lastActiveSynergyTabId = null;
let isPostingRunning = false;
let currentRunningPostId = null;
let postWatchdogTimer = null;
const processedPostIds = new Set();

// ============================================================================
// WINDOW LIFECYCLE WATCHER: Clean up lock if popup window is closed
// ============================================================================

chrome.windows.onRemoved.addListener((windowId) => {
  if (windowId === activePopupWindowId) {
    console.log('[Background] Instagram popup window closed.');
    const interruptedPostId = isPostingRunning ? currentRunningPostId : null;
    if (interruptedPostId) {
      processedPostIds.delete(interruptedPostId);
    }
    activePopupWindowId = null;
    activeInstagramTabId = null;
    isPostingRunning = false;
    currentRunningPostId = null;
    if (postWatchdogTimer) {
      clearTimeout(postWatchdogTimer);
      postWatchdogTimer = null;
    }
  }
});

// ============================================================================
// SCRIPT INJECTION & DISPATCH HELPER
// ============================================================================

function deliverPostToTab(tabId, payload, onDone) {
  notifySynergyTabs('[3/5] 📁 Instagram loaded. Preparing slide assets and launching creation dialog...');

  chrome.scripting.executeScript(
    {
      target: { tabId },
      files: ['instagram-injector.js'],
    },
    () => {
      if (chrome.runtime.lastError) {
        console.warn('[Background] executeScript note:', chrome.runtime.lastError.message);
      }

      setTimeout(() => {
        chrome.tabs.sendMessage(tabId, { action: 'EXECUTE_POST', payload }, () => {
          if (chrome.runtime.lastError) {
            console.warn('[Background] First sendMessage note:', chrome.runtime.lastError.message);
            setTimeout(() => {
              chrome.tabs.sendMessage(tabId, { action: 'EXECUTE_POST', payload }, () => {
                if (chrome.runtime.lastError) {
                  const errMsg = chrome.runtime.lastError.message;
                  console.error('[Background] Failed to send EXECUTE_POST:', errMsg);
                  isPostingRunning = false;
                  currentRunningPostId = null;
                  if (payload.id) processedPostIds.delete(payload.id);
                  notifySynergyTabs(`❌ Extension could not reach Instagram tab: ${errMsg}`, true, {
                    type: 'POST_RESULT',
                    postId: payload.id,
                  });
                  if (onDone) onDone(false, errMsg);
                }
              });
            }, 2500);
          }
        });
      }, 1500);
    }
  );
}

// Helper to verify whether a stale popup lock exists when window already closed
function ensureLockIsValid(callback) {
  if (!isPostingRunning) {
    callback(false);
    return;
  }
  if (!activePopupWindowId) {
    isPostingRunning = false;
    currentRunningPostId = null;
    callback(false);
    return;
  }
  chrome.windows.get(activePopupWindowId, (win) => {
    if (chrome.runtime.lastError || !win) {
      console.warn('[Background] Clearing stale posting lock; popup window no longer exists.');
      if (currentRunningPostId) processedPostIds.delete(currentRunningPostId);
      activePopupWindowId = null;
      activeInstagramTabId = null;
      isPostingRunning = false;
      currentRunningPostId = null;
      callback(false);
      return;
    }
    callback(true);
  });
}

// ============================================================================
// CORE EXECUTION ENGINE: Launch Dedicated Popup & Post to Instagram
// ============================================================================

function executeInstagramPost(payload, onDone, options = {}) {
  const { allowDuplicateId = false } = options;

  // For manual immediate dispatches, skip stale processedPostIds blocking unless identical active run
  if (!allowDuplicateId && payload.id && processedPostIds.has(payload.id)) {
    console.log(`[Background] Post "${payload.title || payload.id}" already processed. Skipping duplicate.`);
    if (onDone) onDone(true, null);
    return;
  }

  ensureLockIsValid((stillBusy) => {
    if (stillBusy) {
      if (payload.id && payload.id === currentRunningPostId) {
        notifySynergyTabs(`[Running] Post "${payload.title || 'Carousel'}" is already running in popup window...`);
        if (onDone) onDone(true, null);
        return;
      }
      const busyMsg = 'Another Instagram automation popup is currently open. Close it or wait for it to finish.';
      console.log('[Background] ' + busyMsg);
      if (onDone) onDone(false, 'BUSY', busyMsg);
      return;
    }

    isPostingRunning = true;
    currentRunningPostId = payload.id || `post-${Date.now()}`;
    processedPostIds.add(currentRunningPostId);

    // 3.5-Minute Watchdog Timer to prevent lock from getting stuck indefinitely
    if (postWatchdogTimer) clearTimeout(postWatchdogTimer);
    postWatchdogTimer = setTimeout(() => {
      if (isPostingRunning) {
        console.warn('[Background] Watchdog: Post execution exceeded 3.5 minutes. Releasing lock.');
        const expiredId = currentRunningPostId;
        isPostingRunning = false;
        currentRunningPostId = null;
        if (expiredId) processedPostIds.delete(expiredId);
        if (activePopupWindowId) {
          try {
            chrome.windows.remove(activePopupWindowId);
          } catch {}
          activePopupWindowId = null;
        }
        notifySynergyTabs('⏱️ Automation timed out after 3.5 minutes. Lock released.', true, {
          type: 'POST_RESULT',
          postId: expiredId,
        });
      }
    }, 210000);

    notifySynergyTabs(`[1/5] 🧩 Synergy Social Assistant initialized: "${payload.title || 'Carousel'}"...`);

    chrome.windows.create(
      {
        url: 'https://www.instagram.com/',
        type: 'popup',
        width: 1100,
        height: 850,
        focused: true,
      },
      (newWindow) => {
        if (chrome.runtime.lastError || !newWindow) {
          const errMsg = chrome.runtime.lastError?.message || 'Failed to launch Chrome popup window';
          if (currentRunningPostId) processedPostIds.delete(currentRunningPostId);
          isPostingRunning = false;
          currentRunningPostId = null;
          notifySynergyTabs(`❌ Could not open Instagram window: ${errMsg}`, true, {
            type: 'POST_RESULT',
            postId: payload.id,
          });
          if (onDone) onDone(false, errMsg);
          return;
        }

        activePopupWindowId = newWindow.id;

        chrome.tabs.query({ windowId: newWindow.id }, (tabs) => {
          const tabId =
            tabs && tabs.length > 0
              ? tabs[0].id
              : newWindow.tabs && newWindow.tabs.length > 0
              ? newWindow.tabs[0].id
              : null;

          if (!tabId) {
            if (currentRunningPostId) processedPostIds.delete(currentRunningPostId);
            isPostingRunning = false;
            currentRunningPostId = null;
            notifySynergyTabs('❌ Could not resolve Instagram tab inside popup window.', true, {
              type: 'POST_RESULT',
              postId: payload.id,
            });
            if (onDone) onDone(false, 'Could not resolve tab in popup window');
            return;
          }

          activeInstagramTabId = tabId;
          notifySynergyTabs('[2/5] 🌐 Launched Instagram popup window with your residential session...');

          chrome.tabs.get(tabId, (tab) => {
            let delivered = false;

            const triggerDelivery = () => {
              if (delivered) return;
              delivered = true;
              try {
                chrome.tabs.onUpdated.removeListener(onTabUpdated);
              } catch {}
              deliverPostToTab(tabId, payload, onDone);
            };

            if (tab && tab.status === 'complete') {
              console.log('[Background] Tab already complete. Triggering delivery immediately.');
              setTimeout(triggerDelivery, 2000);
              return;
            }

            const onTabUpdated = (updatedTabId, changeInfo) => {
              if (updatedTabId === tabId && changeInfo.status === 'complete') {
                triggerDelivery();
              }
            };

            chrome.tabs.onUpdated.addListener(onTabUpdated);
            setTimeout(triggerDelivery, 5000);
          });
        });
      }
    );
  });
}

// ============================================================================
// AUTOMATED SCHEDULER QUEUE WORKER (Runs every 5 seconds)
// ============================================================================

function checkDueScheduledQueue() {
  if (isPostingRunning) return;

  chrome.storage.local.get(['scheduledPosts'], (res) => {
    const posts = res.scheduledPosts || [];
    const now = Date.now();

    const duePosts = posts
      .filter(
        (p) =>
          (!p.status || p.status === 'scheduled') &&
          new Date(p.scheduledFor).getTime() <= now &&
          !processedPostIds.has(p.id)
      )
      .sort((a, b) => new Date(a.scheduledFor).getTime() - new Date(b.scheduledFor).getTime());

    if (duePosts.length === 0) return;

    const postToRun = duePosts[0];
    postToRun.status = 'publishing';
    processedPostIds.add(postToRun.id);

    chrome.storage.local.set({ scheduledPosts: posts }, () => {
      console.log(`[Extension Scheduler] ⏰ Auto-triggering scheduled post: "${postToRun.title}"`);
      executeInstagramPost(
        postToRun,
        (success, errorMsg) => {
          if (errorMsg === 'BUSY') {
            processedPostIds.delete(postToRun.id);
            return;
          }
          postToRun.status = success ? 'published' : 'failed';
          postToRun.publishedAt = new Date().toISOString();
          if (errorMsg) {
            postToRun.error = errorMsg;
            processedPostIds.delete(postToRun.id);
          }
          chrome.storage.local.set({ scheduledPosts: posts });
        },
        { allowDuplicateId: true }
      );
    });
  });
}

setInterval(checkDueScheduledQueue, 5000);

chrome.alarms.onAlarm.addListener((alarm) => {
  chrome.storage.local.get(['scheduledPosts'], (res) => {
    const posts = res.scheduledPosts || [];
    const post = posts.find((p) => p.id === alarm.name);
    if (!post || post.status === 'published' || post.status === 'publishing') return;

    checkDueScheduledQueue();
  });
});

// ============================================================================
// MESSAGE HANDLER: Interface with Synergy Web App Content Script
// ============================================================================

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (sender?.tab?.id) {
    lastActiveSynergyTabId = sender.tab.id;
  }

  // 1. Verify Flow Integrity Handshake
  if (request.action === 'VERIFY_FLOW') {
    chrome.cookies.get({ url: 'https://www.instagram.com', name: 'sessionid' }, (cookie) => {
      const hasInstagramSession = Boolean(cookie && cookie.value);
      sendResponse({
        success: true,
        installed: true,
        version: EXTENSION_VERSION,
        hasInstagramSession,
        isPostingRunning,
        origin: 'Chrome Extension Service Worker',
      });
    });
    return true;
  }

  // 2. Open Dedicated Instagram Popup Window for Login / Verification
  if (request.action === 'OPEN_LOGIN_WINDOW') {
    chrome.windows.create(
      {
        url: 'https://www.instagram.com/',
        type: 'popup',
        width: 1100,
        height: 850,
        focused: true,
      },
      (newWindow) => {
        if (chrome.runtime.lastError || !newWindow) {
          sendResponse({
            success: false,
            error: chrome.runtime.lastError?.message || 'Could not open popup window',
          });
          return;
        }
        activePopupWindowId = newWindow.id;
        notifySynergyTabs('🌐 Instagram popup window opened. Please log in or verify your account.');
        sendResponse({ success: true, windowId: newWindow.id });
      }
    );
    return true;
  }

  // 3. Start Automated Post Immediately via Floating Popup Window
  if (request.action === 'START_INSTAGRAM_POST') {
    const payload = request.payload || {};
    executeInstagramPost(
      payload,
      (success, errorMsg, busyReason) => {
        if (!success) {
          const msg = errorMsg === 'BUSY' ? busyReason || 'Another post job is currently running.' : errorMsg;
          notifySynergyTabs(`❌ ${msg}`, true, {
            type: 'POST_RESULT',
            postId: payload.id,
          });
        }
      },
      { allowDuplicateId: true }
    );
    sendResponse({
      success: true,
      dispatched: true,
      version: EXTENSION_VERSION,
      message: 'Instagram post job accepted by Extension Service Worker',
    });
    return true;
  }

  // 4. Schedule Post via Storage & Chrome Alarms
  if (request.action === 'SCHEDULE_POST') {
    const post = request.payload || {};
    const when = new Date(post.scheduledFor).getTime();

    chrome.storage.local.get(['scheduledPosts'], (res) => {
      let posts = res.scheduledPosts || [];
      posts = posts.filter((p) => p.id !== post.id);
      posts.push(post);

      chrome.storage.local.set({ scheduledPosts: posts }, () => {
        try {
          chrome.alarms.create(post.id, { when });
        } catch (e) {}

        notifySynergyTabs(`📅 Scheduled post alarm registered for ${new Date(when).toLocaleString()}`);
        sendResponse({
          success: true,
          version: EXTENSION_VERSION,
          message: `Alarm created for ${new Date(when).toLocaleString()}`,
        });

        checkDueScheduledQueue();
      });
    });
    return true;
  }

  // 5. Relay Progress from Instagram Tab -> Synergy Web Tab
  if (request.action === 'POST_PROGRESS') {
    notifySynergyTabs(request.message);
    return;
  }

  // 6. Relay Completion from Instagram Tab -> Synergy Web Tab
  if (request.action === 'POST_COMPLETE') {
    isPostingRunning = false;
    if (postWatchdogTimer) {
      clearTimeout(postWatchdogTimer);
      postWatchdogTimer = null;
    }

    const finishedPostId = currentRunningPostId;
    currentRunningPostId = null;

    if (finishedPostId) {
      if (request.success) {
        processedPostIds.add(finishedPostId);
      } else {
        processedPostIds.delete(finishedPostId);
      }

      chrome.storage.local.get(['scheduledPosts'], (res) => {
        const posts = res.scheduledPosts || [];
        const idx = posts.findIndex((p) => p.id === finishedPostId);
        if (idx !== -1) {
          posts[idx].status = request.success ? 'published' : 'failed';
          posts[idx].publishedAt = new Date().toISOString();
          chrome.storage.local.set({ scheduledPosts: posts });
        }
      });
    }

    notifySynergyTabs(
      request.success ? '🎉 Post published successfully to Instagram!' : `❌ ${request.error}`,
      !request.success,
      {
        type: 'POST_RESULT',
        postId: finishedPostId,
        success: request.success,
        error: request.error,
        result: request.result,
      }
    );

    if (request.success && activePopupWindowId) {
      setTimeout(() => {
        try {
          chrome.windows.remove(activePopupWindowId);
        } catch {}
      }, 4000);
    }
    return;
  }
});

// Broadcasts a message to active Synergy sender tab + all open Synergy Web App tabs
function notifySynergyTabs(message, isError = false, extra = {}) {
  const payload = {
    target: 'SYNERGY_WEB_STUDIO',
    type: extra.type || (isError ? 'POST_RESULT' : 'PROGRESS_UPDATE'),
    message,
    success: !isError,
    error: isError ? message : undefined,
    ...extra,
  };

  const sentIds = new Set();

  if (lastActiveSynergyTabId) {
    sentIds.add(lastActiveSynergyTabId);
    chrome.tabs.sendMessage(lastActiveSynergyTabId, payload).catch(() => {});
  }

  chrome.tabs.query({}, (tabs) => {
    if (!tabs || tabs.length === 0) return;
    tabs.forEach((tab) => {
      if (sentIds.has(tab.id)) return;
      const url = tab.url || '';
      if (
        url.includes('vercel.app') ||
        url.includes('localhost:3000') ||
        url.includes('127.0.0.1:3000')
      ) {
        sentIds.add(tab.id);
        chrome.tabs.sendMessage(tab.id, payload).catch(() => {});
      }
    });
  });
}

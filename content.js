(function () {
  'use strict';

  const VERIFIED_SELECTOR = '[data-testid="icon-verified"]';
  const TWEET_SELECTOR = 'article[data-testid="tweet"]';
  const HIDDEN_ATTR = 'data-xbv-hidden';
  const STORAGE_KEY = 'xbvDisabled';

  let isActive = false;
  let observer = null;

  function hideTweet(verifiedIcon) {
    const tweet = verifiedIcon.closest(TWEET_SELECTOR);
    if (!tweet || tweet.hasAttribute(HIDDEN_ATTR)) return false;

    tweet.setAttribute(HIDDEN_ATTR, '');
    tweet.style.setProperty('display', 'none', 'important');
    return true;
  }

  function scanAndHide() {
    const badges = document.querySelectorAll(VERIFIED_SELECTOR);
    for (const badge of badges) {
      hideTweet(badge);
    }
  }

  function showAll() {
    const hidden = document.querySelectorAll(`[${HIDDEN_ATTR}]`);
    for (const tweet of hidden) {
      tweet.removeAttribute(HIDDEN_ATTR);
      tweet.style.removeProperty('display');
    }
  }

  function startObserver() {
    if (observer) return;
    let dirty = false;
    let scheduled = false;

    function scheduleScan() {
      if (scheduled || !isActive) return;
      scheduled = true;
      requestAnimationFrame(() => {
        scheduled = false;
        if (dirty) {
          dirty = false;
          scanAndHide();
        }
      });
    }

    observer = new MutationObserver(() => {
      dirty = true;
      scheduleScan();
    });

    observer.observe(document.documentElement, {
      childList: true,
      subtree: true,
    });
  }

  function stopObserver() {
    if (observer) {
      observer.disconnect();
      observer = null;
    }
  }

  function enable() {
    isActive = true;
    startObserver();
    scanAndHide();
  }

  function disable() {
    isActive = false;
    stopObserver();
    showAll();
  }

  chrome.storage.onChanged.addListener((changes) => {
    if (STORAGE_KEY in changes) {
      const { newValue } = changes[STORAGE_KEY];
      if (newValue) {
        disable();
      } else {
        enable();
      }
    }
  });

  chrome.storage.local.get(STORAGE_KEY, (result) => {
    if (chrome.runtime.lastError) {
      enable();
      return;
    }

    if (result[STORAGE_KEY]) {
      disable();
    } else {
      enable();
    }

    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', () => {
        if (isActive) scanAndHide();
      });
    } else if (isActive) {
      scanAndHide();
    }
  });
})();

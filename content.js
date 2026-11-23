(function () {
  'use strict';

  const VERIFIED_SELECTOR = '[data-testid="icon-verified"]';
  const TWEET_SELECTOR = 'article[data-testid="tweet"]';
  const USER_NAME_SELECTOR = '[data-testid="User-Name"]';
  // A quoted post is a clickable card inside the quoting post.
  const QUOTE_SELECTOR = '[role="link"]';
  const HIDDEN_ATTR = 'data-xbv-hidden';
  const STORAGE_KEY = 'xbvDisabled';

  let isActive = false;
  let observer = null;

  // Which element should disappear because of this verified badge:
  // - the badge is in the post's own author line -> the whole post;
  // - the badge belongs to a quoted post -> only the quoted card, so a
  //   non-verified author's own post stays visible;
  // - unknown markup -> the whole post (the original behaviour).
  function targetFor(badge) {
    const tweet = badge.closest(TWEET_SELECTOR);
    if (!tweet) return null;

    const nameBlock = badge.closest(USER_NAME_SELECTOR);
    if (!nameBlock || !tweet.contains(nameBlock)) return tweet;

    const authorBlock = tweet.querySelector(USER_NAME_SELECTOR);
    if (nameBlock === authorBlock) return tweet;

    // The outermost link between the quoted author's name and the post is the
    // quoted card (inner links are just the name or handle).
    let quote = null;
    for (let node = nameBlock; node && node !== tweet; node = node.parentElement) {
      if (node.matches(QUOTE_SELECTOR)) quote = node;
    }
    return quote || tweet;
  }

  function hide(element) {
    if (element.hasAttribute(HIDDEN_ATTR)) return;
    element.setAttribute(HIDDEN_ATTR, '');
    element.style.setProperty('display', 'none', 'important');
  }

  function show(element) {
    element.removeAttribute(HIDDEN_ATTR);
    element.style.removeProperty('display');
  }

  // The hidden set is recomputed from the page each time, so an element
  // that X reuses for a different (non-verified) post becomes visible again.
  function scanAndHide() {
    const targets = new Set();
    for (const badge of document.querySelectorAll(VERIFIED_SELECTOR)) {
      const target = targetFor(badge);
      if (target) targets.add(target);
    }
    for (const element of document.querySelectorAll(`[${HIDDEN_ATTR}]`)) {
      if (!targets.has(element)) show(element);
    }
    for (const element of targets) {
      hide(element);
    }
  }

  function showAll() {
    for (const element of document.querySelectorAll(`[${HIDDEN_ATTR}]`)) {
      show(element);
    }
  }

  function startObserver() {
    if (observer) return;
    let scheduled = false;

    // Coalesce bursts of mutations (infinite scroll) into one scan per frame.
    function scheduleScan() {
      if (scheduled || !isActive) return;
      scheduled = true;
      requestAnimationFrame(() => {
        scheduled = false;
        if (isActive) scanAndHide();
      });
    }

    observer = new MutationObserver(scheduleScan);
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

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local' || !(STORAGE_KEY in changes)) return;
    if (changes[STORAGE_KEY].newValue) {
      disable();
    } else {
      enable();
    }
  });

  chrome.storage.local.get(STORAGE_KEY, (result) => {
    if (chrome.runtime.lastError || !result[STORAGE_KEY]) {
      enable();
    } else {
      disable();
    }

    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', () => {
        if (isActive) scanAndHide();
      });
    }
  });
})();

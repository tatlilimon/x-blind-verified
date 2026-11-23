# X Blind Verified

Hides tweets, reposts, and replies from verified (blue checkmark) accounts on X/Twitter.

## How it works

A verified badge is `data-testid="icon-verified"`. For each badge inside a post (`article[data-testid="tweet"]`):

- in the post's own author line: the whole post is hidden (this covers reposts and replies by verified accounts);
- in a quoted post: only the quoted card is hidden, so a non-verified author's own post stays visible;
- anywhere else in the post (unknown markup): the whole post is hidden.

Badges outside posts (for example "Who to follow") are left alone. X shows the same badge for gold
(organization) and grey (government) checkmarks, so those accounts are hidden too.

A debounced `MutationObserver` (one scan per animation frame) catches posts loaded during infinite scroll. The
hidden set is recomputed on every scan, so when X reuses a page element for a different, non-verified post, it
becomes visible again. Toggle on/off via the extension popup; the setting is kept across reloads.

## Install

1. Go to `chrome://extensions`
2. Enable **Developer mode**
3. Click **Load unpacked** → select this folder

## Privacy

Runs entirely locally. No data collected, no network requests, no analytics. The only permission is `storage`
(one on/off preference). See [`privacy.md`](privacy.md).

## Tests

The tests load the unpacked extension in headless Chromium and run it against a local fake X timeline
(`test/fixture/timeline.html`). Requests to `https://x.com/home` are answered from the fixture; any other request
is refused and fails the run, so the real X is never contacted.

```bash
cd test
npm install
npm test                                   # uses /usr/bin/chromium-browser
CHROMIUM=/path/to/chromium npm test        # another Chromium build
```

They cover authors, quotes, reposts, replies, infinite scroll (600 posts), reused elements, the popup switch
(keyboard and mouse) and the absence of network requests. Branded Google Chrome ignores `--load-extension`; use
Chromium.

To package for the Chrome Web Store, leave the test folder out:

```bash
zip -r x-blind-verified.zip manifest.json content.js popup.html popup.js icons
```

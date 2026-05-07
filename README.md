# X Blind Verified

Hides tweets, reposts, and replies from verified (blue checkmark) accounts on X/Twitter.

## How it works

Scans for verified account badges (`data-testid="icon-verified"`) and hides their parent tweet articles. Uses a debounced `MutationObserver` to catch dynamically loaded content during infinite scroll. Toggle on/off via the extension popup.

## Install

1. Go to `chrome://extensions`
2. Enable **Developer mode**
3. Click **Load unpacked** → select this folder

## Privacy

Runs entirely locally. No data collected, no network requests, no analytics. See [`privacy.md`](privacy.md).

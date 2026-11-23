# Privacy Policy for X Blind Verified

**Last updated: November 2026**

## Data Collection

X Blind Verified does **not** collect, store, transmit, or share any user data of any kind.

## How It Works

The extension operates entirely within the user's browser. It reads the DOM of pages on `x.com` and `twitter.com` to find verified account badges and hides the associated tweet elements.

## Data Storage

Uses Chrome's `storage` API only to save a boolean preference (verified tweets hidden or shown). Stored locally, never transmitted.

## Permissions

- `storage`: the on/off preference above.
- The content script runs only on `x.com` and `twitter.com` pages. The extension requests no host permissions, so it cannot make requests to those or any other sites.

## Third Parties

No communication with any third-party services, APIs, or servers.

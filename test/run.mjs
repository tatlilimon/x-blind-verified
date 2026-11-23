// Loads the unpacked extension in headless Chromium and checks it against a
// local fake X timeline. https://x.com/home is answered from test/fixture by
// request interception; every other request is refused and fails the run, so
// nothing reaches the real X and the "no network requests" claim is checked.
//
//   npm test                      (from test/)
//   CHROMIUM=/path/to/chromium npm test
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const here = path.dirname(fileURLToPath(import.meta.url));
const extensionDir = fs.realpathSync(path.join(here, '..'));
const fixture = fs.readFileSync(path.join(here, 'fixture', 'timeline.html'), 'utf8');
const executablePath = process.env.CHROMIUM || '/usr/bin/chromium-browser';

// Chromium derives an unpacked extension's ID from its absolute path.
function extensionId(dir) {
  const hex = createHash('sha256').update(dir).digest('hex').slice(0, 32);
  return [...hex].map((c) => String.fromCharCode(97 + parseInt(c, 16))).join('');
}

const results = [];
async function check(name, fn) {
  try {
    await fn();
    results.push(['ok', name]);
    console.log(`ok   ${name}`);
  } catch (error) {
    results.push(['FAIL', name]);
    console.log(`FAIL ${name}\n     ${error.message.split('\n').join('\n     ')}`);
  }
}

const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'xbv-profile-'));
const context = await chromium.launchPersistentContext(profile, {
  executablePath,
  headless: true,
  args: [`--disable-extensions-except=${extensionDir}`, `--load-extension=${extensionDir}`],
});

const unexpected = [];
await context.route('**/*', (route) => {
  const url = route.request().url();
  if (url === 'https://x.com/home') {
    return route.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: fixture });
  }
  if (url.startsWith('chrome-extension://')) return route.continue();  // the popup's own files
  unexpected.push(url);
  return route.abort();
});
const requests = [];
context.on('request', (request) => requests.push(request.url()));

const page = await context.newPage();
const errors = [];
page.on('pageerror', (error) => errors.push(error.message));
page.on('console', (message) => {
  if (message.type() === 'error') errors.push(message.text());
});

const hidden = (selector) =>
  page.$eval(selector, (el) => getComputedStyle(el).display === 'none');
// Wait until the content script has had a frame to react.
const settle = () => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));

try {
  await page.goto('https://x.com/home');
  await page.waitForFunction(() => document.querySelector('[data-xbv-hidden]') !== null, null, { timeout: 5000 });

  await check('a verified author\'s post is hidden', async () => {
    assert.equal(await hidden('[data-case="verified-author"]'), true);
  });
  await check('a non-verified post stays visible', async () => {
    assert.equal(await hidden('[data-case="plain"]'), false);
  });
  await check('quoting a verified post hides only the quoted card', async () => {
    assert.equal(await hidden('[data-case="quote-of-verified"]'), false);
    assert.equal(await hidden('[data-case="quoted-card"]'), true);
  });
  await check('a verified author quoting a plain post is hidden', async () => {
    assert.equal(await hidden('[data-case="verified-quoting-plain"]'), true);
  });
  await check('a repost of a verified author is hidden', async () => {
    assert.equal(await hidden('[data-case="repost-of-verified"]'), true);
  });
  await check('replies: verified hidden, plain visible', async () => {
    assert.equal(await hidden('[data-case="reply-by-verified"]'), true);
    assert.equal(await hidden('[data-case="reply-by-plain"]'), false);
  });
  await check('unknown markup falls back to hiding the post', async () => {
    assert.equal(await hidden('[data-case="badge-outside-name"]'), true);
  });
  await check('badges outside posts (Who to follow) are left alone', async () => {
    assert.equal(await hidden('[data-case="user-cell"]'), false);
  });

  await check('infinite scroll: 600 new posts are filtered within a few frames', async () => {
    const started = Date.now();
    await page.evaluate(() => window.addTweets(600));
    await settle();
    const counts = await page.evaluate(() => ({
      verifiedShown: [...document.querySelectorAll('[data-gen="verified"]')]
        .filter((el) => getComputedStyle(el).display !== 'none').length,
      plainHidden: [...document.querySelectorAll('[data-gen="plain"]')]
        .filter((el) => getComputedStyle(el).display === 'none').length,
      total: document.querySelectorAll('[data-gen]').length,
    }));
    assert.deepEqual(counts, { verifiedShown: 0, plainHidden: 0, total: 600 });
    assert.ok(Date.now() - started < 3000, `took ${Date.now() - started} ms`);
  });

  await check('a reused element that is no longer verified becomes visible', async () => {
    await page.evaluate(() => window.recycleVerifiedPost());
    await settle();
    assert.equal(await hidden('[data-case="verified-author"]'), false);
  });

  // --- popup ---------------------------------------------------------------
  const popup = await context.newPage();
  popup.on('pageerror', (error) => errors.push(`popup: ${error.message}`));
  await popup.goto(`chrome-extension://${extensionId(extensionDir)}/popup.html`);
  const toggle = popup.getByRole('switch', { name: 'Hide verified' });

  await check('the popup switch has an accessible name and starts on', async () => {
    await toggle.waitFor({ state: 'attached' });
    assert.equal(await toggle.isChecked(), true);
    assert.equal(await popup.textContent('#status'), 'Enabled');
  });

  await check('turning it off with the keyboard shows every post', async () => {
    await popup.keyboard.press('Tab');
    assert.equal(await popup.evaluate(() => document.activeElement.id), 'toggle');
    await popup.keyboard.press('Space');
    await popup.waitForFunction(() => document.getElementById('status').textContent === 'Disabled');
    await page.waitForFunction(() => document.querySelectorAll('[data-xbv-hidden]').length === 0, null, { timeout: 3000 });
    assert.equal(await hidden('[data-case="reply-by-verified"]'), false);
  });

  await check('the setting survives a reload', async () => {
    await page.reload();
    await settle();
    assert.equal(await page.evaluate(() => document.querySelectorAll('[data-xbv-hidden]').length), 0);
  });

  await check('turning it back on hides them again', async () => {
    await popup.locator('.slider').click();
    await popup.waitForFunction(() => document.getElementById('status').textContent === 'Enabled');
    await page.waitForFunction(
      () => getComputedStyle(document.querySelector('[data-case="verified-author"]')).display === 'none',
      null, { timeout: 3000 });
  });

  await check('no requests other than the fixture and extension files', async () => {
    const other = requests.filter((url) => url !== 'https://x.com/home' && !url.startsWith('chrome-extension://'));
    assert.deepEqual(other, []);
    assert.deepEqual(unexpected, []);
  });

  await check('no page or console errors', async () => {
    assert.deepEqual(errors, []);
  });
} finally {
  await context.close();
  fs.rmSync(profile, { recursive: true, force: true });
}

const failed = results.filter(([status]) => status === 'FAIL').length;
console.log(failed ? `${failed} of ${results.length} checks failed` : `all ${results.length} checks passed`);
process.exit(failed ? 1 : 0);

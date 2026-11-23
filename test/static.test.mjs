// Static checks of the privacy and permission claims (no browser needed).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (name) => fs.readFileSync(path.join(root, name), 'utf8');
const manifest = JSON.parse(read('manifest.json'));

test('only the storage permission is requested', () => {
  assert.deepEqual(manifest.permissions, ['storage']);
  assert.equal(manifest.host_permissions, undefined);
  assert.equal(manifest.background, undefined);
});

test('the content script runs on X and Twitter only', () => {
  const hosts = manifest.content_scripts.flatMap((script) => script.matches);
  for (const pattern of hosts) {
    assert.match(pattern, /^\*:\/\/(\*\.)?(x|twitter)\.com\/\*$/);
  }
});

test('the scripts have no network or code-loading APIs', () => {
  // The names below are only matched as text; the test fails if a script uses them.
  const forbidden = /\b(fetch|XMLHttpRequest|WebSocket|EventSource|sendBeacon|importScripts|eval)\b|new Function|https?:\/\//;
  for (const name of ['content.js', 'popup.js']) {
    assert.doesNotMatch(read(name), forbidden, name);
  }
});

test('the popup loads nothing remote', () => {
  assert.doesNotMatch(read('popup.html'), /https?:\/\//);
});

test('only one boolean preference is stored', () => {
  for (const name of ['content.js', 'popup.js']) {
    const keys = [...read(name).matchAll(/chrome\.storage\.local\.(?:get|set)\(\s*(\{[^}]*\}|'[^']*'|[A-Z_]+)/g)]
      .map((match) => match[1]);
    for (const key of keys) {
      assert.match(key, /xbvDisabled|STORAGE_KEY/, `${name}: ${key}`);
    }
  }
});

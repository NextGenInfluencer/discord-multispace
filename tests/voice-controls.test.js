'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { setVoiceControlInPage, buildVoiceControlScript } = require('../lib/voice-controls');

function fakeButton(attrs, onClick) {
  return {
    attrs,
    clicks: 0,
    getAttribute(name) {
      return name in this.attrs ? this.attrs[name] : null;
    },
    click() {
      this.clicks += 1;
      if (onClick) onClick(this);
    }
  };
}

async function runWith({ labelled = [], switches = [] }, kind, target) {
  const previous = global.document;
  global.document = {
    querySelectorAll: (selector) => (selector.includes('role="switch"') ? switches : labelled)
  };
  try {
    return await setVoiceControlInPage(kind, target);
  } finally {
    global.document = previous;
  }
}

const flip = (b) => {
  b.attrs['aria-checked'] = b.attrs['aria-checked'] === 'true' ? 'false' : 'true';
};

test('Clicks only when the state differs, and skips channel/server mute buttons', async () => {
  const channel = fakeButton({ 'aria-label': 'Mute channel', 'aria-checked': 'false' }, flip);
  const mute = fakeButton({ 'aria-label': 'Mute', 'aria-checked': 'false' }, flip);
  assert.deepEqual(await runWith({ labelled: [channel, mute] }, 'mute', true), { found: true, ok: true });
  assert.deepEqual(await runWith({ labelled: [channel, mute] }, 'mute', true), { found: true, ok: true });
  assert.equal(mute.clicks, 1);
  assert.equal(channel.clicks, 0);
});

test('Finds the right button by position when Discord is not in English', async () => {
  const mute = fakeButton({ 'aria-label': 'Stumm', 'aria-checked': 'false' }, flip);
  const deafen = fakeButton({ 'aria-label': 'Taub', 'aria-checked': 'false' }, flip);
  const page = { labelled: [mute, deafen], switches: [mute, deafen] };
  assert.equal((await runWith(page, 'deafen', true)).ok, true);
  assert.equal(mute.clicks, 0);
  assert.equal(deafen.clicks, 1);
});

test('Reads the state from the label when aria-checked is missing', async () => {
  const mute = fakeButton({ 'aria-label': 'Unmute' });
  assert.deepEqual(await runWith({ labelled: [mute] }, 'mute', true), { found: true, ok: true });
  assert.equal(mute.clicks, 0);
});

test('Reports failure when the button is missing or does not change', async () => {
  assert.deepEqual(await runWith({}, 'mute', true), { found: false, ok: false });
  const stuck = fakeButton({ 'aria-label': 'Mute', 'aria-checked': 'false' });
  assert.deepEqual(await runWith({ labelled: [stuck] }, 'mute', true), { found: true, ok: false });
  assert.equal(stuck.clicks, 1);
});

test('Rejects unknown controls when building the page script', () => {
  assert.throws(() => buildVoiceControlScript('camera', true));
});

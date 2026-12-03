// Unit tests for src/utils/snackbar.js (notification placement). Run with `npm test`.
// Uses Node's built-in test runner; the module has no imports, so no build step is needed.
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';

// Node needs the file extension to import an ES module
/* eslint-disable import/extensions */
import {
  getSnackbarBottomOffset,
  getSnackbarPlayerFrame,
  snackbarDefaultBottomOffset,
  snackbarObstacleSelector,
} from '../../src/utils/snackbar.js';
/* eslint-enable import/extensions */

const makeRect = ({
  left, top, width, height,
}) => ({
  left,
  top,
  width,
  height,
  right: left + width,
  bottom: top + height,
});

// Minimal stand-in for a DOM element: what the code reads is getClientRects() (is it rendered?)
// and getBoundingClientRect()
const makeElement = (rect, { rendered = true } = {}) => ({
  getClientRects: () => (rendered ? [rect] : []),
  getBoundingClientRect: () => rect,
});

// Desktop 1366x768: app bar 64px, chat drawer 300px, so the player is 1066px wide.
// Shaka's control bar is 98% of the player wide and ~61px tall at the bottom.
const desktop = { viewportWidth: 1366, viewportHeight: 768, topInset: 64 };
const desktopControls = makeRect({
  left: 10.66, top: 707.6, width: 1044.68, height: 60.4,
});

describe('snackbarObstacleSelector', () => {
  test('lists everything the snackbar must not cover', () => {
    const selectors = snackbarObstacleSelector.split(', ');
    assert.deepEqual(selectors.sort(), [
      '.message-input',
      '.shaka-bottom-controls',
      '.shaka-overflow-menu',
      '.shaka-settings-menu',
      '.skip-intro',
    ]);
  });

  test('default offset outside the player matches the control bar height', () => {
    assert.equal(snackbarDefaultBottomOffset, 56);
  });
});

describe('getSnackbarPlayerFrame', () => {
  test('returns null without player controls', () => {
    assert.equal(getSnackbarPlayerFrame({ ...desktop, controls: null }), null);
  });

  test('returns null when the controls are not rendered', () => {
    const controls = makeElement(desktopControls, { rendered: false });
    assert.equal(getSnackbarPlayerFrame({ ...desktop, controls }), null);
  });

  test('returns null when the controls have no width', () => {
    const controls = makeElement(makeRect({
      left: 0, top: 700, width: 0, height: 60,
    }));
    assert.equal(getSnackbarPlayerFrame({ ...desktop, controls }), null);
  });

  test('returns null when the controls are under the app bar or below the viewport', () => {
    const underAppBar = makeElement(makeRect({
      left: 0, top: 64, width: 1000, height: 60,
    }));
    const belowViewport = makeElement(makeRect({
      left: 0, top: 768, width: 1000, height: 60,
    }));
    assert.equal(getSnackbarPlayerFrame({ ...desktop, controls: underAppBar }), null);
    assert.equal(getSnackbarPlayerFrame({ ...desktop, controls: belowViewport }), null);
  });

  test('desktop: centred over the player, just above the seek bar, clear of the ⚙ menu', () => {
    const frame = getSnackbarPlayerFrame({ ...desktop, controls: makeElement(desktopControls) });
    assert.deepEqual(frame, {
      left: 11, // rounded
      right: 311, // chat drawer + player margin, rounded
      bottom: 61, // 60.4 rounded up so it never touches the seek bar
      maxWidth: 478, // 1044.68 - 2 × 283 reserve for the ⚙ menu, rounded down
    });
  });

  test('wide player: max width capped at Vuetify\'s 672px', () => {
    const controls = makeElement(makeRect({
      left: 16.2, top: 1019, width: 1587.6, height: 61,
    }));
    const frame = getSnackbarPlayerFrame({
      viewportWidth: 1920, viewportHeight: 1080, topInset: 64, controls,
    });
    assert.equal(frame.maxWidth, 672);
  });

  test('narrow player: no max width (lifted above an open menu instead)', () => {
    const controls = makeElement(makeRect({
      left: 3.9, top: 160, width: 382.2, height: 59,
    }));
    const frame = getSnackbarPlayerFrame({
      viewportWidth: 390, viewportHeight: 844, topInset: 56, controls,
    });
    assert.equal(frame.maxWidth, null);
    assert.equal(frame.bottom, 684);
  });

  test('max width is only set when at least Vuetify\'s 344px minimum fits', () => {
    const frameFor = (width) => getSnackbarPlayerFrame({
      ...desktop,
      controls: makeElement(makeRect({
        left: 0, top: 700, width, height: 60,
      })),
    });
    assert.equal(frameFor(910).maxWidth, 344); // 910 - 566
    assert.equal(frameFor(909.9).maxWidth, null);
  });

  test('side paddings never go negative', () => {
    const controls = makeElement(makeRect({
      left: -5, top: 700, width: 1380, height: 60,
    }));
    const frame = getSnackbarPlayerFrame({ ...desktop, controls });
    assert.equal(frame.left, 0);
    assert.equal(frame.right, 0);
  });
});

describe('getSnackbarBottomOffset', () => {
  // A laid-out 500px wide snackbar box in the middle of the player
  const snackbarRect = makeRect({
    left: 300, top: 600, width: 500, height: 48,
  });
  const controls = makeElement(makeRect({
    left: 11, top: 707, width: 1044, height: 61,
  }));
  // Open ⚙ menu: 15px from the player's right edge (1066), 62px up, 250px tall, 240px wide
  const settingsMenu = makeElement(makeRect({
    left: 811, top: 456, width: 240, height: 250,
  }));

  const offset = (options) => getSnackbarBottomOffset({
    ...desktop, snackbarRect, obstacles: [], ...options,
  });

  test('no obstacles: stays at the minimum offset', () => {
    assert.equal(offset({}), 0);
    assert.equal(offset({ minOffset: snackbarDefaultBottomOffset }), 56);
  });

  test('a negative minimum offset is treated as 0', () => {
    assert.equal(offset({ minOffset: -20 }), 0);
  });

  test('never pushed under the app bar', () => {
    // 768 - 64 app bar - (48 + 2 × 8 margin) = 640
    assert.equal(offset({ minOffset: 1000 }), 640);
  });

  test('a taller snackbar gets less room below the app bar', () => {
    const tall = makeRect({
      left: 300, top: 500, width: 500, height: 100,
    });
    assert.equal(offset({ snackbarRect: tall, minOffset: 1000 }), 588);
  });

  test('player with controls only: sits right on top of the seek bar', () => {
    assert.equal(offset({ obstacles: [controls], minOffset: 61 }), 61);
  });

  test('open ⚙ menu in its column: lifted on top of the menu', () => {
    const wide = makeRect({
      left: 300, top: 600, width: 600, height: 48,
    });
    assert.equal(
      offset({ snackbarRect: wide, obstacles: [controls, settingsMenu], minOffset: 61 }),
      312, // 768 - 456
    );
  });

  test('open ⚙ menu beside it: stays just above the seek bar', () => {
    assert.equal(offset({ obstacles: [controls, settingsMenu], minOffset: 61 }), 61);
  });

  test('obstacles outside its column are ignored', () => {
    const skipIntro = makeElement(makeRect({
      left: 1200, top: 690, width: 150, height: 50,
    }));
    assert.equal(offset({ obstacles: [skipIntro] }), 0);
  });

  test('before the snackbar is laid out, obstacles anywhere across the screen count', () => {
    const skipIntro = makeElement(makeRect({
      left: 1200, top: 690, width: 150, height: 50,
    }));
    assert.equal(offset({ snackbarRect: null, obstacles: [skipIntro] }), 78); // 768 - 690
    const zeroWidth = makeRect({
      left: 0, top: 0, width: 0, height: 0,
    });
    assert.equal(offset({ snackbarRect: zeroWidth, obstacles: [skipIntro] }), 78);
  });

  test('hidden, zero-height and off-screen obstacles are ignored', () => {
    const at = (top, height, opts) => makeElement(makeRect({
      left: 0, top, width: 1366, height,
    }), opts);
    assert.equal(offset({
      obstacles: [
        at(700, 68, { rendered: false }), // closed menu (display: none)
        at(700, 0), // nothing to cover
        at(0, 64), // under the app bar
        at(768, 50), // below the viewport
      ],
    }), 0);
  });

  test('chat input on a phone: lifted above it', () => {
    const phoneSnackbar = makeRect({
      left: 23, top: 700, width: 344, height: 48,
    });
    const messageInput = makeElement(makeRect({
      left: 0, top: 780, width: 390, height: 64,
    }));
    assert.equal(getSnackbarBottomOffset({
      viewportWidth: 390,
      viewportHeight: 844,
      topInset: 56,
      snackbarRect: phoneSnackbar,
      obstacles: [messageInput],
      minOffset: snackbarDefaultBottomOffset,
    }), 64); // 844 - 780, above the 56px default
  });

  test('fits into a gap between obstacles when there is room', () => {
    const low = makeElement(makeRect({
      left: 0, top: 700, width: 1366, height: 68,
    }));
    const high = makeElement(makeRect({
      left: 0, top: 500, width: 1366, height: 100,
    }));
    // Gap 600–700 fits the 64px snackbar (48 + 2 × 8 margin)
    assert.equal(offset({ obstacles: [low, high] }), 68);
  });

  test('skips a gap that is too small', () => {
    const low = makeElement(makeRect({
      left: 0, top: 700, width: 1366, height: 68,
    }));
    const high = makeElement(makeRect({
      left: 0, top: 600, width: 1366, height: 60,
    }));
    // Gap 660–700 is only 40px
    assert.equal(offset({ obstacles: [low, high] }), 168); // 768 - 600
  });

  test('nowhere free: as high as the app bar allows', () => {
    const tallMenu = makeElement(makeRect({
      left: 0, top: 100, width: 1366, height: 660,
    }));
    assert.equal(offset({ obstacles: [tallMenu] }), 640);
  });

  test('fractional obstacle edges are rounded up so they are never covered', () => {
    const fractional = makeElement(makeRect({
      left: 11, top: 707.3, width: 1044, height: 60.7,
    }));
    assert.equal(offset({ obstacles: [fractional] }), 61);
  });
});

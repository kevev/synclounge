// Things the global snackbar must never cover. It is lifted above any of these that are visible
// and share its horizontal space: Shaka's control bar (seek bar + buttons,
// measured even while faded out so the snackbar doesn't jump when the controls reappear), open
// Shaka settings menus, the Skip Intro button and the chat input.
export const snackbarObstacleSelector = [
  '.shaka-bottom-controls',
  '.shaka-overflow-menu',
  '.shaka-settings-menu',
  '.skip-intro',
  '.message-input',
].join(', ');

// Vuetify's margin around the snackbar box, its width limits and minimum height
const snackbarMargin = 8;
const snackbarMinWidth = 344;
const snackbarMaxWidth = 672;
const defaultSnackbarHeight = 48;

// Height of Shaka's control bar (seek bar + buttons). Outside the player the snackbar is kept this
// far up too, so notifications show in the same place on every screen.
export const snackbarDefaultBottomOffset = 56;

// Room to keep free on each side of the player for an open Shaka settings menu (15px from the
// player's right edge, 190px minimum width, usually ~240px with values shown) plus a gap
const playerMenuReserve = 15 + 260 + snackbarMargin;

/**
 * Where to show the snackbar while the player's controls are on screen: centred over the player
 * (above the play buttons), narrow enough that it never reaches an open settings menu.
 *
 * @param {Object} options
 * @param {Element|null} options.controls Shaka's `.shaka-bottom-controls`
 * @param {number} options.viewportWidth
 * @param {number} options.viewportHeight
 * @param {number} options.topInset Height reserved at the top (app bar)
 * @returns {{left: number, right: number, bottom: number, maxWidth: number|null}|null} Side
 *   paddings for the snackbar container, the bottom offset that puts it just above the seek bar,
 *   and a max width for its box; or null when not over the player
 */
export const getSnackbarPlayerFrame = ({
  controls, viewportWidth, viewportHeight, topInset,
}) => {
  if (!controls || controls.getClientRects().length === 0) {
    return null;
  }

  const rect = controls.getBoundingClientRect();
  if (rect.width === 0 || rect.top <= topInset || rect.top >= viewportHeight) {
    return null;
  }

  const left = Math.max(0, Math.round(rect.left));
  const right = Math.max(0, Math.round(viewportWidth - rect.right));
  const roomBesideMenus = Math.min(
    Math.floor(rect.width - 2 * playerMenuReserve),
    snackbarMaxWidth,
  );

  return {
    left,
    right,
    bottom: Math.ceil(viewportHeight - rect.top),
    // On narrow players there's no room beside a menu; the snackbar is lifted above it instead
    maxWidth: roomBesideMenus >= snackbarMinWidth ? roomBesideMenus : null,
  };
};

const overlapsHorizontally = (a, b) => a.left < b.right && b.left < a.right;

const isRendered = (element) => element.getClientRects().length > 0;

/**
 * How far (px) the snackbar must be lifted from the bottom of the viewport: the lowest position
 * at or above `minOffset` where it covers none of the obstacles.
 *
 * @param {Object} options
 * @param {DOMRect|null} options.snackbarRect Current rect of the snackbar box, if rendered
 * @param {number} options.viewportWidth
 * @param {number} options.viewportHeight
 * @param {number} options.topInset Height reserved at the top (app bar)
 * @param {Element[]} options.obstacles Elements to keep clear of
 * @param {number} [options.minOffset] Lowest allowed offset (player: just above the seek bar)
 * @returns {number}
 */
export const getSnackbarBottomOffset = ({
  snackbarRect, viewportWidth, viewportHeight, topInset, obstacles, minOffset = 0,
}) => {
  const isLaidOut = snackbarRect && snackbarRect.width > 0;

  // Before the snackbar is laid out, assume it could be anywhere horizontally
  const horizontalSpan = isLaidOut ? snackbarRect : { left: 0, right: viewportWidth };
  const height = (isLaidOut ? snackbarRect.height : defaultSnackbarHeight) + 2 * snackbarMargin;

  const blockers = obstacles
    .filter(isRendered)
    .map((element) => element.getBoundingClientRect())
    .filter((rect) => rect.height > 0
      // Only what is on screen and in the snackbar's column matters
      && rect.bottom > topInset && rect.top < viewportHeight
      && overlapsHorizontally(rect, horizontalSpan));

  // Never push it under the app bar
  const maxOffset = Math.max(0, viewportHeight - topInset - height);
  const lowest = Math.min(Math.max(minOffset, 0), maxOffset);

  if (blockers.length === 0) {
    return lowest;
  }

  const isFreeAt = (offset) => {
    const bottom = viewportHeight - offset;
    const top = bottom - height;
    return blockers.every((rect) => rect.bottom <= top || rect.top >= bottom);
  };

  // Candidate spots: the lowest allowed one, or resting just on top of one of the obstacles
  const freeOffset = [lowest, ...blockers.map((rect) => Math.ceil(viewportHeight - rect.top))]
    .filter((offset) => offset >= lowest && offset <= maxOffset)
    .sort((a, b) => a - b)
    .find(isFreeAt);

  if (freeOffset !== undefined) {
    return freeOffset;
  }

  // Nowhere fully free (e.g. a tall settings menu is open): go above the highest obstacle, as far
  // as the app bar allows
  const highestTop = Math.min(...blockers.map((rect) => rect.top));
  return Math.min(Math.max(Math.ceil(viewportHeight - highestTop), lowest), maxOffset);
};

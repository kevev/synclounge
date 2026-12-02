// Things the global snackbar must never cover. It sits bottom-right and is lifted above any of
// these that are visible and share its horizontal space: Shaka's control bar (seek bar + buttons,
// measured even while faded out so the snackbar doesn't jump when the controls reappear), open
// Shaka settings menus, the Skip Intro button and the chat input.
export const snackbarObstacleSelector = [
  '.shaka-bottom-controls',
  '.shaka-overflow-menu',
  '.shaka-settings-menu',
  '.skip-intro',
  '.message-input',
].join(', ');

// Vuetify's margin around the snackbar box, and its minimum height
const snackbarMargin = 8;
const defaultSnackbarHeight = 48;

const overlapsHorizontally = (a, b) => a.left < b.right && b.left < a.right;

const isRendered = (element) => element.getClientRects().length > 0;

/**
 * How far (px) the snackbar must be lifted from the bottom of the viewport: the lowest position
 * where it covers none of the obstacles (so "bottom-right" whenever that is free).
 *
 * @param {Object} options
 * @param {DOMRect|null} options.snackbarRect Current rect of the snackbar box, if rendered
 * @param {number} options.viewportWidth
 * @param {number} options.viewportHeight
 * @param {number} options.topInset Height reserved at the top (app bar)
 * @param {Element[]} options.obstacles Elements to keep clear of
 * @returns {number}
 */
export const getSnackbarBottomOffset = ({
  snackbarRect, viewportWidth, viewportHeight, topInset, obstacles,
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

  if (blockers.length === 0) {
    return 0;
  }

  // Never push it under the app bar
  const maxOffset = Math.max(0, viewportHeight - topInset - height);

  const isFreeAt = (offset) => {
    const bottom = viewportHeight - offset;
    const top = bottom - height;
    return blockers.every((rect) => rect.bottom <= top || rect.top >= bottom);
  };

  // Candidate spots: the very bottom, or resting just on top of one of the obstacles
  const freeOffset = [0, ...blockers.map((rect) => Math.ceil(viewportHeight - rect.top))]
    .filter((offset) => offset >= 0 && offset <= maxOffset)
    .sort((a, b) => a - b)
    .find(isFreeAt);

  if (freeOffset !== undefined) {
    return freeOffset;
  }

  // Nowhere fully free (e.g. a tall settings menu is open): go above the highest obstacle, as far
  // as the app bar allows
  const highestTop = Math.min(...blockers.map((rect) => rect.top));
  return Math.min(Math.max(Math.ceil(viewportHeight - highestTop), 0), maxOffset);
};

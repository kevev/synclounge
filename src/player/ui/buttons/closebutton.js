import shaka from 'shaka-player/dist/shaka-player.ui.debug';
import { icons, createIcon } from '@/player/ui/icons';

export default (store) => {
  class CloseButton extends shaka.ui.Element {
    constructor(parent, controls) {
      super(parent, controls);

      // The actual button that will be displayed
      this.button = document.createElement('button');
      this.button.classList.add('shaka-close-button');
      this.button.classList.add('shaka-slplayer-button');
      this.button.setAttribute('aria-label', 'Stop');
      createIcon(icons.CLOSE, this.button);
      this.parent.appendChild(this.button);

      // Listen for clicks on the button to start the next playback
      this.eventManager.listen(this.button, 'click', () => {
        store.dispatch('slplayer/PRESS_STOP');
      });
    }
  }

  const factory = {
    create: (rootElement, controls) => new CloseButton(rootElement, controls),
  };

  shaka.ui.Controls.registerElement('close', factory);
};

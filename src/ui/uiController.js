(function (global) {
  'use strict';

  const Dynamo = (global.Dynamo = global.Dynamo || {});

  /**
   * Controls screen-specific DOM visibility and button bindings
   * so only elements relevant to the active game state are displayed.
   */
  class UIController {
    constructor(elements, handlers) {
      this._els = elements;
      this._handlers = handlers;

      this._onStart = () => this._handlers.onStart();
      this._onPause = () => this._handlers.onPause();
      this._onResume = () => this._handlers.onResume();
      this._onQuit = () => this._handlers.onQuit();

      this._bind();
    }

    _bind() {
      this._els.btnStart.addEventListener('click', this._onStart);
      this._els.btnPause.addEventListener('click', this._onPause);
      this._els.btnResume.addEventListener('click', this._onResume);
      this._els.btnQuit.addEventListener('click', this._onQuit);
    }

    destroy() {
      this._els.btnStart.removeEventListener('click', this._onStart);
      this._els.btnPause.removeEventListener('click', this._onPause);
      this._els.btnResume.removeEventListener('click', this._onResume);
      this._els.btnQuit.removeEventListener('click', this._onQuit);
    }

    syncState(stateName) {
      const { STATES } = Dynamo.CONFIG;
      const isTitle = stateName === STATES.TITLE;
      const isActive = stateName === STATES.ACTIVE;
      const isPaused = stateName === STATES.PAUSED;

      this._els.screenTitle.hidden = !isTitle;
      this._els.hudBar.hidden = !isActive;
      this._els.screenPause.hidden = !isPaused;
    }

    setHudReadouts({ chamber = '--', output = '000000' } = {}) {
      this._els.hudChamber.textContent = String(chamber);
      this._els.hudOutput.textContent = String(output);
    }
  }

  Dynamo.UIController = UIController;
})(window);


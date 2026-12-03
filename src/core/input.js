(function (global) {
  'use strict';

  const Dynamo = (global.Dynamo = global.Dynamo || {});

  const PREVENTED_KEYS = new Set([
    'Space',
    'ArrowUp',
    'ArrowDown',
    'ArrowLeft',
    'ArrowRight',
  ]);

  /**
   * Unified keyboard and mouse input tracker mapped to logical canvas coordinates.
   * Call endFrame() at the conclusion of each update tick to clear edge triggers.
   */
  class InputManager {
    constructor(canvas, logicalWidth, logicalHeight) {
      this._canvas = canvas;
      this._logicalWidth = logicalWidth;
      this._logicalHeight = logicalHeight;

      this._keysDown = new Set();
      this._keysPressed = new Set();
      this._keysReleased = new Set();

      this._buttonsDown = new Set();
      this._buttonsPressed = new Set();
      this._buttonsReleased = new Set();

      this._pointer = {
        x: logicalWidth * 0.5,
        y: logicalHeight * 0.5,
        inside: false,
      };

      this._gameplayActive = false;

      this._onKeyDown = this._handleKeyDown.bind(this);
      this._onKeyUp = this._handleKeyUp.bind(this);
      this._onMouseMove = this._handleMouseMove.bind(this);
      this._onMouseDown = this._handleMouseDown.bind(this);
      this._onMouseUp = this._handleMouseUp.bind(this);
      this._onMouseLeave = this._handleMouseLeave.bind(this);
      this._onBlur = this._handleBlur.bind(this);
      this._onVisibilityChange = this._handleVisibilityChange.bind(this);

      this._attach();
    }

    _attach() {
      global.addEventListener('keydown', this._onKeyDown);
      global.addEventListener('keyup', this._onKeyUp);
      global.addEventListener('blur', this._onBlur);
      if (global.document && typeof global.document.addEventListener === 'function') {
        global.document.addEventListener('visibilitychange', this._onVisibilityChange);
      }

      this._canvas.addEventListener('mousemove', this._onMouseMove);
      this._canvas.addEventListener('mousedown', this._onMouseDown);
      global.addEventListener('mouseup', this._onMouseUp);
      this._canvas.addEventListener('mouseleave', this._onMouseLeave);
    }

    destroy() {
      global.removeEventListener('keydown', this._onKeyDown);
      global.removeEventListener('keyup', this._onKeyUp);
      global.removeEventListener('blur', this._onBlur);
      if (global.document && typeof global.document.removeEventListener === 'function') {
        if (typeof global.document.removeEventListener === 'function') {
          global.document.removeEventListener('visibilitychange', this._onVisibilityChange);
        }
      }

      this._canvas.removeEventListener('mousemove', this._onMouseMove);
      this._canvas.removeEventListener('mousedown', this._onMouseDown);
      global.removeEventListener('mouseup', this._onMouseUp);
      this._canvas.removeEventListener('mouseleave', this._onMouseLeave);
    }

    setGameplayActive(active) {
      this._gameplayActive = Boolean(active);
    }

    clearEdges() {
      this._keysPressed.clear();
      this._keysReleased.clear();
      this._buttonsPressed.clear();
      this._buttonsReleased.clear();
    }

    isKeyDown(code) {
      return this._keysDown.has(code);
    }

    wasKeyPressed(code) {
      return this._keysPressed.has(code);
    }

    wasKeyReleased(code) {
      return this._keysReleased.has(code);
    }

    isMouseDown(button = 0) {
      return this._buttonsDown.has(button);
    }

    wasMousePressed(button = 0) {
      return this._buttonsPressed.has(button);
    }

    wasMouseReleased(button = 0) {
      return this._buttonsReleased.has(button);
    }

    getPointer() {
      return {
        x: this._pointer.x,
        y: this._pointer.y,
        inside: this._pointer.inside,
      };
    }

    getMousePressPos() {
      return this._pressPos
        ? { x: this._pressPos.x, y: this._pressPos.y, inside: true }
        : this.getPointer();
    }

    endFrame() {
      this._keysPressed.clear();
      this._keysReleased.clear();
      this._buttonsPressed.clear();
      this._buttonsReleased.clear();
    }

    _handleKeyDown(event) {
      if (
        PREVENTED_KEYS.has(event.code) ||
        (this._gameplayActive && event.code === 'Tab')
      ) {
        if (typeof event.preventDefault === 'function') {
          event.preventDefault();
        }
      }
      if (event.repeat) return;
      if (!this._keysDown.has(event.code)) {
        this._keysDown.add(event.code);
        this._keysPressed.add(event.code);
      }
    }

    _handleKeyUp(event) {
      if (this._keysDown.delete(event.code)) {
        this._keysReleased.add(event.code);
      }
    }

    _handleMouseMove(event) {
      this._updatePointerFromEvent(event, true);
    }

    _handleMouseDown(event) {
      this._updatePointerFromEvent(event, true);
      this._pressPos = { x: this._pointer.x, y: this._pointer.y };
      if (!this._buttonsDown.has(event.button)) {
        this._buttonsDown.add(event.button);
        this._buttonsPressed.add(event.button);
      }
    }

    _handleMouseUp(event) {
      if (this._buttonsDown.delete(event.button)) {
        this._buttonsReleased.add(event.button);
      }
    }

    _handleMouseLeave() {
      this._pointer.inside = false;
    }

    _handleVisibilityChange() {
      if (global.document && global.document.hidden) {
        this._handleBlur();
      }
    }

    _handleBlur() {
      this._keysDown.clear();
      this._keysPressed.clear();
      this._keysReleased.clear();
      this._buttonsDown.clear();
      this._buttonsPressed.clear();
      this._buttonsReleased.clear();
    }

    _updatePointerFromEvent(event, inside) {
      const rect = this._canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;

      const normX = (event.clientX - rect.left) / rect.width;
      const normY = (event.clientY - rect.top) / rect.height;

      this._pointer.x = Math.max(0, Math.min(this._logicalWidth, normX * this._logicalWidth));
      this._pointer.y = Math.max(0, Math.min(this._logicalHeight, normY * this._logicalHeight));
      this._pointer.inside = inside;
    }
  }

  Dynamo.InputManager = InputManager;
})(window);


(function (global) {
  'use strict';

  const Dynamo = (global.Dynamo = global.Dynamo || {});

  /**
   * Fixed-clamp requestAnimationFrame loop driver.
   * Calls update(dt, elapsed) then render() each animation frame.
   */
  class GameLoop {
    constructor({ update, render, maxDt = 0.05 }) {
      this._update = update;
      this._render = render;
      this._maxDt = maxDt;
      this._rafId = 0;
      this._running = false;
      this._lastTime = 0;
      this._elapsed = 0;
      this._boundTick = this._tick.bind(this);
    }

    start() {
      if (this._running) return;
      this._running = true;
      this._lastTime = performance.now();
      this._rafId = global.requestAnimationFrame(this._boundTick);
    }

    stop() {
      if (!this._running) return;
      this._running = false;
      if (this._rafId) {
        global.cancelAnimationFrame(this._rafId);
        this._rafId = 0;
      }
    }

    isRunning() {
      return this._running;
    }

    getElapsed() {
      return this._elapsed;
    }

    _tick(now) {
      if (!this._running) return;

      const rawDt = (now - this._lastTime) / 1000;
      this._lastTime = now;
      const dt = Math.min(Math.max(rawDt, 0), this._maxDt);
      this._elapsed += dt;

      this._update(dt, this._elapsed);
      this._render();

      this._rafId = global.requestAnimationFrame(this._boundTick);
    }
  }

  Dynamo.GameLoop = GameLoop;
})(window);


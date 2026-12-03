(function (global) {
  'use strict';

  const Dynamo = (global.Dynamo = global.Dynamo || {});

  /**
   * Manages DPR-aware backing store sizing and responsive 16:9 fitting
   * of the canvas stage wrapper inside the single-screen container.
   */
  class Viewport {
    constructor(canvas, container, stageElement, logicalWidth, logicalHeight, maxDpr = 2) {
      this._canvas = canvas;
      this._container = container;
      this._stageElement = stageElement || canvas;
      this._logicalWidth = logicalWidth;
      this._logicalHeight = logicalHeight;
      this._maxDpr = maxDpr;
      this._dpr = 1;
      this._ctx = canvas.getContext('2d', { alpha: false });

      if (!this._ctx) {
        throw new Error('2D Canvas context could not be initialized.');
      }

      this._onResize = this.resize.bind(this);
      this._resizeObserver = null;
      this._attach();
      this.resize();
    }

    _attach() {
      global.addEventListener('resize', this._onResize);
      if (typeof global.ResizeObserver === 'function') {
        this._resizeObserver = new global.ResizeObserver(this._onResize);
        this._resizeObserver.observe(this._container);
      }
    }

    destroy() {
      global.removeEventListener('resize', this._onResize);
      if (this._resizeObserver) {
        this._resizeObserver.disconnect();
        this._resizeObserver = null;
      }
    }

    getContext() {
      return this._ctx;
    }

    getLogicalSize() {
      return { width: this._logicalWidth, height: this._logicalHeight };
    }

    getCssSize() {
      return this._cssSize
        ? { width: this._cssSize.width, height: this._cssSize.height }
        : { width: this._logicalWidth, height: this._logicalHeight };
    }

    resize() {
      const bounds = this._container.getBoundingClientRect();
      const availW = Math.max(1, bounds.width);
      const availH = Math.max(1, bounds.height);
      const targetAspect = this._logicalWidth / this._logicalHeight;

      let cssW = availW;
      let cssH = cssW / targetAspect;
      if (cssH > availH) {
        cssH = availH;
        cssW = cssH * targetAspect;
      }

      this._stageElement.style.width = `${Math.floor(cssW)}px`;
      this._stageElement.style.height = `${Math.floor(cssH)}px`;
      if (this._stageElement.style && typeof this._stageElement.style.setProperty === 'function') {
        this._stageElement.style.setProperty(
          '--stage-scale',
          (cssW / this._logicalWidth).toFixed(4)
        );
      }
      this._cssSize = { width: Math.floor(cssW), height: Math.floor(cssH) };

      const dpr = Math.min(global.devicePixelRatio || 1, this._maxDpr);
      const pixelW = Math.round(this._logicalWidth * dpr);
      const pixelH = Math.round(this._logicalHeight * dpr);

      if (this._canvas.width !== pixelW || this._canvas.height !== pixelH) {
        this._canvas.width = pixelW;
        this._canvas.height = pixelH;
      }
      this._dpr = dpr;
    }

    beginFrame() {
      this._ctx.setTransform(this._dpr, 0, 0, this._dpr, 0, 0);
    }
  }

  Dynamo.Viewport = Viewport;
})(window);

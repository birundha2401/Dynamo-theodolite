(function (global) {
  'use strict';

  const Dynamo = (global.Dynamo = global.Dynamo || {});

  /**
   * Lightweight publish/subscribe event bus for decoupled communication
   * between state management, input, UI, and future gameplay modules.
   */
  class EventBus {
    constructor() {
      this._listeners = new Map();
    }

    on(eventName, handler) {
      if (!this._listeners.has(eventName)) {
        this._listeners.set(eventName, new Set());
      }
      this._listeners.get(eventName).add(handler);
      return () => this.off(eventName, handler);
    }

    off(eventName, handler) {
      const handlers = this._listeners.get(eventName);
      if (handlers) {
        handlers.delete(handler);
        if (handlers.size === 0) {
          this._listeners.delete(eventName);
        }
      }
    }

    emit(eventName, payload) {
      const handlers = this._listeners.get(eventName);
      if (!handlers) return;
      for (const handler of handlers) {
        handler(payload);
      }
    }

    clear() {
      this._listeners.clear();
    }
  }

  Dynamo.EventBus = EventBus;
})(window);


(function (global) {
  'use strict';

  const Dynamo = (global.Dynamo = global.Dynamo || {});

  /**
   * Finite state machine managing screen/game lifecycle states.
   * Future gameplay phases can register additional states (e.g. LEVEL_CLEAR, GAME_OVER)
   * without changing the core loop or transition pipeline.
   */
  class StateManager {
    constructor(eventBus) {
      this._eventBus = eventBus || null;
      this._states = new Map();
      this._currentName = null;
      this._currentState = null;
    }

    register(name, handlers) {
      if (!name || typeof handlers !== 'object' || handlers === null) {
        throw new Error(`Invalid state registration: ${String(name)}`);
      }
      this._states.set(name, {
        enter: handlers.enter || null,
        exit: handlers.exit || null,
        update: handlers.update || null,
        render: handlers.render || null,
      });
    }

    getCurrent() {
      return this._currentName;
    }

    is(name) {
      return this._currentName === name;
    }

    transition(nextName, params) {
      if (!this._states.has(nextName)) {
        throw new Error(`Cannot transition to unregistered state: ${String(nextName)}`);
      }
      if (this._currentName === nextName) return false;

      const prevName = this._currentName;
      const prevState = this._currentState;
      const nextState = this._states.get(nextName);

      if (prevState && prevState.exit) {
        prevState.exit(nextName, params);
      }

      this._currentName = nextName;
      this._currentState = nextState;

      if (nextState.enter) {
        nextState.enter(prevName, params);
      }

      if (this._eventBus) {
        this._eventBus.emit('state:change', {
          from: prevName,
          to: nextName,
          params: params || null,
        });
      }

      return true;
    }

    update(dt, elapsed, context) {
      if (this._currentState && this._currentState.update) {
        this._currentState.update(dt, elapsed, context);
      }
    }

    render(ctx, context) {
      if (this._currentState && this._currentState.render) {
        this._currentState.render(ctx, context);
      }
    }
  }

  Dynamo.StateManager = StateManager;
})(window);


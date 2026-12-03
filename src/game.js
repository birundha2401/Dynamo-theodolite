(function (global) {
  'use strict';

  const Dynamo = (global.Dynamo = global.Dynamo || {});

  /**
   * Top-level application coordinator assembling rendering, input,
   * state management, loop lifecycle, and UI synchronization.
   */
  class GameApp {
    constructor(dom) {
      const C = Dynamo.CONFIG;

      this.events = new Dynamo.EventBus();
      this.viewport = new Dynamo.Viewport(
        dom.canvas,
        dom.stageContainer,
        dom.canvasStage,
        C.LOGICAL_WIDTH,
        C.LOGICAL_HEIGHT,
        C.MAX_DPR
      );
      this.input = new Dynamo.InputManager(
        dom.canvas,
        C.LOGICAL_WIDTH,
        C.LOGICAL_HEIGHT
      );
      this.backdrop = new Dynamo.TurbinePitBackdrop(
        C.LOGICAL_WIDTH,
        C.LOGICAL_HEIGHT,
        C.THEME
      );
      this.progression = new Dynamo.ProgressionManager();
      this.activeLevelId = 1;
      this.mechanics = new Dynamo.MechanicsSystem();
      this.arenaRenderer = new Dynamo.ArenaRenderer(C.THEME);
      this._lastOutputText = '';
      this.stateManager = new Dynamo.StateManager(this.events);
      this.ui = new Dynamo.UIController(dom.ui, {
        onStart: () => this.stateManager.transition(C.STATES.LEVEL_SELECT),
        onStartLevelOne: () => this.startLevel(1),
        onHome: () => this.stateManager.transition(C.STATES.TITLE),
        onSelectLevel: (levelId) => this.startLevel(levelId),
        onPause: () => this.stateManager.transition(C.STATES.PAUSED),
        onResume: () => this.stateManager.transition(C.STATES.ACTIVE),
        onQuit: () => this.stateManager.transition(C.STATES.TITLE),
      });

      this._registerStates();
      this._bindEvents();

      this.loop = new Dynamo.GameLoop({
        update: (dt, elapsed) => this._update(dt, elapsed),
        render: () => this._render(),
        maxDt: C.MAX_DT_SECONDS,
      });
    }

    _registerStates() {
      const { STATES } = Dynamo.CONFIG;

      this.stateManager.register(STATES.TITLE, {
        enter: () => {
          this.ui.setHowToPlayOpen(false);
        },
        update: (dt) => {
          this.backdrop.update(dt);

          if (this.ui.isHowToPlayOpen()) {
            if (this.input.wasKeyPressed('Escape')) {
              this.ui.setHowToPlayOpen(false);
            }
            return;
          }

          const activeEl = document.activeElement;
          const buttonFocused = activeEl && activeEl.tagName === 'BUTTON';
          if (
            !buttonFocused &&
            (this.input.wasKeyPressed('Enter') || this.input.wasKeyPressed('Space'))
          ) {
            this.stateManager.transition(STATES.LEVEL_SELECT);
          }
        },
        render: (ctx) => {
          this.backdrop.render(ctx);
        },
      });

      this.stateManager.register(STATES.LEVEL_SELECT, {
        enter: () => {
          this.ui.renderLevelCards(this.progression.getLevelsWithStatus());
        },
        update: (dt) => {
          this.backdrop.update(dt);
          if (this.input.wasKeyPressed('Escape')) {
            this.stateManager.transition(STATES.TITLE);
          }
        },
        render: (ctx) => {
          this.backdrop.render(ctx);
        },
      });

      this.stateManager.register(STATES.ACTIVE, {
        enter: (prev, params) => {
          if (prev !== STATES.PAUSED) {
            const requestedId = (params && params.levelId) || this.activeLevelId || 1;
            this.activeLevelId = this.progression.isUnlocked(requestedId) ? requestedId : 1;
            this.mechanics.reset();
            this._lastOutputText = '';
          }
          this._syncActiveHud();
        },
        exit: () => {
          this.mechanics.releaseGrab();
        },
        update: (dt) => {
          this.backdrop.update(dt);
          this.mechanics.update(dt, this.input);
          this._syncActiveHud();
          if (this.input.wasKeyPressed('Escape') || this.input.wasKeyPressed('KeyP')) {
            this.stateManager.transition(STATES.PAUSED);
          }
        },
        render: (ctx) => {
          this.backdrop.render(ctx);
          this.arenaRenderer.render(ctx, this.mechanics.arena);
        },
      });

      this.stateManager.register(STATES.PAUSED, {
        update: () => {
          if (this.input.wasKeyPressed('Escape') || this.input.wasKeyPressed('KeyP')) {
            this.stateManager.transition(STATES.ACTIVE);
          }
        },
        render: (ctx) => {
          this.backdrop.render(ctx);
          this.arenaRenderer.render(ctx, this.mechanics.arena);
        },
      });
    }

    _bindEvents() {
      this._unsubState = this.events.on('state:change', ({ to }) => {
        this.ui.syncState(to);
        if (document.activeElement instanceof HTMLElement) {
          document.activeElement.blur();
        }
      });
    }

    start() {
      this.stateManager.transition(Dynamo.CONFIG.STATES.TITLE);
      this.loop.start();
    }

    startLevel(levelId) {
      if (!this.progression.isUnlocked(levelId)) return false;
      return this.stateManager.transition(Dynamo.CONFIG.STATES.ACTIVE, { levelId });
    }

    _syncActiveHud() {
      const level = this.progression.getLevel(this.activeLevelId);
      const chamber = level ? `${level.code} · ${level.name}` : '--';
      const watts = this.mechanics.arena.bridges.length * 250;
      const output = String(watts).padStart(6, '0');
      if (output !== this._lastOutputText) {
        this._lastOutputText = output;
        this.ui.setHudReadouts({ chamber, output });
      }
    }

    destroy() {
      this.loop.stop();
      if (this._unsubState) {
        this._unsubState();
      }
      this.ui.destroy();
      this.input.destroy();
      this.viewport.destroy();
      this.events.clear();
    }

    _update(dt, elapsed) {
      this.stateManager.update(dt, elapsed, this);
      this.input.endFrame();
    }

    _render() {
      const ctx = this.viewport.getContext();
      this.viewport.beginFrame();
      this.stateManager.render(ctx, this);
    }
  }

  Dynamo.GameApp = GameApp;
})(window);


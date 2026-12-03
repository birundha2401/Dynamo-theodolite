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
      this.mechanics = new Dynamo.MechanicsSystem(null, { eventBus: this.events });
      this.arenaRenderer = new Dynamo.ArenaRenderer(C.THEME);
      this._lastHudSignature = '';
      this._linkBannerTimer = 0;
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
            this._lastHudSignature = '';
            this._linkBannerTimer = 0;
          }
          this._syncActiveHud();
        },
        exit: () => {
          this.mechanics.releaseGrab();
        },
        update: (dt) => {
          this.backdrop.update(dt);
          if (this._linkBannerTimer > 0) {
            this._linkBannerTimer = Math.max(0, this._linkBannerTimer - dt);
          }
          this.mechanics.update(dt, this.input);
          if (
            this.mechanics.arena.bridgeSummary &&
            this.mechanics.arena.bridgeSummary.justCompleted
          ) {
            this._linkBannerTimer = 1.4;
          }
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
      const arena = this.mechanics.arena;
      const summary = arena.bridgeSummary;

      const chamber = level ? `${level.code} · ${level.name}` : '--';
      const activeCount = arena.bridges.length;
      const targetCount = arena.targetBridges || 2;
      const bridges = `${activeCount} / ${targetCount}`;
      const output = String(activeCount * 250).padStart(6, '0');

      let linkLabel = summary ? summary.label : 'STANDBY';
      let linkTone = summary ? summary.status : 'idle';

      if (summary && summary.status === 'failed') {
        linkTone =
          summary.reason === Dynamo.BRIDGE_FAILURE.SAME_POLARITY ? 'failed' : 'warn';
      } else if (this._linkBannerTimer > 0 && activeCount > 0 && activeCount < targetCount) {
        linkLabel = 'BRIDGE LOCKED';
        linkTone = 'connected';
      }

      const sig = `${chamber}|${bridges}|${output}|${linkLabel}|${linkTone}`;
      if (sig !== this._lastHudSignature) {
        this._lastHudSignature = sig;
        this.ui.setHudReadouts({ chamber, bridges, output, linkLabel, linkTone });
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


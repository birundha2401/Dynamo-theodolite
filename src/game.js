(function (global) {
  'use strict';

  const Dynamo = (global.Dynamo = global.Dynamo || {});

  const STABILIZE_HOLD_SECONDS = 0.35;
  const MAX_PLAYABLE_LEVEL = 5;

  function formatDuration(seconds) {
    const whole = Math.max(0, Math.floor(seconds));
    const mins = Math.floor(whole / 60);
    const secs = whole % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }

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
      this.levelTimer = 0;
      this._stabilizeTimer = 0;
      this.mechanics = new Dynamo.MechanicsSystem(null, { eventBus: this.events });
      this.audio = Dynamo.AudioSystem ? new Dynamo.AudioSystem({ eventBus: this.events }) : null;
      this.vfx = Dynamo.VfxSystem ? new Dynamo.VfxSystem() : null;
      this.arenaRenderer = new Dynamo.ArenaRenderer(C.THEME);
      this._lastHudSignature = '';
      this._lastGuideText = '';
      this._linkBannerTimer = 0;
      this._unsubs = [];
      this.stateManager = new Dynamo.StateManager(this.events);
      this.ui = new Dynamo.UIController(dom.ui, {
        onStart: () => {
          if (this.stateManager.getCurrent() === C.STATES.TITLE) {
            this.stateManager.transition(C.STATES.LEVEL_SELECT);
          }
        },
        onStartLevelOne: () => {
          if (this.stateManager.getCurrent() === C.STATES.TITLE) {
            this.startLevel(1);
          }
        },
        onHome: () => {
          if (this.stateManager.getCurrent() !== C.STATES.TITLE) {
            this.stateManager.transition(C.STATES.TITLE);
          }
        },
        onOpenLevelSelect: () => {
          if (this.stateManager.getCurrent() !== C.STATES.LEVEL_SELECT) {
            this.stateManager.transition(C.STATES.LEVEL_SELECT);
          }
        },
        onSelectLevel: (levelId) => {
          if (this.stateManager.getCurrent() === C.STATES.LEVEL_SELECT) {
            this.startLevel(levelId);
          }
        },
        onPause: () => {
          if (this.stateManager.getCurrent() === C.STATES.ACTIVE) {
            this.stateManager.transition(C.STATES.PAUSED);
          }
        },
        onResume: () => {
          if (this.stateManager.getCurrent() === C.STATES.PAUSED) {
            this.stateManager.transition(C.STATES.ACTIVE);
          }
        },
        onQuit: () => {
          if (this.stateManager.getCurrent() === C.STATES.PAUSED) {
            this.stateManager.transition(C.STATES.TITLE);
          }
        },
        onReplayLevel: () => {
          const cur = this.stateManager.getCurrent();
          if (
            cur === C.STATES.LEVEL_COMPLETE ||
            cur === C.STATES.GAME_OVER ||
            cur === C.STATES.GRAND_VICTORY ||
            cur === C.STATES.PAUSED
          ) {
            this.startLevel(this.activeLevelId);
          }
        },
        onNextLevel: () => {
          if (this.stateManager.getCurrent() !== C.STATES.LEVEL_COMPLETE) {
            return;
          }
          const nextId = this.activeLevelId + 1;
          if (nextId <= MAX_PLAYABLE_LEVEL && this.progression.isUnlocked(nextId)) {
            this.startLevel(nextId);
          } else {
            this.stateManager.transition(C.STATES.LEVEL_SELECT);
          }
        },
        onToggleAudio: () => this.toggleAudio(),
      });
      if (this.audio) {
        this.ui.setAudioMuted(this.audio.isMuted());
      }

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
          if (this.vfx) this.vfx.reset();
          if (this.audio) this.audio.setMusicMode('home');
        },
        update: (dt) => {
          if (this.input.wasKeyPressed('KeyM')) {
            this.toggleAudio();
          }
          this.backdrop.update(dt);
          if (this.audio) this.audio.update(dt);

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
          if (this.audio) this.audio.setMusicMode('home');
        },
        update: (dt) => {
          if (this.input.wasKeyPressed('KeyM')) {
            this.toggleAudio();
          }
          this.backdrop.update(dt);
          if (this.audio) this.audio.update(dt);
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
            this.activeLevelId =
              requestedId <= MAX_PLAYABLE_LEVEL && this.progression.isUnlocked(requestedId)
                ? requestedId
                : 1;
            this.mechanics.reset(Dynamo.createLevelArena(this.activeLevelId));
            if (this.vfx) this.vfx.reset();
            this.levelTimer = 0;
            this._stabilizeTimer = 0;
            this._outcomeLocked = false;
            this._lastHudSignature = '';
            this._lastGuideText = '';
            this._linkBannerTimer = 0;
          }
          if (this.audio) this.audio.setMusicMode('gameplay');
          this._syncActiveHud();
          this._syncLevelGuide();
        },
        exit: () => {
          this.mechanics.releaseGrab();
        },
        update: (dt) => {
          if (this.input.wasKeyPressed('KeyM')) {
            this.toggleAudio();
          }
          if (this._outcomeLocked) {
            return;
          }
          if (this.input.wasKeyPressed('Escape') || this.input.wasKeyPressed('KeyP')) {
            this.stateManager.transition(STATES.PAUSED);
            return;
          }

          this.backdrop.update(dt);
          if (this.audio) this.audio.update(dt);
          this.levelTimer += dt;

          if (this._linkBannerTimer > 0) {
            this._linkBannerTimer = Math.max(0, this._linkBannerTimer - dt);
          }

          this.mechanics.update(dt, this.input);
          if (this.vfx) this.vfx.update(dt);

          const arena = this.mechanics.arena;
          const summary = arena.bridgeSummary;
          if (summary && summary.justCompleted) {
            this._linkBannerTimer = 1.4;
          }

          const targetCount = arena.targetBridges || 2;
          if (arena.bridges.length >= targetCount) {
            this._stabilizeTimer += dt;
            if (this._stabilizeTimer >= STABILIZE_HOLD_SECONDS) {
              this._outcomeLocked = true;
              const nextState =
                this.activeLevelId >= MAX_PLAYABLE_LEVEL
                  ? STATES.GRAND_VICTORY
                  : STATES.LEVEL_COMPLETE;
              this.stateManager.transition(nextState);
              return;
            }
          } else {
            this._stabilizeTimer = 0;
          }

          const timeLimit = arena.timeLimitSeconds || 120;
          if (typeof arena.integrity === 'number' && arena.integrity <= 0) {
            this._outcomeLocked = true;
            if (!arena.failureReason) {
              arena.failureReason = 'TURBINE INTEGRITY DEPLETED';
            }
            this.stateManager.transition(STATES.GAME_OVER);
            return;
          }

          if (this.levelTimer >= timeLimit) {
            this._outcomeLocked = true;
            arena.failureReason = 'CHAMBER TIME LIMIT EXCEEDED';
            this.stateManager.transition(STATES.GAME_OVER);
            return;
          }

          this._syncActiveHud();
          this._syncLevelGuide();
        },
        render: (ctx) => {
          this.backdrop.render(ctx);
          this.arenaRenderer.render(
            ctx,
            this.mechanics.arena,
            this.vfx ? this.vfx.getSnapshot() : null
          );
        },
      });

      this.stateManager.register(STATES.PAUSED, {
        enter: () => {
          if (this.audio) this.audio.setMusicMode('paused');
          if (this.vfx) this.vfx.clearScreenFeedback();
        },
        update: () => {
          if (this.input.wasKeyPressed('KeyM')) {
            this.toggleAudio();
          }
          if (this.input.wasKeyPressed('Escape') || this.input.wasKeyPressed('KeyP')) {
            this.stateManager.transition(STATES.ACTIVE);
          }
        },
        render: (ctx) => {
          this.backdrop.render(ctx);
          this.arenaRenderer.render(
            ctx,
            this.mechanics.arena,
            this.vfx ? this.vfx.getSnapshot() : null
          );
        },
      });

      this.stateManager.register(STATES.LEVEL_COMPLETE, {
        enter: () => {
          this.mechanics.releaseGrab();
          if (this.vfx) this.vfx.clearScreenFeedback();
          if (this.audio) {
            this.audio.setMusicMode('none');
            this.audio.playLevelComplete();
          }
          this.progression.markCompleted(this.activeLevelId);
          const level = this.progression.getLevel(this.activeLevelId);
          const activeCount = this.mechanics.arena.bridges.length;
          const targetCount = this.mechanics.arena.targetBridges || 2;
          const hasNextUnlocked =
            this.activeLevelId + 1 <= MAX_PLAYABLE_LEVEL &&
            this.progression.isUnlocked(this.activeLevelId + 1);

          this.ui.setLevelCompleteStats({
            kicker: level ? `CHAMBER ${level.code} // ${level.name}` : 'CHAMBER 01 // CALIBRATION',
            status: 'STATUS: COMPLETED',
            title: 'LEVEL COMPLETE',
            subtitle: 'Laser bridges stabilized across the turbine chasm.',
            time: formatDuration(this.levelTimer),
            bridges: `${activeCount} / ${targetCount}`,
            nextLabel: 'NEXT LEVEL',
            showNext: hasNextUnlocked,
          });
        },
        // Gameplay, timer, hazards, and all movement remain paused until explicit click
        update: () => { },
        render: (ctx) => {
          this.backdrop.render(ctx);
          this.arenaRenderer.render(
            ctx,
            this.mechanics.arena,
            this.vfx ? this.vfx.getSnapshot() : null
          );
        },
      });

      this.stateManager.register(STATES.GAME_OVER, {
        enter: () => {
          this.mechanics.releaseGrab();
          if (this.vfx) this.vfx.clearScreenFeedback();
          if (this.audio) {
            this.audio.setMusicMode('none');
            this.audio.playGameOver();
          }
          const level = this.progression.getLevel(this.activeLevelId);
          const arena = this.mechanics.arena;
          const activeCount = arena.bridges.length;
          const targetCount = arena.targetBridges || 2;

          this.ui.setGameOverStats({
            kicker: level ? `CHAMBER ${level.code} // ${level.name}` : 'CHAMBER 01 // CALIBRATION',
            status: 'STATUS: FAILED',
            reason: arena.failureReason || 'TURBINE INTEGRITY DEPLETED',
            time: formatDuration(this.levelTimer),
            bridges: `${activeCount} / ${targetCount}`,
          });
        },
        // Gameplay, timer, hazards, and all movement remain stopped until explicit click
        update: () => { },
        render: (ctx) => {
          this.backdrop.render(ctx);
          this.arenaRenderer.render(
            ctx,
            this.mechanics.arena,
            this.vfx ? this.vfx.getSnapshot() : null
          );
        },
      });

      this.stateManager.register(STATES.GRAND_VICTORY, {
        enter: () => {
          this.mechanics.releaseGrab();
          if (this.vfx) this.vfx.clearScreenFeedback();
          if (this.audio) {
            this.audio.setMusicMode('none');
            this.audio.playGrandVictory();
          }
          this.progression.markCompleted(this.activeLevelId);
          this.ui.setGrandVictoryStats({
            chambers: `${this.progression.getCompletedCount()} / ${Dynamo.LEVELS.length}`,
            time: formatDuration(this.levelTimer),
          });
        },
        // Gameplay, timer, hazards, and all movement remain paused until explicit click
        update: () => { },
        render: (ctx) => {
          this.backdrop.render(ctx);
          this.arenaRenderer.render(
            ctx,
            this.mechanics.arena,
            this.vfx ? this.vfx.getSnapshot() : null
          );
        },
      });
    }

    toggleAudio() {
      if (!this.audio) return false;
      const muted = this.audio.toggleMute();
      this.ui.setAudioMuted(muted);
      return muted;
    }

    _bindEvents() {
      const { STATES } = Dynamo.CONFIG;
      this._unsubs.push(
        this.events.on('state:change', ({ to }) => {
          this.ui.syncState(to);
          this.input.clearEdges();
          this.input.setGameplayActive(to === STATES.ACTIVE);
          if (document.activeElement instanceof HTMLElement) {
            document.activeElement.blur();
          }
        })
      );

      this._unsubs.push(
        this.events.on('block:selected', () => {
          if (this.audio && this.stateManager.getCurrent() === STATES.ACTIVE) {
            this.audio.playBlockSelect();
          }
        }),
        this.events.on('block:released', () => {
          if (this.audio && this.stateManager.getCurrent() === STATES.ACTIVE) {
            this.audio.playBlockRelease();
          }
        }),
        this.events.on('block:moved', (payload) => {
          if (this.audio && this.stateManager.getCurrent() === STATES.ACTIVE) {
            this.audio.playBlockMove(payload ? payload.speed : 0);
          }
        }),
        this.events.on('bridge:completed', (payload) => {
          if (this.audio) {
            this.audio.playPolarityConnect();
            this.audio.playLaserBridgeActivate();
          }
          if (this.vfx && payload) {
            this.vfx.spawnBridgeActivation(payload.bridge);
          }
        }),
        this.events.on('bridge:failed', (summary) => {
          if (
            this.audio &&
            summary &&
            summary.reason === Dynamo.BRIDGE_FAILURE.SAME_POLARITY
          ) {
            this.audio.playRepulsion();
          }
        }),
        this.events.on('torque:warning', (payload) => {
          if (this.audio) this.audio.playTorqueWarning();
          if (this.vfx && payload) this.vfx.spawnTorqueWarningSparks(payload.zone);
        }),
        this.events.on('torque:surge', () => {
          if (this.audio) this.audio.playTorqueSurge();
        }),
        this.events.on('hazard:impact', (payload) => {
          if (this.audio) this.audio.playHazardHit();
          if (this.vfx && payload) {
            this.vfx.triggerHazardImpact(payload.x, payload.y, payload.intensity);
          }
        }),
        this.events.on('resonance:discharge', () => {
          if (this.audio) this.audio.playHazardHit();
          if (this.vfx) {
            this.vfx.triggerHazardImpact(null, null, 0.9, '255, 107, 74');
          }
        })
      );
    }

    start() {
      this.stateManager.transition(Dynamo.CONFIG.STATES.TITLE);
      this.loop.start();
    }

    startLevel(levelId) {
      if (levelId > MAX_PLAYABLE_LEVEL || !this.progression.isUnlocked(levelId)) {
        return false;
      }
      return this.stateManager.transition(Dynamo.CONFIG.STATES.ACTIVE, { levelId });
    }

    _syncActiveHud() {
      const level = this.progression.getLevel(this.activeLevelId);
      const arena = this.mechanics.arena;
      const summary = arena.bridgeSummary;
      const torque = this.mechanics.torqueSystem.getStatus();

      const chamber = level ? `LVL ${level.code} · ${level.name}` : '--';
      const timeLimit = arena.timeLimitSeconds || 120;
      const remainingSec = Math.max(0, timeLimit - this.levelTimer);
      const time = formatDuration(Math.ceil(remainingSec));
      const timeTone = remainingSec <= 10 ? 'failed' : remainingSec <= 25 ? 'warn' : 'normal';
      const activeCount = arena.bridges.length;
      const targetCount = arena.targetBridges || 2;
      const bridges = `${activeCount} / ${targetCount}`;
      const progressPct = (activeCount / targetCount) * 100;

      const seqEnabled = Array.isArray(arena.sequenceStages) && arena.sequenceStages.length > 0;
      const seqLabel = seqEnabled
        ? `${arena.activeSequenceStage || 1} / ${arena.sequenceStages.length}`
        : '';

      const rw = arena.resonanceWindow;
      const windowEnabled = Boolean(rw && rw.enabled);
      let windowLabel = '';
      let windowTone = 'idle';
      if (windowEnabled) {
        if (rw.dischargedTimer > 0) {
          windowLabel = 'DISCHARGE!';
          windowTone = 'failed';
        } else if (!rw.active) {
          windowLabel = 'READY';
          windowTone = 'idle';
        } else {
          windowLabel = `${rw.remaining.toFixed(1)}s`;
          windowTone = rw.remaining <= 5 ? 'failed' : rw.remaining <= 10 ? 'warn' : 'connected';
        }
      }

      const theo = arena.theodolite;
      const polarityBlockId = theo.selectedBlockId || theo.hoveredBlockId || null;
      const polarityBlock = polarityBlockId
        ? arena.blocks.find((b) => b.id === polarityBlockId) || null
        : null;
      const polarityLabel = polarityBlock
        ? polarityBlock.polarity > 0
          ? '+ POS'
          : '- NEG'
        : 'NONE';
      const polarityTone = polarityBlock
        ? polarityBlock.polarity > 0
          ? 'connected'
          : 'brass'
        : 'idle';

      let linkLabel = summary ? summary.label : 'STANDBY';
      let linkTone = summary ? summary.status : 'idle';

      if (summary && summary.status === 'failed') {
        linkTone =
          summary.reason === Dynamo.BRIDGE_FAILURE.SAME_POLARITY ? 'failed' : 'warn';
      } else if (activeCount >= targetCount) {
        linkLabel = 'STABILIZING';
        linkTone = 'complete';
      } else if (this._linkBannerTimer > 0 && activeCount > 0) {
        linkLabel = 'BRIDGE LOCKED';
        linkTone = 'connected';
      }

      const integrityEnabled =
        this.activeLevelId >= 2 && typeof arena.integrity === 'number';
      const integrityVal = Math.max(0, Math.round(arena.integrity ?? 100));
      const integrityLabel = `${integrityVal}%`;
      const integrityTone =
        integrityVal <= 25 ? 'failed' : integrityVal <= 60 ? 'warn' : 'connected';

      const sig = `${chamber}|${time}|${timeTone}|${bridges}|${seqEnabled}|${seqLabel}|${windowEnabled}|${windowLabel}|${windowTone}|${polarityLabel}|${polarityTone}|${linkLabel}|${linkTone}|${torque.enabled}|${torque.label}|${torque.tone}|${integrityEnabled}|${integrityLabel}|${integrityTone}`;
      if (sig !== this._lastHudSignature) {
        this._lastHudSignature = sig;
        this.ui.setHudReadouts({
          chamber,
          time,
          timeTone,
          bridges,
          progressPct,
          seqEnabled,
          seqLabel,
          windowEnabled,
          windowLabel,
          windowTone,
          polarityLabel,
          polarityTone,
          linkLabel,
          linkTone,
          torqueEnabled: torque.enabled,
          torqueLabel: torque.label,
          torqueTone: torque.tone,
          integrityEnabled,
          integrityLabel,
          integrityTone,
        });
      }
    }

    _syncLevelGuide() {
      const arena = this.mechanics.arena;
      const summary = arena.bridgeSummary;
      const torque = this.mechanics.torqueSystem.getStatus();
      const activeCount = arena.bridges.length;
      const targetCount = arena.targetBridges || 2;
      let text = '';

      if (this.activeLevelId === 1) {
        if (activeCount >= targetCount) {
          text = '2 / 2 laser bridges aligned — stabilizing chamber...';
        } else if (summary && summary.status === 'failed') {
          if (summary.reason === Dynamo.BRIDGE_FAILURE.SAME_POLARITY) {
            text = 'Same-polarity pairs (+/+ or -/-) repel! Pair cyan (+) with brass (-).';
          } else if (summary.reason === Dynamo.BRIDGE_FAILURE.BLOCKED) {
            text = 'Center coil blocks the beam — align blocks above or below the center pier.';
          } else {
            text = 'Almost straight — nudge the block until both opposite poles line up cleanly.';
          }
        } else if (activeCount === 1) {
          text = '1 / 2 bridge locked! Align the second + and - pair across the chasm.';
        } else if (arena.theodolite.selectedBlockId) {
          text = 'Line up opposite poles (+ and -) straight across the chasm to lock a laser bridge.';
        } else {
          text = 'Drag any block (or press SPACE + WASD/ARROWS) to align + straight across from -.';
        }
      } else if (this.activeLevelId === 2) {
        if (activeCount >= targetCount) {
          text = '3 / 3 laser bridges aligned — damping turbine surge...';
        } else if (torque.phase === Dynamo.HAZARD_PHASE.WARNING) {
          text = 'TORQUE WARNING! Backspin surge incoming — move unbridged blocks clear of the amber band.';
        } else if (torque.phase === Dynamo.HAZARD_PHASE.ACTIVE) {
          text = 'BACKSPIN SURGE! Unbridged blocks inside the surge are shoved off-axis.';
        } else if (summary && summary.status === 'failed') {
          if (summary.reason === Dynamo.BRIDGE_FAILURE.SAME_POLARITY) {
            text = 'Same polarity repels! Pair + and - across each chasm (core deck cannot be skipped).';
          } else if (summary.reason === Dynamo.BRIDGE_FAILURE.BLOCKED) {
            text = 'Path obstructed by a coil or core deck — align adjacent decks cleanly.';
          } else {
            text = 'Almost straight — nudge the block into alignment across the chasm.';
          }
        } else {
          text = `Build ${targetCount} bridges across both chasms. Bridged blocks resist backspin spikes!`;
        }
      } else if (this.activeLevelId === 3) {
        const nextStage = arena.activeSequenceStage || 1;
        if (activeCount >= targetCount) {
          text = '4 / 4 reactor sequence bridges aligned — stabilizing split core...';
        } else if (torque.phase === Dynamo.HAZARD_PHASE.WARNING) {
          text = 'TORQUE WARNING! Backspin interruption incoming — protect unbridged blocks.';
        } else if (torque.phase === Dynamo.HAZARD_PHASE.ACTIVE) {
          text = 'BACKSPIN SURGE! Unbridged movable blocks inside the surge are displaced.';
        } else if (summary && summary.status === 'failed') {
          if (summary.reason === Dynamo.BRIDGE_FAILURE.OUT_OF_SEQUENCE) {
            text = `Sequence locked! Activate Stage ${nextStage} before later reactor links.`;
          } else if (summary.reason === Dynamo.BRIDGE_FAILURE.SAME_POLARITY) {
            text = 'Same polarity repels! Pair + and - across the highlighted chasm.';
          } else if (summary.reason === Dynamo.BRIDGE_FAILURE.BLOCKED) {
            text = 'Path obstructed by reactor hub or baffle — route around obstacles.';
          } else {
            text = 'Almost straight — align the opposite poles cleanly across the chasm.';
          }
        } else {
          const seqInfo = arena.sequenceStages?.find((s) => s.stage === nextStage);
          text = seqInfo
            ? `Sequence Stage ${nextStage} / 4 (${seqInfo.label}): align + and - across the chasm.`
            : 'Complete all 4 reactor bridges in sequence.';
        }
      } else if (this.activeLevelId === 4) {
        const rw = arena.resonanceWindow;
        if (activeCount >= targetCount) {
          text = '4 / 4 chaos bridges locked — turbine vortex stabilized!';
        } else if (rw && rw.dischargedTimer > 0) {
          text = 'OVERPRESSURE DISCHARGE! Resonance window expired — rebuild the displaced bridge!';
        } else if (torque.phase === Dynamo.HAZARD_PHASE.WARNING) {
          text = 'FAST TORQUE WARNING! Dodge rotating blades and clear the highlighted shear zone.';
        } else if (torque.phase === Dynamo.HAZARD_PHASE.ACTIVE) {
          text = 'TURBINE SHEAR SURGE! Unbridged blocks inside the surge are deflected.';
        } else if (summary && summary.status === 'failed') {
          if (summary.reason === Dynamo.BRIDGE_FAILURE.SAME_POLARITY) {
            text = 'Same polarity repels! Pair + and - across the chasm.';
          } else if (summary.reason === Dynamo.BRIDGE_FAILURE.BLOCKED) {
            text = 'Beam blocked by rotor blade or coil — route around spinning turbine arms.';
          } else {
            text = 'Almost straight — align opposite poles cleanly before the window expires.';
          }
        } else if (rw && rw.active) {
          text = `${activeCount} / 4 locked — connect remaining bridges before the ${rw.remaining.toFixed(0)}s resonance window drops!`;
        } else {
          text = 'Dodge rotating turbine blades and lock all 4 bridges before resonance overpressure!';
        }
      } else if (this.activeLevelId === 5) {
        const nextStage = arena.activeSequenceStage || 1;
        const rw = arena.resonanceWindow;
        if (activeCount >= targetCount) {
          text = '6 / 6 master links stabilized — dynamo core synchronized!';
        } else if (rw && rw.dischargedTimer > 0) {
          text = 'OVERPRESSURE DISCHARGE! Resonance window expired — restore the sequence!';
        } else if (torque.phase === Dynamo.HAZARD_PHASE.WARNING) {
          text = 'MASTER TORQUE WARNING! Clear unbridged blocks from the amber band.';
        } else if (torque.phase === Dynamo.HAZARD_PHASE.ACTIVE) {
          text = 'INTENSE BACKSPIN SURGE! Dodge blades and hold sequence alignment.';
        } else if (summary && summary.status === 'failed') {
          if (summary.reason === Dynamo.BRIDGE_FAILURE.OUT_OF_SEQUENCE) {
            text = `Sequence locked! Activate Stage ${nextStage} (${arena.sequenceStages?.[nextStage - 1]?.label || ''}) first.`;
          } else if (summary.reason === Dynamo.BRIDGE_FAILURE.SAME_POLARITY) {
            text = 'Same polarity repels! Align opposite + and - terminals.';
          } else if (summary.reason === Dynamo.BRIDGE_FAILURE.BLOCKED) {
            text = 'Path obstructed — clear earlier rail locks or route around baffles.';
          } else {
            text = 'Almost straight — align opposite poles cleanly across the chasm.';
          }
        } else {
          const seqInfo = arena.sequenceStages?.find((s) => s.stage === nextStage);
          const extra =
            nextStage === 6
              ? 'Slide both crown rails to x=816 (cleared by Stages 2 & 4).'
              : 'Stages 2 & 4 clear rails for the final Master Core link!';
          text = seqInfo
            ? `Stage ${nextStage} / 6 (${seqInfo.label}): ${extra}`
            : 'Complete all 6 master bridges in sequence.';
        }
      }

      if (text !== this._lastGuideText) {
        this._lastGuideText = text;
        this.ui.setGuideText(text);
      }
    }

    destroy() {
      this.loop.stop();
      if (this._unsubs) {
        for (const unsub of this._unsubs) {
          unsub();
        }
        this._unsubs = [];
      }
      if (this.audio) {
        this.audio.destroy();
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

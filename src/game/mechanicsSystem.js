(function (global) {
  'use strict';

  const Dynamo = (global.Dynamo = global.Dynamo || {});

  const THEODOLITE_ACCEL = 2500;
  const THEODOLITE_DAMPING = 13;
  const THEODOLITE_MAX_SPEED = 360;

  const BLOCK_ACCEL = 2600;
  const BLOCK_DAMPING = 15;
  const BLOCK_MAX_SPEED = 320;

  const KEYBOARD_GRAB_RANGE = 380;

  /**
   * Simulates core gameplay mechanics:
   * - Player-controlled theodolite movement & optical aiming
   * - Keyboard and mouse block selection & repositioning
   * - Accurate 2D collision resolution
   * - Reusable LaserBridgeSystem evaluation
   * - Flywheel-coil rotor energization
   */
  class MechanicsSystem {
    constructor(arena, options = {}) {
      this.arena = arena || Dynamo.createCoreArena();
      this._eventBus = options.eventBus || null;
      this.rotatingSystem =
        options.rotatingSystem ||
        new Dynamo.RotatingTurbineSystem({ eventBus: this._eventBus });
      this.bridgeSystem =
        options.bridgeSystem ||
      new Dynamo.LaserBridgeSystem({
        eventBus: this._eventBus,
        rotatingSystem: this.rotatingSystem,
      });
      this.torqueSystem =
        options.torqueSystem ||
      new Dynamo.TorqueHazardSystem({ eventBus: this._eventBus });
      this._initResonance(this.arena);
      this.torqueSystem.reset(this.arena.torqueConfig || null);
      this.rotatingSystem.reset(this.arena.rotatingConfig || null);
      this.arena.rotatingHazards = this.rotatingSystem.rotors;
      this._dragOffset = { x: 0, y: 0 };
      this._lastPointer = { x: this.arena.theodolite.x, y: this.arena.theodolite.y };
    }

    reset(nextArena) {
      this.arena = nextArena || Dynamo.createCoreArena();
      this.bridgeSystem.reset();
      this.torqueSystem.reset(this.arena.torqueConfig || null);
      this.rotatingSystem.reset(this.arena.rotatingConfig || null);
      this.arena.rotatingHazards = this.rotatingSystem.rotors;
      this._initResonance(this.arena);
      this._dragOffset.x = 0;
      this._dragOffset.y = 0;
    }

    _initResonance(arena) {
      if (arena.resonanceConfig) {
        arena.resonanceWindow = {
          enabled: true,
          active: false,
          remaining: arena.resonanceConfig.duration,
          duration: arena.resonanceConfig.duration,
          dischargedTimer: 0,
        };
      } else {
        arena.resonanceWindow = null;
      }
    }

    releaseGrab() {
      const theo = this.arena.theodolite;
      if (!theo.selectedBlockId) return;
      const block = this._getBlockById(theo.selectedBlockId);
      if (block) {
        block.vx = 0;
        block.vy = 0;
      }
      theo.selectedBlockId = null;
      theo.grabMode = null;
      if (this._eventBus && block) {
        this._eventBus.emit('block:released', { block });
      }
    }

    update(dt, input) {
      const a = this.arena;
      a.elapsed += dt;
      if (a.invulnTimer > 0) {
        a.invulnTimer = Math.max(0, a.invulnTimer - dt);
      }

      const pointer = input.getPointer();
      const pointerMoved =
        Math.hypot(pointer.x - this._lastPointer.x, pointer.y - this._lastPointer.y) > 0.5;
      this._lastPointer.x = pointer.x;
      this._lastPointer.y = pointer.y;

      this._updateHover(pointer);
      this._handleSelectionInput(input, pointer);

      const moveAxis = this._readMovementAxis(input);
      const theo = a.theodolite;

      if (theo.grabMode === 'mouse' && theo.selectedBlockId) {
        this._updateMouseBlockDrag(dt, pointer);
        this._updateTheodoliteMovement(dt, moveAxis, pointer, pointerMoved);
      } else if (theo.grabMode === 'keyboard' && theo.selectedBlockId) {
        this._updateKeyboardBlockMove(dt, moveAxis);
        this._updateTheodoliteFollow(dt, pointer, pointerMoved);
      } else {
        this._updateTheodoliteMovement(dt, moveAxis, pointer, pointerMoved);
      }

      this._updateUnheldBlockMotion(dt);
      this.torqueSystem.update(dt, this.arena, this);
      this.rotatingSystem.update(dt, this.arena, this);
      this._resolveAllCollisions();
      const summary = this.bridgeSystem.evaluate(this.arena, dt);
      this._updateResonanceWindow(dt, summary);
      this._updateCoils(dt);
    }

    _readMovementAxis(input) {
      let ix = 0;
      let iy = 0;
      if (input.isKeyDown('KeyA') || input.isKeyDown('ArrowLeft')) ix -= 1;
      if (input.isKeyDown('KeyD') || input.isKeyDown('ArrowRight')) ix += 1;
      if (input.isKeyDown('KeyW') || input.isKeyDown('ArrowUp')) iy -= 1;
      if (input.isKeyDown('KeyS') || input.isKeyDown('ArrowDown')) iy += 1;

      if (ix !== 0 && iy !== 0) {
        const inv = 1 / Math.SQRT2;
        ix *= inv;
        iy *= inv;
      }
      return { x: ix, y: iy };
    }

    _updateHover(pointer) {
      const { Collision } = Dynamo;
      const theo = this.arena.theodolite;
      theo.hoveredBlockId = null;
      if (!pointer.inside) return;

      for (const block of this.arena.blocks) {
        if (block.anchored) continue;
        if (Collision.pointInRect(pointer.x, pointer.y, block, 4)) {
          theo.hoveredBlockId = block.id;
          break;
        }
      }
    }

    _handleSelectionInput(input, pointer) {
      const { Collision } = Dynamo;
      const theo = this.arena.theodolite;

      // Release prior mouse-dragged block first if mouse was released
      if (theo.grabMode === 'mouse' && (!input.isMouseDown(0) || input.wasMouseReleased(0))) {
        this.releaseGrab();
      }

      // Mouse press grabs hovered movable block (use exact mousedown coordinates)
      const pressPos = input.getMousePressPos ? input.getMousePressPos() : pointer;
      if (input.wasMousePressed(0) && pressPos.inside) {
        let clickedBlock = null;
        for (const block of this.arena.blocks) {
          if (block.anchored) continue;
          if (Collision.pointInRect(pressPos.x, pressPos.y, block, 4)) {
            clickedBlock = block;
            break;
          }
        }
        if (clickedBlock) {
          theo.selectedBlockId = clickedBlock.id;
          theo.grabMode = 'mouse';
          this._dragOffset.x = clickedBlock.x - pressPos.x;
          this._dragOffset.y = clickedBlock.y - pressPos.y;
          clickedBlock.vx = 0;
          clickedBlock.vy = 0;
          if (this._eventBus) {
            this._eventBus.emit('block:selected', { block: clickedBlock, mode: 'mouse' });
          }
        } else if (theo.selectedBlockId) {
          this.releaseGrab();
        }
      }

      // Keyboard Space toggles grab/release of targetable block
      if (input.wasKeyPressed('Space')) {
        if (theo.selectedBlockId) {
          this.releaseGrab();
        } else {
          const candidate = this._findBestKeyboardTarget();
          if (candidate) {
            theo.selectedBlockId = candidate.id;
            theo.grabMode = 'keyboard';
            candidate.vx = 0;
            candidate.vy = 0;
            if (this._eventBus) {
              this._eventBus.emit('block:selected', { block: candidate, mode: 'keyboard' });
            }
          }
        }
      }

      // Tab cycles keyboard selection cleanly among movable blocks
      if (input.wasKeyPressed('Tab') && theo.grabMode !== 'mouse') {
        const blocks = this.arena.blocks.filter((b) => !b.anchored);
        if (blocks.length > 0) {
          const curIdx = blocks.findIndex((b) => b.id === theo.selectedBlockId);
          const nextBlock = blocks[(curIdx + 1) % blocks.length];
          theo.selectedBlockId = nextBlock.id;
          theo.grabMode = 'keyboard';
          nextBlock.vx = 0;
          nextBlock.vy = 0;
          if (this._eventBus) {
            this._eventBus.emit('block:selected', { block: nextBlock, mode: 'tab' });
          }
        }
      }
    }

    _findBestKeyboardTarget() {
      const theo = this.arena.theodolite;
      if (theo.hoveredBlockId) {
        const hovered = this._getBlockById(theo.hoveredBlockId);
        if (hovered && !hovered.anchored) return hovered;
      }

      let best = null;
      let bestScore = Infinity;

      for (const block of this.arena.blocks) {
        if (block.anchored) continue;
        const dist = Math.hypot(block.x - theo.x, block.y - theo.y);
        if (dist > KEYBOARD_GRAB_RANGE) continue;
        const angleToBlock = Math.atan2(block.y - theo.y, block.x - theo.x);
        const angleDiff = Math.abs(Math.atan2(
          Math.sin(angleToBlock - theo.aimAngle),
          Math.cos(angleToBlock - theo.aimAngle)
        ));
        const score = dist + angleDiff * 95;
        if (score < bestScore) {
          bestScore = score;
          best = block;
        }
      }

      // Fallback to nearest movable block if player is across the wide chasm
      if (!best) {
        let minDist = Infinity;
        for (const block of this.arena.blocks) {
          if (block.anchored) continue;
          const dist = Math.hypot(block.x - theo.x, block.y - theo.y);
          if (dist < minDist) {
            minDist = dist;
            best = block;
          }
        }
      }
      return best;
    }

    _updateTheodoliteMovement(dt, axis, pointer, pointerMoved) {
      const theo = this.arena.theodolite;

      const controlScale = theo.disruptTimer > 0 ? 0.5 : 1;
      if (axis.x !== 0 || axis.y !== 0) {
        theo.vx += axis.x * THEODOLITE_ACCEL * controlScale * dt;
        theo.vy += axis.y * THEODOLITE_ACCEL * controlScale * dt;
      }

      const damping = Math.exp(-THEODOLITE_DAMPING * dt);
      theo.vx *= damping;
      theo.vy *= damping;

      const speed = Math.hypot(theo.vx, theo.vy);
      if (speed > THEODOLITE_MAX_SPEED) {
        const scale = THEODOLITE_MAX_SPEED / speed;
        theo.vx *= scale;
        theo.vy *= scale;
      }

      theo.x += theo.vx * dt;
      theo.y += theo.vy * dt;

      if (theo.selectedBlockId) {
        const blk = this._getBlockById(theo.selectedBlockId);
        if (blk) {
          this._steerAimToward(dt, Math.atan2(blk.y - theo.y, blk.x - theo.x));
          return;
        }
      }

      if (pointer.inside && (pointerMoved || speed < 15)) {
        this._steerAimToward(dt, Math.atan2(pointer.y - theo.y, pointer.x - theo.x));
      } else if (speed > 20) {
        this._steerAimToward(dt, Math.atan2(theo.vy, theo.vx));
      }
    }

    _updateTheodoliteFollow(dt, pointer, pointerMoved) {
      const theo = this.arena.theodolite;
      const blk = this._getBlockById(theo.selectedBlockId);
      if (!blk) return;

      // Keep optical sight locked onto the tethered block
      this._steerAimToward(dt, Math.atan2(blk.y - theo.y, blk.x - theo.x));

      const dx = blk.x - theo.x;
      const dy = blk.y - theo.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 260) {
        const pull = Math.min(1, (dist - 260) / 140);
        theo.x += (dx / dist) * THEODOLITE_MAX_SPEED * 0.75 * pull * dt;
        theo.y += (dy / dist) * THEODOLITE_MAX_SPEED * 0.75 * pull * dt;
      } else if (pointer.inside && pointerMoved) {
        // Allow gentle passive look if mouse moved intentionally? Keep locked to block.
      }
    }

    _updateMouseBlockDrag(dt, pointer) {
      const theo = this.arena.theodolite;
      const block = this._getBlockById(theo.selectedBlockId);
      if (!block) return;

      const targetX = pointer.x + this._dragOffset.x;
      const targetY = pointer.y + this._dragOffset.y;
      const rate = block.disruptTimer > 0 ? 10 : 26;
      const blend = 1 - Math.exp(-rate * dt);

      const dx = (targetX - block.x) * blend;
      const dy = (targetY - block.y) * blend;
      block.x += dx;
      block.y += dy;
      if (this._eventBus && dt > 0) {
        const speed = Math.hypot(dx, dy) / dt;
        if (speed > 35) {
          this._eventBus.emit('block:moved', { block, speed });
        }
      }
      this._steerAimToward(dt, Math.atan2(block.y - theo.y, block.x - theo.x));
    }

    _updateKeyboardBlockMove(dt, axis) {
      const block = this._getBlockById(this.arena.theodolite.selectedBlockId);
      if (!block) return;

      const controlScale = block.disruptTimer > 0 ? 0.45 : 1;
      if (axis.x !== 0 || axis.y !== 0) {
        block.vx += axis.x * BLOCK_ACCEL * controlScale * dt;
        block.vy += axis.y * BLOCK_ACCEL * controlScale * dt;
      }

      const damping = Math.exp(-BLOCK_DAMPING * dt);
      block.vx *= damping;
      block.vy *= damping;

      const speed = Math.hypot(block.vx, block.vy);
      if (speed > BLOCK_MAX_SPEED) {
        const scale = BLOCK_MAX_SPEED / speed;
        block.vx *= scale;
        block.vy *= scale;
      }

      block.x += block.vx * dt;
      block.y += block.vy * dt;
      if (this._eventBus && speed > 35) {
        this._eventBus.emit('block:moved', { block, speed });
      }
    }

    _updateUnheldBlockMotion(dt) {
      const theo = this.arena.theodolite;
      const damping = Math.exp(-8.5 * dt);

      for (const blk of this.arena.blocks) {
        if (blk.id === theo.selectedBlockId && theo.grabMode) continue;
        if (Math.abs(blk.vx) < 0.5 && Math.abs(blk.vy) < 0.5) {
          blk.vx = 0;
          blk.vy = 0;
          continue;
        }
        blk.x += blk.vx * dt;
        blk.y += blk.vy * dt;
        blk.vx *= damping;
        blk.vy *= damping;
      }
    }

    _clampBlockConstraints(blk) {
      if (blk.anchored) {
        blk.x = blk.homeX;
        blk.y = blk.homeY;
        blk.vx = 0;
        blk.vy = 0;
        return;
      }
      if (blk.railAxis === 'x') {
        blk.y = blk.homeY;
        blk.vy = 0;
        if (blk.railMin !== null) blk.x = Math.max(blk.railMin, blk.x);
        if (blk.railMax !== null) blk.x = Math.min(blk.railMax, blk.x);
      } else if (blk.railAxis === 'y') {
        blk.x = blk.homeX;
        blk.vx = 0;
        if (blk.railMin !== null) blk.y = Math.max(blk.railMin, blk.y);
        if (blk.railMax !== null) blk.y = Math.min(blk.railMax, blk.y);
      }
    }

    _resolveAllCollisions() {
      const { Collision } = Dynamo;
      const a = this.arena;
      const theo = a.theodolite;

      // 1. Resolve Polarity Blocks against constraints, decks, coils, baffles, and other blocks
      for (let pass = 0; pass < 3; pass++) {
        for (let i = 0; i < a.blocks.length; i++) {
          const blk = a.blocks[i];
          if (blk.anchored) {
            this._clampBlockConstraints(blk);
            continue;
          }

          const deck = this._getDeckById(blk.deckId);
          if (deck) Collision.clampRectToRect(blk, deck);

          for (const coil of a.coils) {
            Collision.resolveRectVsCircle(blk, coil);
          }

          for (const obs of a.obstacles || []) {
            Collision.resolveRectVsRect(blk, obs);
          }

          for (let j = 0; j < a.blocks.length; j++) {
            if (i === j) continue;
            const other = a.blocks[j];
            // Moving/selected block yields to anchored/stationary blocks first
            const iSelected = blk.id === theo.selectedBlockId;
            const jSelected = other.id === theo.selectedBlockId;
            if (other.anchored || iSelected || !jSelected) {
              Collision.resolveRectVsRect(blk, other);
            }
          }

          if (deck) Collision.clampRectToRect(blk, deck);
          this._clampBlockConstraints(blk);
        }
      }

      // 2. Resolve Theodolite against chamber bounds, coils, baffles, and ungrabbed blocks
      for (let pass = 0; pass < 2; pass++) {
        Collision.clampCircleToRect(theo, a.chamberBounds);
        for (const coil of a.coils) {
          Collision.resolveCircleVsCircle(theo, coil);
        }
        for (const obs of a.obstacles || []) {
          Collision.resolveCircleVsRect(theo, obs);
        }
        for (const blk of a.blocks) {
          if (blk.id === theo.selectedBlockId) continue;
          Collision.resolveCircleVsRect(theo, blk);
        }
        Collision.clampCircleToRect(theo, a.chamberBounds);
      }
    }

    _updateResonanceWindow(dt, summary) {
      const a = this.arena;
      const rw = a.resonanceWindow;
      const cfg = a.resonanceConfig;
      if (!rw || !cfg) return;

      if (rw.dischargedTimer > 0) {
        rw.dischargedTimer = Math.max(0, rw.dischargedTimer - dt);
      }

      const count = a.bridges.length;
      const target = a.targetBridges || 4;

      if (count === 0) {
        rw.active = false;
        rw.remaining = cfg.duration;
        return;
      }

      if (count >= target) {
        rw.active = true;
        return;
      }

      rw.active = true;
      if (summary && summary.justCompleted) {
        rw.remaining = Math.min(cfg.duration, rw.remaining + (cfg.bonusOnBridge || 6));
      }

      rw.remaining -= dt;
      if (rw.remaining <= 0) {
        rw.remaining = cfg.duration;
        rw.dischargedTimer = 1.25;
        this._triggerOverpressureDischarge();
      }
    }

    _triggerOverpressureDischarge() {
      const a = this.arena;
      const theo = a.theodolite;
      // Knock one active bridge block off-axis so the player must coordinate fast
      for (const bridge of a.bridges) {
        const candidate = !bridge.from.anchored
          ? bridge.from
          : !bridge.to.anchored
            ? bridge.to
            : null;
        if (!candidate) continue;

        if (theo.selectedBlockId === candidate.id) {
          this.releaseGrab();
        }
        const deck = this._getDeckById(candidate.deckId);
        if (candidate.railAxis !== 'x') {
          const midY =
            candidate.railMin !== null && candidate.railMax !== null
              ? (candidate.railMin + candidate.railMax) * 0.5
              : deck
                ? deck.y + deck.height * 0.5
                : 377;
          const dir = candidate.y > midY ? -1 : 1;
          candidate.y += dir * 32;
          candidate.vy += dir * 220;
        } else {
          const midX =
            candidate.railMin !== null && candidate.railMax !== null
              ? (candidate.railMin + candidate.railMax) * 0.5
              : deck
                ? deck.x + deck.width * 0.5
                : 640;
          const dirX = candidate.x > midX ? -1 : 1;
          candidate.x += dirX * 32;
          candidate.vx += dirX * 220;
        }
        candidate.disruptTimer = 0.8;
        a.integrity = Math.max(0, (a.integrity ?? 100) - 35);
        if (a.integrity <= 0) {
          a.failureReason = 'RESONANCE OVERPRESSURE DISCHARGE';
        }
        this._resolveAllCollisions();
        this.bridgeSystem.evaluate(a, 0);
        if (this._eventBus) {
          this._eventBus.emit('resonance:discharge', { blockId: candidate.id });
        }
        break;
      }
    }

    _updateCoils(dt) {
      const a = this.arena;
      const targetCount = Math.max(1, a.targetBridges || 2);
      const targetEnergy = Math.min(1, a.bridges.length / targetCount);
      const blend = 1 - Math.exp(-4.5 * dt);

      for (const coil of a.coils) {
        coil.energyLevel += (targetEnergy - coil.energyLevel) * blend;
        coil.angle += dt * (0.45 + coil.energyLevel * 2.85);
      }
    }

    _steerAimToward(dt, targetAngle) {
      const theo = this.arena.theodolite;
      const diff = Math.atan2(
        Math.sin(targetAngle - theo.aimAngle),
        Math.cos(targetAngle - theo.aimAngle)
      );
      theo.aimAngle += diff * (1 - Math.exp(-18 * dt));
    }

    _getDeckById(deckId) {
      return this.arena.decks.find((d) => d.id === deckId) || null;
    }

    _getBlockById(blockId) {
      if (!blockId) return null;
      return this.arena.blocks.find((b) => b.id === blockId) || null;
    }
  }

  Dynamo.MechanicsSystem = MechanicsSystem;
})(window);

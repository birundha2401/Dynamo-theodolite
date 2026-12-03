(function (global) {
  'use strict';

  const Dynamo = (global.Dynamo = global.Dynamo || {});

  const THEODOLITE_ACCEL = 2500;
  const THEODOLITE_DAMPING = 13;
  const THEODOLITE_MAX_SPEED = 360;

  const BLOCK_ACCEL = 2600;
  const BLOCK_DAMPING = 15;
  const BLOCK_MAX_SPEED = 320;

  const ALIGN_TOLERANCE = 14;
  const RELEASE_SNAP_TOLERANCE = 9;
  const KEYBOARD_GRAB_RANGE = 380;

  /**
   * Simulates core gameplay mechanics:
   * - Player-controlled theodolite movement & optical aiming
   * - Keyboard and mouse block selection & repositioning
   * - Accurate 2D collision resolution
   * - Opposite-polarity laser bridges vs same-polarity rejection
   * - Flywheel-coil rotor energization
   */
  class MechanicsSystem {
    constructor(arena) {
      this.arena = arena || Dynamo.createCoreArena();
      this._dragOffset = { x: 0, y: 0 };
      this._lastPointer = { x: this.arena.theodolite.x, y: this.arena.theodolite.y };
    }

    reset() {
      this.arena = Dynamo.createCoreArena();
      this._dragOffset.x = 0;
      this._dragOffset.y = 0;
    }

    releaseGrab() {
      const theo = this.arena.theodolite;
      if (!theo.selectedBlockId) return;
      const block = this._getBlockById(theo.selectedBlockId);
      if (block) {
        block.vx = 0;
        block.vy = 0;
        this._applyGentleAlignmentSnap(block);
      }
      theo.selectedBlockId = null;
      theo.grabMode = null;
    }

    update(dt, input) {
      const a = this.arena;
      a.elapsed += dt;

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

      this._resolveAllCollisions();
      this._evaluateAlignments();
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

      // Mouse press grabs hovered block (use exact mousedown coordinates)
      const pressPos = input.getMousePressPos ? input.getMousePressPos() : pointer;
      if (input.wasMousePressed(0) && pressPos.inside) {
        let clickedBlock = null;
        for (const block of this.arena.blocks) {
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
          }
        }
      }

      // Tab cycles keyboard selection cleanly
      if (input.wasKeyPressed('Tab') && theo.grabMode !== 'mouse') {
        const blocks = this.arena.blocks;
        if (blocks.length > 0) {
          const curIdx = blocks.findIndex((b) => b.id === theo.selectedBlockId);
          const nextBlock = blocks[(curIdx + 1) % blocks.length];
          theo.selectedBlockId = nextBlock.id;
          theo.grabMode = 'keyboard';
          nextBlock.vx = 0;
          nextBlock.vy = 0;
        }
      }
    }

    _findBestKeyboardTarget() {
      const theo = this.arena.theodolite;
      if (theo.hoveredBlockId) {
        return this._getBlockById(theo.hoveredBlockId);
      }

      let best = null;
      let bestScore = Infinity;

      for (const block of this.arena.blocks) {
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

      // Fallback to nearest block if player is across the wide chasm
      if (!best) {
        let minDist = Infinity;
        for (const block of this.arena.blocks) {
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

      if (axis.x !== 0 || axis.y !== 0) {
        theo.vx += axis.x * THEODOLITE_ACCEL * dt;
        theo.vy += axis.y * THEODOLITE_ACCEL * dt;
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
      const blend = 1 - Math.exp(-26 * dt);

      block.x += (targetX - block.x) * blend;
      block.y += (targetY - block.y) * blend;
      this._steerAimToward(dt, Math.atan2(block.y - theo.y, block.x - theo.x));
    }

    _updateKeyboardBlockMove(dt, axis) {
      const block = this._getBlockById(this.arena.theodolite.selectedBlockId);
      if (!block) return;

      if (axis.x !== 0 || axis.y !== 0) {
        block.vx += axis.x * BLOCK_ACCEL * dt;
        block.vy += axis.y * BLOCK_ACCEL * dt;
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
    }

    _applyGentleAlignmentSnap(block) {
      for (const other of this.arena.blocks) {
        if (other.id === block.id || other.deckId === block.deckId) continue;
        const dy = Math.abs(other.y - block.y);
        if (dy <= RELEASE_SNAP_TOLERANCE) {
          block.y = other.y;
          break;
        }
      }
      this._resolveAllCollisions();
    }

    _resolveAllCollisions() {
      const { Collision } = Dynamo;
      const a = this.arena;
      const theo = a.theodolite;

      // 1. Resolve Polarity Blocks against decks, coils, and other blocks
      for (let pass = 0; pass < 3; pass++) {
        for (let i = 0; i < a.blocks.length; i++) {
          const blk = a.blocks[i];
          const deck = this._getDeckById(blk.deckId);
          if (deck) Collision.clampRectToRect(blk, deck);

          for (const coil of a.coils) {
            Collision.resolveRectVsCircle(blk, coil);
          }

          for (let j = 0; j < a.blocks.length; j++) {
            if (i === j) continue;
            const other = a.blocks[j];
            // Moving/selected block yields to stationary blocks first
            const iSelected = blk.id === theo.selectedBlockId;
            const jSelected = other.id === theo.selectedBlockId;
            if (iSelected || !jSelected) {
              Collision.resolveRectVsRect(blk, other);
            }
          }

          if (deck) Collision.clampRectToRect(blk, deck);
        }
      }

      // 2. Resolve Theodolite against chamber bounds, coils, and ungrabbed blocks
      for (let pass = 0; pass < 2; pass++) {
        Collision.clampCircleToRect(theo, a.chamberBounds);
        for (const coil of a.coils) {
          Collision.resolveCircleVsCircle(theo, coil);
        }
        for (const blk of a.blocks) {
          if (blk.id === theo.selectedBlockId) continue;
          Collision.resolveCircleVsRect(theo, blk);
        }
        Collision.clampCircleToRect(theo, a.chamberBounds);
      }
    }

    _evaluateAlignments() {
      const { Collision } = Dynamo;
      const a = this.arena;
      a.bridges = [];
      a.repulsions = [];
      a.occlusions = [];

      for (const blk of a.blocks) {
        blk.bridged = false;
        blk.repelling = false;
      }

      for (let i = 0; i < a.blocks.length; i++) {
        for (let j = i + 1; j < a.blocks.length; j++) {
          const b1 = a.blocks[i];
          const b2 = a.blocks[j];
          if (b1.deckId === b2.deckId) continue;

          const alignment = this._computeStraightAlignment(b1, b2);
          if (!alignment) continue;

          // Verify segment actually spans across a chasm
          const crossesChasm = a.chasms.some(
            (chasm) =>
              Collision.segmentRectHit(
                alignment.x1,
                alignment.y1,
                alignment.x2,
                alignment.y2,
                {
                  x: chasm.x + chasm.width * 0.5,
                  y: chasm.y + chasm.height * 0.5,
                  width: chasm.width,
                  height: chasm.height,
                }
              ) !== null
          );
          if (!crossesChasm) continue;

          // Check line-of-sight occlusion against coils and other blocks
          let earliestHitT = null;

          for (const coil of a.coils) {
            const t = Collision.segmentCircleHit(
              alignment.x1,
              alignment.y1,
              alignment.x2,
              alignment.y2,
              coil.x,
              coil.y,
              coil.radius
            );
            if (t !== null && (earliestHitT === null || t < earliestHitT)) {
              earliestHitT = t;
            }
          }

          for (const other of a.blocks) {
            if (other.id === b1.id || other.id === b2.id) continue;
            const t = Collision.segmentRectHit(
              alignment.x1,
              alignment.y1,
              alignment.x2,
              alignment.y2,
              other
            );
            if (t !== null && (earliestHitT === null || t < earliestHitT)) {
              earliestHitT = t;
            }
          }

          if (earliestHitT !== null) {
            a.occlusions.push({
              x1: alignment.x1,
              y1: alignment.y1,
              hitX: alignment.x1 + (alignment.x2 - alignment.x1) * earliestHitT,
              hitY: alignment.y1 + (alignment.y2 - alignment.y1) * earliestHitT,
            });
            continue;
          }

          // Opposite-polarity blocks create stable laser bridges; same-polarity repels
          if (b1.polarity !== b2.polarity) {
            b1.bridged = true;
            b2.bridged = true;
            a.bridges.push({
              from: b1.polarity > 0 ? b1 : b2,
              to: b1.polarity > 0 ? b2 : b1,
              x1: alignment.x1,
              y1: alignment.y1,
              x2: alignment.x2,
              y2: alignment.y2,
              axis: alignment.axis,
            });
          } else {
            b1.repelling = true;
            b2.repelling = true;
            a.repulsions.push({
              a: b1,
              b: b2,
              x1: alignment.x1,
              y1: alignment.y1,
              x2: alignment.x2,
              y2: alignment.y2,
              polarity: b1.polarity,
            });
          }
        }
      }
    }

    _computeStraightAlignment(b1, b2) {
      const dy = Math.abs(b1.y - b2.y);
      const dx = Math.abs(b1.x - b2.x);

      if (dy <= ALIGN_TOLERANCE && dx > (b1.width + b2.width) * 0.5) {
        const left = b1.x < b2.x ? b1 : b2;
        const right = b1.x < b2.x ? b2 : b1;
        const midY = (left.y + right.y) * 0.5;
        return {
          axis: 'horizontal',
          x1: left.x + left.width * 0.5,
          y1: midY,
          x2: right.x - right.width * 0.5,
          y2: midY,
        };
      }

      if (dx <= ALIGN_TOLERANCE && dy > (b1.height + b2.height) * 0.5) {
        const top = b1.y < b2.y ? b1 : b2;
        const bottom = b1.y < b2.y ? b2 : b1;
        const midX = (top.x + bottom.x) * 0.5;
        return {
          axis: 'vertical',
          x1: midX,
          y1: top.y + top.height * 0.5,
          x2: midX,
          y2: bottom.y - bottom.height * 0.5,
        };
      }

      return null;
    }

    _updateCoils(dt) {
      const a = this.arena;
      const targetEnergy = Math.min(1, a.bridges.length / 2);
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

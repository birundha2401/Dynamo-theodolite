(function (global) {
  'use strict';

  const Dynamo = (global.Dynamo = global.Dynamo || {});

  const FAILURE_REASON = Object.freeze({
    SAME_POLARITY: 'SAME_POLARITY',
    MISALIGNED: 'MISALIGNED',
    BLOCKED: 'BLOCKED',
    OUT_OF_SEQUENCE: 'OUT_OF_SEQUENCE',
  });

  /**
   * Reusable laser bridge detector and validator across all turbine pit levels.
   * Evaluates actual block positions across chasms, enforces straight-path and
   * opposite-polarity rules, detects newly completed bridges, and emits status events.
   */
  class LaserBridgeSystem {
    constructor(options = {}) {
      this._alignTolerance = options.alignTolerance ?? 12;
      this._nearMissTolerance = options.nearMissTolerance ?? 38;
      this._eventBus = options.eventBus || null;
      this._rotatingSystem = options.rotatingSystem || null;
      this._activeKeys = new Set();
      this._flashTimers = new Map();
      this._lastFailureSignature = '';
    }

    reset() {
      this._activeKeys.clear();
      this._flashTimers.clear();
      this._lastFailureSignature = '';
    }

    /**
     * Evaluates all block pairs in the given arena for straight chasm crossings.
     * Mutates arena.bridges, arena.repulsions, arena.misalignments, arena.occlusions,
     * and arena.bridgeSummary.
     */
    evaluate(arena, dt = 0) {
      const { Collision } = Dynamo;

      // Decay active completion flash timers
      for (const [key, remaining] of this._flashTimers.entries()) {
        const next = remaining - dt;
        if (next <= 0) {
          this._flashTimers.delete(key);
        } else {
          this._flashTimers.set(key, next);
        }
      }

      arena.bridges = [];
      arena.repulsions = [];
      arena.misalignments = [];
      arena.occlusions = [];
      arena.sequenceBlocked = [];

      for (const blk of arena.blocks) {
        blk.bridged = false;
        blk.repelling = false;
        blk.misaligned = false;
        blk.outOfSequence = false;
      }

      const validCandidates = [];
      const nextActiveKeys = new Set();
      const newlyCompleted = [];

      for (let i = 0; i < arena.blocks.length; i++) {
        for (let j = i + 1; j < arena.blocks.length; j++) {
          const b1 = arena.blocks[i];
          const b2 = arena.blocks[j];
          if (b1.deckId === b2.deckId) continue;

          const pairKey = b1.id < b2.id ? `${b1.id}::${b2.id}` : `${b2.id}::${b1.id}`;
          const candidate = this._classifyPairGeometry(b1, b2);
          if (!candidate) continue;

          // Verify the path spans across at least one chasm
          const crossesChasm = arena.chasms.some(
            (chasm) =>
              Collision.segmentRectHit(
                candidate.x1,
                candidate.y1,
                candidate.x2,
                candidate.y2,
                {
                  x: chasm.x + chasm.width * 0.5,
                  y: chasm.y + chasm.height * 0.5,
                  width: chasm.width,
                  height: chasm.height,
                }
              ) !== null
          );
          if (!crossesChasm) continue;

          // Check obstruction by flywheel-coils, intermediate decks, or other blocks
          const hitT = this._findEarliestObstruction(
            arena,
            candidate.x1,
            candidate.y1,
            candidate.x2,
            candidate.y2,
            b1,
            b2
          );

          if (hitT !== null) {
            if (candidate.isStraight) {
              arena.occlusions.push({
                pairKey,
                x1: candidate.x1,
                y1: candidate.y1,
                hitX: candidate.x1 + (candidate.x2 - candidate.x1) * hitT,
                hitY: candidate.y1 + (candidate.y2 - candidate.y1) * hitT,
              });
            }
            continue;
          }

          // Rule 1: Alignment must be straight within alignTolerance
          if (!candidate.isStraight) {
            // Only flag near-miss misalignment when blocks are opposite polarity
            if (b1.polarity !== b2.polarity) {
              b1.misaligned = true;
              b2.misaligned = true;
              arena.misalignments.push({
                pairKey,
                a: b1,
                b: b2,
                x1: candidate.x1,
                y1: candidate.y1,
                x2: candidate.x2,
                y2: candidate.y2,
                axis: candidate.axis,
                offset: candidate.offset,
              });
            }
            continue;
          }

          // Rule 2: Opposite polarity forms candidate; same polarity repels
          if (b1.polarity !== b2.polarity) {
            validCandidates.push({
              pairKey,
              from: b1.polarity > 0 ? b1 : b2,
              to: b1.polarity > 0 ? b2 : b1,
              x1: candidate.x1,
              y1: candidate.y1,
              x2: candidate.x2,
              y2: candidate.y2,
              axis: candidate.axis,
            });
          } else {
            b1.repelling = true;
            b2.repelling = true;
            arena.repulsions.push({
              pairKey,
              a: b1,
              b: b2,
              x1: candidate.x1,
              y1: candidate.y1,
              x2: candidate.x2,
              y2: candidate.y2,
              polarity: b1.polarity,
            });
          }
        }
      }

      // Enforce ordered sequence if arena.sequenceStages is configured
      if (Array.isArray(arena.sequenceStages) && arena.sequenceStages.length > 0) {
        const stages = arena.sequenceStages;
        const usedKeys = new Set();
        const usedBlockIds = new Set();
        let chainIntact = true;
        let nextRequiredStage = stages[stages.length - 1].stage + 1;

        for (const seq of stages) {
          const match = validCandidates.find(
            (cand) =>
              !usedBlockIds.has(cand.from.id) &&
              !usedBlockIds.has(cand.to.id) &&
              ((cand.from.deckId === seq.deckA && cand.to.deckId === seq.deckB) ||
                (cand.from.deckId === seq.deckB && cand.to.deckId === seq.deckA))
          );

          if (chainIntact && match) {
            usedKeys.add(match.pairKey);
            usedBlockIds.add(match.from.id);
            usedBlockIds.add(match.to.id);
            this._activateBridge(arena, match, nextActiveKeys, newlyCompleted, seq.stage);
          } else {
            if (chainIntact) {
              chainIntact = false;
              nextRequiredStage = seq.stage;
            }
            if (match) {
              usedKeys.add(match.pairKey);
              match.from.outOfSequence = true;
              match.to.outOfSequence = true;
              arena.sequenceBlocked.push({
                ...match,
                stage: seq.stage,
                requiredStage: nextRequiredStage,
              });
            }
          }
        }

        // Any valid alignment not matching an active stage is also sequence-blocked
        for (const cand of validCandidates) {
          if (usedKeys.has(cand.pairKey)) continue;
          cand.from.outOfSequence = true;
          cand.to.outOfSequence = true;
          arena.sequenceBlocked.push({
            ...cand,
            stage: null,
            requiredStage: nextRequiredStage,
          });
        }

        arena.activeSequenceStage = Math.min(nextRequiredStage, stages.length);
      } else {
        for (const cand of validCandidates) {
          this._activateBridge(arena, cand, nextActiveKeys, newlyCompleted, null);
        }
      }

      // Emit bridge lifecycle events
      const brokenKeys = [];
      for (const oldKey of this._activeKeys) {
        if (!nextActiveKeys.has(oldKey)) {
          brokenKeys.push(oldKey);
        }
      }

      this._activeKeys = nextActiveKeys;

      const summary = this._buildSummary(arena, newlyCompleted.length > 0);
      arena.bridgeSummary = summary;

      if (this._eventBus) {
        for (const bridge of newlyCompleted) {
          this._eventBus.emit('bridge:completed', {
            bridge,
            activeCount: arena.bridges.length,
            targetCount: arena.targetBridges,
          });
        }
        if (brokenKeys.length > 0) {
          this._eventBus.emit('bridge:broken', {
            brokenKeys,
            activeCount: arena.bridges.length,
          });
        }
        const failSig = `${summary.status}:${summary.reason || ''}`;
        if (summary.status === 'failed' && failSig !== this._lastFailureSignature) {
          this._eventBus.emit('bridge:failed', summary);
        }
        this._lastFailureSignature = failSig;
      }

      return summary;
    }

    _activateBridge(arena, cand, nextActiveKeys, newlyCompleted, stage) {
      cand.from.bridged = true;
      cand.to.bridged = true;
      nextActiveKeys.add(cand.pairKey);

      if (!this._activeKeys.has(cand.pairKey)) {
        this._flashTimers.set(cand.pairKey, 0.75);
      }

      const flashRemaining = this._flashTimers.get(cand.pairKey) || 0;
      const elapsedSinceActivate = 0.75 - flashRemaining;
      const activationProgress =
        flashRemaining > 0 ? Math.min(1, Math.max(0.1, elapsedSinceActivate / 0.26)) : 1;

      const bridge = {
        ...cand,
        stage,
        completionFlash: Math.max(0, flashRemaining / 0.75),
        activationProgress,
      };
      arena.bridges.push(bridge);

      if (!this._activeKeys.has(cand.pairKey)) {
        newlyCompleted.push(bridge);
      }
    }

    _classifyPairGeometry(b1, b2) {
      const dy = Math.abs(b1.y - b2.y);
      const dx = Math.abs(b1.x - b2.x);
      const minGapX = (b1.width + b2.width) * 0.5;
      const minGapY = (b1.height + b2.height) * 0.5;

      // Horizontal candidate
      if (dx > minGapX && dy <= this._nearMissTolerance) {
        const left = b1.x < b2.x ? b1 : b2;
        const right = b1.x < b2.x ? b2 : b1;
        const isStraight = dy <= this._alignTolerance;
        if (isStraight) {
          const midY = (left.y + right.y) * 0.5;
          return {
            axis: 'horizontal',
            isStraight: true,
            offset: dy,
            x1: left.x + left.width * 0.5,
            y1: midY,
            x2: right.x - right.width * 0.5,
            y2: midY,
          };
        }
        return {
          axis: 'horizontal',
          isStraight: false,
          offset: dy,
          x1: left.x + left.width * 0.5,
          y1: left.y,
          x2: right.x - right.width * 0.5,
          y2: right.y,
        };
      }

      // Vertical candidate
      if (dy > minGapY && dx <= this._nearMissTolerance) {
        const top = b1.y < b2.y ? b1 : b2;
        const bottom = b1.y < b2.y ? b2 : b1;
        const isStraight = dx <= this._alignTolerance;
        if (isStraight) {
          const midX = (top.x + bottom.x) * 0.5;
          return {
            axis: 'vertical',
            isStraight: true,
            offset: dx,
            x1: midX,
            y1: top.y + top.height * 0.5,
            x2: midX,
            y2: bottom.y - bottom.height * 0.5,
          };
        }
        return {
          axis: 'vertical',
          isStraight: false,
          offset: dx,
          x1: top.x,
          y1: top.y + top.height * 0.5,
          x2: bottom.x,
          y2: bottom.y - bottom.height * 0.5,
        };
      }

      return null;
    }

    _findEarliestObstruction(arena, x1, y1, x2, y2, blockA, blockB) {
      const { Collision } = Dynamo;
      let earliestHitT = null;

      for (const coil of arena.coils) {
        const t = Collision.segmentCircleHit(x1, y1, x2, y2, coil.x, coil.y, coil.radius);
        if (t !== null && (earliestHitT === null || t < earliestHitT)) {
          earliestHitT = t;
        }
      }

      if (this._rotatingSystem) {
        const t = this._rotatingSystem.segmentHitsAnyBlade(x1, y1, x2, y2);
        if (t !== null && (earliestHitT === null || t < earliestHitT)) {
          earliestHitT = t;
        }
      }

      // Prevent bridges from skipping across an intermediate solid deck bulkhead
      for (const deck of arena.decks) {
        if (deck.id === blockA.deckId || deck.id === blockB.deckId) continue;
        const deckRect = {
          x: deck.x + deck.width * 0.5,
          y: deck.y + deck.height * 0.5,
          width: deck.width,
          height: deck.height,
        };
        const t = Collision.segmentRectHit(x1, y1, x2, y2, deckRect);
        if (t !== null && (earliestHitT === null || t < earliestHitT)) {
          earliestHitT = t;
        }
      }

      for (const obs of arena.obstacles || []) {
        const t = Collision.segmentRectHit(x1, y1, x2, y2, obs);
        if (t !== null && (earliestHitT === null || t < earliestHitT)) {
          earliestHitT = t;
        }
      }

      for (const other of arena.blocks) {
        if (other.id === blockA.id || other.id === blockB.id) continue;
        const t = Collision.segmentRectHit(x1, y1, x2, y2, other);
        if (t !== null && (earliestHitT === null || t < earliestHitT)) {
          earliestHitT = t;
        }
      }

      return earliestHitT;
    }

    _buildSummary(arena, justCompleted) {
      const activeCount = arena.bridges.length;
      const targetCount = arena.targetBridges || 2;

      if (arena.repulsions.length > 0) {
        return {
          status: 'failed',
          reason: FAILURE_REASON.SAME_POLARITY,
          activeCount,
          targetCount,
          justCompleted,
          label: 'SAME POLARITY',
        };
      }

      if (arena.sequenceBlocked && arena.sequenceBlocked.length > 0 && activeCount < targetCount) {
        return {
          status: 'failed',
          reason: FAILURE_REASON.OUT_OF_SEQUENCE,
          activeCount,
          targetCount,
          justCompleted,
          label: 'SEQ LOCK',
        };
      }

      if (arena.occlusions.length > 0 && activeCount < targetCount) {
        return {
          status: 'failed',
          reason: FAILURE_REASON.BLOCKED,
          activeCount,
          targetCount,
          justCompleted,
          label: 'PATH BLOCKED',
        };
      }

      if (arena.misalignments.length > 0 && activeCount < targetCount) {
        return {
          status: 'failed',
          reason: FAILURE_REASON.MISALIGNED,
          activeCount,
          targetCount,
          justCompleted,
          label: 'ALIGN OFFSET',
        };
      }

      if (activeCount >= targetCount) {
        return {
          status: 'complete',
          reason: null,
          activeCount,
          targetCount,
          justCompleted,
          label: 'BRIDGES STABLE',
        };
      }

      if (activeCount > 0) {
        return {
          status: 'connected',
          reason: null,
          activeCount,
          targetCount,
          justCompleted,
          label: justCompleted ? 'BRIDGE LOCKED' : `${activeCount}/${targetCount} LOCKED`,
        };
      }

      return {
        status: 'idle',
        reason: null,
        activeCount,
        targetCount,
        justCompleted: false,
        label: 'STANDBY',
      };
    }
  }

  Dynamo.BRIDGE_FAILURE = FAILURE_REASON;
  Dynamo.LaserBridgeSystem = LaserBridgeSystem;
})(window);

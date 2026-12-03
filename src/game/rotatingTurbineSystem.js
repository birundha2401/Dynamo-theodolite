(function (global) {
  'use strict';

  const Dynamo = (global.Dynamo = global.Dynamo || {});

  /**
   * Computes closest point on segment AB to point P and returns squared distance + unit tangent.
   */
  function segmentPointInfo(ax, ay, bx, by, px, py) {
    const abx = bx - ax;
    const aby = by - ay;
    const lenSq = abx * abx + aby * aby;
    let t = 0;
    if (lenSq > 1e-8) {
      t = Math.max(0, Math.min(1, ((px - ax) * abx + (py - ay) * aby) / lenSq));
    }
    const cx = ax + abx * t;
    const cy = ay + aby * t;
    const dx = px - cx;
    const dy = py - cy;
    return { distSq: dx * dx + dy * dy, cx, cy, dx, dy, t };
  }

  /**
   * Manages rotating hydroelectric turbine blade hazards with predictable circular
   * sweep zones and fair tangential deflection on contact.
   */
  class RotatingTurbineSystem {
    constructor(options = {}) {
      this._eventBus = options.eventBus || null;
      this.rotors = [];
    }

    reset(rotorConfigs) {
      this.rotors = Array.isArray(rotorConfigs)
        ? rotorConfigs.map((cfg) => ({
            id: cfg.id,
            x: cfg.x,
            y: cfg.y,
            hubRadius: cfg.hubRadius ?? 22,
            bladeLength: cfg.bladeLength ?? 110,
            bladeThickness: cfg.bladeThickness ?? 10,
            bladeCount: cfg.bladeCount ?? 2,
            angle: cfg.initialAngle ?? 0,
            angularSpeed: cfg.angularSpeed ?? 1.2,
            knockSpeed: cfg.knockSpeed ?? 260,
          }))
        : [];
    }

    update(dt, arena, mechanics) {
      if (this.rotors.length === 0) {
        arena.rotatingHazards = [];
        return;
      }

      const theo = arena.theodolite;

      for (const rotor of this.rotors) {
        rotor.angle += rotor.angularSpeed * dt;

        // Check each rotating blade against the player theodolite and unbridged blocks
        for (let b = 0; b < rotor.bladeCount; b++) {
          const bladeAngle = rotor.angle + (b / rotor.bladeCount) * Math.PI * 2;
          const cos = Math.cos(bladeAngle);
          const sin = Math.sin(bladeAngle);
          const ax = rotor.x + cos * rotor.hubRadius;
          const ay = rotor.y + sin * rotor.hubRadius;
          const bx = rotor.x + cos * rotor.bladeLength;
          const by = rotor.y + sin * rotor.bladeLength;

          // Tangential sweep direction at contact
          const sign = rotor.angularSpeed >= 0 ? 1 : -1;
          const tanX = -sin * sign;
          const tanY = cos * sign;

          // 1. Theodolite vs rotating blade capsule
          const theoHit = segmentPointInfo(ax, ay, bx, by, theo.x, theo.y);
          const minTheoDist = rotor.bladeThickness + theo.radius;
          if (theoHit.distSq < minTheoDist * minTheoDist) {
            const dist = Math.sqrt(theoHit.distSq);
            const overlap = minTheoDist - dist;
            const nx = dist > 1e-4 ? theoHit.dx / dist : tanX;
            const ny = dist > 1e-4 ? theoHit.dy / dist : tanY;

            theo.x += nx * (overlap + 3);
            theo.y += ny * (overlap + 3);
            theo.vx = tanX * rotor.knockSpeed + nx * 90;
            theo.vy = tanY * rotor.knockSpeed + ny * 90;
            theo.disruptTimer = Math.max(theo.disruptTimer || 0, 0.45);

            let damaged = false;
            if ((arena.invulnTimer || 0) <= 0) {
              arena.invulnTimer = 0.85;
              arena.integrity = Math.max(0, (arena.integrity ?? 100) - 20);
              damaged = true;
              if (arena.integrity <= 0) {
                arena.failureReason = 'TURBINE ROTOR BLADE IMPACT';
              }
            }

            if (this._eventBus) {
              this._eventBus.emit('hazard:impact', {
                kind: 'rotor',
                x: theo.x,
                y: theo.y,
                intensity: damaged ? 0.85 : 0.45,
              });
            }

            if (theo.selectedBlockId && mechanics) {
              mechanics.releaseGrab();
            }
          }

          // 2. Unbridged movable blocks vs rotating blade capsule
          for (const blk of arena.blocks) {
            if (blk.anchored || (blk.bridged && theo.selectedBlockId !== blk.id)) continue;
            const blkRadius = blk.width * 0.48;
            const blkHit = segmentPointInfo(ax, ay, bx, by, blk.x, blk.y);
            const minBlkDist = rotor.bladeThickness + blkRadius;
            if (blkHit.distSq < minBlkDist * minBlkDist) {
              const dist = Math.sqrt(blkHit.distSq);
              const overlap = minBlkDist - dist;
              const nx = dist > 1e-4 ? blkHit.dx / dist : tanX;
              const ny = dist > 1e-4 ? blkHit.dy / dist : tanY;

              if (blk.railAxis !== 'y') {
                blk.x += nx * (overlap + 2);
                blk.vx = tanX * rotor.knockSpeed * 0.8 + nx * 70;
              }
              if (blk.railAxis !== 'x') {
                blk.y += ny * (overlap + 2);
                blk.vy = tanY * rotor.knockSpeed * 0.8 + ny * 70;
              }
              blk.disruptTimer = Math.max(blk.disruptTimer || 0, 0.55);

              if (theo.selectedBlockId === blk.id && mechanics) {
                mechanics.releaseGrab();
              }
            }
          }
        }
      }

      arena.rotatingHazards = this.rotors;
    }

    /**
     * Checks whether a laser segment intersects any rotating turbine blade (not its safe outer ring).
     */
    segmentHitsAnyBlade(x1, y1, x2, y2) {
      const { Collision } = Dynamo;
      let earliestT = null;

      for (const rotor of this.rotors) {
        for (let b = 0; b < rotor.bladeCount; b++) {
          const bladeAngle = rotor.angle + (b / rotor.bladeCount) * Math.PI * 2;
          const cos = Math.cos(bladeAngle);
          const sin = Math.sin(bladeAngle);
          // Sample two circles along the blade arm or check hub + mid + tip? Exact segment-segment distance!
          const ax = rotor.x + cos * rotor.hubRadius;
          const ay = rotor.y + sin * rotor.hubRadius;
          const bx = rotor.x + cos * rotor.bladeLength;
          const by = rotor.y + sin * rotor.bladeLength;

          // Approximate blade sweep obstruction along 3 capsules for clean ray blocking
          for (const frac of [0.35, 0.65, 0.92]) {
            const sx = ax + (bx - ax) * frac;
            const sy = ay + (by - ay) * frac;
            const t = Collision.segmentCircleHit(x1, y1, x2, y2, sx, sy, rotor.bladeThickness + 3);
            if (t !== null && (earliestT === null || t < earliestT)) {
              earliestT = t;
            }
          }
        }
      }
      return earliestT;
    }
  }

  Dynamo.RotatingTurbineSystem = RotatingTurbineSystem;
})(window);


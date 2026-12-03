(function (global) {
  'use strict';

  const Dynamo = (global.Dynamo = global.Dynamo || {});

  const HAZARD_PHASE = Object.freeze({
    COOLDOWN: 'COOLDOWN',
    WARNING: 'WARNING',
    ACTIVE: 'ACTIVE',
  });

  /**
   * Reusable backspin torque spike hazard system for turbine pit chambers.
   * Cycles cleanly through COOLDOWN -> WARNING (telegraphed) -> ACTIVE (surge impulse).
   * Temporarily disrupts unbridged or held blocks and nearby theodolite movement.
   */
  class TorqueHazardSystem {
    constructor(options = {}) {
      this._eventBus = options.eventBus || null;
      this.reset(null);
    }

    reset(config) {
      this._config = config || null;
      this.enabled = Boolean(config && Array.isArray(config.zones) && config.zones.length > 0);
      this.phase = HAZARD_PHASE.COOLDOWN;
      this.phaseTimer = this.enabled ? config.initialCooldown ?? 2.2 : 0;
      this.phaseDuration = this.phaseTimer;
      this.activeZone = null;
      this._zoneCursor = 0;
      this._lastZoneId = null;
      this._hitBlockIds = new Set();
      this._surgeDamaged = false;
    }

    getStatus() {
      if (!this.enabled) {
        return { enabled: false, phase: 'DISABLED', label: 'OFFLINE', tone: 'idle', progress: 0 };
      }
      const progress =
        this.phaseDuration > 0
          ? Math.max(0, Math.min(1, 1 - this.phaseTimer / this.phaseDuration))
          : 0;

      if (this.phase === HAZARD_PHASE.WARNING) {
        const rem = Math.max(0, this.phaseTimer).toFixed(1);
        return { enabled: true, phase: this.phase, label: `WARN ${rem}s`, tone: 'warn', progress };
      }
      if (this.phase === HAZARD_PHASE.ACTIVE) {
        return { enabled: true, phase: this.phase, label: 'SURGE ACTIVE', tone: 'failed', progress };
      }
      return { enabled: true, phase: this.phase, label: 'CALM', tone: 'idle', progress };
    }

    update(dt, arena, mechanics) {
      // Decay per-block disruption timers even if hazard is cooling down
      for (const blk of arena.blocks) {
        if (blk.disruptTimer > 0) {
          blk.disruptTimer = Math.max(0, blk.disruptTimer - dt);
        }
      }
      if (arena.theodolite.disruptTimer > 0) {
        arena.theodolite.disruptTimer = Math.max(0, arena.theodolite.disruptTimer - dt);
      }

      if (!this.enabled) {
        arena.torqueHazard = null;
        return;
      }

      this.phaseTimer -= dt;

      if (this.phase === HAZARD_PHASE.COOLDOWN && this.phaseTimer <= 0) {
        this._beginWarning();
      } else if (this.phase === HAZARD_PHASE.WARNING && this.phaseTimer <= 0) {
        this._beginSurge(arena, mechanics);
      } else if (this.phase === HAZARD_PHASE.ACTIVE) {
        this._applyActiveSurge(dt, arena, mechanics);
        if (this.phaseTimer <= 0) {
          this._beginCooldown();
        }
      }

      arena.torqueHazard = this._snapshot();
    }

    _beginWarning() {
      const zones = this._config.zones;
        let candidate;

        if (this._config.unpredictable && zones.length > 1) {
          const pool = zones.filter((z) => z.id !== this._lastZoneId);
          candidate = pool[Math.floor(Math.random() * pool.length)];
        } else {
          candidate = zones[this._zoneCursor % zones.length];
          if (zones.length > 1 && candidate.id === this._lastZoneId) {
            this._zoneCursor = (this._zoneCursor + 1) % zones.length;
            candidate = zones[this._zoneCursor];
          }
          this._zoneCursor = (this._zoneCursor + 1) % zones.length;
        }

        this._lastZoneId = candidate.id;

        this.activeZone = { ...candidate };
        this.phase = HAZARD_PHASE.WARNING;
        this.phaseDuration = this._config.warningDuration ?? 1.85;
        this.phaseTimer = this.phaseDuration;
        this._hitBlockIds.clear();

        if (this._eventBus) {
          this._eventBus.emit('torque:warning', { zone: this.activeZone });
        }
      }

      _beginSurge(arena, mechanics) {
        this.phase = HAZARD_PHASE.ACTIVE;
        this.phaseDuration = this._config.surgeDuration ?? 0.9;
        this.phaseTimer = this.phaseDuration;
        this._hitBlockIds.clear();
        this._surgeDamaged = false;

        // Immediate backspin impulse on unbridged/held blocks inside the zone
        this._applySurgePulse(arena, mechanics, 1.0);

        if (this._eventBus) {
          this._eventBus.emit('torque:surge', { zone: this.activeZone });
        }
      }

      _beginCooldown() {
        this.phase = HAZARD_PHASE.COOLDOWN;
        if (
          this._config.cooldownMin !== undefined &&
          this._config.cooldownMax !== undefined
        ) {
          const span = Math.max(0, this._config.cooldownMax - this._config.cooldownMin);
          this.phaseDuration = this._config.cooldownMin + Math.random() * span;
        } else {
          this.phaseDuration = this._config.cooldownDuration ?? 2.6;
        }
        this.phaseTimer = this.phaseDuration;
        this.activeZone = null;
        this._hitBlockIds.clear();
      }

      _applyActiveSurge(dt, arena, mechanics) {
        if (!this.activeZone) return;
        const z = this.activeZone;
        const theo = arena.theodolite;

        // Ongoing backspin torque force during the active surge window
        const pushForce = this._config.surgeForce ?? 440;
        for (const blk of arena.blocks) {
          if (blk.anchored || !this._blockInZone(blk, z)) continue;
          // Stable bridged blocks (when not being moved) resist backspin disruption
          const isGrabbed = theo.selectedBlockId === blk.id;
          if (blk.bridged && !isGrabbed) continue;

          if (!this._hitBlockIds.has(blk.id)) {
            this._hitBlockIds.add(blk.id);
            if (isGrabbed && mechanics) {
              mechanics.releaseGrab();
            }
            const ix = blk.railAxis === 'y' ? 0 : z.dirX * (this._config.initialImpulse ?? 175);
            const iy = blk.railAxis === 'x' ? 0 : z.dirY * (this._config.initialImpulse ?? 175);
            blk.vx += ix;
            blk.vy += iy;
          }

          blk.disruptTimer = Math.max(blk.disruptTimer || 0, 0.55);
          if (blk.railAxis !== 'y') {
            blk.vx += z.dirX * pushForce * dt;
            blk.x += blk.vx * dt * 0.45;
          }
          if (blk.railAxis !== 'x') {
            blk.vy += z.dirY * pushForce * dt;
            blk.y += blk.vy * dt * 0.45;
          }
        }

        // Gently shove theodolite if caught inside active torque surge
        if (this._circleInZone(theo, z)) {
          theo.disruptTimer = Math.max(theo.disruptTimer || 0, 0.4);
          theo.vx += z.dirX * pushForce * 0.7 * dt;
          theo.vy += z.dirY * pushForce * 0.7 * dt;
          if (!this._surgeDamaged && (arena.invulnTimer || 0) <= 0 && typeof arena.integrity === 'number') {
            this._surgeDamaged = true;
            arena.integrity = Math.max(0, arena.integrity - 20);
            arena.invulnTimer = 0.85;
            if (arena.integrity <= 0 && !arena.failureReason) {
              arena.failureReason = 'BACKSPIN TORQUE SURGE OVERLOAD';
            }
            if (this._eventBus) {
              this._eventBus.emit('hazard:impact', {
                kind: 'torque',
                x: theo.x,
                y: theo.y,
                intensity: 0.72,
              });
            }
          }
        }
      }

      _applySurgePulse(arena, mechanics, scale) {
        if (!this.activeZone) return;
        const z = this.activeZone;
        const theo = arena.theodolite;
        const impulse = (this._config.initialImpulse ?? 175) * scale;

        for (const blk of arena.blocks) {
          if (blk.anchored || !this._blockInZone(blk, z)) continue;
          const isGrabbed = theo.selectedBlockId === blk.id;
          if (blk.bridged && !isGrabbed) continue;

          this._hitBlockIds.add(blk.id);
          if (isGrabbed && mechanics) {
            mechanics.releaseGrab();
          }
          blk.disruptTimer = Math.max(blk.disruptTimer || 0, 0.65);
          if (blk.railAxis !== 'y') blk.vx += z.dirX * impulse;
          if (blk.railAxis !== 'x') blk.vy += z.dirY * impulse;
        }
      }

      _blockInZone(blk, zone) {
        const halfW = blk.width * 0.5;
        const halfH = blk.height * 0.5;
        return (
          blk.x + halfW > zone.x &&
          blk.x - halfW < zone.x + zone.width &&
          blk.y + halfH > zone.y &&
          blk.y - halfH < zone.y + zone.height
        );
      }

      _circleInZone(circle, zone) {
        const closestX = Math.max(zone.x, Math.min(circle.x, zone.x + zone.width));
        const closestY = Math.max(zone.y, Math.min(circle.y, zone.y + zone.height));
        const dx = circle.x - closestX;
        const dy = circle.y - closestY;
        return dx * dx + dy * dy <= circle.radius * circle.radius;
      }

      _snapshot() {
        if (!this.enabled || !this.activeZone) return null;
        const progress =
          this.phaseDuration > 0
            ? Math.max(0, Math.min(1, 1 - this.phaseTimer / this.phaseDuration))
            : 0;
        return {
          phase: this.phase,
          zone: this.activeZone,
          progress,
          remaining: Math.max(0, this.phaseTimer),
        };
      }
    }

  Dynamo.HAZARD_PHASE = HAZARD_PHASE;
  Dynamo.TorqueHazardSystem = TorqueHazardSystem;
  }) (window);


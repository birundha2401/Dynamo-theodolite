(function (global) {
  'use strict';

  const Dynamo = (global.Dynamo = global.Dynamo || {});

  const MAX_PARTICLES = 96;

  /**
   * Lightweight particle, bridge-ignition, torque-warning spark, and subtle screen
   * feedback controller. Driven strictly during ACTIVE updates so completion,
   * game-over, and pause freeze all gameplay visual effects cleanly.
   */
  class VfxSystem {
    constructor() {
      this.reset();
    }

    reset() {
      this.particles = [];
      this.shakeTimer = 0;
      this.shakeDuration = 0;
      this.shakeStrength = 0;
      this.impactFlashTimer = 0;
      this.impactFlashDuration = 0;
      this.impactFlashColor = '255, 107, 74';
      this.torqueWarningPulse = 0;
      this._phaseTime = 0;
    }

    spawnBridgeActivation(bridge) {
      if (!bridge) return;
      const dx = bridge.x2 - bridge.x1;
      const dy = bridge.y2 - bridge.y1;
      const len = Math.max(1, Math.hypot(dx, dy));
      const nx = -dy / len;
      const ny = dx / len;

      // Beam-line ignition sparks
      for (let i = 0; i < 8; i++) {
        const t = (i + 0.5) / 8;
        const px = bridge.x1 + dx * t;
        const py = bridge.y1 + dy * t;
        const side = i % 2 === 0 ? 1 : -1;
        const speed = 28 + (i % 3) * 16;
        this._pushParticle({
          x: px,
          y: py,
          vx: nx * side * speed + (dx / len) * (side * 12),
          vy: ny * side * speed + (dy / len) * (side * 12),
          life: 0.45 + (i % 3) * 0.1,
          maxLife: 0.65,
          radius: 2.2 + (i % 2) * 0.9,
          color: i % 3 === 0 ? '#ecc16d' : '#9beeff',
        });
      }

      // Terminal starbursts at both opposite-polarity ends
      const terminals = [
        [bridge.x1, bridge.y1, '#39d5f4'],
        [bridge.x2, bridge.y2, '#ecc16d'],
      ];
      for (const [tx, ty, color] of terminals) {
        for (let k = 0; k < 4; k++) {
          const angle = (k / 4) * Math.PI * 2 + 0.35;
          this._pushParticle({
            x: tx,
            y: ty,
            vx: Math.cos(angle) * 52,
            vy: Math.sin(angle) * 52,
            life: 0.42,
            maxLife: 0.42,
            radius: 2.4,
            color,
          });
        }
      }
    }

    spawnTorqueWarningSparks(zone) {
      this.torqueWarningPulse = 0.55;
      if (!zone) return;
      for (let i = 0; i < 8; i++) {
        const frac = (i + 0.5) / 8;
        const px = zone.x + zone.width * frac;
        const py = zone.y + (i % 2 === 0 ? 8 : zone.height - 8);
        this._pushParticle({
          x: px,
          y: py,
          vx: (zone.dirX || 1) * 32,
          vy: (i % 2 === 0 ? 1 : -1) * 18,
          life: 0.55,
          maxLife: 0.55,
          radius: 2.2,
          color: '#fbbf24',
        });
      }
    }

    triggerHazardImpact(x, y, intensity = 0.7, rgb = '255, 107, 74') {
      const clamped = Math.max(0.25, Math.min(1, intensity));
      this.shakeDuration = 0.24;
      this.shakeTimer = this.shakeDuration;
      this.shakeStrength = 4.2 * clamped;

      this.impactFlashDuration = 0.32;
      this.impactFlashTimer = this.impactFlashDuration;
      this.impactFlashColor = rgb;

      if (typeof x === 'number' && typeof y === 'number') {
        for (let k = 0; k < 8; k++) {
          const a = (k / 8) * Math.PI * 2;
          this._pushParticle({
            x,
            y,
            vx: Math.cos(a) * (65 + (k % 2) * 30),
            vy: Math.sin(a) * (65 + (k % 2) * 30),
            life: 0.38,
            maxLife: 0.38,
            radius: 2.6,
            color: k % 2 === 0 ? '#ff8a5b' : '#fde68a',
          });
        }
      }
    }

    clearScreenFeedback() {
      this.shakeTimer = 0;
      this.impactFlashTimer = 0;
    }

    update(dt) {
      this._phaseTime += dt;

      if (this.shakeTimer > 0) {
        this.shakeTimer = Math.max(0, this.shakeTimer - dt);
      }
      if (this.impactFlashTimer > 0) {
        this.impactFlashTimer = Math.max(0, this.impactFlashTimer - dt);
      }
      if (this.torqueWarningPulse > 0) {
        this.torqueWarningPulse = Math.max(0, this.torqueWarningPulse - dt);
      }

      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.life -= dt;
        if (p.life <= 0) {
          this.particles.splice(i, 1);
          continue;
        }
        p.vx *= Math.exp(-3.4 * dt);
        p.vy *= Math.exp(-3.4 * dt);
        p.x += p.vx * dt;
        p.y += p.vy * dt;
      }
    }

    getShakeOffset() {
      if (this.shakeTimer <= 0 || this.shakeDuration <= 0) {
        return { x: 0, y: 0 };
      }
      const decay = this.shakeTimer / this.shakeDuration;
      const amp = this.shakeStrength * decay;
      return {
        x: Math.sin(this._phaseTime * 68) * amp,
        y: Math.cos(this._phaseTime * 82) * amp * 0.8,
      };
    }

    getSnapshot() {
      return {
        particles: this.particles,
        shakeOffset: this.getShakeOffset(),
        impactFlashAlpha:
          this.impactFlashDuration > 0 && this.impactFlashTimer > 0
            ? (this.impactFlashTimer / this.impactFlashDuration) * 0.22
            : 0,
        impactFlashColor: this.impactFlashColor,
        torqueWarningPulse: this.torqueWarningPulse,
      };
    }

    _pushParticle(particle) {
      if (this.particles.length >= MAX_PARTICLES) {
        this.particles.shift();
      }
      this.particles.push(particle);
    }
  }

  Dynamo.VfxSystem = VfxSystem;
})(window);


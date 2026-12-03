(function (global) {
  'use strict';

  const Dynamo = (global.Dynamo = global.Dynamo || {});

  /**
   * Procedural hydroelectric turbine pit environment backdrop.
   * Renders concrete shaft walls, cast-iron stator ribs, submerged turbine runner
   * silhouettes, circulating tailrace currents, and brass calibration rings.
   */
  class TurbinePitBackdrop {
    constructor(width, height, theme) {
      this._width = width;
      this._height = height;
      this._theme = theme;
      this._turbineAngle = 0;
      this._currentAngle = 0;
      this._vernierAngle = 0;
      this._pulsePhase = 0;
      this._motes = this._createMotes(34);
    }

    _createMotes(count) {
      const motes = [];
      for (let i = 0; i < count; i++) {
        // Deterministic pseudo-random distribution for clean visual framing
        const seedA = Math.sin(i * 12.9898) * 43758.5453;
        const seedB = Math.sin(i * 78.233 + 1.7) * 24634.6345;
        const fracA = seedA - Math.floor(seedA);
        const fracB = seedB - Math.floor(seedB);

        motes.push({
          angle: fracA * Math.PI * 2,
          radius: 82 + fracB * 285,
          angularSpeed: (0.04 + (i % 5) * 0.015) * (i % 2 === 0 ? 1 : -0.6),
          size: 1 + (i % 3) * 0.65,
          alpha: 0.14 + (i % 4) * 0.06,
        });
      }
      return motes;
    }

    update(dt) {
      this._turbineAngle += dt * 0.16;
      this._currentAngle -= dt * 0.24;
      this._vernierAngle += dt * 0.045;
      this._pulsePhase += dt * 1.4;
      for (const mote of this._motes) {
        mote.angle += dt * mote.angularSpeed;
      }
    }

    render(ctx) {
      const w = this._width;
      const h = this._height;
      const cx = w * 0.5;
      const cy = h * 0.5;
      const t = this._theme;
      const Draw = Dynamo.DrawPrimitives;
      const pulse = 0.5 + 0.5 * Math.sin(this._pulsePhase);

      // 1. Base pit fill
      const baseGrad = ctx.createRadialGradient(cx, cy, 40, cx, cy, Math.hypot(cx, cy));
      baseGrad.addColorStop(0, t.hydroDeep);
      baseGrad.addColorStop(0.42, t.pitDeep);
      baseGrad.addColorStop(0.78, t.concreteDark);
      baseGrad.addColorStop(1, t.pitAbyss);
      ctx.fillStyle = baseGrad;
      ctx.fillRect(0, 0, w, h);

      // 2. Submerged turbine runner vanes (low-contrast atmospheric depth)
      this._renderSubmergedRunner(ctx, cx, cy, pulse);

      // 3. Hydroelectric current arcs in the tailrace pool
      this._renderHydroCurrents(ctx, cx, cy, pulse);

      // 4. Concrete & cast-iron turbine pit casing rings
      this._renderPitCasing(ctx, cx, cy);

      // 5. Rotating brass surveyor / theodolite vernier markings along pit rim
      Draw.drawTickRing(
        ctx,
        cx,
        cy,
        296,
        306,
        72,
        6,
        'rgba(196, 147, 63, 0.16)',
        'rgba(236, 193, 109, 0.36)',
        this._vernierAngle
      );
      Draw.drawRing(ctx, cx, cy, 312, 'rgba(196, 147, 63, 0.2)', 1);
      Draw.drawArc(
        ctx,
        cx,
        cy,
        312,
        -this._vernierAngle * 1.6,
        -this._vernierAngle * 1.6 + 0.85,
        `rgba(57, 213, 244, ${(0.18 + pulse * 0.16).toFixed(3)})`,
        1.75
      );
      Draw.drawArc(
        ctx,
        cx,
        cy,
        312,
        -this._vernierAngle * 1.6 + Math.PI,
        -this._vernierAngle * 1.6 + Math.PI + 0.85,
        `rgba(57, 213, 244, ${(0.18 + pulse * 0.16).toFixed(3)})`,
        1.75
      );

      // 6. Orthogonal structural axis hairlines
      ctx.save();
      ctx.strokeStyle = 'rgba(56, 212, 240, 0.09)';
      ctx.lineWidth = 1;
      ctx.setLineDash([6, 10]);
      ctx.beginPath();
      ctx.moveTo(cx - 420, cy);
      ctx.lineTo(cx + 420, cy);
      ctx.moveTo(cx, cy - 320);
      ctx.lineTo(cx, cy + 320);
      ctx.stroke();
      ctx.restore();

      // 7. Rising hydro-mist / micro-bubble motes
      for (const mote of this._motes) {
        const mx = cx + Math.cos(mote.angle) * mote.radius;
        const my = cy + Math.sin(mote.angle) * mote.radius;
        ctx.fillStyle = `rgba(155, 238, 255, ${mote.alpha})`;
        ctx.beginPath();
        ctx.arc(mx, my, mote.size, 0, Math.PI * 2);
        ctx.fill();
      }

      // 8. Chamber depth vignette
      Draw.drawChamberVignette(ctx, w, h, 'rgba(4, 8, 12, 0.72)');
    }

    _renderSubmergedRunner(ctx, cx, cy, pulse) {
      const bladeCount = 10;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(this._turbineAngle);

      // Runner hub shadow + subtle dynamo core pulse
      const hubGrad = ctx.createRadialGradient(0, 0, 12, 0, 0, 220);
      hubGrad.addColorStop(0, `rgba(57, 213, 244, ${(0.12 + pulse * 0.08).toFixed(3)})`);
      hubGrad.addColorStop(0.55, 'rgba(12, 53, 71, 0.26)');
      hubGrad.addColorStop(1, 'rgba(6, 12, 18, 0)');
      ctx.fillStyle = hubGrad;
      ctx.beginPath();
      ctx.arc(0, 0, 220, 0, Math.PI * 2);
      ctx.fill();

      // Curved turbine blades
      for (let i = 0; i < bladeCount; i++) {
        const angle = (i / bladeCount) * Math.PI * 2;
        ctx.save();
        ctx.rotate(angle);
        ctx.beginPath();
        ctx.moveTo(38, -10);
        ctx.quadraticCurveTo(118, -34, 194, 14);
        ctx.lineTo(182, 30);
        ctx.quadraticCurveTo(108, -6, 36, 12);
        ctx.closePath();
        ctx.fillStyle = 'rgba(24, 41, 56, 0.45)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(57, 213, 244, 0.09)';
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.restore();
      }

      // Center crown cap
      ctx.beginPath();
      ctx.arc(0, 0, 36, 0, Math.PI * 2);
      ctx.fillStyle = '#0d1924';
      ctx.fill();
      ctx.strokeStyle = 'rgba(196, 147, 63, 0.34)';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.restore();
    }

    _renderHydroCurrents(ctx, cx, cy, pulse) {
      const Draw = Dynamo.DrawPrimitives;
      const base = this._currentAngle;
      const glowAlpha = (0.14 + pulse * 0.1).toFixed(3);

      Draw.drawArc(ctx, cx, cy, 128, base, base + 1.35, `rgba(57, 213, 244, ${glowAlpha})`, 1.5);
      Draw.drawArc(ctx, cx, cy, 128, base + Math.PI, base + Math.PI + 1.1, 'rgba(57, 213, 244, 0.12)', 1.5);

      Draw.drawArc(ctx, cx, cy, 184, -base * 0.7, -base * 0.7 + 1.8, 'rgba(23, 117, 148, 0.25)', 2);
      Draw.drawArc(ctx, cx, cy, 232, base * 0.5 + 0.6, base * 0.5 + 2.1, 'rgba(57, 213, 244, 0.12)', 1.25);
    }

    _renderPitCasing(ctx, cx, cy) {
      const t = this._theme;
      const Draw = Dynamo.DrawPrimitives;

      // Radial stator ribs in concrete wall
      const ribCount = 16;
      ctx.strokeStyle = 'rgba(38, 61, 82, 0.42)';
      ctx.lineWidth = 2;
      for (let i = 0; i < ribCount; i++) {
        const angle = (i / ribCount) * Math.PI * 2;
        const cos = Math.cos(angle);
        const sin = Math.sin(angle);
        ctx.beginPath();
        ctx.moveTo(cx + cos * 252, cy + sin * 252);
        ctx.lineTo(cx + cos * 365, cy + sin * 365);
        ctx.stroke();
      }

      // Concentric cast-iron pit rings
      Draw.drawRing(ctx, cx, cy, 252, t.steelTrim, 3);
      Draw.drawRing(ctx, cx, cy, 274, 'rgba(58, 89, 117, 0.48)', 1.5);
      Draw.drawRing(ctx, cx, cy, 344, t.concreteMid, 12);
      Draw.drawRing(ctx, cx, cy, 350, t.steelTrim, 2);

      // Rivets along outer turbine pit flange
      Draw.drawRivetedRing(ctx, cx, cy, 344, 32, 2.2, 'rgba(136, 164, 184, 0.32)');
    }
  }

  Dynamo.TurbinePitBackdrop = TurbinePitBackdrop;
})(window);


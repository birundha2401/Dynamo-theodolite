(function (global) {
  'use strict';

  const Dynamo = (global.Dynamo = global.Dynamo || {});

  const MathUtils = Object.freeze({
    clamp(value, min, max) {
      return Math.max(min, Math.min(max, value));
    },
    lerp(a, b, t) {
      return a + (b - a) * t;
    },
    dist(x1, y1, x2, y2) {
      return Math.hypot(x2 - x1, y2 - y1);
    },
    angleBetween(x1, y1, x2, y2) {
      return Math.atan2(y2 - y1, x2 - x1);
    },
    normalizeAngle(angle) {
      const twoPi = Math.PI * 2;
      return ((angle % twoPi) + twoPi) % twoPi;
    },
  });

  /**
   * Reusable Canvas 2D instrument and industrial drawing helpers
   * shared across the turbine pit environment and future gameplay entities.
   */
  const DrawPrimitives = Object.freeze({
    drawRing(ctx, x, y, radius, strokeStyle, lineWidth = 1) {
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.strokeStyle = strokeStyle;
      ctx.lineWidth = lineWidth;
      ctx.stroke();
    },

    drawArc(ctx, x, y, radius, startAngle, endAngle, strokeStyle, lineWidth = 1.5) {
      ctx.beginPath();
      ctx.arc(x, y, radius, startAngle, endAngle);
      ctx.strokeStyle = strokeStyle;
      ctx.lineWidth = lineWidth;
      ctx.stroke();
    },

    drawTickRing(ctx, x, y, innerR, outerR, count, majorEvery, minorColor, majorColor, rotation = 0) {
      for (let i = 0; i < count; i++) {
        const isMajor = majorEvery > 0 && i % majorEvery === 0;
        const angle = rotation + (i / count) * Math.PI * 2;
        const cos = Math.cos(angle);
        const sin = Math.sin(angle);
        const r0 = isMajor ? innerR - 4 : innerR;

        ctx.beginPath();
        ctx.moveTo(x + cos * r0, y + sin * r0);
        ctx.lineTo(x + cos * outerR, y + sin * outerR);
        ctx.strokeStyle = isMajor ? majorColor : minorColor;
        ctx.lineWidth = isMajor ? 1.5 : 1;
        ctx.stroke();
      }
    },

    drawRivetedRing(ctx, x, y, radius, rivetCount, rivetRadius, fillStyle) {
      ctx.fillStyle = fillStyle;
      for (let i = 0; i < rivetCount; i++) {
        const angle = (i / rivetCount) * Math.PI * 2;
        const rx = x + Math.cos(angle) * radius;
        const ry = y + Math.sin(angle) * radius;
        ctx.beginPath();
        ctx.arc(rx, ry, rivetRadius, 0, Math.PI * 2);
        ctx.fill();
      }
    },

    drawGlowLine(ctx, x1, y1, x2, y2, coreColor, glowColor, width = 1.5) {
      ctx.save();
      ctx.lineCap = 'round';
      ctx.strokeStyle = glowColor;
      ctx.lineWidth = width * 3.2;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();

      ctx.strokeStyle = coreColor;
      ctx.lineWidth = width;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
      ctx.restore();
    },

    drawChamberVignette(ctx, width, height, edgeColor = 'rgba(4, 8, 12, 0.78)') {
      const cx = width * 0.5;
      const cy = height * 0.5;
      const outerR = Math.hypot(cx, cy);
      const grad = ctx.createRadialGradient(cx, cy, outerR * 0.42, cx, cy, outerR);
      grad.addColorStop(0, 'rgba(4, 8, 12, 0)');
      grad.addColorStop(1, edgeColor);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, width, height);
    },
  });

  Dynamo.MathUtils = MathUtils;
  Dynamo.DrawPrimitives = DrawPrimitives;
})(window);


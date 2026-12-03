(function (global) {
  'use strict';

  const Dynamo = (global.Dynamo = global.Dynamo || {});

  /**
   * Deterministic 2D collision resolution and line-segment intersection helpers
   * for polarity blocks, flywheel-coil assemblies, decks, and laser bridges.
   */
  const Collision = Object.freeze({
    clampCircleToRect(circle, bounds) {
      const r = circle.radius;
      if (circle.x - r < bounds.x) circle.x = bounds.x + r;
      if (circle.x + r > bounds.x + bounds.width) circle.x = bounds.x + bounds.width - r;
      if (circle.y - r < bounds.y) circle.y = bounds.y + r;
      if (circle.y + r > bounds.y + bounds.height) circle.y = bounds.y + bounds.height - r;
    },

    clampRectToRect(rect, bounds) {
      const halfW = rect.width * 0.5;
      const halfH = rect.height * 0.5;
      if (rect.x - halfW < bounds.x) rect.x = bounds.x + halfW;
      if (rect.x + halfW > bounds.x + bounds.width) rect.x = bounds.x + bounds.width - halfW;
      if (rect.y - halfH < bounds.y) rect.y = bounds.y + halfH;
      if (rect.y + halfH > bounds.y + bounds.height) rect.y = bounds.y + bounds.height - halfH;
    },

    pointInRect(px, py, rect, padding = 0) {
      const halfW = rect.width * 0.5 + padding;
      const halfH = rect.height * 0.5 + padding;
      return (
        px >= rect.x - halfW &&
        px <= rect.x + halfW &&
        py >= rect.y - halfH &&
        py <= rect.y + halfH
      );
    },

    resolveCircleVsCircle(movable, staticCircle) {
      const dx = movable.x - staticCircle.x;
      const dy = movable.y - staticCircle.y;
      const minDist = movable.radius + staticCircle.radius;
      const distSq = dx * dx + dy * dy;

      if (distSq >= minDist * minDist) return false;

      const dist = Math.sqrt(distSq);
      if (dist < 1e-5) {
        movable.x += minDist;
        return true;
      }

      const overlap = minDist - dist;
      movable.x += (dx / dist) * overlap;
      movable.y += (dy / dist) * overlap;
      return true;
    },

    resolveCircleVsRect(circle, rect) {
      const halfW = rect.width * 0.5;
      const halfH = rect.height * 0.5;
      const closestX = Math.max(rect.x - halfW, Math.min(circle.x, rect.x + halfW));
      const closestY = Math.max(rect.y - halfH, Math.min(circle.y, rect.y + halfH));

      const dx = circle.x - closestX;
      const dy = circle.y - closestY;
      const distSq = dx * dx + dy * dy;
      const r = circle.radius;

      if (distSq >= r * r) return false;

      if (distSq > 1e-6) {
        const dist = Math.sqrt(distSq);
        const overlap = r - dist;
        circle.x += (dx / dist) * overlap;
        circle.y += (dy / dist) * overlap;
        return true;
      }

      // Circle center is inside the rect: push out along shallowest axis
      const leftPen = circle.x - (rect.x - halfW);
      const rightPen = rect.x + halfW - circle.x;
      const topPen = circle.y - (rect.y - halfH);
      const bottomPen = rect.y + halfH - circle.y;
      const minPen = Math.min(leftPen, rightPen, topPen, bottomPen);

      if (minPen === leftPen) circle.x = rect.x - halfW - r;
      else if (minPen === rightPen) circle.x = rect.x + halfW + r;
      else if (minPen === topPen) circle.y = rect.y - halfH - r;
      else circle.y = rect.y + halfH + r;
      return true;
    },

    resolveRectVsCircle(rect, circle) {
      const halfW = rect.width * 0.5;
      const halfH = rect.height * 0.5;
      const closestX = Math.max(rect.x - halfW, Math.min(circle.x, rect.x + halfW));
      const closestY = Math.max(rect.y - halfH, Math.min(circle.y, rect.y + halfH));

      const dx = closestX - circle.x;
      const dy = closestY - circle.y;
      const distSq = dx * dx + dy * dy;
      const r = circle.radius;

      if (distSq >= r * r) return false;

      if (distSq > 1e-6) {
        const dist = Math.sqrt(distSq);
        const overlap = r - dist;
        rect.x += (dx / dist) * overlap;
        rect.y += (dy / dist) * overlap;
        return true;
      }

      const leftPen = circle.x - (rect.x - halfW);
      const rightPen = rect.x + halfW - circle.x;
      const topPen = circle.y - (rect.y - halfH);
      const bottomPen = rect.y + halfH - circle.y;
      const minPen = Math.min(leftPen, rightPen, topPen, bottomPen);

      if (minPen === leftPen) rect.x = circle.x + halfW + r;
      else if (minPen === rightPen) rect.x = circle.x - halfW - r;
      else if (minPen === topPen) rect.y = circle.y + halfH + r;
      else rect.y = circle.y - halfH - r;
      return true;
    },

    resolveRectVsRect(movable, staticRect) {
      const halfSumW = (movable.width + staticRect.width) * 0.5;
      const halfSumH = (movable.height + staticRect.height) * 0.5;
      const dx = movable.x - staticRect.x;
      const dy = movable.y - staticRect.y;

      const overlapX = halfSumW - Math.abs(dx);
      const overlapY = halfSumH - Math.abs(dy);

      if (overlapX <= 0 || overlapY <= 0) return false;

      if (overlapX < overlapY) {
        movable.x += dx >= 0 ? overlapX : -overlapX;
      } else {
        movable.y += dy >= 0 ? overlapY : -overlapY;
      }
      return true;
    },

    /**
     * Returns parametric hit t in [0, 1] if segment AB intersects circle, else null.
     */
    segmentCircleHit(x1, y1, x2, y2, cx, cy, r) {
      const dx = x2 - x1;
      const dy = y2 - y1;
      const fx = x1 - cx;
      const fy = y1 - cy;

      const a = dx * dx + dy * dy;
      if (a < 1e-8) return null;

      const b = 2 * (fx * dx + fy * dy);
      const c = fx * fx + fy * fy - r * r;
      const disc = b * b - 4 * a * c;
      if (disc < 0) return null;

      const sqrtDisc = Math.sqrt(disc);
      const t1 = (-b - sqrtDisc) / (2 * a);
      const t2 = (-b + sqrtDisc) / (2 * a);

      if (t1 >= 0 && t1 <= 1) return t1;
      if (t2 >= 0 && t2 <= 1) return t2;
      if (t1 < 0 && t2 > 1) return 0;
      return null;
    },

    /**
     * Returns parametric entry t in [0, 1] if segment AB intersects centered rect, else null.
     */
    segmentRectHit(x1, y1, x2, y2, rect) {
      const minX = rect.x - rect.width * 0.5;
      const maxX = rect.x + rect.width * 0.5;
      const minY = rect.y - rect.height * 0.5;
      const maxY = rect.y + rect.height * 0.5;

      const dx = x2 - x1;
      const dy = y2 - y1;

      let tMin = 0;
      let tMax = 1;

      if (Math.abs(dx) < 1e-8) {
        if (x1 < minX || x1 > maxX) return null;
      } else {
        const inv = 1 / dx;
        let t1 = (minX - x1) * inv;
        let t2 = (maxX - x1) * inv;
        if (t1 > t2) {
          const tmp = t1;
          t1 = t2;
          t2 = tmp;
        }
        tMin = Math.max(tMin, t1);
        tMax = Math.min(tMax, t2);
        if (tMin > tMax) return null;
      }

      if (Math.abs(dy) < 1e-8) {
        if (y1 < minY || y1 > maxY) return null;
      } else {
        const inv = 1 / dy;
        let t1 = (minY - y1) * inv;
        let t2 = (maxY - y1) * inv;
        if (t1 > t2) {
          const tmp = t1;
          t1 = t2;
          t2 = tmp;
        }
        tMin = Math.max(tMin, t1);
        tMax = Math.min(tMax, t2);
        if (tMin > tMax) return null;
      }

      return tMin;
    },
  });

  Dynamo.Collision = Collision;
})(window);


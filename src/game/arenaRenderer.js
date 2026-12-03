(function (global) {
  'use strict';

  const Dynamo = (global.Dynamo = global.Dynamo || {});

  /**
   * Renders the Phase 6 core mechanics arena on top of the turbine pit backdrop:
   * concrete turbine decks, chasm edges, flywheel-coil assemblies, laser bridges,
   * same-polarity repulsion indicators, polarity blocks, and the player theodolite.
   */
  class ArenaRenderer {
    constructor(theme) {
      this._theme = theme;
    }

    render(ctx, arena, vfxSnapshot = null) {
      const shake = vfxSnapshot && vfxSnapshot.shakeOffset ? vfxSnapshot.shakeOffset : null;
      const hasShake = shake && (shake.x !== 0 || shake.y !== 0);
      if (hasShake) {
        ctx.save();
        ctx.translate(shake.x, shake.y);
      }

      this._renderChamberAtmosphere(ctx, arena);
      this._renderDecks(ctx, arena);
      this._renderRailsAndObstacles(ctx, arena);
      this._renderChasmPier(ctx, arena);
      this._renderTorqueHazard(ctx, arena, vfxSnapshot);
      this._renderAlignmentFeedback(ctx, arena);
      this._renderSequenceTarget(ctx, arena);
      this._renderCoils(ctx, arena);
      this._renderRotatingHazards(ctx, arena);
      this._renderOpticalTether(ctx, arena);
      this._renderBlocks(ctx, arena);
      this._renderTheodolite(ctx, arena);
      this._renderParticles(ctx, vfxSnapshot);

      if (hasShake) {
        ctx.restore();
      }
      this._renderScreenImpactFeedback(ctx, vfxSnapshot);
    }

      _renderChamberAtmosphere(ctx, arena) {
        const pulse = 0.5 + 0.5 * Math.sin(arena.elapsed * 2.4);

        if (arena.levelId === 3) {
          ctx.save();
          const coreGrad = ctx.createRadialGradient(640, 377, 24, 640, 377, 380);
          coreGrad.addColorStop(0, `rgba(45, 212, 191, ${(0.18 + pulse * 0.08).toFixed(3)})`);
          coreGrad.addColorStop(0.5, 'rgba(13, 74, 72, 0.14)');
          coreGrad.addColorStop(1, 'rgba(6, 12, 18, 0)');
          ctx.fillStyle = coreGrad;
          ctx.fillRect(92, 112, 1096, 530);

          ctx.strokeStyle = `rgba(45, 212, 191, ${(0.14 + pulse * 0.1).toFixed(3)})`;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(640, 112);
          ctx.lineTo(640, 642);
          ctx.moveTo(92, 377);
          ctx.lineTo(1188, 377);
          ctx.stroke();
          ctx.restore();
        } else if (arena.levelId === 4) {
          ctx.save();
          const chaosGrad = ctx.createRadialGradient(640, 377, 30, 640, 377, 450);
          chaosGrad.addColorStop(0, `rgba(251, 113, 133, ${(0.16 + pulse * 0.08).toFixed(3)})`);
          chaosGrad.addColorStop(0.48, 'rgba(120, 36, 28, 0.12)');
          chaosGrad.addColorStop(1, 'rgba(6, 12, 18, 0)');
          ctx.fillStyle = chaosGrad;
          ctx.fillRect(76, 90, 1128, 566);

          // Overpressure discharge pulse if resonance window expired
          const rw = arena.resonanceWindow;
          if (rw && rw.dischargedTimer > 0) {
            ctx.fillStyle = `rgba(255, 107, 74, ${(rw.dischargedTimer * 0.14).toFixed(3)})`;
            ctx.fillRect(76, 90, 1128, 566);
          }
          ctx.restore();
        } else if (arena.levelId === 5) {
          ctx.save();
          // Sovereign Gold & Arc-Violet final-chamber harmonic aura
          const masterGrad = ctx.createRadialGradient(640, 376, 26, 640, 376, 520);
          masterGrad.addColorStop(0, `rgba(192, 132, 252, ${(0.2 + pulse * 0.08).toFixed(3)})`);
          masterGrad.addColorStop(0.45, 'rgba(122, 89, 35, 0.14)');
          masterGrad.addColorStop(1, 'rgba(6, 12, 18, 0)');
          ctx.fillStyle = masterGrad;
          ctx.fillRect(64, 84, 1152, 576);

          // Harmonic sovereign ring around equator core
          ctx.strokeStyle = `rgba(236, 193, 109, ${(0.18 + pulse * 0.1).toFixed(3)})`;
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(640, 376, 148, 0, Math.PI * 2);
          ctx.stroke();

          ctx.strokeStyle = `rgba(192, 132, 252, ${(0.14 + pulse * 0.08).toFixed(3)})`;
          ctx.beginPath();
          ctx.moveTo(76, 376);
          ctx.lineTo(1204, 376);
          ctx.moveTo(640, 102);
          ctx.lineTo(640, 650);
          ctx.stroke();

          const rw = arena.resonanceWindow;
          if (rw && rw.dischargedTimer > 0) {
            ctx.fillStyle = `rgba(255, 107, 74, ${(rw.dischargedTimer * 0.14).toFixed(3)})`;
            ctx.fillRect(64, 84, 1152, 576);
          }
          ctx.restore();
        }
      }

      _renderDecks(ctx, arena) {
        const t = this._theme;

        for (const deck of arena.decks) {
          ctx.save();

          // Concrete deck slab
          ctx.fillStyle = 'rgba(16, 29, 40, 0.88)';
          ctx.fillRect(deck.x, deck.y, deck.width, deck.height);

          // Subtle alignment reference grid inside the deck
          ctx.strokeStyle = 'rgba(58, 89, 117, 0.16)';
          ctx.lineWidth = 1;
          const step = 44;
          ctx.beginPath();
          for (let gx = deck.x + step; gx < deck.x + deck.width; gx += step) {
            ctx.moveTo(gx, deck.y);
            ctx.lineTo(gx, deck.y + deck.height);
          }
          for (let gy = deck.y + step; gy < deck.y + deck.height; gy += step) {
            ctx.moveTo(deck.x, gy);
            ctx.lineTo(deck.x + deck.width, gy);
          }
          ctx.stroke();

          // Outer structural steel deck frame
          ctx.strokeStyle = t.steelTrim;
          ctx.lineWidth = 2;
          ctx.strokeRect(deck.x, deck.y, deck.width, deck.height);

          // Chasm-facing riveted coping rails (any edge bordering a chasm)
          const deckRight = deck.x + deck.width;
          const deckBottom = deck.y + deck.height;
          const touchesChasmLeft = arena.chasms.some(
            (c) => Math.abs(c.x + c.width - deck.x) < 2 && c.y < deckBottom && c.y + c.height > deck.y
          );
          const touchesChasmRight = arena.chasms.some(
            (c) => Math.abs(c.x - deckRight) < 2 && c.y < deckBottom && c.y + c.height > deck.y
          );
          const touchesChasmTop = arena.chasms.some(
            (c) => Math.abs(c.y + c.height - deck.y) < 2 && c.x < deckRight && c.x + c.width > deck.x
          );
          const touchesChasmBottom = arena.chasms.some(
            (c) => Math.abs(c.y - deckBottom) < 2 && c.x < deckRight && c.x + c.width > deck.x
          );

          const vertEdges = [];
          if (touchesChasmLeft) vertEdges.push(deck.x);
          if (touchesChasmRight) vertEdges.push(deckRight - 6);

          for (const edgeX of vertEdges) {
            ctx.fillStyle = '#23384c';
            ctx.fillRect(edgeX, deck.y, 6, deck.height);
            ctx.fillStyle = 'rgba(236, 193, 109, 0.45)';
            for (let ry = deck.y + 18; ry < deckBottom - 10; ry += 32) {
              ctx.beginPath();
              ctx.arc(edgeX + 3, ry, 1.5, 0, Math.PI * 2);
              ctx.fill();
            }
          }

          const horizEdges = [];
          if (touchesChasmTop) horizEdges.push(deck.y);
          if (touchesChasmBottom) horizEdges.push(deckBottom - 6);

          for (const edgeY of horizEdges) {
            ctx.fillStyle = '#23384c';
            ctx.fillRect(deck.x, edgeY, deck.width, 6);
            ctx.fillStyle = 'rgba(236, 193, 109, 0.45)';
            for (let rx = deck.x + 18; rx < deckRight - 10; rx += 32) {
              ctx.beginPath();
              ctx.arc(rx, edgeY + 3, 1.5, 0, Math.PI * 2);
              ctx.fill();
            }
          }

          // Subtle deck label in corner
          ctx.fillStyle = 'rgba(136, 164, 184, 0.42)';
          ctx.font = '700 10px "Cascadia Mono", Consolas, monospace';
          const isCenter = deck.id === 'center' || deck.id === 'hub' || deck.id === 'c-top' || deck.id === 'c-bot';
          const isRight =
            deck.id === 'east' ||
            deck.id === 'right' ||
            deck.id === 'ne' ||
            deck.id === 'se' ||
            deck.id === 'e-top' ||
            deck.id === 'e-bot';
          const isBottom =
            deck.id === 'sw' ||
            deck.id === 'se' ||
            deck.id === 'w-bot' ||
            deck.id === 'e-bot' ||
            deck.id === 'c-bot';
          ctx.textAlign = isCenter ? 'center' : isRight ? 'right' : 'left';
          const labelX = isCenter
            ? deck.x + deck.width * 0.5
            : isRight
              ? deck.x + deck.width - 12
              : deck.x + 12;
          const labelY = isBottom ? deckBottom - 12 : deck.y + 18;
          ctx.fillText(deck.label, labelX, labelY);

          ctx.restore();
        }
      }

      _renderRailsAndObstacles(ctx, arena) {
        // Restricted slider rail tracks
        for (const blk of arena.blocks) {
          if (!blk.railAxis) continue;
          ctx.save();
          ctx.strokeStyle = 'rgba(45, 212, 191, 0.34)';
          ctx.lineWidth = 6;
          ctx.lineCap = 'round';
          ctx.beginPath();
          if (blk.railAxis === 'x') {
            const minX = blk.railMin ?? blk.homeX - 80;
            const maxX = blk.railMax ?? blk.homeX + 80;
            ctx.moveTo(minX, blk.homeY);
            ctx.lineTo(maxX, blk.homeY);
          } else {
            const minY = blk.railMin ?? blk.homeY - 80;
            const maxY = blk.railMax ?? blk.homeY + 80;
            ctx.moveTo(blk.homeX, minY);
            ctx.lineTo(blk.homeX, maxY);
          }
          ctx.stroke();

          ctx.strokeStyle = 'rgba(155, 238, 255, 0.55)';
          ctx.lineWidth = 1.5;
          ctx.stroke();
          ctx.restore();
        }

        // Solid Reactor Containment Baffles
        for (const obs of arena.obstacles || []) {
          const left = obs.x - obs.width * 0.5;
          const top = obs.y - obs.height * 0.5;
          ctx.save();
          ctx.fillStyle = '#182532';
          ctx.fillRect(left, top, obs.width, obs.height);
          ctx.strokeStyle = '#57738d';
          ctx.lineWidth = 2;
          ctx.strokeRect(left, top, obs.width, obs.height);

          // Diagonal hazard stripes inside baffle
          ctx.strokeStyle = 'rgba(236, 193, 109, 0.32)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          for (let y = top + 12; y < top + obs.height - 4; y += 16) {
            ctx.moveTo(left + 6, y);
            ctx.lineTo(left + obs.width - 6, y - 8);
          }
          ctx.stroke();
          ctx.restore();
        }
      }

      _renderChasmPier(ctx, arena) {
        for (const coil of arena.coils) {
          if (!coil.isPier) continue;
          const Draw = Dynamo.DrawPrimitives;

          ctx.save();
          ctx.beginPath();
          ctx.arc(coil.x, coil.y, coil.radius + 14, 0, Math.PI * 2);
          ctx.fillStyle = '#12202d';
          ctx.fill();
          Draw.drawRing(ctx, coil.x, coil.y, coil.radius + 14, '#2a4359', 2);
          Draw.drawRivetedRing(ctx, coil.x, coil.y, coil.radius + 8, 12, 1.8, 'rgba(136, 164, 184, 0.4)');
          ctx.restore();
        }
      }

      _renderTorqueHazard(ctx, arena, vfxSnapshot) {
        const hazard = arena.torqueHazard;
        if (!hazard || !hazard.zone) return;

        const z = hazard.zone;
        const isActive = hazard.phase === Dynamo.HAZARD_PHASE.ACTIVE;
        const time = arena.elapsed;
        const midY = z.y + z.height * 0.5;
        const warnPulse = vfxSnapshot && vfxSnapshot.torqueWarningPulse > 0 ? vfxSnapshot.torqueWarningPulse : 0;

        ctx.save();

        if (isActive) {
          const pulse = 0.72 + 0.28 * Math.sin(time * 24);
          ctx.fillStyle = `rgba(255, 92, 58, ${(0.2 * pulse).toFixed(3)})`;
          ctx.fillRect(z.x, z.y, z.width, z.height);

          ctx.strokeStyle = 'rgba(255, 118, 82, 0.85)';
          ctx.lineWidth = 2;
          ctx.strokeRect(z.x, z.y, z.width, z.height);

          // Sweeping backspin shockwave chevrons
          const dir = z.dirX >= 0 ? 1 : -1;
          const spacing = 110;
          const shift = ((time * 260 * dir) % spacing + spacing) % spacing;
          ctx.strokeStyle = 'rgba(255, 179, 92, 0.75)';
          ctx.lineWidth = 2.2;
          for (let cx = z.x + shift; cx < z.x + z.width - 20; cx += spacing) {
            ctx.beginPath();
            ctx.moveTo(cx - dir * 10, midY - 14);
            ctx.lineTo(cx + dir * 6, midY);
            ctx.lineTo(cx - dir * 10, midY + 14);
            ctx.stroke();
          }

          // Surge badge
          ctx.fillStyle = 'rgba(48, 14, 12, 0.92)';
          ctx.fillRect(z.x + z.width * 0.5 - 74, z.y + 6, 148, 20);
          ctx.strokeStyle = '#ff6b4a';
          ctx.lineWidth = 1.2;
          ctx.strokeRect(z.x + z.width * 0.5 - 74, z.y + 6, 148, 20);
          ctx.fillStyle = '#ffb39f';
          ctx.font = '700 10px "Cascadia Mono", Consolas, monospace';
          ctx.textAlign = 'center';
          ctx.fillText('BACKSPIN SURGE', z.x + z.width * 0.5, z.y + 19);
        } else {
          // Telegraphed Warning Band with corner telemetry beacons
          const blink = 0.55 + 0.45 * Math.sin(time * 10);
          const extraAlpha = warnPulse * 0.16;
          ctx.fillStyle = `rgba(245, 158, 11, ${(0.1 * blink + extraAlpha).toFixed(3)})`;
          ctx.fillRect(z.x, z.y, z.width, z.height);

          ctx.strokeStyle = `rgba(245, 158, 11, ${Math.min(1, 0.55 + 0.35 * blink + warnPulse * 0.3).toFixed(3)})`;
          ctx.lineWidth = 1.8 + warnPulse * 1.4;
          ctx.setLineDash([10, 8]);
          ctx.lineDashOffset = -time * 40;
          ctx.strokeRect(z.x, z.y, z.width, z.height);
          ctx.setLineDash([]);

          ctx.strokeStyle = `rgba(253, 230, 138, ${(0.5 + 0.45 * blink).toFixed(3)})`;
          ctx.lineWidth = 2;
          this._strokeCornerBrackets(ctx, z.x + 2, z.y + 2, z.width - 4, z.height - 4, 14);

          // Warning countdown progress strip along top of zone
          ctx.fillStyle = 'rgba(245, 158, 11, 0.25)';
          ctx.fillRect(z.x, z.y, z.width, 4);
          ctx.fillStyle = '#fbbf24';
          ctx.fillRect(z.x, z.y, z.width * hazard.progress, 4);

          // Warning badge
          ctx.fillStyle = 'rgba(38, 24, 6, 0.92)';
          ctx.fillRect(z.x + z.width * 0.5 - 108, z.y + 8, 216, 20);
          ctx.strokeStyle = '#f59e0b';
          ctx.lineWidth = 1.2;
          ctx.strokeRect(z.x + z.width * 0.5 - 108, z.y + 8, 216, 20);
          ctx.fillStyle = '#fde68a';
          ctx.font = '700 10px "Cascadia Mono", Consolas, monospace';
          ctx.textAlign = 'center';
          ctx.fillText(
            `TORQUE WARNING · ${hazard.remaining.toFixed(1)}s`,
            z.x + z.width * 0.5,
            z.y + 21
          );
        }

        ctx.restore();
      }

      _renderCoils(ctx, arena) {
        const Draw = Dynamo.DrawPrimitives;

        for (const coil of arena.coils) {
          const energy = coil.energyLevel;
          ctx.save();
          ctx.translate(coil.x, coil.y);

          // Stator induction aura when energized by stable laser bridges
          if (energy > 0.02) {
            const auraGrad = ctx.createRadialGradient(0, 0, coil.radius * 0.4, 0, 0, coil.radius + 26);
            auraGrad.addColorStop(0, `rgba(57, 213, 244, ${(0.24 * energy).toFixed(3)})`);
            auraGrad.addColorStop(1, 'rgba(57, 213, 244, 0)');
            ctx.fillStyle = auraGrad;
            ctx.beginPath();
            ctx.arc(0, 0, coil.radius + 26, 0, Math.PI * 2);
            ctx.fill();
          }

          // Outer cast-iron stator housing
          ctx.beginPath();
          ctx.arc(0, 0, coil.radius, 0, Math.PI * 2);
          ctx.fillStyle = '#101d28';
          ctx.fill();
          Draw.drawRing(ctx, 0, 0, coil.radius, energy > 0.15 ? '#39d5f4' : '#3a5975', 2.2);

          // 8 Copper electromagnetic coil windings around the rim
          const windingCount = 8;
          for (let i = 0; i < windingCount; i++) {
            const a = (i / windingCount) * Math.PI * 2;
            ctx.save();
            ctx.rotate(a);
            ctx.fillStyle = energy > 0.25 ? '#d98c38' : '#8a5926';
            ctx.strokeStyle = energy > 0.25 ? '#ecc16d' : '#573a19';
            ctx.lineWidth = 1;
            ctx.fillRect(coil.radius - 11, -4.5, 8, 9);
            ctx.strokeRect(coil.radius - 11, -4.5, 8, 9);
            ctx.restore();
          }

          // Rotating brass flywheel rotor
          ctx.save();
          ctx.rotate(coil.angle);
          const rimR = coil.radius - 14;
          Draw.drawRing(ctx, 0, 0, rimR, '#c4933f', 3);

          ctx.strokeStyle = '#ecc16d';
          ctx.lineWidth = 2.2;
          for (let s = 0; s < 6; s++) {
            const sa = (s / 6) * Math.PI * 2;
            ctx.beginPath();
            ctx.moveTo(Math.cos(sa) * 7, Math.sin(sa) * 7);
            ctx.lineTo(Math.cos(sa) * rimR, Math.sin(sa) * rimR);
            ctx.stroke();
          }
          ctx.restore();

          // Center dynamo core cap
          ctx.beginPath();
          ctx.arc(0, 0, 8, 0, Math.PI * 2);
          ctx.fillStyle = energy > 0.2 ? '#39d5f4' : '#1b2e3f';
          ctx.fill();
          Draw.drawRing(ctx, 0, 0, 8, '#ecc16d', 1.5);

          ctx.restore();
        }
      }

      _renderAlignmentFeedback(ctx, arena) {
        const time = arena.elapsed;

        // 1. Stable Laser Bridges (Opposite Polarity)
        for (const bridge of arena.bridges) {
          const pulse = 0.78 + 0.22 * Math.sin(time * 7);
          const flash = bridge.completionFlash || 0;
          const act = bridge.activationProgress ?? 1;
          const beamEndX = bridge.x1 + (bridge.x2 - bridge.x1) * act;
          const beamEndY = bridge.y1 + (bridge.y2 - bridge.y1) * act;

          ctx.save();
          ctx.lineCap = 'round';

          // Outer plasma glow (intensifies during activation animation & completion flash)
          ctx.strokeStyle = `rgba(57, 213, 244, ${Math.min(0.68, 0.3 * pulse + flash * 0.36).toFixed(3)})`;
          ctx.lineWidth = 12 + flash * 11;
          ctx.beginPath();
          ctx.moveTo(bridge.x1, bridge.y1);
          ctx.lineTo(beamEndX, beamEndY);
          ctx.stroke();

          // Mid beam
          ctx.strokeStyle = 'rgba(57, 213, 244, 0.94)';
          ctx.lineWidth = 4 + flash * 1.8;
          ctx.beginPath();
          ctx.moveTo(bridge.x1, bridge.y1);
          ctx.lineTo(beamEndX, beamEndY);
          ctx.stroke();

          // Bright white-cyan core
          ctx.strokeStyle = '#ecfcff';
          ctx.lineWidth = 1.9;
          ctx.beginPath();
          ctx.moveTo(bridge.x1, bridge.y1);
          ctx.lineTo(beamEndX, beamEndY);
          ctx.stroke();

          // Leading ignition flare while bridge beam animates across chasm
          if (act < 0.99) {
            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            ctx.arc(beamEndX, beamEndY, 6, 0, Math.PI * 2);
            ctx.fill();
          }

          // Traveling directional energy pulses (+ toward -)
          const sx = bridge.from.x < bridge.to.x ? bridge.x1 : bridge.x2;
          const sy = bridge.from.x < bridge.to.x ? bridge.y1 : bridge.y2;
          const ex = bridge.from.x < bridge.to.x ? bridge.x2 : bridge.x1;
          const ey = bridge.from.x < bridge.to.x ? bridge.y2 : bridge.y1;

          if (act >= 0.99) {
            for (let k = 0; k < 3; k++) {
              const t = (time * 0.85 + k / 3) % 1;
              const px = sx + (ex - sx) * t;
              const py = sy + (ey - sy) * t;
              ctx.fillStyle = '#ffffff';
              ctx.beginPath();
              ctx.arc(px, py, 3, 0, Math.PI * 2);
              ctx.fill();
            }
          }

          // Terminal polarity connection glow & completion ring burst
          for (const [fx, fy] of [[bridge.x1, bridge.y1], [bridge.x2, bridge.y2]]) {
            const isPosEnd =
              Math.hypot(fx - bridge.from.x, fy - bridge.from.y) <=
              Math.hypot(fx - bridge.to.x, fy - bridge.to.y);
            const halo = ctx.createRadialGradient(fx, fy, 2, fx, fy, 16 + flash * 10);
            halo.addColorStop(
              0,
              isPosEnd ? 'rgba(155, 238, 255, 0.88)' : 'rgba(255, 225, 158, 0.88)'
            );
            halo.addColorStop(
              0.55,
              isPosEnd ? 'rgba(57, 213, 244, 0.28)' : 'rgba(236, 193, 109, 0.28)'
            );
            halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
            ctx.fillStyle = halo;
            ctx.beginPath();
            ctx.arc(fx, fy, 16 + flash * 10, 0, Math.PI * 2);
            ctx.fill();

            ctx.fillStyle = 'rgba(155, 238, 255, 0.94)';
            ctx.beginPath();
            ctx.arc(fx, fy, 4.5, 0, Math.PI * 2);
            ctx.fill();

            if (flash > 0.02) {
              const burstR = 6 + (1 - flash) * 20;
              ctx.strokeStyle = `rgba(155, 238, 255, ${(flash * 0.85).toFixed(3)})`;
              ctx.lineWidth = 2;
              ctx.beginPath();
              ctx.arc(fx, fy, burstR, 0, Math.PI * 2);
              ctx.stroke();
            }
          }

          ctx.restore();
        }

        // 2. Same-Polarity Rejection Visuals (Unstable, never bridges)
        for (const rep of arena.repulsions) {
          const midX = (rep.x1 + rep.x2) * 0.5;
          const midY = (rep.y1 + rep.y2) * 0.5;
          const gap = 22;
          const flicker = 0.55 + 0.45 * Math.abs(Math.sin(time * 11));

          ctx.save();
          ctx.strokeStyle = `rgba(255, 107, 74, ${flicker.toFixed(3)})`;
          ctx.lineWidth = 2;
          ctx.setLineDash([7, 7]);
          ctx.lineDashOffset = -time * 42;

          // Left/right or top/bottom halves stopping before repulsion gap
          const dirX = rep.x2 >= rep.x1 ? 1 : -1;
          const dirY = rep.y2 >= rep.y1 ? 1 : -1;
          const isHoriz = Math.abs(rep.x2 - rep.x1) >= Math.abs(rep.y2 - rep.y1);

          ctx.beginPath();
          if (isHoriz) {
            ctx.moveTo(rep.x1, rep.y1);
            ctx.lineTo(midX - dirX * gap, midY);
            ctx.moveTo(rep.x2, rep.y2);
            ctx.lineTo(midX + dirX * gap, midY);
          } else {
            ctx.moveTo(rep.x1, rep.y1);
            ctx.lineTo(midX, midY - dirY * gap);
            ctx.moveTo(rep.x2, rep.y2);
            ctx.lineTo(midX, midY + dirY * gap);
          }
          ctx.stroke();

          // Central X repulsion badge
          ctx.setLineDash([]);
          ctx.beginPath();
          ctx.arc(midX, midY, 13, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(36, 14, 14, 0.92)';
          ctx.fill();
          ctx.strokeStyle = '#ff6b4a';
          ctx.lineWidth = 1.6;
          ctx.stroke();

          ctx.beginPath();
          ctx.moveTo(midX - 4.5, midY - 4.5);
          ctx.lineTo(midX + 4.5, midY + 4.5);
          ctx.moveTo(midX + 4.5, midY - 4.5);
          ctx.lineTo(midX - 4.5, midY + 4.5);
          ctx.stroke();

          ctx.fillStyle = '#ff9d87';
          ctx.font = '700 9px "Cascadia Mono", Consolas, monospace';
          ctx.textAlign = 'center';
          ctx.fillText('SAME POLARITY', midX, midY + 25);
          ctx.restore();
        }

        // 3. Near-Miss Alignment Offset Guides (Opposite Polarity, not straight)
        for (const mis of arena.misalignments || []) {
          const midX = (mis.x1 + mis.x2) * 0.5;
          const midY = (mis.y1 + mis.y2) * 0.5;

          ctx.save();
          ctx.strokeStyle = 'rgba(245, 158, 11, 0.45)';
          ctx.lineWidth = 1.5;
          ctx.setLineDash([4, 6]);
          ctx.beginPath();
          ctx.moveTo(mis.x1, mis.y1);
          ctx.lineTo(mis.x2, mis.y2);
          ctx.stroke();

          ctx.setLineDash([]);
          ctx.fillStyle = 'rgba(28, 20, 8, 0.88)';
          ctx.strokeStyle = '#f59e0b';
          ctx.lineWidth = 1.2;
          ctx.fillRect(midX - 44, midY - 10, 88, 20);
          ctx.strokeRect(midX - 44, midY - 10, 88, 20);

          ctx.fillStyle = '#fbbf24';
          ctx.font = '700 9px "Cascadia Mono", Consolas, monospace';
          ctx.textAlign = 'center';
          ctx.fillText('ALIGN OFFSET', midX, midY + 3);
          ctx.restore();
        }

        // 4. Occluded Sightlines (Blocked by Flywheel-Coil or another Block)
        for (const occ of arena.occlusions) {
          ctx.save();
          ctx.strokeStyle = 'rgba(236, 193, 109, 0.42)';
          ctx.lineWidth = 1.5;
          ctx.setLineDash([4, 6]);
          ctx.beginPath();
          ctx.moveTo(occ.x1, occ.y1);
          ctx.lineTo(occ.hitX, occ.hitY);
          ctx.stroke();

          ctx.setLineDash([]);
          ctx.fillStyle = '#f59e0b';
          ctx.beginPath();
          ctx.arc(occ.hitX, occ.hitY, 4, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = 'rgba(245, 158, 11, 0.7)';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(occ.hitX, occ.hitY, 8, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }

        // 5. Out-of-Sequence Blocked Bridges (Level 3 sequence enforcement)
        for (const seq of arena.sequenceBlocked || []) {
          const midX = (seq.x1 + seq.x2) * 0.5;
          const midY = (seq.y1 + seq.y2) * 0.5;
          const flicker = 0.5 + 0.35 * Math.sin(time * 8);

          ctx.save();
          ctx.strokeStyle = `rgba(192, 132, 252, ${flicker.toFixed(3)})`;
          ctx.lineWidth = 2;
          ctx.setLineDash([6, 6]);
          ctx.beginPath();
          ctx.moveTo(seq.x1, seq.y1);
          ctx.lineTo(seq.x2, seq.y2);
          ctx.stroke();

          ctx.setLineDash([]);
          ctx.fillStyle = 'rgba(30, 16, 48, 0.92)';
          ctx.strokeStyle = '#c084fc';
          ctx.lineWidth = 1.3;
          ctx.fillRect(midX - 66, midY - 11, 132, 22);
          ctx.strokeRect(midX - 66, midY - 11, 132, 22);

          ctx.fillStyle = '#e9d5ff';
          ctx.font = '700 9px "Cascadia Mono", Consolas, monospace';
          ctx.textAlign = 'center';
          ctx.fillText(`SEQ LOCK: DO STAGE ${seq.requiredStage}`, midX, midY + 3);
          ctx.restore();
        }
      }

      _renderSequenceTarget(ctx, arena) {
        if (!Array.isArray(arena.sequenceStages)) return;
        if (arena.bridges.length >= arena.targetBridges) return;

        const nextSeq = arena.sequenceStages.find((s) => s.stage === arena.activeSequenceStage);
        if (!nextSeq) return;

        const pulse = 0.6 + 0.4 * Math.sin(arena.elapsed * 5);
        const label = `NEXT · SEQ ${nextSeq.stage} (${nextSeq.label})`;
        const boxW = Math.max(116, Math.round(label.length * 6.3 + 18));
        const isMaster = arena.levelId === 5;
        ctx.save();
        ctx.fillStyle = isMaster
          ? `rgba(42, 22, 66, ${(0.88 * pulse).toFixed(3)})`
          : `rgba(13, 52, 48, ${(0.85 * pulse).toFixed(3)})`;
        ctx.strokeStyle = isMaster
          ? `rgba(236, 193, 109, ${(0.65 + 0.35 * pulse).toFixed(3)})`
          : `rgba(45, 212, 191, ${(0.65 + 0.35 * pulse).toFixed(3)})`;
        ctx.lineWidth = 1.5;
        ctx.fillRect(nextSeq.hintX - boxW * 0.5, nextSeq.hintY - 12, boxW, 24);
        ctx.strokeRect(nextSeq.hintX - boxW * 0.5, nextSeq.hintY - 12, boxW, 24);

        ctx.fillStyle = isMaster ? '#f3e8ff' : '#99f6e4';
        ctx.font = '700 9.5px "Cascadia Mono", Consolas, monospace';
        ctx.textAlign = 'center';
        ctx.fillText(label, nextSeq.hintX, nextSeq.hintY + 3);
        ctx.restore();
      }

      _renderOpticalTether(ctx, arena) {
        const theo = arena.theodolite;
        if (!theo.selectedBlockId) return;
        const blk = arena.blocks.find((b) => b.id === theo.selectedBlockId);
        if (!blk) return;

        const lensX = theo.x + Math.cos(theo.aimAngle) * (theo.radius + 4);
        const lensY = theo.y + Math.sin(theo.aimAngle) * (theo.radius + 4);
        const color = blk.polarity > 0 ? 'rgba(57, 213, 244, 0.72)' : 'rgba(236, 193, 109, 0.72)';

        ctx.save();
        // Subtle optical sightline(s) across the chamber from the held block
        const minX = arena.chamberBounds.x + 12;
        const maxX = arena.chamberBounds.x + arena.chamberBounds.width - 12;
        const minY = arena.chamberBounds.y + 12;
        const maxY = arena.chamberBounds.y + arena.chamberBounds.height - 12;
        ctx.strokeStyle = blk.polarity > 0 ? 'rgba(57, 213, 244, 0.16)' : 'rgba(236, 193, 109, 0.16)';
        ctx.lineWidth = 1;
        ctx.setLineDash([4, 8]);
        ctx.beginPath();
        if (blk.railAxis !== 'x') {
          ctx.moveTo(minX, blk.y);
          ctx.lineTo(maxX, blk.y);
        }
        if (blk.railAxis !== 'y') {
          ctx.moveTo(blk.x, minY);
          ctx.lineTo(blk.x, maxY);
        }
        ctx.stroke();

        ctx.strokeStyle = color;
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 5]);
        ctx.lineDashOffset = -arena.elapsed * 32;
        ctx.beginPath();
        ctx.moveTo(lensX, lensY);
        ctx.lineTo(blk.x, blk.y);
        ctx.stroke();
        ctx.restore();
      }

      _renderBlocks(ctx, arena) {
        const theo = arena.theodolite;

        for (const blk of arena.blocks) {
          const isPos = blk.polarity === Dynamo.POLARITY.POSITIVE;
          const isSelected = blk.id === theo.selectedBlockId;
          const isHovered = blk.id === theo.hoveredBlockId;

          const halfW = blk.width * 0.5;
          const halfH = blk.height * 0.5;
          const left = blk.x - halfW;
          const top = blk.y - halfH;

          const primary = isPos ? '#39d5f4' : '#ecc16d';
          const glyphColor = isPos ? '#9beeff' : '#ffe19e';
          const bodyFill = isPos ? '#0f2838' : '#291f10';

          ctx.save();

          // Active bridge or selection halo + polarity connection glow
          if (blk.bridged) {
            const glowAlpha = 0.24 + 0.08 * Math.sin(arena.elapsed * 5);
            const glowGrad = ctx.createRadialGradient(
              blk.x,
              blk.y,
              blk.width * 0.25,
              blk.x,
              blk.y,
              blk.width * 1.05
            );
            glowGrad.addColorStop(
              0,
              isPos ? `rgba(57, 213, 244, ${glowAlpha.toFixed(3)})` : `rgba(236, 193, 109, ${glowAlpha.toFixed(3)})`
            );
            glowGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
            ctx.fillStyle = glowGrad;
            ctx.beginPath();
            ctx.arc(blk.x, blk.y, blk.width * 1.05, 0, Math.PI * 2);
            ctx.fill();
          }

          if (blk.bridged || isSelected) {
            ctx.shadowColor = primary;
            ctx.shadowBlur = isSelected ? 16 : 12;
          }

          // Main block body
          ctx.fillStyle = bodyFill;
          ctx.fillRect(left, top, blk.width, blk.height);

          ctx.shadowBlur = 0;

          // Polarity border (highlights orange-red if repelling/disrupted, violet if out of sequence)
          const disrupted = blk.disruptTimer > 0;
          ctx.strokeStyle =
            blk.repelling || disrupted
              ? '#ff6b4a'
              : blk.outOfSequence
                ? '#c084fc'
                : primary;
          ctx.lineWidth = isSelected || disrupted ? 2.5 : 1.8;
          ctx.strokeRect(left, top, blk.width, blk.height);

          // Anchored terminal rivets vs movable polarity corner indicators
          ctx.fillStyle = primary;
          if (blk.anchored) {
            ctx.fillStyle = '#ecc16d';
            for (const [rx, ry] of [
              [left + 5, top + 5],
              [left + blk.width - 5, top + 5],
              [left + 5, top + blk.height - 5],
              [left + blk.width - 5, top + blk.height - 5],
            ]) {
              ctx.beginPath();
              ctx.arc(rx, ry, 2.3, 0, Math.PI * 2);
              ctx.fill();
            }
          } else if (isPos) {
            ctx.fillRect(left - 2, top - 2, 7, 7);
            ctx.fillRect(left + blk.width - 5, top - 2, 7, 7);
            ctx.fillRect(left - 2, top + blk.height - 5, 7, 7);
            ctx.fillRect(left + blk.width - 5, top + blk.height - 5, 7, 7);
          } else {
            ctx.strokeStyle = primary;
            ctx.lineWidth = 1.5;
            ctx.strokeRect(left + 4, top + 4, blk.width - 8, blk.height - 8);
          }

          // Center polarity badge & crisp + / - glyph
          ctx.beginPath();
          ctx.arc(blk.x, blk.y - 2, 13, 0, Math.PI * 2);
          ctx.fillStyle = isPos ? 'rgba(57, 213, 244, 0.16)' : 'rgba(236, 193, 109, 0.16)';
          ctx.fill();

          ctx.strokeStyle = glyphColor;
          ctx.lineWidth = 2.6;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(blk.x - 6, blk.y - 2);
          ctx.lineTo(blk.x + 6, blk.y - 2);
          if (isPos) {
            ctx.moveTo(blk.x, blk.y - 8);
            ctx.lineTo(blk.x, blk.y + 4);
          }
          ctx.stroke();

          // Micro polarity text indicator for instant readability
          ctx.fillStyle = glyphColor;
          ctx.font = '700 8.5px "Cascadia Mono", Consolas, monospace';
          ctx.textAlign = 'center';
          ctx.fillText(isPos ? 'POS' : 'NEG', blk.x, top + blk.height - 6);

          // Hover or selection reticle corners
          if (isHovered || isSelected) {
            const pad = isSelected ? 6 : 4;
            const len = 8;
            ctx.strokeStyle = isSelected ? '#ffffff' : 'rgba(230, 241, 247, 0.72)';
            ctx.lineWidth = 1.6;
            this._strokeCornerBrackets(
              ctx,
              left - pad,
              top - pad,
              blk.width + pad * 2,
              blk.height + pad * 2,
              len
            );
          }

          ctx.restore();
        }
      }

      _renderTheodolite(ctx, arena) {
        const theo = arena.theodolite;
        const Draw = Dynamo.DrawPrimitives;

        ctx.save();
        ctx.translate(theo.x, theo.y);

        // Subtle surveyor chassis shadow
        ctx.beginPath();
        ctx.arc(0, 0, theo.radius + 5, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(4, 9, 14, 0.65)';
        ctx.fill();

        // Base ring & brass bezel (flashes coral-orange when disrupted)
        ctx.beginPath();
        ctx.arc(0, 0, theo.radius, 0, Math.PI * 2);
        ctx.fillStyle = '#152534';
        ctx.fill();
        Draw.drawRing(ctx, 0, 0, theo.radius, theo.disruptTimer > 0 ? '#ff6b4a' : '#ecc16d', 2.2);
        Draw.drawRing(ctx, 0, 0, theo.radius - 5, 'rgba(57, 213, 244, 0.38)', 1);

        // Rotating optical theodolite barrel & sightline
        ctx.rotate(theo.aimAngle);

        // Short optical sightline when idle
        if (!theo.selectedBlockId) {
          ctx.strokeStyle = 'rgba(57, 213, 244, 0.25)';
          ctx.lineWidth = 1.25;
          ctx.setLineDash([4, 5]);
          ctx.beginPath();
          ctx.moveTo(theo.radius + 6, 0);
          ctx.lineTo(theo.radius + 58, 0);
          ctx.stroke();
          ctx.setLineDash([]);
        }

        // Brass telescope housing
        ctx.fillStyle = '#c4933f';
        ctx.strokeStyle = '#ffe19e';
        ctx.lineWidth = 1.2;
        ctx.fillRect(-4, -5.5, theo.radius + 7, 11);
        ctx.strokeRect(-4, -5.5, theo.radius + 7, 11);

        // Objective optical lens at barrel tip
        ctx.beginPath();
        ctx.arc(theo.radius + 3, 0, 4.2, 0, Math.PI * 2);
        ctx.fillStyle = '#9beeff';
        ctx.fill();

        // Central azimuth pivot cap
        ctx.beginPath();
        ctx.arc(0, 0, 7, 0, Math.PI * 2);
        ctx.fillStyle = '#0d1924';
        ctx.fill();
        Draw.drawRing(ctx, 0, 0, 7, '#ecc16d', 1.6);

        ctx.restore();
      }

      _renderRotatingHazards(ctx, arena) {
        for (const rotor of arena.rotatingHazards || []) {
          ctx.save();
          ctx.translate(rotor.x, rotor.y);

          // Predictable outer sweep-zone perimeter warning ring
          ctx.strokeStyle = 'rgba(251, 113, 133, 0.28)';
          ctx.lineWidth = 1.4;
          ctx.setLineDash([7, 7]);
          ctx.beginPath();
          ctx.arc(0, 0, rotor.bladeLength + rotor.bladeThickness, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);

          // Rotating blades
          for (let b = 0; b < rotor.bladeCount; b++) {
            const bladeAngle = rotor.angle + (b / rotor.bladeCount) * Math.PI * 2;
            ctx.save();
            ctx.rotate(bladeAngle);

            const len = rotor.bladeLength - rotor.hubRadius;
            const halfT = rotor.bladeThickness * 0.65;

            // Motion wake arc behind blade tip
            const dir = rotor.angularSpeed >= 0 ? -1 : 1;
            ctx.strokeStyle = 'rgba(251, 113, 133, 0.22)';
            ctx.lineWidth = 4;
            ctx.beginPath();
            ctx.arc(0, 0, rotor.bladeLength - 4, 0, dir * 0.42, dir < 0);
            ctx.stroke();

            // Blade body
            ctx.fillStyle = '#241a22';
            ctx.strokeStyle = '#fb7185';
            ctx.lineWidth = 1.6;
            ctx.fillRect(rotor.hubRadius, -halfT, len, halfT * 2);
            ctx.strokeRect(rotor.hubRadius, -halfT, len, halfT * 2);

            // Glowing hazard tip
            ctx.fillStyle = '#f59e0b';
            ctx.fillRect(rotor.bladeLength - 12, -halfT + 1.5, 10, halfT * 2 - 3);
            ctx.restore();
          }

          ctx.restore();
        }
      }

      _renderParticles(ctx, vfxSnapshot) {
        if (!vfxSnapshot || !Array.isArray(vfxSnapshot.particles) || vfxSnapshot.particles.length === 0) {
          return;
        }
        ctx.save();
        for (const p of vfxSnapshot.particles) {
          const alpha = Math.max(0, Math.min(1, p.life / Math.max(0.01, p.maxLife)));
          ctx.globalAlpha = alpha;
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.radius * (0.45 + 0.55 * alpha), 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      _renderScreenImpactFeedback(ctx, vfxSnapshot) {
        if (!vfxSnapshot || vfxSnapshot.impactFlashAlpha <= 0.005) return;
        const alpha = vfxSnapshot.impactFlashAlpha;
        ctx.save();
        ctx.strokeStyle = `rgba(${vfxSnapshot.impactFlashColor}, ${(alpha * 1.8).toFixed(3)})`;
        ctx.lineWidth = 10;
        ctx.strokeRect(5, 5, 1270, 710);
        ctx.fillStyle = `rgba(${vfxSnapshot.impactFlashColor}, ${(alpha * 0.45).toFixed(3)})`;
        ctx.fillRect(0, 0, 1280, 720);
        ctx.restore();
      }

      _strokeCornerBrackets(ctx, x, y, w, h, len) {
        ctx.beginPath();
        // Top-left
        ctx.moveTo(x, y + len);
        ctx.lineTo(x, y);
        ctx.lineTo(x + len, y);
        // Top-right
        ctx.moveTo(x + w - len, y);
        ctx.lineTo(x + w, y);
        ctx.lineTo(x + w, y + len);
        // Bottom-left
        ctx.moveTo(x, y + h - len);
        ctx.lineTo(x, y + h);
        ctx.lineTo(x + len, y + h);
        // Bottom-right
        ctx.moveTo(x + w - len, y + h);
        ctx.lineTo(x + w, y + h);
        ctx.lineTo(x + w, y + h - len);
        ctx.stroke();
      }
    }

  Dynamo.ArenaRenderer = ArenaRenderer;
  }) (window);


# Changelog — G1720 : Dynamo Theodolite

All notable milestones and changes implemented during the development of **G1720 : Dynamo Theodolite** (`2026-12-03` – `2026-12-04`) are documented below.

---

## Development Milestones (2026-12-03 – 2026-12-04)

### Project Initialization & Core Engine Foundation
- Created the application shell in `index.html`, industrial brass-and-steel arcade styling in `styles/main.css`, and application bootstrap in `src/main.js` and `src/game.js`.
- Built foundational engine systems under `src/core/`:
  - Centralized constants, `1280x720` logical viewport sizing, state registry, and visual theme palette (`src/core/config.js`).
  - Publish/subscribe `EventBus` (`src/core/eventBus.js`), lifecycle `StateManager` (`src/core/stateManager.js`), clamped `requestAnimationFrame` `GameLoop` (`src/core/gameLoop.js`), unified mouse/keyboard `InputManager` (`src/core/input.js`), and deterministic 2D `Collision` utilities (`src/core/collision.js`).
- Added procedural rendering primitives and hydroelectric turbine-pit backdrop (`src/render/viewport.js`, `src/render/primitives.js`, `src/render/turbinePitBackdrop.js`).

### Home Screen & How To Play Interface
- Implemented the Title screen (`#screen-title`) featuring the game title, Sector G1720 turbine pit subtitle, `START GAME`, and `HOW TO PLAY` navigation.
- Built the inline **How To Play** panel (`#home-howto-card`) with objective summary, three animated inline SVG illustrations (`THEODOLITE & BLOCKS`, `LASER BRIDGES`, `BACKSPIN TORQUE SPIKES`), keyboard/mouse control keycap reference (`Mouse`, `Drag`, `WASD`, `Arrows`, `Click`, `Space`, `Esc`/`P`), and working `BACK`, `Escape`, and `START GAME` actions.

### Five-Level Selection & Progression System
- Created the 5-level catalog and `ProgressionManager` in `src/core/levels.js`:
  - **01 Calibration** (`EASY`)
  - **02 Torque Rush** (`MEDIUM`)
  - **03 Split Reactor** (`MEDIUM TO HARD`)
  - **04 Turbine Chaos** (`HARD`)
  - **05 Theodolite Master** (`EXTREME`)
- Rendered five distinct level cards with custom SVG emblems, level number, name, difficulty badge, description, lock overlays for locked levels, and `HOME` navigation (`src/ui/uiController.js`).
- Enforced sequential unlocking (`Level 1` unlocked initially; subsequent levels unlock only after completing the prior level), `localStorage` persistence (`dynamo_theodolite_completed_levels_v1`), and protection against tampered/out-of-order storage entries and duplicate completion marks.

### Core Theodolite & Polarity-Block Mechanics
- Implemented player-controlled optical theodolite movement, cursor/movement aiming, and hover/tether indicators in `src/game/mechanicsSystem.js` and `src/game/arenaRenderer.js`.
- Added positive (`+`, cyan) and negative (`-`, brass) polarity blocks with corner/inner frame polarity indicators, mouse click-and-drag, keyboard `Space`/`Tab` selection + `WASD`/Arrow movement, rail constraints, and solid collision resolution against decks, coils, containment baffles, and other blocks.

### Laser Bridge Construction System
- Implemented `LaserBridgeSystem` (`src/game/laserBridgeSystem.js`) to validate straight horizontal and vertical chasm crossings in real time based on actual block positions:
  - Opposite-polarity (`+` ↔ `-`) unobstructed alignments lock glowing directional laser bridges.
  - Same-polarity pairs (`+/+`, `-/-`) trigger repulsion indicators (`SAME POLARITY`) and never create bridges.
  - Misaligned pairs and coil/baffle/blade obstructions render `ALIGN OFFSET` and occlusion markers until corrected.

### Levels 1–5 Implementation Highlights
- **Level 1 — Calibration (`createLevel1Arena`):** Calm dual-deck hydroelectric pit with central pier occlusion, `2` required bridges, `120s` limit, and context-sensitive guided instruction banner (`#level-guide`).
- **Level 2 — Torque Rush (`createLevel2Arena`):** Dual-chasm three-deck layout requiring `3` bridges (`110s` limit) and introducing `TorqueHazardSystem` (`src/game/torqueHazardSystem.js`) with telegraphed amber warning bands followed by backspin torque surges.
- **Level 3 — Split Reactor (`createLevel3Arena`):** Four-quadrant reactor chamber with intersecting chasms, containment baffles, rail-restricted/anchored blocks, backspin interruptions, and strict **4-stage sequential bridge construction** (`135s` limit).
- **Level 4 — Turbine Chaos (`createLevel4Arena`):** Five-deck high-speed chamber (`4` bridges, `120s` limit) introducing `RotatingTurbineSystem` (`3` rotating blade hazards in `src/game/rotatingTurbineSystem.js`), unpredictable torque spikes across 4 shear zones, and a `20s` resonance window with overpressure discharge.
- **Level 5 — Theodolite Master (`createLevel5Arena`):** Six-deck final chamber (`6` bridges, `150s` limit) combining containment baffles, `3` rotating hazards, `4` unpredictable torque zones, a `24s` resonance window, and an interlocking **6-stage sequence** where earlier bridges clear restricted rail intersections for the final core link.

### Win / Lose, Restart & Grand Victory Systems
- Added chamber `integrity` (`100`, `0.85s` invulnerability cooldown across rotor, torque surge, and overpressure impacts) and per-level `timeLimitSeconds` timeout checks.
- Implemented `LEVEL_COMPLETE`, `GAME_OVER`, and Level 5 `GRAND_VICTORY` states (`src/game.js`, `index.html`):
  - Completion and failure immediately freeze gameplay timers, hazards, movement, and VFX updates while awaiting explicit button clicks (`NEXT LEVEL` shown only when another playable level is unlocked, `REPLAY LEVEL`, `RETRY LEVEL`, `LEVEL SELECT`, `RETURN HOME`), preventing auto-advancement or duplicate triggers.
  - `RETRY LEVEL` / `REPLAY LEVEL` resets blocks, bridges, hazards, integrity, and timers while preserving previously completed progression in `localStorage`.

### Audio & Visual Effects
- Implemented `AudioSystem` (`src/audio/audioSystem.js`) via procedural Web Audio API synthesis with separate home and gameplay background music loops, anti-overlap SFX cooldowns/voice capping (`select`, `release`, `move`, `polarity_connect`, `bridge_activate`, `repulsion`, `torque_warning`, `torque_surge`, `hazard_hit`, `level_complete`, `game_over`, `grand_victory`), and a single global `#btn-audio-toggle` (`M` keybind, persisted via `localStorage`).
- Implemented `VfxSystem` (`src/game/vfxSystem.js`) with capped pooled particles for bridge ignition and torque warning sparks, smooth beam ignition sweeps (`activationProgress`), cyan/brass polarity connection glows, and damped micro-shake + vignette impact feedback that freeze cleanly on pause or outcome screens.

### HUD Polish & Responsive Design
- Refined `#hud-bar` (`index.html`, `styles/main.css`, `src/game.js`) to display `LEVEL` (`LVL XX · NAME`), live countdown `TIME LEFT` with warning/critical tones, objective `PROGRESS` bar, active block `POLARITY` (`+ POS`, `- NEG`, `NONE`), non-redundant `BRIDGE` status, live torque countdown (`WARN x.xs`), and per-level conditional readouts (`SEQ`, `WINDOW`, `TORQUE`, `INTEGRITY`) outside playable chamber bounds (`y >= 84` to `y <= 660`).
- Enhanced responsive `16:9` DPR-aware scaling (`Viewport`), aspect-clamped panel typography (`min(Xvw, Yvh)`), `Tab` gameplay isolation, `visibilitychange` input clearing, edge clearing on state transitions, and state guards preventing rapid double-click multi-actions.

### Testing, Bug Fixes & Final Documentation
- **Bugs Fixed During Verification:**
  - Adjusted Level 2 torque band `dirY` (`-0.35` / `0.35`) and center-deck block Y positions (`292` / `452`) in `src/game/entities.js` so idle torque surges cannot push blocks into an automatic completion.
  - Populated `arena.rotatingHazards` directly inside `MechanicsSystem` construction and `reset()` (`src/game/mechanicsSystem.js`) so rotating hazards exist on frame 0 before the first `update(dt)`.
  - Added `.screen-gameover` to the blurred translucent modal backdrop rule in `styles/main.css`.
- **Verified Checks:**
  - Verified syntax cleanly via `node --check` across all 21 JavaScript files under `src/` and audited `index.html` for unique element IDs.
  - Passed automated headless Node VM end-to-end and regression suites covering progression persistence across simulated refreshes, individual playthroughs of Levels 1–5, hazards, win/lose/retry/grand-victory flows, procedural audio/VFX triggers, HUD level adaptation, and responsive `16:9` coordinate scaling. *(Note: Live interactive Chrome DevTools visual inspection was not attached due to missing `DevToolsActivePort` in the local Chrome profile.)*
- **Documentation Added:** Created `README.md`, `CREDITS.md`, and `CHANGELOG.md`.


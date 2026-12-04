# G1720 : Dynamo Theodolite

A 2D hydroelectric turbine-pit arcade puzzle game set in **Sector G1720**. Pilot an optical theodolite across flooded turbine chambers, reposition positive and negative polarity blocks, and lock straight opposite-polarity laser bridges across deep chasms before backspin torque spikes, rotating turbine blades, or resonance overpressure overload the shaft.

---

## Genre & Core Gameplay Mechanic

- **Genre:** 2D Arcade Spatial Puzzle / Hydroelectric Precision Action
- **Core Mechanic:** Opposite-Polarity Laser Bridging
  - Move the surveyor **theodolite** and tether/reposition **positive (`+`, cyan)** and **negative (`-`, brass)** polarity blocks across concrete turbine decks.
  - Only **straight horizontal or vertical**, unobstructed alignments between **opposite-polarity (`+` ↔ `-`)** blocks spanning a chasm generate stable glowing laser bridges.
  - **Same-polarity pairs (`+/+` or `-/-`)** trigger electrical repulsion and cannot form bridges.
  - Near-miss alignments display offset guides, and beams intersecting flywheel-coils, central piers, containment baffles, or rotating turbine blades are occluded until cleared or routed around.
  - Bridged blocks anchor against backspin torque disruption while energizing nearby flywheel-coil rotors.

---

## Levels Overview

Each of the five turbine pit chambers introduces escalating layouts, environmental hazards, and visual themes, unlocking sequentially as each chamber is completed:

| Level | Name | Difficulty | Target Bridges | Time Limit | Mechanics & Hazards |
| :---: | :--- | :--- | :---: | :---: | :--- |
| **01** | **Calibration** | Easy | 2 | `02:00` | Calm dual-deck intake pit with a central chasm pier, guided HUD onboarding hints, and foundational opposite-polarity alignment. |
| **02** | **Torque Rush** | Medium | 3 | `01:50` | Three-deck dual-chasm pit introducing telegraphed **backspin torque spike** bands that shove unbridged blocks off-axis and damage integrity on impact. |
| **03** | **Split Reactor** | Medium to Hard | 4 | `02:15` | Four-quadrant split reactor chamber separated by intersecting horizontal and vertical chasms, reactor containment baffles, rail-restricted and anchored terminals, strict **4-stage sequential bridge locking**, and torque interruptions. |
| **04** | **Turbine Chaos** | Hard | 4 | `02:00` | Five-deck high-speed turbine chamber with **3 rotating turbine blade hazards** (occluding beams and deflecting the theodolite), faster unpredictable torque spikes across 4 shear zones, and a **20s resonance window** causing overpressure discharge if it expires. |
| **05** | **Theodolite Master** | Extreme | 6 | `02:30` | Six-deck final dynamo chamber with 3 interconnected chasms, containment baffles, **3 rotating blade rotors**, intense unpredictable backspin torque cycles, a **24s resonance window**, and an interlocking **6-stage sequence** where earlier bridges clear restricted rail intersections for the final core link. |

---

## Gameplay Objectives & Features

- **Manual Block Alignment & Validation:** Real-time straight-line laser bridge evaluation checking polarity, axis tolerance, chasm crossing, coil/baffle/blade occlusion, and active stage sequence.
- **Dynamic Hazard Systems:**
  - **Backspin Torque Spikes:** Cycle through calm cooldown, telegraphed amber warning bands with countdowns and sparks, and active surge impulses.
  - **Rotating Turbine Blades:** Continuous angular sweeps that physically knock/damage the theodolite (`-20` integrity), displace unbridged blocks, and interrupt laser sightlines.
  - **Resonance Window & Overpressure (Levels 4–5):** Active countdown extended by completing bridges; expiration triggers an overpressure discharge (`-35` integrity) that knocks an active bridge off-axis.
- **Win / Lose & Progression System:**
  - Level 1 is unlocked initially; Levels 2–5 unlock sequentially upon completing the preceding chamber and persist via `localStorage`.
  - Completing a chamber freezes gameplay timers, movement, and hazards and waits for explicit **`NEXT LEVEL`**, **`REPLAY LEVEL`**, or **`RETURN HOME`** clicks (never auto-advances).
  - Completing Level 5 displays the **Grand Victory** screen.
  - Exceeding a chamber's time limit or depleting integrity (`0%`) triggers **Game Over** with **`RETRY LEVEL`** (full state reset while preserving unlocked progression) and **`RETURN HOME`**.
- **Adaptive HUD & Visual Effects:** Single-row telemetry adapts per level (`LEVEL`, `TIME LEFT`, `PROGRESS`, `POLARITY`, `BRIDGE`, plus conditional `SEQ`, `WINDOW`, `TORQUE`, and `INTEGRITY` readouts), paired with beam-ignition sweeps, polarity halos, particle bursts, and damped hazard impact screen feedback.
- **Procedural Web Audio Engine:** Synthesizes distinct home and gameplay background music tracks plus rate-limited, non-overlapping SFX (block select/release/move, polarity lock, bridge ignition, repulsion, torque warning/surge, hazard impact, level complete, game over, grand victory) with a persistent mute/unmute toggle.
- **Responsive `16:9` Viewport:** DPR-aware `1280x720` logical canvas scaling across desktop screen sizes with dynamic mouse re-projection and window-focus/visibility input safeguards.

---

## Keyboard & Mouse Controls

### Mouse Controls
| Action | Control |
| :--- | :--- |
| Aim Theodolite | Move Mouse |
| Select & Drag Block | Left-Click & Drag Block |
| Release Block | Release Left Mouse Button (or click empty floor) |
| UI Navigation / Mute | Left-Click Buttons (`START GAME`, `PAUSE`, `SOUND: ON/OFF`, etc.) |

### Keyboard Controls
| Action | Keys |
| :--- | :--- |
| Move Theodolite / Held Block | `W` `A` `S` `D` or `↑` `↓` `←` `→` |
| Grab / Release Target Block | `Space` |
| Cycle Movable Blocks | `Tab` |
| Pause / Resume | `Esc` or `P` |
| Mute / Unmute Audio | `M` |
| Title Screen Quick Continue / Close Guide | `Enter` / `Space` (Continue), `Esc` (Close How To Play) |

---

## How to Install & Run

No build tools, bundlers, or external package installations are required.

### Option 1: Open Directly in a Browser
1. Clone or download this repository.
2. Open `index.html` directly in a modern desktop browser (Chrome, Edge, or Firefox).

### Option 2: Run via a Local Static Server
Serve the project folder with any local static web server, for example:

```powershell
# Using Node.js (e.g., npx serve)
npx serve .
```

Or with Python if installed:

```bash
python -m http.server 4173
```

Then open `http://localhost:4173` (or the printed local URL) in your browser.

---

## Technologies Used

- **HTML5 (`index.html`):** Single-stage viewport shell, semantic UI overlays, HUD telemetry bar, and inline SVG briefing/level-card emblems.
- **CSS3 (`styles/main.css`):** Industrial brass-and-steel arcade theme, responsive `16:9` panel layout, HUD status badges, and compact viewport safeguards.
- **Vanilla JavaScript (ES6+ under `src/`):**
  - **HTML5 2D Canvas API:** Custom DPR-aware `Viewport`, procedural turbine-pit backdrop, flywheel-coil rotors, laser beams, particles, and impact feedback rendering (`src/render/`, `src/game/arenaRenderer.js`, `src/game/vfxSystem.js`).
  - **Web Audio API:** Procedural synthesizer, dual-mode step music sequencer, and anti-overlap SFX channels (`src/audio/audioSystem.js`).
  - **Browser `localStorage`:** Persistent level progression and audio mute state (`src/core/levels.js`, `src/audio/audioSystem.js`).

---

## Project Highlights

- **Zero External Runtime Dependencies:** Runs cleanly from `index.html` using modular browser-scoped scripts (`window.Dynamo`) with no build step or asset downloads.
- **Modular System Architecture:** Cleanly separated `core` (`config`, `levels`, `eventBus`, `stateManager`, `input`, `collision`, `gameLoop`), `render`, `game` (`entities`, `laserBridgeSystem`, `torqueHazardSystem`, `rotatingTurbineSystem`, `mechanicsSystem`, `vfxSystem`, `arenaRenderer`), `audio`, and `ui` layers.
- **Deterministic 2D Physics & Ray-Occlusion Validation:** Segment-vs-circle, segment-vs-rect, and capsule blade collision checks enforce fair movement and authentic line-of-sight laser bridging across all five chambers.
- **Strict State & Progression Isolation:** Every screen transition freezes inactive simulation timers and hazards, prevents duplicate outcomes or auto-advancement, and preserves sequential unlocks safely across browser refreshes.


# Credits — G1720 : Dynamo Theodolite

## Project Identification

- **Game Title:** G1720 : Dynamo Theodolite
- **Subtitle:** Hydroelectric Turbine Pit
- **Platform:** Desktop Web Browser (HTML5 Canvas & JavaScript)
- **Repository Content:** Self-contained client-side web application (`index.html`, `styles/main.css`, and modular JavaScript under `src/`)

---

## Developer Credits

- **birundha-kprcas** *(recorded repository commit author)*
  - Game Concept, Mechanics & Level Design (Levels 1–5)
  - Core Engine, Collision, State Management & Progression Implementation
  - HTML5 Canvas Procedural Graphics & Visual Effects
  - Procedural Web Audio Music & Sound Effects System
  - Responsive Arcade UI, HUD & Documentation

---

## Technologies & Tools Used

This project uses standard browser web technologies with zero external runtime packages or CDN dependencies:

| Technology / API | Role in Project | Source / Attribution |
| :--- | :--- | :--- |
| **HTML5** | Application shell, screen overlays, HUD structure, and inline SVG emblems | Open Web Standard (Original markup in `index.html`) |
| **CSS3** | Responsive `16:9` arcade UI styling, animations, and status badges | Open Web Standard (Original stylesheet in `styles/main.css`) |
| **JavaScript (ES6+)** | Game loop, physics/collision, bridge rules, hazards, UI, audio, and state management | Open Web Standard (Original modules under `src/`) |
| **HTML5 2D Canvas API** | DPR-aware rendering for decks, chasms, flywheel-coils, beams, rotors, and particles | Built-in Browser API |
| **Web Audio API** | Real-time procedural waveform synthesis for music and SFX | Built-in Browser API |
| **Web Storage API (`localStorage`)** | Persistent level unlock progression and mute preference storage | Built-in Browser API |
| **System Fonts** | UI display and telemetry typography (`Bahnschrift`, `Segoe UI`, `Cascadia Mono`, `Consolas`, `Courier New`, generic system fallbacks) | Local OS / Browser System Fonts (no external webfont assets) |
| **Git** | Source version control | Development Tool |

---

## Visual & Asset Credits

### Original Project Assets
All visual artwork, UI geometry, and in-game graphics are **original procedural work** authored directly in code within this repository:
- **Canvas Vector Artwork (`src/render/`, `src/game/`):** Hydroelectric pit backdrop, riveted concrete turbine decks, chasm piers, electromagnetic flywheel-coils, rotating turbine blade rotors, polarity blocks (`+` / `-`), theodolite surveyor rig, laser bridges, repulsion/offset/sequence indicators, torque warning bands, and particle bursts.
- **Inline SVG Illustrations (`index.html`, `src/ui/uiController.js`):** How-To-Play briefing diagrams, lock icon, and unique per-level emblem cards.

### Third-Party Assets
- **None.** No third-party images, sprite sheets, icon libraries, 3D models, fonts, or external frameworks are included or referenced in this repository.

---

## Audio & Sound-Effect Credits

### Original Procedural Audio (`src/audio/audioSystem.js`)
All audio is **generated procedurally at runtime** using Web Audio API oscillators and gain envelopes:
- **Background Music:** Home/level-select ambient loop and active gameplay rhythm loop.
- **Sound Effects:** Block selection, release, and movement cues; opposite-polarity lock and laser bridge activation tones; same-polarity repulsion; backspin torque warnings and surges; hazard impacts; and level completion, game over, and grand victory fanfares.

### Third-Party Audio
- **None.** No external `.mp3`, `.wav`, `.ogg`, sound-effect packs, or external audio libraries are used.

---

## Acknowledgements

- **Open Web Platform Standards (W3C / WHATWG):** For native HTML5 Canvas, Web Audio, ResizeObserver, and `localStorage` browser capabilities enabling zero-dependency 2D game execution.

---

## Copyright & Usage Information

- **Original Work Ownership:** Unless otherwise specified in a future license file added to the repository, all original source code, procedural graphics, inline SVG artwork, procedural audio synthesis, level designs, and documentation in this repository belong to the repository author (**birundha-kprcas**).
- **License Status:** No standalone `LICENSE` file is currently included in this repository. External reuse, redistribution, or modification should follow explicit permission or licensing terms established by the repository owner.
- **Third-Party Components:** No third-party licensed assets or libraries are bundled in this project.


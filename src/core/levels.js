(function (global) {
  'use strict';

  const Dynamo = (global.Dynamo = global.Dynamo || {});

  const STORAGE_KEY = 'dynamo_theodolite_completed_levels_v1';

  /**
   * Authoritative catalog of the five hydroelectric turbine pit levels,
   * each with its own visual identity tokens and difficulty rating.
   */
  const LEVELS = Object.freeze([
    Object.freeze({
      id: 1,
      code: '01',
      name: 'CALIBRATION',
      difficulty: 'EASY',
      difficultyKey: 'easy',
      description: 'Steady intake flow. Align basic polarity pairs across a single sightline.',
      accent: '#39d5f4',
      secondary: '#ecc16d',
      surface: 'rgba(12, 46, 62, 0.55)',
    }),
    Object.freeze({
      id: 2,
      code: '02',
      name: 'TORQUE RUSH',
      difficulty: 'MEDIUM',
      difficultyKey: 'medium',
      description: 'Rising shaft pressure sparks rhythmic backspin waves on dual rails.',
      accent: '#f59e0b',
      secondary: '#39d5f4',
      surface: 'rgba(58, 36, 12, 0.52)',
    }),
    Object.freeze({
      id: 3,
      code: '03',
      name: 'SPLIT REACTOR',
      difficulty: 'MEDIUM TO HARD',
      difficultyKey: 'medium-hard',
      description: 'Twin-core turbine chamber requiring synchronized cross-pit bridges.',
      accent: '#2dd4bf',
      secondary: '#ecc16d',
      surface: 'rgba(11, 52, 48, 0.52)',
    }),
    Object.freeze({
      id: 4,
      code: '04',
      name: 'TURBINE CHAOS',
      difficulty: 'HARD',
      difficultyKey: 'hard',
      description: 'Violent cross-currents and rapid torque reversals under heavy load.',
      accent: '#fb7185',
      secondary: '#f59e0b',
      surface: 'rgba(58, 18, 30, 0.52)',
    }),
    Object.freeze({
      id: 5,
      code: '05',
      name: 'THEODOLITE MASTER',
      difficulty: 'EXTREME',
      difficultyKey: 'extreme',
      description: 'Full-head dynamo overload. Multi-bridge precision amid relentless spikes.',
      accent: '#c084fc',
      secondary: '#ecc16d',
      surface: 'rgba(42, 22, 66, 0.54)',
    }),
  ]);

  /**
   * Tracks level completion and enforces sequential unlocking:
   * Level 1 is unlocked initially; level N unlocks only after completing N - 1.
   */
  class ProgressionManager {
    constructor() {
      this._completed = new Set();
      this._load();
    }

    isUnlocked(levelId) {
      if (!this.getLevel(levelId)) return false;
      for (let prev = 1; prev < levelId; prev++) {
        if (!this._completed.has(prev)) return false;
      }
      return true;
    }

    isCompleted(levelId) {
      return this._completed.has(levelId);
    }

    getCompletedCount() {
      return this._completed.size;
    }

    markCompleted(levelId) {
      if (!this.getLevel(levelId) || !this.isUnlocked(levelId)) return false;
      if (this._completed.has(levelId)) return false;
      this._completed.add(levelId);
      this._save();
      return true;
    }

    getLevel(levelId) {
      return LEVELS.find((lvl) => lvl.id === levelId) || null;
    }

    getLevelsWithStatus() {
      return LEVELS.map((level) => ({
        ...level,
        unlocked: this.isUnlocked(level.id),
        completed: this.isCompleted(level.id),
      }));
    }

    _load() {
      try {
        if (!global.localStorage) return;
        const raw = global.localStorage.getItem(STORAGE_KEY);
        if (!raw) return;
        const parsed = JSON.parse(raw);
        if (!Array.isArray(parsed)) return;

        // Enforce strict sequential integrity when restoring persisted progress
        const validSet = new Set(parsed.filter((id) => LEVELS.some((lvl) => lvl.id === id)));
        for (const lvl of LEVELS) {
          if (validSet.has(lvl.id) && this.isUnlocked(lvl.id)) {
            this._completed.add(lvl.id);
          } else {
            break;
          }
        }
      } catch (_err) {
        // Storage may be unavailable in restricted contexts; keep default state.
      }
    }

    _save() {
      try {
        if (!global.localStorage) return;
        const ordered = Array.from(this._completed).sort((a, b) => a - b);
        global.localStorage.setItem(STORAGE_KEY, JSON.stringify(ordered));
      } catch (_err) {
        // Ignore storage write errors gracefully.
      }
    }
  }

  Dynamo.LEVELS = LEVELS;
  Dynamo.ProgressionManager = ProgressionManager;
})(window);


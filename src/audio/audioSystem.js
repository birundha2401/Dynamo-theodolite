(function (global) {
  'use strict';

  const Dynamo = (global.Dynamo = global.Dynamo || {});

  const MUTE_STORAGE_KEY = 'dynamo_theodolite_muted_v1';
  const MAX_SFX_VOICES = 8;
  const DEFAULT_MASTER_GAIN = 0.65;

  // D Dorian / Minor turbine-pit harmonic frequencies (Hz)
  const HOME_NOTES = [146.83, 220.0, 261.63, 293.66, 329.63, 293.66, 220.0, 196.0];
  const GAME_BASS_NOTES = [73.42, 73.42, 110.0, 73.42, 87.31, 73.42, 98.0, 65.41];
  const GAME_LEAD_NOTES = [293.66, 0, 349.23, 329.63, 440.0, 0, 392.0, 329.63];

  const SFX_COOLDOWNS_MS = Object.freeze({
    select: 75,
    release: 75,
    move: 185,
    polarity_connect: 140,
    bridge_activate: 160,
    repulsion: 240,
    torque_warning: 650,
    torque_surge: 500,
    hazard_hit: 320,
    level_complete: 500,
    game_over: 500,
    grand_victory: 800,
  });

  /**
   * Procedural Web Audio engine providing home/gameplay background music,
   * rate-limited gameplay sound effects (preventing overlap), and mute persistence.
   * Audio failures never interfere with gameplay simulation.
   */
  class AudioSystem {
    constructor(options = {}) {
      this._eventBus = options.eventBus || null;
      this._muted = this._loadMuteState();
      this._ctx = null;
      this._masterGain = null;
      this._musicGain = null;
      this._sfxGain = null;
      this._unlocked = false;

      this._musicMode = 'none'; // 'none' | 'home' | 'gameplay' | 'paused'
      this._musicStep = 0;
      this._musicAccum = 0;

      this._lastPlayMs = Object.create(null);
      this._channelVoices = new Map();
      this._activeVoiceCount = 0;
      this._playedCounts = Object.create(null);

      this._onGesture = () => this.unlock();
      this._bindGestureUnlock();
    }

    isMuted() {
      return this._muted;
    }

    getMusicMode() {
      return this._musicMode;
    }

    getPlayedCount(channel) {
      return this._playedCounts[channel] || 0;
    }

    setMuted(muted) {
      const next = Boolean(muted);
      if (this._muted === next) return this._muted;
      this._muted = next;
      this._saveMuteState(next);
      this._applyMasterGain();
      return this._muted;
    }

    toggleMute() {
      this.unlock();
      return this.setMuted(!this._muted);
    }

    setMusicMode(mode) {
      const normalized = mode || 'none';
      if (this._musicMode === normalized) return;
      this._musicMode = normalized;
      this._musicStep = 0;
      this._musicAccum = 0;
    }

    unlock() {
      try {
        if (!this._ctx) {
          const AudioCtx = global.AudioContext || global.webkitAudioContext;
          if (!AudioCtx) return false;
          this._ctx = new AudioCtx();
          this._masterGain = this._ctx.createGain();
          this._musicGain = this._ctx.createGain();
          this._sfxGain = this._ctx.createGain();

          this._musicGain.gain.value = 0.24;
          this._sfxGain.gain.value = 0.85;
          this._masterGain.gain.value = this._muted ? 0 : DEFAULT_MASTER_GAIN;

          this._musicGain.connect(this._masterGain);
          this._sfxGain.connect(this._masterGain);
          this._masterGain.connect(this._ctx.destination);
        }
        if (this._ctx.state === 'suspended' && typeof this._ctx.resume === 'function') {
          const res = this._ctx.resume();
          if (res && typeof res.catch === 'function') {
            res.catch(() => {});
          }
        }
        this._unlocked = true;
        return true;
      } catch (_err) {
        return false;
      }
    }

    update(dt) {
      if (this._muted) return;
      if (this._musicMode !== 'home' && this._musicMode !== 'gameplay') return;

      const stepInterval = this._musicMode === 'home' ? 0.42 : 0.26;
      this._musicAccum += dt;
      if (this._musicAccum < stepInterval) return;

      // Avoid catch-up burst after tab switch
      this._musicAccum = Math.min(this._musicAccum - stepInterval, stepInterval * 0.5);
      this._playMusicStep(this._musicMode, this._musicStep);
      this._musicStep = (this._musicStep + 1) % 8;
    }

    playBlockSelect() {
      if (!this._canTrigger('select')) return false;
      this._chokeChannel('select');
      this._playTone({
        channel: 'select',
        type: 'triangle',
        freqStart: 460,
        freqEnd: 740,
        duration: 0.085,
        gain: 0.16,
      });
      return true;
    }

    playBlockRelease() {
      if (!this._canTrigger('release')) return false;
      this._chokeChannel('release');
      this._playTone({
        channel: 'release',
        type: 'triangle',
        freqStart: 420,
        freqEnd: 250,
        duration: 0.075,
        gain: 0.11,
      });
      return true;
    }

    playBlockMove(speed = 0) {
      if (speed < 35) return false;
      if (!this._canTrigger('move')) return false;
      this._chokeChannel('move');
      const pitch = 155 + Math.min(110, speed * 0.28);
      this._playTone({
        channel: 'move',
        type: 'sine',
        freqStart: pitch,
        freqEnd: pitch * 1.06,
        duration: 0.055,
        gain: 0.05,
      });
      return true;
    }

    playPolarityConnect() {
      if (!this._canTrigger('polarity_connect')) return false;
      this._chokeChannel('polarity_connect');
      this._playTone({
        channel: 'polarity_connect',
        type: 'sine',
        freqStart: 523.25,
        freqEnd: 659.25,
        duration: 0.18,
        gain: 0.18,
      });
      this._playTone({
        channel: 'polarity_connect',
        type: 'triangle',
        freqStart: 783.99,
        freqEnd: 783.99,
        duration: 0.16,
        gain: 0.1,
        delay: 0.03,
      });
      return true;
    }

    playLaserBridgeActivate() {
      if (!this._canTrigger('bridge_activate')) return false;
      this._chokeChannel('bridge_activate');
      this._playTone({
        channel: 'bridge_activate',
        type: 'sawtooth',
        freqStart: 220,
        freqEnd: 880,
        duration: 0.26,
        gain: 0.13,
      });
      this._playTone({
        channel: 'bridge_activate',
        type: 'sine',
        freqStart: 1046.5,
        freqEnd: 1174.66,
        duration: 0.24,
        gain: 0.14,
        delay: 0.05,
      });
      return true;
    }

    playRepulsion() {
      if (!this._canTrigger('repulsion')) return false;
      this._chokeChannel('repulsion');
      this._playTone({
        channel: 'repulsion',
        type: 'sawtooth',
        freqStart: 145,
        freqEnd: 105,
        duration: 0.16,
        gain: 0.1,
      });
      return true;
    }

    playTorqueWarning() {
      if (!this._canTrigger('torque_warning')) return false;
      this._chokeChannel('torque_warning');
      this._playTone({
        channel: 'torque_warning',
        type: 'square',
        freqStart: 587.33,
        freqEnd: 440.0,
        duration: 0.14,
        gain: 0.11,
      });
      this._playTone({
        channel: 'torque_warning',
        type: 'square',
        freqStart: 587.33,
        freqEnd: 440.0,
        duration: 0.14,
        gain: 0.1,
        delay: 0.18,
      });
      return true;
    }

    playTorqueSurge() {
      if (!this._canTrigger('torque_surge')) return false;
      this._chokeChannel('torque_surge');
      this._playTone({
        channel: 'torque_surge',
        type: 'sawtooth',
        freqStart: 165,
        freqEnd: 62,
        duration: 0.32,
        gain: 0.16,
      });
      return true;
    }

    playHazardHit() {
      if (!this._canTrigger('hazard_hit')) return false;
      this._chokeChannel('hazard_hit');
      this._playTone({
        channel: 'hazard_hit',
        type: 'sawtooth',
        freqStart: 190,
        freqEnd: 58,
        duration: 0.22,
        gain: 0.22,
      });
      return true;
    }

    playLevelComplete() {
      if (!this._canTrigger('level_complete')) return false;
      this._chokeChannel('level_complete');
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((freq, idx) => {
        this._playTone({
          channel: 'level_complete',
          type: 'triangle',
          freqStart: freq,
          freqEnd: freq,
          duration: idx === notes.length - 1 ? 0.36 : 0.14,
          gain: 0.18,
          delay: idx * 0.09,
        });
      });
      return true;
    }

    playGameOver() {
      if (!this._canTrigger('game_over')) return false;
      this._chokeChannel('game_over');
      const notes = [329.63, 293.66, 220.0, 146.83];
      notes.forEach((freq, idx) => {
        this._playTone({
          channel: 'game_over',
          type: 'sawtooth',
          freqStart: freq,
          freqEnd: freq * 0.94,
          duration: idx === notes.length - 1 ? 0.42 : 0.16,
          gain: 0.15,
          delay: idx * 0.11,
        });
      });
      return true;
    }

    playGrandVictory() {
      if (!this._canTrigger('grand_victory')) return false;
      this._chokeChannel('grand_victory');
      const fanfare = [293.66, 440.0, 587.33, 739.99, 880.0, 1174.66];
      fanfare.forEach((freq, idx) => {
        this._playTone({
          channel: 'grand_victory',
          type: 'triangle',
          freqStart: freq,
          freqEnd: freq,
          duration: idx >= 4 ? 0.48 : 0.15,
          gain: 0.19,
          delay: idx * 0.095,
        });
      });
      return true;
    }

    destroy() {
      try {
        if (typeof global.removeEventListener === 'function') {
          global.removeEventListener('pointerdown', this._onGesture);
          global.removeEventListener('keydown', this._onGesture);
        }
        if (this._ctx && typeof this._ctx.close === 'function') {
          this._ctx.close();
        }
      } catch (_err) {
        // Ignore teardown issues
      }
      this._channelVoices.clear();
    }

    _nowMs() {
      if (global.performance && typeof global.performance.now === 'function') {
        return global.performance.now();
      }
      return Date.now();
    }

    _canTrigger(channel) {
      if (this._muted) {
        return false;
      }
      const now = this._nowMs();
      const cooldown = SFX_COOLDOWNS_MS[channel] ?? 80;
      const last = this._lastPlayMs[channel] ?? -Infinity;
      if (now - last < cooldown) {
        return false;
      }
      this._lastPlayMs[channel] = now;
      this._playedCounts[channel] = (this._playedCounts[channel] || 0) + 1;
      return true;
    }

    _chokeChannel(channel) {
      const active = this._channelVoices.get(channel);
      if (!active || active.length === 0) return;
      for (const osc of active) {
        try {
          if (typeof osc.stop === 'function') {
            osc.stop();
          }
        } catch (_err) {
          // Ignore already stopped oscillators
        }
      }
      this._channelVoices.set(channel, []);
    }

    _playMusicStep(mode, step) {
      if (!this._ctx || !this._musicGain || this._muted) return;
      if (this._ctx.state === 'suspended') return;

      try {
        const now = this._ctx.currentTime;
        if (mode === 'home') {
          const note = HOME_NOTES[step % HOME_NOTES.length];
          this._scheduleVoice(null, this._musicGain, {
            type: 'sine',
            freqStart: note,
            freqEnd: note,
            duration: 0.38,
            gain: 0.18,
            startTime: now,
          });
          if (step % 4 === 0) {
            this._scheduleVoice(null, this._musicGain, {
              type: 'triangle',
              freqStart: 73.42,
              freqEnd: 73.42,
              duration: 0.78,
              gain: 0.14,
              startTime: now,
            });
          }
        } else if (mode === 'gameplay') {
          const bass = GAME_BASS_NOTES[step % GAME_BASS_NOTES.length];
          this._scheduleVoice(null, this._musicGain, {
            type: 'triangle',
            freqStart: bass,
            freqEnd: bass,
            duration: 0.21,
            gain: 0.2,
            startTime: now,
          });
          const lead = GAME_LEAD_NOTES[step % GAME_LEAD_NOTES.length];
          if (lead > 0) {
            this._scheduleVoice(null, this._musicGain, {
              type: 'sine',
              freqStart: lead,
              freqEnd: lead,
              duration: 0.16,
              gain: 0.08,
              startTime: now,
            });
          }
        }
      } catch (_err) {
        // Ignore audio scheduling errors
      }
    }

    _playTone(opts) {
      if (this._muted) return;
      if (!this._ctx || !this._sfxGain) return;
      if (this._ctx.state === 'suspended') return;
      if (this._activeVoiceCount >= MAX_SFX_VOICES) return;

      try {
        const now = this._ctx.currentTime + (opts.delay || 0);
        this._scheduleVoice(opts.channel, this._sfxGain, {
          ...opts,
          startTime: now,
        });
      } catch (_err) {
        // Ignore audio scheduling errors
      }
    }

    _scheduleVoice(channel, targetGainNode, opts) {
      const osc = this._ctx.createOscillator();
      const env = this._ctx.createGain();
      const startTime = opts.startTime ?? this._ctx.currentTime;
      const duration = Math.max(0.03, opts.duration || 0.1);
      const peakGain = Math.max(0.001, opts.gain || 0.12);

      osc.type = opts.type || 'sine';
      osc.frequency.setValueAtTime(opts.freqStart, startTime);
      if (opts.freqEnd && opts.freqEnd !== opts.freqStart) {
        osc.frequency.exponentialRampToValueAtTime(
          Math.max(20, opts.freqEnd),
          startTime + duration
        );
      }

      env.gain.setValueAtTime(0.0001, startTime);
      env.gain.linearRampToValueAtTime(peakGain, startTime + Math.min(0.015, duration * 0.25));
      env.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

      osc.connect(env);
      env.connect(targetGainNode);

      if (channel) {
        if (!this._channelVoices.has(channel)) {
          this._channelVoices.set(channel, []);
        }
        this._channelVoices.get(channel).push(osc);
        this._activeVoiceCount++;
        osc.onended = () => {
          this._activeVoiceCount = Math.max(0, this._activeVoiceCount - 1);
          const list = this._channelVoices.get(channel);
          if (list) {
            const idx = list.indexOf(osc);
            if (idx >= 0) list.splice(idx, 1);
          }
        };
      }

      osc.start(startTime);
      osc.stop(startTime + duration + 0.02);
    }

    _applyMasterGain() {
      if (!this._ctx || !this._masterGain) return;
      try {
        const target = this._muted ? 0 : DEFAULT_MASTER_GAIN;
        this._masterGain.gain.setTargetAtTime(target, this._ctx.currentTime, 0.02);
      } catch (_err) {
        // Ignore gain update failures
      }
    }

    _bindGestureUnlock() {
      try {
        if (typeof global.addEventListener === 'function') {
          global.addEventListener('pointerdown', this._onGesture, { passive: true });
          global.addEventListener('keydown', this._onGesture, { passive: true });
        }
      } catch (_err) {
        // Ignore listener errors in restricted environments
      }
    }

    _loadMuteState() {
      try {
        return Boolean(global.localStorage && global.localStorage.getItem(MUTE_STORAGE_KEY) === 'true');
      } catch (_err) {
        return false;
      }
    }

    _saveMuteState(muted) {
      try {
        if (global.localStorage) {
          global.localStorage.setItem(MUTE_STORAGE_KEY, muted ? 'true' : 'false');
        }
      } catch (_err) {
        // Ignore storage errors
      }
    }
  }

  Dynamo.AudioSystem = AudioSystem;
})(window);

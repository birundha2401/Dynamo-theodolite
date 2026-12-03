(function (global) {
  'use strict';

  const Dynamo = (global.Dynamo = global.Dynamo || {});

  const LOCK_ICON_SVG =
    '<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">' +
    '<rect x="5" y="11" width="14" height="10" rx="2" fill="#101d28" stroke="#8ea9bc" stroke-width="1.8"/>' +
    '<path d="M8 11V7a4 4 0 0 1 8 0v4" fill="none" stroke="#8ea9bc" stroke-width="1.8" stroke-linecap="round"/>' +
    '<circle cx="12" cy="16" r="1.5" fill="#8ea9bc"/>' +
    '</svg>';

  function buildEmblemSvg(level) {
    const a = level.accent;
    const s = level.secondary;

    switch (level.id) {
      case 1:
        return (
          '<svg viewBox="0 0 140 64" class="level-emblem-svg" aria-hidden="true">' +
          `<circle cx="70" cy="32" r="22" fill="none" stroke="${s}" stroke-width="1.5" stroke-opacity="0.55"/>` +
          `<circle cx="70" cy="32" r="11" fill="none" stroke="${a}" stroke-width="1.5"/>` +
          `<line x1="22" y1="32" x2="118" y2="32" stroke="${a}" stroke-width="2" stroke-opacity="0.85"/>` +
          `<rect x="18" y="25" width="14" height="14" rx="2" fill="#0d2636" stroke="${a}" stroke-width="1.5"/>` +
          `<rect x="108" y="25" width="14" height="14" rx="2" fill="#2a1f10" stroke="${s}" stroke-width="1.5"/>` +
          '</svg>'
        );
      case 2:
        return (
          '<svg viewBox="0 0 140 64" class="level-emblem-svg" aria-hidden="true">' +
          `<circle cx="70" cy="32" r="20" fill="none" stroke="${a}" stroke-width="2" stroke-dasharray="9 5"/>` +
          `<path d="M36 22 L46 32 L36 42" fill="none" stroke="${a}" stroke-width="2" stroke-linecap="round"/>` +
          `<path d="M104 22 L94 32 L104 42" fill="none" stroke="${a}" stroke-width="2" stroke-linecap="round"/>` +
          `<circle cx="70" cy="32" r="7" fill="#181208" stroke="${s}" stroke-width="1.8"/>` +
          '</svg>'
        );
      case 3:
        return (
          '<svg viewBox="0 0 140 64" class="level-emblem-svg" aria-hidden="true">' +
          `<circle cx="44" cy="32" r="16" fill="none" stroke="${a}" stroke-width="1.8"/>` +
          `<circle cx="96" cy="32" r="16" fill="none" stroke="${s}" stroke-width="1.8"/>` +
          `<line x1="44" y1="16" x2="96" y2="48" stroke="${a}" stroke-width="1.6"/>` +
          `<line x1="44" y1="48" x2="96" y2="16" stroke="${s}" stroke-width="1.6"/>` +
          `<circle cx="70" cy="32" r="4" fill="#e6f1f7"/>` +
          '</svg>'
        );
      case 4:
        return (
          '<svg viewBox="0 0 140 64" class="level-emblem-svg" aria-hidden="true">' +
          `<polygon points="70,8 82,24 102,20 88,36 100,52 78,46 70,58 62,46 40,52 52,36 38,20 58,24" fill="none" stroke="${a}" stroke-width="1.7" stroke-linejoin="round"/>` +
          `<polyline points="24,42 36,28 42,35 54,18" fill="none" stroke="${s}" stroke-width="1.8" stroke-linecap="round"/>` +
          `<polyline points="116,22 104,36 98,29 86,46" fill="none" stroke="${s}" stroke-width="1.8" stroke-linecap="round"/>` +
          `<circle cx="70" cy="33" r="6" fill="#291018" stroke="${a}" stroke-width="1.5"/>` +
          '</svg>'
        );
      case 5:
      default:
        return (
          '<svg viewBox="0 0 140 64" class="level-emblem-svg" aria-hidden="true">' +
          `<circle cx="70" cy="32" r="24" fill="none" stroke="${s}" stroke-width="1.5" stroke-dasharray="4 3"/>` +
          `<polygon points="70,10 91,25 83,50 57,50 49,25" fill="none" stroke="${a}" stroke-width="1.8" stroke-linejoin="round"/>` +
          `<polygon points="70,10 83,50 49,25 91,25 57,50" fill="none" stroke="${s}" stroke-width="1.1" stroke-opacity="0.75"/>` +
          `<circle cx="70" cy="32" r="5" fill="${a}"/>` +
          '</svg>'
        );
    }
  }

  /**
   * Controls screen-specific DOM visibility, level cards rendering, and button bindings
   * so only elements relevant to the active game state are displayed.
   */
  class UIController {
    constructor(elements, handlers) {
      this._els = elements;
      this._handlers = handlers;
      this._howToPlayOpen = false;

      this._onStart = () => this._handlers.onStart();
      this._onHowToPlay = () => this.setHowToPlayOpen(true);
      this._onHowToBack = () => this.setHowToPlayOpen(false);
      this._onHowToStart = () => this._handlers.onStartLevelOne();
      this._onLevelsHome = () => this._handlers.onHome();
      this._onLevelGridClick = (event) => {
        const card =
          event.target && typeof event.target.closest === 'function'
            ? event.target.closest('.level-card')
            : null;
        if (!card || card.disabled) return;
        const levelId = Number(card.dataset.levelId);
        if (Number.isInteger(levelId)) {
          this._handlers.onSelectLevel(levelId);
        }
      };
      this._onPause = () => {
        if (this._els.btnPause && typeof this._els.btnPause.blur === 'function') {
          this._els.btnPause.blur();
        }
        this._handlers.onPause();
      };
      this._onResume = () => this._handlers.onResume();
      this._onQuit = () => this._handlers.onQuit();
      this._onNextLevel = () => this._handlers.onNextLevel();
      this._onReplayLevel = () => this._handlers.onReplayLevel();
      this._onCompleteHome = () => this._handlers.onHome();
      this._onGameOverRetry = () => this._handlers.onReplayLevel();
      this._onGameOverHome = () => this._handlers.onHome();
      this._onVictoryReplay = () => this._handlers.onReplayLevel();
      this._onVictoryLevels = () => this._handlers.onOpenLevelSelect();
      this._onVictoryHome = () => this._handlers.onHome();
      this._onAudioToggle = () => {
        if (this._els.btnAudioToggle && typeof this._els.btnAudioToggle.blur === 'function') {
          this._els.btnAudioToggle.blur();
        }
        if (this._handlers.onToggleAudio) {
          this._handlers.onToggleAudio();
        }
      };

      this._bind();
    }

    _bind() {
      this._els.btnStart.addEventListener('click', this._onStart);
      this._els.btnHowToPlay.addEventListener('click', this._onHowToPlay);
      this._els.btnHowToBack.addEventListener('click', this._onHowToBack);
      this._els.btnHowToStart.addEventListener('click', this._onHowToStart);
      this._els.btnLevelsHome.addEventListener('click', this._onLevelsHome);
      this._els.levelGrid.addEventListener('click', this._onLevelGridClick);
      this._els.btnPause.addEventListener('click', this._onPause);
      this._els.btnResume.addEventListener('click', this._onResume);
      this._els.btnQuit.addEventListener('click', this._onQuit);
      this._els.btnNextLevel.addEventListener('click', this._onNextLevel);
      this._els.btnReplayLevel.addEventListener('click', this._onReplayLevel);
      this._els.btnCompleteHome.addEventListener('click', this._onCompleteHome);
      if (this._els.btnGameOverRetry) {
        this._els.btnGameOverRetry.addEventListener('click', this._onGameOverRetry);
      }
      if (this._els.btnGameOverHome) {
        this._els.btnGameOverHome.addEventListener('click', this._onGameOverHome);
      }
      this._els.btnVictoryReplay.addEventListener('click', this._onVictoryReplay);
      this._els.btnVictoryLevels.addEventListener('click', this._onVictoryLevels);
      this._els.btnVictoryHome.addEventListener('click', this._onVictoryHome);
      if (this._els.btnAudioToggle) {
        this._els.btnAudioToggle.addEventListener('click', this._onAudioToggle);
      }
    }

    destroy() {
      this._els.btnStart.removeEventListener('click', this._onStart);
      this._els.btnHowToPlay.removeEventListener('click', this._onHowToPlay);
      this._els.btnHowToBack.removeEventListener('click', this._onHowToBack);
      this._els.btnHowToStart.removeEventListener('click', this._onHowToStart);
      this._els.btnLevelsHome.removeEventListener('click', this._onLevelsHome);
      this._els.levelGrid.removeEventListener('click', this._onLevelGridClick);
      this._els.btnPause.removeEventListener('click', this._onPause);
      this._els.btnResume.removeEventListener('click', this._onResume);
      this._els.btnQuit.removeEventListener('click', this._onQuit);
      this._els.btnNextLevel.removeEventListener('click', this._onNextLevel);
      this._els.btnReplayLevel.removeEventListener('click', this._onReplayLevel);
      this._els.btnCompleteHome.removeEventListener('click', this._onCompleteHome);
      if (this._els.btnGameOverRetry) {
        this._els.btnGameOverRetry.removeEventListener('click', this._onGameOverRetry);
      }
      if (this._els.btnGameOverHome) {
        this._els.btnGameOverHome.removeEventListener('click', this._onGameOverHome);
      }
      this._els.btnVictoryReplay.removeEventListener('click', this._onVictoryReplay);
      this._els.btnVictoryLevels.removeEventListener('click', this._onVictoryLevels);
      this._els.btnVictoryHome.removeEventListener('click', this._onVictoryHome);
      if (this._els.btnAudioToggle) {
        this._els.btnAudioToggle.removeEventListener('click', this._onAudioToggle);
      }
    }

    setAudioMuted(muted) {
      const btn = this._els.btnAudioToggle;
      if (!btn) return;
      const isMuted = Boolean(muted);
      btn.textContent = isMuted ? 'SOUND: OFF' : 'SOUND: ON';
      btn.setAttribute('aria-pressed', isMuted ? 'true' : 'false');
      btn.setAttribute('aria-label', isMuted ? 'Unmute sound' : 'Mute sound');
      if (btn.classList && typeof btn.classList.toggle === 'function') {
        btn.classList.toggle('is-muted', isMuted);
      }
    }

    isHowToPlayOpen() {
      return this._howToPlayOpen;
    }

    setHowToPlayOpen(open) {
      this._howToPlayOpen = Boolean(open);
      this._els.homeMainCard.hidden = this._howToPlayOpen;
      this._els.homeHowToCard.hidden = !this._howToPlayOpen;
      if (document.activeElement instanceof HTMLElement) {
        document.activeElement.blur();
      }
    }

    renderLevelCards(levelsWithStatus) {
      const grid = this._els.levelGrid;
      grid.innerHTML = '';

      for (const level of levelsWithStatus) {
        const card = document.createElement('button');
        card.type = 'button';
        card.className = `level-card ${level.unlocked ? 'is-unlocked' : 'is-locked'}`;
        if (level.completed) {
          card.classList.add('is-completed');
        }
        card.dataset.levelId = String(level.id);
        card.disabled = !level.unlocked;
        card.setAttribute('role', 'listitem');
        card.setAttribute('aria-disabled', level.unlocked ? 'false' : 'true');
        card.setAttribute(
          'aria-label',
          `Level ${level.id}: ${level.name}, ${level.difficulty}, ${
            level.unlocked ? (level.completed ? 'Completed' : 'Unlocked') : 'Locked'
          }`
        );

        card.style.setProperty('--card-accent', level.accent);
        card.style.setProperty('--card-surface', level.surface);

        const pillClass = !level.unlocked
          ? 'pill-locked'
          : level.completed
          ? 'pill-cleared'
          : 'pill-open';
        const pillText = !level.unlocked
          ? 'LOCKED'
          : level.completed
          ? 'CLEARED'
          : 'OPEN';

        const ctaText = level.unlocked
          ? 'ENTER CHAMBER'
          : `CLEAR LVL ${String(level.id - 1).padStart(2, '0')} TO UNLOCK`;

        card.innerHTML =
          `<div class="level-card-top">` +
          `<span class="level-number">LVL ${level.code}</span>` +
          `<span class="level-lock-pill ${pillClass}">${pillText}</span>` +
          `</div>` +
          `<div class="level-emblem">` +
          buildEmblemSvg(level) +
          (level.unlocked ? '' : `<div class="level-lock-overlay">${LOCK_ICON_SVG}</div>`) +
          `</div>` +
          `<h3 class="level-name">${level.name}</h3>` +
          `<span class="level-diff diff-${level.difficultyKey}">${level.difficulty}</span>` +
          `<p class="level-desc">${level.description}</p>` +
          `<span class="level-cta">${ctaText}</span>`;

        grid.appendChild(card);
      }
    }

    syncState(stateName) {
      const { STATES } = Dynamo.CONFIG;
      const isTitle = stateName === STATES.TITLE;
      const isLevelSelect = stateName === STATES.LEVEL_SELECT;
      const isActive = stateName === STATES.ACTIVE;
      const isPaused = stateName === STATES.PAUSED;
      const isComplete = stateName === STATES.LEVEL_COMPLETE;
      const isGameOver = stateName === STATES.GAME_OVER;
      const isVictory = stateName === STATES.GRAND_VICTORY;

      this._els.screenTitle.hidden = !isTitle;
      this._els.screenLevelSelect.hidden = !isLevelSelect;
      this._els.hudBar.hidden = !isActive;
      this._els.levelGuide.hidden = !isActive;
      this._els.screenPause.hidden = !isPaused;
      this._els.screenLevelComplete.hidden = !isComplete;
      if (this._els.screenGameOver) {
        this._els.screenGameOver.hidden = !isGameOver;
      }
      this._els.screenGrandVictory.hidden = !isVictory;

      if (!isTitle) {
        this.setHowToPlayOpen(false);
      }
    }

    setHudReadouts({
      chamber = '--',
      time = '02:00',
      timeTone = 'normal',
      bridges = '0 / 2',
      progressPct = 0,
      seqEnabled = false,
      seqLabel = '1 / 4',
      windowEnabled = false,
      windowLabel = '20.0s',
      windowTone = 'idle',
      polarityLabel = 'NONE',
      polarityTone = 'idle',
      linkLabel = 'STANDBY',
      linkTone = 'idle',
      torqueEnabled = false,
      torqueLabel = 'CALM',
      torqueTone = 'idle',
      integrityEnabled = false,
      integrityLabel = '100%',
      integrityTone = 'connected',
    } = {}) {
      this._els.hudChamber.textContent = String(chamber);
      this._els.hudTime.textContent = String(time);
      this._els.hudTime.className =
        timeTone && timeTone !== 'normal' ? `hud-value is-${timeTone}` : 'hud-value';
      this._els.hudBridges.textContent = String(bridges);
      this._els.hudProgressFill.style.width = `${Math.max(0, Math.min(100, progressPct))}%`;

      this._els.hudSeqCell.hidden = !seqEnabled;
      if (seqEnabled) {
        this._els.hudSeqValue.textContent = String(seqLabel);
      }

      this._els.hudWindowCell.hidden = !windowEnabled;
      if (windowEnabled) {
        this._els.hudWindowValue.textContent = String(windowLabel);
        this._els.hudWindowValue.className = `hud-status is-${windowTone}`;
      }

      if (this._els.hudPolarityValue) {
        this._els.hudPolarityValue.textContent = String(polarityLabel);
        this._els.hudPolarityValue.className = `hud-status is-${polarityTone}`;
      }

      const statusEl = this._els.hudLinkStatus;
      statusEl.textContent = String(linkLabel);
      statusEl.className = `hud-status is-${linkTone}`;

      this._els.hudTorqueCell.hidden = !torqueEnabled;
      if (torqueEnabled) {
        this._els.hudTorqueStatus.textContent = String(torqueLabel);
        this._els.hudTorqueStatus.className = `hud-status is-${torqueTone}`;
      }

      if (this._els.hudIntegrityCell && this._els.hudIntegrityValue) {
        this._els.hudIntegrityCell.hidden = !integrityEnabled;
        if (integrityEnabled) {
          this._els.hudIntegrityValue.textContent = String(integrityLabel);
          this._els.hudIntegrityValue.className = `hud-status is-${integrityTone}`;
        }
      }
    }

    setGuideText(text) {
      if (!text) {
        this._els.levelGuide.hidden = true;
        return;
      }
      this._els.levelGuide.hidden = false;
      this._els.levelGuideText.textContent = String(text);
    }

    setLevelCompleteStats({
      kicker = 'CHAMBER 01 // CALIBRATION',
      status = 'STATUS: COMPLETED',
      title = 'LEVEL COMPLETE',
      subtitle = 'Laser bridges stabilized across the turbine chasm.',
      time = '00:00',
      bridges = '2 / 2',
      nextLabel = 'NEXT LEVEL',
      showNext = true,
    } = {}) {
      this._els.completeKicker.textContent = String(kicker);
      if (this._els.completeStatus) {
        this._els.completeStatus.textContent = String(status);
      }
      if (this._els.completeTitle) {
        this._els.completeTitle.textContent = String(title);
      }
      if (this._els.completeSubtitle) {
        this._els.completeSubtitle.textContent = String(subtitle);
      }
      this._els.completeTime.textContent = String(time);
      this._els.completeBridges.textContent = String(bridges);
      this._els.btnNextLevel.textContent = String(nextLabel);
      this._els.btnNextLevel.hidden = !showNext;
    }

    setGameOverStats({
      kicker = 'CHAMBER 01 // CALIBRATION',
      status = 'STATUS: FAILED',
      reason = 'Chamber integrity depleted before bridge stabilization.',
      time = '00:00',
      bridges = '0 / 2',
    } = {}) {
      if (this._els.gameoverKicker) {
        this._els.gameoverKicker.textContent = String(kicker);
      }
      if (this._els.gameoverStatus) {
        this._els.gameoverStatus.textContent = String(status);
      }
      if (this._els.gameoverReason) {
        this._els.gameoverReason.textContent = String(reason);
      }
      if (this._els.gameoverTime) {
        this._els.gameoverTime.textContent = String(time);
      }
      if (this._els.gameoverBridges) {
        this._els.gameoverBridges.textContent = String(bridges);
      }
    }

    setGrandVictoryStats({ chambers = '5 / 5', time = '00:00' } = {}) {
      this._els.victoryChambers.textContent = String(chambers);
      this._els.victoryTime.textContent = String(time);
    }
  }

  Dynamo.UIController = UIController;
})(window);

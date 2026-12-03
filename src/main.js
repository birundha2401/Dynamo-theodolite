(function (global) {
  'use strict';

  const Dynamo = (global.Dynamo = global.Dynamo || {});

  function bootstrap() {
    const dom = {
      stageContainer: document.getElementById('stage-container'),
      canvasStage: document.getElementById('canvas-stage'),
      canvas: document.getElementById('game-canvas'),
      ui: {
        screenTitle: document.getElementById('screen-title'),
        homeMainCard: document.getElementById('home-main-card'),
        homeHowToCard: document.getElementById('home-howto-card'),
        screenLevelSelect: document.getElementById('screen-level-select'),
        levelGrid: document.getElementById('level-grid'),
        hudBar: document.getElementById('hud-bar'),
        hudChamber: document.getElementById('hud-chamber'),
        hudTime: document.getElementById('hud-time'),
        hudBridges: document.getElementById('hud-bridges'),
        hudProgressFill: document.getElementById('hud-progress-fill'),
        hudSeqCell: document.getElementById('hud-seq-cell'),
        hudSeqValue: document.getElementById('hud-seq-value'),
        hudWindowCell: document.getElementById('hud-window-cell'),
        hudWindowValue: document.getElementById('hud-window-value'),
        hudPolarityCell: document.getElementById('hud-polarity-cell'),
        hudPolarityValue: document.getElementById('hud-polarity-value'),
        hudLinkStatus: document.getElementById('hud-link-status'),
        hudTorqueCell: document.getElementById('hud-torque-cell'),
        hudTorqueStatus: document.getElementById('hud-torque-status'),
        hudIntegrityCell: document.getElementById('hud-integrity-cell'),
        hudIntegrityValue: document.getElementById('hud-integrity-value'),
        levelGuide: document.getElementById('level-guide'),
        levelGuideText: document.getElementById('level-guide-text'),
        screenPause: document.getElementById('screen-pause'),
        screenLevelComplete: document.getElementById('screen-level-complete'),
        completeKicker: document.getElementById('complete-kicker'),
        completeStatus: document.getElementById('complete-status'),
        completeTitle: document.getElementById('complete-title'),
        completeSubtitle: document.getElementById('complete-subtitle'),
        completeTime: document.getElementById('complete-time'),
        completeBridges: document.getElementById('complete-bridges'),
        screenGameOver: document.getElementById('screen-game-over'),
        gameoverKicker: document.getElementById('gameover-kicker'),
        gameoverStatus: document.getElementById('gameover-status'),
        gameoverReason: document.getElementById('gameover-reason'),
        gameoverTime: document.getElementById('gameover-time'),
        gameoverBridges: document.getElementById('gameover-bridges'),
        screenGrandVictory: document.getElementById('screen-grand-victory'),
        victoryChambers: document.getElementById('victory-chambers'),
        victoryTime: document.getElementById('victory-time'),
        btnStart: document.getElementById('btn-start'),
        btnHowToPlay: document.getElementById('btn-how-to-play'),
        btnHowToBack: document.getElementById('btn-howto-back'),
        btnHowToStart: document.getElementById('btn-howto-start'),
        btnLevelsHome: document.getElementById('btn-levels-home'),
        btnPause: document.getElementById('btn-pause'),
        btnResume: document.getElementById('btn-resume'),
        btnQuit: document.getElementById('btn-quit'),
        btnNextLevel: document.getElementById('btn-next-level'),
        btnReplayLevel: document.getElementById('btn-replay-level'),
        btnCompleteHome: document.getElementById('btn-complete-home'),
        btnGameOverRetry: document.getElementById('btn-gameover-retry'),
        btnGameOverHome: document.getElementById('btn-gameover-home'),
        btnVictoryReplay: document.getElementById('btn-victory-replay'),
        btnVictoryLevels: document.getElementById('btn-victory-levels'),
        btnVictoryHome: document.getElementById('btn-victory-home'),
        btnAudioToggle: document.getElementById('btn-audio-toggle'),
      },
    };

    const app = new Dynamo.GameApp(dom);
    app.start();
    Dynamo.app = app;
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootstrap, { once: true });
  } else {
    bootstrap();
  }
})(window);


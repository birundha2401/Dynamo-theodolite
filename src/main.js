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
        hudBridges: document.getElementById('hud-bridges'),
        hudOutput: document.getElementById('hud-output'),
        hudLinkStatus: document.getElementById('hud-link-status'),
        screenPause: document.getElementById('screen-pause'),
        btnStart: document.getElementById('btn-start'),
        btnHowToPlay: document.getElementById('btn-how-to-play'),
        btnHowToBack: document.getElementById('btn-howto-back'),
        btnHowToStart: document.getElementById('btn-howto-start'),
        btnLevelsHome: document.getElementById('btn-levels-home'),
        btnPause: document.getElementById('btn-pause'),
        btnResume: document.getElementById('btn-resume'),
        btnQuit: document.getElementById('btn-quit'),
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


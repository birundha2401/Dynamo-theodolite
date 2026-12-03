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
        hudBar: document.getElementById('hud-bar'),
        hudChamber: document.getElementById('hud-chamber'),
        hudOutput: document.getElementById('hud-output'),
        screenPause: document.getElementById('screen-pause'),
        btnStart: document.getElementById('btn-start'),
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


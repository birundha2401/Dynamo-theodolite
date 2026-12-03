(function (global) {
  'use strict';

  const Dynamo = (global.Dynamo = global.Dynamo || {});

  /**
   * Central configuration, logical canvas dimensions, state identifiers,
   * and hydroelectric turbine pit visual theme tokens.
   */
  Dynamo.CONFIG = Object.freeze({
    TITLE: 'G1720 : DYNAMO THEODOLITE',
    SUBTITLE: 'HYDROELECTRIC TURBINE PIT',
    LOGICAL_WIDTH: 1280,
    LOGICAL_HEIGHT: 720,
    MAX_DT_SECONDS: 0.05,
    MAX_DPR: 2,
    STATES: Object.freeze({
      TITLE: 'TITLE',
      LEVEL_SELECT: 'LEVEL_SELECT',
      ACTIVE: 'ACTIVE',
      PAUSED: 'PAUSED',
      LEVEL_COMPLETE: 'LEVEL_COMPLETE',
      GAME_OVER: 'GAME_OVER',
      GRAND_VICTORY: 'GRAND_VICTORY',
    }),
    THEME: Object.freeze({
      pitAbyss: '#060c12',
      pitDeep: '#0a141e',
      concreteDark: '#101d28',
      concreteMid: '#182938',
      steelTrim: '#263d52',
      steelHighlight: '#3a5975',
      brassDark: '#7a5923',
      brassMid: '#c4933f',
      brassBright: '#ecc16d',
      hydroDeep: '#0c3547',
      hydroMid: '#177594',
      hydroGlow: '#39d5f4',
      hydroFoam: '#9beeff',
      textPrimary: '#e6f1f7',
      textMuted: '#88a4b8',
    }),
  });
})(window);


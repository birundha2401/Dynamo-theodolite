(function (global) {
  'use strict';

  const Dynamo = (global.Dynamo = global.Dynamo || {});

  const POLARITY = Object.freeze({
    POSITIVE: 1,
    NEGATIVE: -1,
  });

  /**
   * Creates the initial chamber layout and entity state for the core mechanics arena.
   */
  function createCoreArena() {
    const chamberBounds = { x: 84, y: 88, width: 1112, height: 568 };

    const decks = [
      { id: 'left', label: 'WEST DECK', x: 96, y: 108, width: 354, height: 528 },
      { id: 'right', label: 'EAST DECK', x: 830, y: 108, width: 354, height: 528 },
    ];

    const chasms = [
      { id: 'center', x: 450, y: 108, width: 380, height: 528 },
    ];

    const coils = [
      { id: 'coil-west', x: 186, y: 372, radius: 40, angle: 0, energyLevel: 0, isPier: false },
      { id: 'coil-center', x: 640, y: 372, radius: 48, angle: 0.4, energyLevel: 0, isPier: true },
      { id: 'coil-east', x: 1094, y: 372, radius: 40, angle: 0.8, energyLevel: 0, isPier: false },
    ];

    const blocks = [
      {
        id: 'blk-pos-1',
        deckId: 'left',
        x: 332,
        y: 204,
        vx: 0,
        vy: 0,
        width: 56,
        height: 56,
        polarity: POLARITY.POSITIVE,
        bridged: false,
        repelling: false,
        misaligned: false,
      },
      {
        id: 'blk-neg-1',
        deckId: 'left',
        x: 332,
        y: 536,
        vx: 0,
        vy: 0,
        width: 56,
        height: 56,
        polarity: POLARITY.NEGATIVE,
        bridged: false,
        repelling: false,
        misaligned: false,
      },
      {
        id: 'blk-pos-2',
        deckId: 'right',
        x: 948,
        y: 274,
        vx: 0,
        vy: 0,
        width: 56,
        height: 56,
        polarity: POLARITY.POSITIVE,
        bridged: false,
        repelling: false,
        misaligned: false,
      },
      {
        id: 'blk-neg-2',
        deckId: 'right',
        x: 948,
        y: 466,
        vx: 0,
        vy: 0,
        width: 56,
        height: 56,
        polarity: POLARITY.NEGATIVE,
        bridged: false,
        repelling: false,
        misaligned: false,
      },
    ];

    const theodolite = {
      x: 640,
      y: 210,
      vx: 0,
      vy: 0,
      radius: 22,
      aimAngle: Math.PI,
      hoveredBlockId: null,
      selectedBlockId: null,
      grabMode: null, // 'mouse' | 'keyboard' | null
    };

    return {
      chamberBounds,
      decks,
      chasms,
      coils,
      blocks,
      theodolite,
      targetBridges: 2,
      bridges: [],
      repulsions: [],
      misalignments: [],
      occlusions: [],
      bridgeSummary: null,
      elapsed: 0,
    };
  }

  Dynamo.POLARITY = POLARITY;
  Dynamo.createCoreArena = createCoreArena;
})(window);


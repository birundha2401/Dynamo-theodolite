(function (global) {
  'use strict';

  const Dynamo = (global.Dynamo = global.Dynamo || {});

  const POLARITY = Object.freeze({
    POSITIVE: 1,
    NEGATIVE: -1,
  });

  function makeBlock({ id, deckId, x, y, polarity }) {
    return {
      id,
      deckId,
      x,
      y,
      vx: 0,
      vy: 0,
      width: 56,
      height: 56,
      polarity,
      bridged: false,
      repelling: false,
      misaligned: false,
      disruptTimer: 0,
    };
  }

  /**
   * Level 1 - Calibration: calm turbine pit, single central chasm, 2 target bridges.
   */
  function createLevel1Arena() {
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
      makeBlock({ id: 'blk-pos-1', deckId: 'left', x: 340, y: 200, polarity: POLARITY.POSITIVE }),
      makeBlock({ id: 'blk-neg-1', deckId: 'left', x: 340, y: 540, polarity: POLARITY.NEGATIVE }),
      makeBlock({ id: 'blk-neg-2', deckId: 'right', x: 940, y: 252, polarity: POLARITY.NEGATIVE }),
      makeBlock({ id: 'blk-pos-2', deckId: 'right', x: 940, y: 488, polarity: POLARITY.POSITIVE }),
    ];

    const theodolite = {
      x: 640,
      y: 200,
      vx: 0,
      vy: 0,
      radius: 22,
      aimAngle: Math.PI,
      hoveredBlockId: null,
      selectedBlockId: null,
      grabMode: null,
      disruptTimer: 0,
    };

    return {
      levelId: 1,
      chamberBounds,
      decks,
      chasms,
      coils,
      blocks,
      theodolite,
      targetBridges: 2,
      torqueConfig: null,
      torqueHazard: null,
      bridges: [],
      repulsions: [],
      misalignments: [],
      occlusions: [],
      bridgeSummary: null,
      elapsed: 0,
    };
  }

  /**
   * Level 2 - Torque Rush: 3 concrete decks separated by 2 chasms, 6 polarity blocks,
   * 3 required laser bridges, and active backspin torque spike bands.
   */
  function createLevel2Arena() {
    const chamberBounds = { x: 80, y: 88, width: 1120, height: 568 };

    const decks = [
      { id: 'west', label: 'WEST DECK', x: 86, y: 108, width: 254, height: 528 },
      { id: 'center', label: 'CORE DECK', x: 515, y: 108, width: 250, height: 528 },
      { id: 'east', label: 'EAST DECK', x: 940, y: 108, width: 254, height: 528 },
    ];

    const chasms = [
      { id: 'chasm-west', x: 340, y: 108, width: 175, height: 528 },
      { id: 'chasm-east', x: 765, y: 108, width: 175, height: 528 },
    ];

    const coils = [
      { id: 'coil-west', x: 164, y: 372, radius: 36, angle: 0.2, energyLevel: 0, isPier: false },
      { id: 'coil-center', x: 640, y: 372, radius: 42, angle: 0.7, energyLevel: 0, isPier: false },
      { id: 'coil-east', x: 1116, y: 372, radius: 36, angle: 1.2, energyLevel: 0, isPier: false },
    ];

    const blocks = [
      makeBlock({ id: 'l2-pos-w1', deckId: 'west', x: 278, y: 184, polarity: POLARITY.POSITIVE }),
      makeBlock({ id: 'l2-neg-w2', deckId: 'west', x: 278, y: 558, polarity: POLARITY.NEGATIVE }),
      makeBlock({ id: 'l2-neg-c1', deckId: 'center', x: 640, y: 266, polarity: POLARITY.NEGATIVE }),
      makeBlock({ id: 'l2-pos-c2', deckId: 'center', x: 640, y: 476, polarity: POLARITY.POSITIVE }),
      makeBlock({ id: 'l2-pos-e1', deckId: 'east', x: 1002, y: 240, polarity: POLARITY.POSITIVE }),
      makeBlock({ id: 'l2-neg-e2', deckId: 'east', x: 1002, y: 502, polarity: POLARITY.NEGATIVE }),
    ];

    const theodolite = {
      x: 428,
      y: 220,
      vx: 0,
      vy: 0,
      radius: 22,
      aimAngle: 0,
      hoveredBlockId: null,
      selectedBlockId: null,
      grabMode: null,
      disruptTimer: 0,
    };

    const torqueConfig = {
      initialCooldown: 2.0,
      warningDuration: 1.85,
      surgeDuration: 0.9,
      cooldownDuration: 2.5,
      initialImpulse: 185,
      surgeForce: 450,
      zones: [
        {
          id: 'zone-upper',
          label: 'UPPER TURBINE BAND',
          x: 86,
          y: 142,
          width: 1108,
          height: 112,
          dirX: -1,
          dirY: 0.35,
        },
        {
          id: 'zone-lower',
          label: 'LOWER TURBINE BAND',
          x: 86,
          y: 490,
          width: 1108,
          height: 112,
          dirX: 1,
          dirY: -0.35,
        },
        {
          id: 'zone-mid',
          label: 'CORE SURGE BAND',
          x: 86,
          y: 312,
          width: 1108,
          height: 120,
          dirX: -1,
          dirY: 0,
        },
      ],
    };

    return {
      levelId: 2,
      chamberBounds,
      decks,
      chasms,
      coils,
      blocks,
      theodolite,
      targetBridges: 3,
      torqueConfig,
      torqueHazard: null,
      bridges: [],
      repulsions: [],
      misalignments: [],
      occlusions: [],
      bridgeSummary: null,
      elapsed: 0,
    };
  }

  function createLevelArena(levelId = 1) {
    if (levelId === 2) {
      return createLevel2Arena();
    }
    return createLevel1Arena();
  }

  Dynamo.POLARITY = POLARITY;
  Dynamo.createCoreArena = createLevel1Arena;
  Dynamo.createLevel1Arena = createLevel1Arena;
  Dynamo.createLevel2Arena = createLevel2Arena;
  Dynamo.createLevelArena = createLevelArena;
})(window);

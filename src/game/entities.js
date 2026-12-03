(function (global) {
  'use strict';

  const Dynamo = (global.Dynamo = global.Dynamo || {});

  const POLARITY = Object.freeze({
    POSITIVE: 1,
    NEGATIVE: -1,
  });

  function makeBlock({
    id,
    deckId,
    x,
    y,
    polarity,
    anchored = false,
    railAxis = null,
    railMin = null,
    railMax = null,
  }) {
    return {
      id,
      deckId,
      x,
      y,
      homeX: x,
      homeY: y,
      vx: 0,
      vy: 0,
      width: 56,
      height: 56,
      polarity,
      anchored,
      railAxis,
      railMin,
      railMax,
      bridged: false,
      repelling: false,
      misaligned: false,
      outOfSequence: false,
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
      obstacles: [],
      blocks,
      theodolite,
      targetBridges: 2,
      sequenceStages: null,
      activeSequenceStage: null,
      torqueConfig: null,
      torqueHazard: null,
      rotatingConfig: null,
      rotatingHazards: [],
      resonanceConfig: null,
      resonanceWindow: null,
      bridges: [],
      repulsions: [],
      misalignments: [],
      occlusions: [],
      sequenceBlocked: [],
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
      obstacles: [],
      blocks,
      theodolite,
      targetBridges: 3,
      sequenceStages: null,
      activeSequenceStage: null,
      torqueConfig,
      torqueHazard: null,
      rotatingConfig: null,
      rotatingHazards: [],
      resonanceConfig: null,
      resonanceWindow: null,
      bridges: [],
      repulsions: [],
      misalignments: [],
      occlusions: [],
      sequenceBlocked: [],
      bridgeSummary: null,
      elapsed: 0,
    };
  }

  /**
   * Level 3 - Split Reactor: 4 quadrant decks separated by interconnected vertical &
   * horizontal chasms, restricted rail/anchored blocks, reactor baffles, strict 4-stage
   * bridge sequence, and occasional backspin torque interruptions.
   */
  function createLevel3Arena() {
    const chamberBounds = { x: 76, y: 92, width: 1128, height: 564 };

    const decks = [
      { id: 'nw', label: 'NW CORE', x: 92, y: 112, width: 418, height: 210 },
      { id: 'ne', label: 'NE CORE', x: 770, y: 112, width: 418, height: 210 },
      { id: 'sw', label: 'SW CORE', x: 92, y: 432, width: 418, height: 210 },
      { id: 'se', label: 'SE CORE', x: 770, y: 432, width: 418, height: 210 },
    ];

    const chasms = [
      { id: 'split-vertical', x: 510, y: 112, width: 260, height: 530 },
      { id: 'split-horizontal', x: 92, y: 322, width: 1096, height: 110 },
    ];

    const coils = [
      { id: 'coil-reactor-hub', x: 640, y: 377, radius: 46, angle: 0.3, energyLevel: 0, isPier: true },
      { id: 'coil-nw', x: 182, y: 196, radius: 32, angle: 0.9, energyLevel: 0, isPier: false },
      { id: 'coil-se', x: 1086, y: 540, radius: 34, angle: 1.5, energyLevel: 0, isPier: false },
    ];

    const obstacles = [
      { id: 'obs-ne-baffle', deckId: 'ne', x: 1018, y: 168, width: 44, height: 84 },
      { id: 'obs-sw-baffle', deckId: 'sw', x: 256, y: 492, width: 44, height: 96 },
    ];

    const blocks = [
      // Stage 1 (NW -> NE)
      makeBlock({
        id: 'l3-nw-pos',
        deckId: 'nw',
        x: 460,
        y: 266,
        polarity: POLARITY.POSITIVE,
        railAxis: 'y',
        railMin: 140,
        railMax: 294,
      }),
      makeBlock({
        id: 'l3-ne-neg',
        deckId: 'ne',
        x: 816,
        y: 164,
        polarity: POLARITY.NEGATIVE,
        anchored: true,
      }),

      // Stage 2 (NE -> SE)
      makeBlock({
        id: 'l3-ne-pos',
        deckId: 'ne',
        x: 1104,
        y: 252,
        polarity: POLARITY.POSITIVE,
        railAxis: 'x',
        railMin: 798,
        railMax: 1160,
      }),
      makeBlock({
        id: 'l3-se-neg',
        deckId: 'se',
        x: 932,
        y: 472,
        polarity: POLARITY.NEGATIVE,
        anchored: true,
      }),

      // Stage 3 (SE -> SW)
      makeBlock({
        id: 'l3-se-pos',
        deckId: 'se',
        x: 860,
        y: 476,
        polarity: POLARITY.POSITIVE,
        railAxis: 'y',
        railMin: 460,
        railMax: 614,
      }),
      makeBlock({
        id: 'l3-sw-neg',
        deckId: 'sw',
        x: 412,
        y: 588,
        polarity: POLARITY.NEGATIVE,
        anchored: true,
      }),

      // Stage 4 (SW -> NW)
      makeBlock({
        id: 'l3-sw-pos',
        deckId: 'sw',
        x: 154,
        y: 588,
        polarity: POLARITY.POSITIVE,
      }),
      makeBlock({
        id: 'l3-nw-neg',
        deckId: 'nw',
        x: 260,
        y: 284,
        polarity: POLARITY.NEGATIVE,
        railAxis: 'x',
        railMin: 120,
        railMax: 396,
      }),
    ];

    const sequenceStages = [
      { stage: 1, deckA: 'nw', deckB: 'ne', label: 'NW ↔ NE', hintX: 640, hintY: 164 },
      { stage: 2, deckA: 'ne', deckB: 'se', label: 'NE ↔ SE', hintX: 932, hintY: 377 },
      { stage: 3, deckA: 'se', deckB: 'sw', label: 'SE ↔ SW', hintX: 640, hintY: 588 },
      { stage: 4, deckA: 'sw', deckB: 'nw', label: 'SW ↔ NW', hintX: 336, hintY: 377 },
    ];

    const theodolite = {
      x: 640,
      y: 248,
      vx: 0,
      vy: 0,
      radius: 22,
      aimAngle: Math.PI,
      hoveredBlockId: null,
      selectedBlockId: null,
      grabMode: null,
      disruptTimer: 0,
    };

    const torqueConfig = {
      initialCooldown: 3.0,
      warningDuration: 1.9,
      surgeDuration: 0.85,
      cooldownDuration: 3.4,
      initialImpulse: 180,
      surgeForce: 430,
      zones: [
        {
          id: 'zone-north-split',
          label: 'NORTH SPLIT SURGE',
          x: 92,
          y: 126,
          width: 1096,
          height: 184,
          dirX: -1,
          dirY: 0.25,
        },
        {
          id: 'zone-south-split',
          label: 'SOUTH SPLIT SURGE',
          x: 92,
          y: 444,
          width: 1096,
          height: 184,
          dirX: 1,
          dirY: -0.25,
        },
      ],
    };

    return {
      levelId: 3,
      chamberBounds,
      decks,
      chasms,
      coils,
      obstacles,
      blocks,
      theodolite,
      targetBridges: 4,
      sequenceStages,
      activeSequenceStage: 1,
      torqueConfig,
      torqueHazard: null,
      rotatingConfig: null,
      rotatingHazards: [],
      resonanceConfig: null,
      resonanceWindow: null,
      bridges: [],
      repulsions: [],
      misalignments: [],
      occlusions: [],
      sequenceBlocked: [],
      bridgeSummary: null,
      elapsed: 0,
    };
  }

  /**
   * Level 4 - Turbine Chaos: 5-deck interconnected chasm layout, rotating turbine
   * blade hazards, faster unpredictable backspin torque spikes, and time-sensitive
   * bridge resonance window requiring 4 coordinated laser bridges.
   */
  function createLevel4Arena() {
    const chamberBounds = { x: 76, y: 90, width: 1128, height: 566 };

    const decks = [
      { id: 'w-top', label: 'NW INTAKE', x: 90, y: 110, width: 250, height: 204 },
      { id: 'w-bot', label: 'SW INTAKE', x: 90, y: 440, width: 250, height: 204 },
      { id: 'hub', label: 'TURBINE HUB', x: 470, y: 136, width: 340, height: 482 },
      { id: 'e-top', label: 'NE OUTFLOW', x: 940, y: 110, width: 250, height: 204 },
      { id: 'e-bot', label: 'SE OUTFLOW', x: 940, y: 440, width: 250, height: 204 },
    ];

    const chasms = [
      { id: 'chasm-west', x: 340, y: 110, width: 130, height: 534 },
      { id: 'chasm-east', x: 810, y: 110, width: 130, height: 534 },
      { id: 'chasm-west-mid', x: 90, y: 314, width: 250, height: 126 },
      { id: 'chasm-east-mid', x: 940, y: 314, width: 250, height: 126 },
    ];

    const coils = [
      { id: 'coil-chaos-hub', x: 640, y: 377, radius: 40, angle: 0.4, energyLevel: 0, isPier: false },
      { id: 'coil-west-gate', x: 215, y: 377, radius: 34, angle: 1.1, energyLevel: 0, isPier: true },
      { id: 'coil-east-gate', x: 1065, y: 377, radius: 34, angle: 1.9, energyLevel: 0, isPier: true },
    ];

    const blocks = [
      makeBlock({ id: 'l4-wt-pos', deckId: 'w-top', x: 134, y: 182, polarity: POLARITY.POSITIVE }),
      makeBlock({ id: 'l4-wb-neg', deckId: 'w-bot', x: 224, y: 562, polarity: POLARITY.NEGATIVE }),
      makeBlock({
        id: 'l4-hub-nw',
        deckId: 'hub',
        x: 512,
        y: 294,
        polarity: POLARITY.NEGATIVE,
        railAxis: 'y',
        railMin: 220,
        railMax: 306,
      }),
      makeBlock({
        id: 'l4-hub-sw',
        deckId: 'hub',
        x: 512,
        y: 460,
        polarity: POLARITY.POSITIVE,
        railAxis: 'y',
        railMin: 448,
        railMax: 534,
      }),
      makeBlock({
        id: 'l4-hub-ne',
        deckId: 'hub',
        x: 768,
        y: 294,
        polarity: POLARITY.POSITIVE,
        railAxis: 'y',
        railMin: 220,
        railMax: 306,
      }),
      makeBlock({
        id: 'l4-hub-se',
        deckId: 'hub',
        x: 768,
        y: 460,
        polarity: POLARITY.NEGATIVE,
        railAxis: 'y',
        railMin: 448,
        railMax: 534,
      }),
      makeBlock({ id: 'l4-et-neg', deckId: 'e-top', x: 1146, y: 244, polarity: POLARITY.NEGATIVE }),
      makeBlock({ id: 'l4-eb-pos', deckId: 'e-bot', x: 1056, y: 496, polarity: POLARITY.POSITIVE }),
    ];

    const theodolite = {
      x: 405,
      y: 377,
      vx: 0,
      vy: 0,
      radius: 22,
      aimAngle: 0,
      hoveredBlockId: null,
      selectedBlockId: null,
      grabMode: null,
      disruptTimer: 0,
    };

    const rotatingConfig = [
      {
        id: 'rotor-hub',
        x: 640,
        y: 377,
        hubRadius: 40,
        bladeLength: 104,
        bladeThickness: 10,
        bladeCount: 2,
        initialAngle: 0.2,
        angularSpeed: 1.35,
        knockSpeed: 280,
      },
      {
        id: 'rotor-west',
        x: 215,
        y: 377,
        hubRadius: 34,
        bladeLength: 76,
        bladeThickness: 9,
        bladeCount: 2,
        initialAngle: 0.9,
        angularSpeed: -1.65,
        knockSpeed: 240,
      },
      {
        id: 'rotor-east',
        x: 1065,
        y: 377,
        hubRadius: 34,
        bladeLength: 76,
        bladeThickness: 9,
        bladeCount: 2,
        initialAngle: 2.1,
        angularSpeed: -1.65,
        knockSpeed: 240,
      },
    ];

    const torqueConfig = {
      unpredictable: true,
      initialCooldown: 1.4,
      cooldownMin: 1.0,
      cooldownMax: 1.9,
      warningDuration: 1.35,
      surgeDuration: 0.85,
      initialImpulse: 220,
      surgeForce: 520,
      zones: [
        {
          id: 'chaos-north',
          label: 'NORTH INTAKE SPIKE',
          x: 90,
          y: 120,
          width: 1100,
          height: 162,
          dirX: -1,
          dirY: 0.35,
        },
        {
          id: 'chaos-south',
          label: 'SOUTH OUTFLOW SPIKE',
          x: 90,
          y: 472,
          width: 1100,
          height: 162,
          dirX: 1,
          dirY: -0.35,
        },
        {
          id: 'chaos-west',
          label: 'WEST CHASM SHEAR',
          x: 90,
          y: 110,
          width: 256,
          height: 534,
          dirX: 0.3,
          dirY: -1,
        },
        {
          id: 'chaos-east',
          label: 'EAST CHASM SHEAR',
          x: 934,
          y: 110,
          width: 256,
          height: 534,
          dirX: -0.3,
          dirY: 1,
        },
      ],
    };

    const resonanceConfig = {
      duration: 20.0,
      bonusOnBridge: 8.0,
    };

    return {
      levelId: 4,
      chamberBounds,
      decks,
      chasms,
      coils,
      obstacles: [],
      blocks,
      theodolite,
      targetBridges: 4,
      sequenceStages: null,
      activeSequenceStage: null,
      torqueConfig,
      torqueHazard: null,
      rotatingConfig,
      rotatingHazards: [],
      resonanceConfig,
      resonanceWindow: null,
      bridges: [],
      repulsions: [],
      misalignments: [],
      occlusions: [],
      sequenceBlocked: [],
      bridgeSummary: null,
      elapsed: 0,
    };
  }

  function createLevelArena(levelId = 1) {
    if (levelId === 2) return createLevel2Arena();
    if (levelId === 3) return createLevel3Arena();
    if (levelId === 4) return createLevel4Arena();
    return createLevel1Arena();
  }

  Dynamo.POLARITY = POLARITY;
  Dynamo.createCoreArena = createLevel1Arena;
  Dynamo.createLevel1Arena = createLevel1Arena;
  Dynamo.createLevel2Arena = createLevel2Arena;
  Dynamo.createLevel3Arena = createLevel3Arena;
  Dynamo.createLevel4Arena = createLevel4Arena;
  Dynamo.createLevelArena = createLevelArena;
})(window);

/**
 * Handcrafted Level Progression Data for G0940: Loom Micrometer.
 * Levels escalate from introductory two-node calibration to multi-axis
 * precision puzzles with tangled warp thread hazards.
 */

export const LEVELS = [
  {
    id: 1,
    name: 'Two-Node Apprentice Loom',
    difficulty: 'Introductory — Very Easy',
    moveBudget: 12,
    marbleSpawn: { x: 180, y: 215, radius: 13 },
    goal: { x: 1045, y: 352, radius: 26 },
    micrometers: [
      {
        id: 'l1-d1',
        x: 340,
        y: 555,
        radius: 58,
        initialValue: 4.5,
        targetValue: 5.0,
        label: 'ELEV A',
        axis: 'elevation',
        bridgeId: 'l1-b1',
      },
      {
        id: 'l1-d2',
        x: 780,
        y: 555,
        radius: 58,
        initialValue: 5.6,
        targetValue: 5.0,
        label: 'ELEV B',
        axis: 'elevation',
        bridgeId: 'l1-b2',
      },
    ],
    bridges: [
      { id: 'l1-feed', cx: 240, cy: 255, length: 185, angleDeg: 10 },
      {
        id: 'l1-b1',
        cx: 460,
        cy: 295,
        length: 245,
        angleDeg: 8,
        elevationRange: [90, -90],
      },
      {
        id: 'l1-b2',
        cx: 730,
        cy: 330,
        length: 245,
        angleDeg: 8,
        elevationRange: [90, -90],
      },
      { id: 'l1-land', cx: 970, cy: 365, length: 205, angleDeg: 6 },
    ],
    warpThreads: [],
  },
];

/**
 * Handcrafted Level Definitions for G0940: Loom Micrometer.
 * Escalates smoothly from introductory two-node calibration to multi-axis
 * micrometer arrays with tangled warp thread hazards.
 */

export const LEVELS = [
  {
    id: 1,
    name: 'Two-Node Apprentice Loom',
    difficulty: 'Introductory',
    moveBudget: 12,
    marbleStart: { x: 170, y: 210, radius: 13 },
    goal: { x: 1090, y: 390, radius: 26 },
    bridges: [
      { id: 'l1-feed', cx: 255, cy: 260, length: 240, angleDeg: 14 },
      {
        id: 'l1-bridge-a',
        cx: 530,
        cy: 325,
        length: 250,
        angleDeg: 8,
        elevationRange: [90, -90],
      },
      {
        id: 'l1-bridge-b',
        cx: 810,
        cy: 365,
        length: 250,
        angleDeg: 6,
        elevationRange: [90, -90],
      },
      { id: 'l1-landing', cx: 1030, cy: 400, length: 170, angleDeg: 4 },
    ],
    micrometers: [
      {
        id: 'l1-dial-a',
        x: 340,
        y: 560,
        radius: 58,
        initialValue: 4.5,
        targetValue: 5.0,
        label: 'ELEV A',
        axis: 'elevation',
        bridgeId: 'l1-bridge-a',
      },
      {
        id: 'l1-dial-b',
        x: 680,
        y: 560,
        radius: 58,
        initialValue: 5.5,
        targetValue: 5.0,
        label: 'ELEV B',
        axis: 'elevation',
        bridgeId: 'l1-bridge-b',
      },
    ],
    warpThreads: [],
  },
];

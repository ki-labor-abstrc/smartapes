import type { Effects } from "./effects.ts";
import type { Bend } from "./ink.ts";

/** What happens inside each panel, and what escapes from it. */

/** How a cut-out piece of the drawing is moved. */
export interface Move {
  /** Percentages of the panel size. */
  x?: number;
  y?: number;
  rotation?: number;
  scale?: number;
}

export interface Moment {
  /** 0 when the panel enters at the bottom of the screen, 1 when it leaves at the top. */
  progress: number;
  /** Seconds since the page opened. */
  time: number;
  /** Seconds since the reader started seeing the panel. */
  seen: number;
}

export interface Stage extends Moment {
  effects: Effects;
  /** Seconds since the previous frame. */
  delta: number;
  /** Turns percentages of the panel into effect units. */
  at: (x: number, y: number) => { x: number; y: number };
}

export interface Scene {
  /** Only for what sways by itself, such as smoke or hair. Bodies and scenery stay as drawn. */
  bends?: readonly Bend[];
  /** Cut-outs, by name. Those left out stay as drawn. */
  move?: (moment: Moment) => Record<string, Move>;
  /** Where the paper under a cut-out is copied from, as a shift in percentages. Blank if unset. */
  patch?: { x: number; y: number };
  /** Point each cut-out turns and grows around, as percentages of the panel. */
  pivots?: Record<string, readonly [x: number, y: number]>;
  /** How far into the next drawing it has turned. */
  morph?: (progress: number) => number;
  /** Tremble of the whole drawing, in thousandths of the width. */
  shake?: number;
  /** Runs on every frame. */
  play?: (stage: Stage) => void;
  /** Runs when the panel reaches a point of the screen, and again every few seconds. */
  beat?: { at: number; every?: number; run: (stage: Stage) => void; jolt?: number };
  /** Room around the frame for what escapes, relative to the panel width. */
  bleed?: number;
}

const clamp = (value: number) => Math.min(1, Math.max(0, value));
const between = (value: number, from: number, to: number) => clamp((value - from) / (to - from));
const easeOut = (t: number) => 1 - (1 - t) ** 3;
/** Overshoots a little before settling, like something that pops up. */
const pop = (t: number) => (t === 0 ? 0 : 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2);
const random = (from: number, to: number) => from + Math.random() * (to - from);
/** True about `rate` times per second. */
const often = (rate: number, delta: number) => Math.random() < rate * delta;

/** Wind crossing the panel from side to side, in and out of its frame. */
const wind = ({ effects, delta, at }: Stage, rate: number, top: number, bottom: number) => {
  // Mostly loose dirt: a few curls of air are enough.
  if (often(rate * 0.2, delta)) {
    effects.add({
      kind: "gust",
      ...at(random(-14, 72), random(top, bottom)),
      vx: random(120, 260),
      size: random(260, 460),
      life: random(1.1, 1.8),
    });
  }
  if (often(rate * 1.6, delta)) {
    effects.add({
      kind: "clod",
      ...at(-8, random(top, bottom)),
      vx: random(520, 900),
      vy: random(-60, 40),
      gravity: 40,
      size: random(2, 5),
      spin: 6,
      life: 2,
    });
  }
};

/** Lines bursting from a point, as when a comic wants you to look right there. */
const flash = (
  { effects, at }: Stage,
  x: number,
  y: number,
  inner: number,
  outer: number,
  count: number,
) => {
  const center = at(x, y);
  for (let i = 0; i < count; i++) {
    const angle = ((i + random(-0.3, 0.3)) / count) * Math.PI * 2;
    const start = inner * random(0.9, 1.15);
    effects.add({
      kind: "ray",
      x: center.x + Math.cos(angle) * start,
      y: center.y + Math.sin(angle) * start,
      rotation: angle,
      size: (outer - inner) * random(0.6, 1),
      life: random(0.45, 0.7),
    });
  }
};

/** From where each head leans in, once the news has spread. */
const circle: Record<string, readonly [x: number, y: number]> = {
  topLeft: [-9, -12],
  topRight: [10, -11],
  right: [12, 3],
  bottomLeft: [-12, 8],
  bottom: [0, 13],
};

/** Where each drawn sheet of paper is thrown, and how much it turns. */
const papers: readonly (readonly [x: number, y: number, rotation: number])[] = [
  [-34, -52, -70],
  [-14, -64, 55],
  [10, -70, -40],
  [30, -58, 75],
  [6, 48, 35],
  [32, 44, -60],
  [-30, 46, 50],
];

export const scenes: Record<string, Scene> = {
  // The ship comes down through the top of the frame and keeps burning.
  "01-falling-star": {
    patch: { x: -7.5, y: 0 },
    move: ({ seen, time }) => {
      const fallen = between(seen, 0.3, 1.9) ** 2;
      const tremble = fallen === 1 ? 0.12 : 0;
      return {
        comet: {
          x: -31 * (1 - fallen) + Math.sin(time * 47) * tremble,
          y: -51 * (1 - fallen) + Math.sin(time * 39) * tremble * 2,
        },
      };
    },
    play: ({ effects, delta, seen, at }) => {
      if (seen > 1.8 && often(16, delta)) {
        effects.add({
          kind: "clod",
          ...at(random(59, 62), random(31, 37)),
          vx: random(-260, -120),
          vy: random(-230, -110),
          size: random(1.5, 4),
          life: random(0.4, 0.9),
        });
      }
    },
  },
  "02-meteor": {
    bleed: 0.25,
    shake: 5,
    // The air rushes past, up and to the left, as the ship dives.
    play: ({ effects, delta, at }) => {
      if (often(15, delta)) {
        const side = Math.random() < 0.5;
        effects.add({
          kind: "streak",
          ...(side ? at(random(20, 125), 112) : at(118, random(10, 110))),
          vx: -1500,
          vy: -1500,
          rotation: Math.PI / 4,
          size: random(90, 260),
          life: 1,
        });
      }
      if (often(9, delta)) {
        effects.add({
          kind: "clod",
          ...at(random(35, 75), random(30, 65)),
          vx: random(-900, -500),
          vy: random(-900, -500),
          size: random(4, 11),
          life: 0.9,
        });
      }
    },
  },
  // The blow lands and the hillside flies out of the frame.
  "03-impact": {
    bleed: 1.5,
    beat: {
      at: 0.34,
      every: 4,
      jolt: 22,
      run: ({ effects, at }) => {
        for (let i = 0; i < 24; i++) {
          const angle = random(-Math.PI * 0.95, -Math.PI * 0.05);
          const speed = random(1300, 3100);
          effects.add({
            kind: "rock",
            ...at(random(40, 68), 68),
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            gravity: 3400,
            size: random(16, 74),
            spin: random(-9, 9),
            life: random(1.4, 2.2),
          });
        }
        for (let i = 0; i < 12; i++) {
          effects.add({
            kind: "dust",
            ...at(random(25, 85), random(66, 76)),
            vx: random(-420, 420),
            vy: random(-300, -40),
            size: random(90, 190),
            life: random(0.9, 1.7),
            delay: random(0, 0.15),
          });
        }
      },
    },
    play: ({ effects, delta, at }) => {
      if (often(5, delta)) {
        effects.add({
          kind: "clod",
          ...at(random(35, 75), 68),
          vx: random(-500, 500),
          vy: random(-1100, -500),
          gravity: 1700,
          size: random(5, 14),
          life: 1.3,
        });
      }
    },
  },
  "04-crash": {
    bleed: 0.8,
    // Only the smoke. The wreck and the hill stay still.
    bends: [
      { x: 65, y: 14, r: 22, dx: 3.5, dy: 0.5, speed: 0.25 },
      { x: 16, y: 32, r: 18, dx: -3, dy: 0.5, speed: 0.28, phase: 0.5 },
      { x: 92, y: 36, r: 18, dx: 3, dy: 0.5, speed: 0.26, phase: 0.2 },
    ],
    play: ({ effects, delta, at }) => {
      if (often(3.2, delta)) {
        const [x, y] = (
          [
            [18, 50],
            [58, 34],
            [72, 40],
            [92, 48],
            [36, 32],
          ] as const
        )[Math.floor(Math.random() * 5)]!;
        effects.add({
          kind: "smoke",
          ...at(x, y),
          vx: random(-40, 90),
          vy: random(-420, -240),
          size: random(300, 620),
          life: random(2, 3.4),
        });
      }
      if (often(1.2, delta)) {
        effects.add({
          kind: "dust",
          ...at(random(20, 80), 64),
          vx: random(-60, 60),
          vy: random(-160, -60),
          size: random(40, 100),
          life: 1.6,
        });
      }
    },
  },
  // They walk into the wind, and the wind does not stop at the frame.
  "05-witnesses": {
    bleed: 0.14,
    play: (stage) => wind(stage, 3.4, 4, 98),
  },
  // One place, a whole civilisation: the city grows out of the valley as you scroll.
  "06-valley": {
    bleed: 0.08,
    // Whole by the middle of the screen, so there is time to look at it before it leaves.
    morph: (progress) => between(progress, 0.26, 0.5),
    play: ({ effects, delta, progress, at }) => {
      const building = progress > 0.26 && progress < 0.52;
      if (building && often(9, delta)) {
        effects.add({
          kind: "dust",
          ...at(random(3, 97), random(82, 100)),
          vx: random(-30, 30),
          vy: random(-70, -25),
          size: random(14, 34),
          life: random(0.8, 1.5),
        });
      }
      if (building && often(5, delta)) {
        effects.add({
          kind: "rock",
          ...at(random(3, 97), 90),
          vx: random(-90, 90),
          vy: random(-330, -190),
          gravity: 560,
          size: random(4, 9),
          spin: random(-6, 6),
          life: 1.3,
        });
      }
    },
  },
  "08-classroom": {},
  "09-commuters": {
    bleed: 0.1,
    // One heavy step at a time, further along the more you scroll.
    move: ({ progress, time }) => ({
      line: { x: -5 + progress * 10, y: -Math.abs(Math.sin(time * Math.PI * 1.6)) * 1.1 },
    }),
    play: ({ effects, delta, at }) => {
      if (often(4, delta)) {
        effects.add({
          kind: "dust",
          ...at(random(5, 90), random(87, 91)),
          vx: random(-90, -30),
          vy: random(-40, -10),
          size: random(12, 28),
          life: 0.9,
        });
      }
    },
  },
  "10-outburst": {
    bleed: 0.2,
    shake: 2.5,
    move: ({ progress }) => {
      const thrown = between(progress, 0.4, 0.92) ** 0.8;
      return Object.fromEntries(
        papers.map(([x, y, rotation], i) => [
          `paper${i + 1}`,
          { x: x * thrown, y: y * thrown, rotation: rotation * thrown },
        ]),
      );
    },
    beat: {
      at: 0.4,
      jolt: 16,
      run: (stage) => flash(stage, 50, 45, 300, 760, 26),
    },
    play: ({ effects, delta, progress, at }) => {
      if (progress > 0.35 && often(5, delta)) {
        const angle = random(-Math.PI, 0);
        const speed = random(300, 620);
        effects.add({
          kind: "paper",
          ...at(random(20, 80), random(18, 45)),
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          gravity: 330,
          size: random(34, 62),
          rotation: random(0, 6),
          spin: random(-3, 3),
          life: random(2, 3.2),
        });
      }
    },
  },
  "11-awakening": {
    bleed: 0.2,
    // Only the hair, in the wind.
    bends: [
      { x: 72, y: 11, r: 20, dx: 2.8, dy: 1, speed: 0.4 },
      { x: 78, y: 25, r: 14, dx: 2.2, dy: 0.7, speed: 0.45, phase: 0.3 },
    ],
    play: (stage) => wind(stage, 1.7, 3, 80),
  },
  "12-hand": {},
  "13-cells": {},
  "14-cell": {},
  "15-dna": {
    // A wave travelling along the strand.
    bends: [8, 22, 36, 50, 64, 78, 92].map((x, i) => ({
      x,
      y: 12 + i * 12,
      r: 17,
      dx: 0.8,
      dy: 2.4,
      speed: 0.3,
      phase: -i * 0.17,
    })),
    play: ({ effects, delta, at }) => {
      if (often(9, delta)) {
        effects.add({
          kind: "mote",
          ...at(random(4, 96), random(6, 94)),
          vx: random(-14, 14),
          vy: random(-26, -8),
          size: random(1.5, 4.5),
          life: random(1.4, 2.6),
        });
      }
    },
  },
  "16-realization": {
    bleed: 0.1,
    pivots: { bubble: [23, 26] },
    move: ({ progress, time }) => ({
      bubble: {
        scale: pop(between(progress, 0.4, 0.48)),
        rotation: Math.sin(time * 5) * 2,
      },
    }),
    beat: { at: 0.42, run: (stage) => flash(stage, 47, 42, 330, 760, 34) },
  },
  // Always running. The scroll only decides how far it gets.
  "17-sprint": {
    bleed: 0.12,
    move: ({ progress, time }) => ({
      runner: {
        x: -11 + progress * 27,
        y: -Math.abs(Math.sin(time * Math.PI * 2.1)) * 3.4,
        rotation: Math.sin(time * Math.PI * 4.2) * 1.1,
      },
    }),
    play: ({ effects, delta, progress, at }) => {
      if (often(24, delta)) {
        effects.add({
          kind: "streak",
          ...at(random(60, 112), random(4, 96)),
          vx: random(-2300, -1500),
          size: random(120, 340),
          life: random(0.4, 0.7),
        });
      }
      if (often(13, delta)) {
        effects.add({
          kind: "dust",
          ...at(random(6, 24) + progress * 27, random(88, 93)),
          vx: random(-420, -200),
          vy: random(-120, -30),
          size: random(16, 46),
          life: random(0.5, 1),
        });
      }
    },
  },
  "18-gathering": {
    move: ({ progress }) => ({
      speaker: { x: -9 * (1 - easeOut(between(progress, 0.1, 0.48))) },
    }),
  },
  "19-circle": {
    bleed: 0.1,
    pivots: { bubble: [73, 52] },
    move: ({ progress, time }) => {
      const away = 1 - easeOut(between(progress, 0.12, 0.44));
      const heads = Object.entries(circle).map(([name, [x, y]]): [string, Move] => [
        name,
        { x: x * away, y: y * away },
      ]);
      return {
        ...Object.fromEntries(heads),
        bubble: {
          scale: pop(between(progress, 0.42, 0.49)),
          rotation: Math.sin(time * 4) * 1.6,
        },
      };
    },
    beat: { at: 0.44, run: (stage) => flash(stage, 53, 44, 170, 460, 26) },
  },
  "20-planting": {
    bleed: 0.12,
    // Every stroke of the shovel throws some earth.
    beat: {
      at: 0.15,
      every: 1.667,
      run: ({ effects, at }) => {
        for (let i = 0; i < 11; i++) {
          effects.add({
            kind: Math.random() < 0.3 ? "rock" : "clod",
            ...at(random(58, 70), 92),
            vx: random(-260, 420),
            vy: random(-900, -420),
            gravity: 1500,
            size: random(5, 15),
            spin: random(-8, 8),
            life: 1.5,
          });
        }
      },
    },
  },
  "21-helping": {},
  "22-reaching": {
    bleed: 0.08,
    move: ({ progress }) => {
      const apart = 1 - easeOut(between(progress, 0.08, 0.52));
      return { left: { x: -10 * apart }, right: { x: 10 * apart } };
    },
    beat: { at: 0.5, run: (stage) => flash(stage, 47.3, 46, 45, 190, 18) },
  },
  "23-ascent": {
    bleed: 0.12,
    // Only the hair, in the wind.
    bends: [{ x: 90, y: 31, r: 16, dx: 2.8, dy: 0.6, speed: 0.4 }],
    play: ({ effects, delta, at }) => {
      // Exhaust pouring out of the engine.
      if (often(20, delta)) {
        effects.add({
          kind: "streak",
          ...at(random(53, 58), random(6.2, 7.6)),
          vx: random(500, 900),
          vy: random(0, 60),
          rotation: 0.06,
          size: random(40, 130),
          life: random(0.4, 0.8),
        });
      }
      if (often(6, delta)) {
        effects.add({
          kind: "dust",
          ...at(random(53, 57), random(6, 8)),
          vx: random(260, 520),
          vy: random(-10, 60),
          size: random(10, 30),
          life: random(0.7, 1.3),
        });
      }
      if (often(16, delta)) {
        effects.add({
          kind: "mote",
          ...at(random(2, 98), random(1, 99)),
          size: random(1.5, 4),
          life: random(0.8, 2),
        });
      }
    },
  },
};

/** A corner of a cut-out, as percentages of the panel. */
export type Point = readonly [x: number, y: number];

/** A part of the drawing that can move on its own. It is cut from the original art. */
export interface Piece {
  name: string;
  outline: readonly Point[];
}

/** How a panel hangs while its row is away from the middle of the screen. */
export interface Rail {
  /** How strongly it is pushed away. Later panels of a row pull more, so they lock last. */
  pull: number;
  /** In degrees. */
  tilt: number;
  /** In pixels, on a 1440 px wide screen. Panels that share a row spread outwards. */
  nudge: number;
}

export interface Panel {
  file: string;
  alt: string;
  rail: Rail;
  pieces?: readonly Piece[];
  /**
   * Set on a panel that is told inside the previous one, which turns into it. It is only
   * laid out on its own when nothing can move.
   */
  merged?: boolean;
}

/** The comic, in reading order. What happens in each panel is in `comic/scenes.ts`. */
export const story: readonly Panel[] = [
  {
    file: "01-falling-star",
    alt: "A burning object falls from the sky towards a mountain range.",
    pieces: [
      {
        name: "comet",
        outline: [
          [35.8, 0],
          [39.8, 0],
          [50.2, 14],
          [60.3, 27.5],
          [61.6, 31],
          [63, 30],
          [64.4, 37.5],
          [62.8, 42.4],
          [60.3, 41.4],
          [57, 38],
          [47, 20],
        ],
      },
    ],
    rail: { pull: 0.15, tilt: 1.25, nudge: 0 },
  },
  {
    file: "02-meteor",
    alt: "Close-up of the object: an angular ship wrapped in flames.",
    rail: { pull: 0.2, tilt: -3, nudge: 22 },
  },
  {
    file: "03-impact",
    alt: "The ship hits a hillside and debris bursts outwards.",
    rail: { pull: 0.31, tilt: 3, nudge: 0 },
  },
  {
    file: "04-crash",
    alt: "The wreck stands on the hill, smoking.",
    rail: { pull: 0.45, tilt: -4.5, nudge: 22 },
  },
  {
    file: "05-witnesses",
    alt: "Apes in flight suits walk away from the wreck in a long line.",
    rail: { pull: 0.2, tilt: 1.5, nudge: 0 },
  },
  {
    file: "06-valley",
    alt: "The sun rises over a valley with a river and a small settlement.",
    rail: { pull: 0.15, tilt: -0.8, nudge: -22 },
  },
  {
    file: "07-city",
    alt: "The same valley, now covered by a dense city.",
    merged: true,
    rail: { pull: 0.06, tilt: 0, nudge: 22 },
  },
  {
    file: "08-classroom",
    alt: "Bored young apes slump over their school desks.",
    rail: { pull: 0, tilt: 0, nudge: 0 },
  },
  {
    file: "09-commuters",
    alt: "Apes in suits trudge to work in single file, heads down.",
    rail: { pull: 0, tilt: 0, nudge: 0 },
    pieces: [
      {
        name: "line",
        outline: [
          [0.6, 1],
          [99.4, 1],
          [99.4, 99],
          [0.6, 99],
        ],
      },
    ],
  },
  {
    file: "10-outburst",
    alt: "Office apes scream at each other while papers fly around them.",
    rail: { pull: 0.18, tilt: -1.75, nudge: 0 },
    pieces: [
      {
        name: "paper1",
        outline: [
          [3.7, 22.5],
          [4, 18.5],
          [6.8, 12.2],
          [11, 6.6],
          [12.2, 6.6],
          [12.6, 20.4],
          [11.2, 21.4],
          [7.7, 26.2],
          [6.6, 25.4],
          [4.3, 22.8],
        ],
      },
      {
        name: "paper2",
        outline: [
          [24.6, 12],
          [32.2, 12.3],
          [33, 17],
          [32.4, 22],
          [28.9, 27.6],
          [22.6, 26.9],
          [22.8, 25],
          [25.6, 18],
        ],
      },
      {
        name: "paper3",
        outline: [
          [47, 20.2],
          [47, 17.6],
          [55.7, 10.9],
          [65.3, 10.9],
          [65.2, 12.5],
          [56.2, 22],
          [55, 21],
        ],
      },
      {
        name: "paper4",
        outline: [
          [63.6, 21.5],
          [69.3, 8.7],
          [70.2, 8.6],
          [75.2, 17.5],
          [73.9, 25.8],
          [72.8, 25],
          [68.5, 21.5],
        ],
      },
      {
        name: "paper5",
        outline: [
          [43.9, 82],
          [54.7, 77],
          [61.2, 83.9],
          [50, 89.8],
        ],
      },
      {
        name: "paper6",
        outline: [
          [79.4, 87.4],
          [80.4, 85.6],
          [86.7, 83.6],
          [92, 84.8],
          [95.2, 87.6],
          [89.2, 94],
          [83, 91.2],
        ],
      },
      {
        name: "paper7",
        outline: [
          [2.6, 92.4],
          [5.6, 86.6],
          [12.2, 81.6],
          [17.4, 87.2],
          [15.6, 89.6],
          [16.8, 96.2],
          [17.6, 98.7],
          [6.2, 98.9],
          [6.6, 94],
        ],
      },
    ],
  },
  {
    file: "11-awakening",
    alt: "A wild-haired ape crouches alone and looks at its raised hand.",
    rail: { pull: 0.21, tilt: 1.25, nudge: 9 },
  },
  { file: "12-hand", alt: "The open palm of the hand.", rail: { pull: 0.3, tilt: 3.5, nudge: 9 } },
  {
    file: "13-cells",
    alt: "The skin seen up close: a tissue of cells.",
    rail: { pull: 0.425, tilt: -3.5, nudge: 9 },
  },
  {
    file: "14-cell",
    alt: "A single cell and its nucleus.",
    rail: { pull: 0.17, tilt: -2.5, nudge: 20 },
  },
  {
    file: "15-dna",
    alt: "A strand of DNA crosses the darkness.",
    rail: { pull: 0.275, tilt: 3, nudge: 20 },
  },
  {
    file: "16-realization",
    alt: "The ape's eyes light up as it understands something.",
    rail: { pull: 0.2, tilt: 1.1, nudge: 0 },
    pieces: [
      {
        name: "bubble",
        outline: [
          [6.5, 2.5],
          [18.8, 4],
          [19.3, 17.5],
          [22.6, 24],
          [22.6, 26.5],
          [18, 24.5],
          [12.8, 26.5],
          [6.5, 21.5],
        ],
      },
    ],
  },
  {
    file: "17-sprint",
    alt: "The ape sprints on all fours to tell the others.",
    rail: { pull: 0.2, tilt: -1.3, nudge: -22 },
    pieces: [
      {
        name: "runner",
        outline: [
          [0.6, 1],
          [99.4, 1],
          [99.4, 99],
          [0.6, 99],
        ],
      },
    ],
  },
  {
    file: "18-gathering",
    alt: "It explains its discovery to a group sitting around it.",
    rail: { pull: 0.12, tilt: 0.8, nudge: 0 },
    pieces: [
      {
        name: "speaker",
        outline: [
          [9, 90.5],
          [9, 2],
          [39.6, 2],
          [39.6, 56],
          [37.2, 60],
          [37, 82.5],
          [28, 88],
          [13, 91],
        ],
      },
    ],
  },
  {
    file: "19-circle",
    alt: "Seen from below, the whole group leans in, eyes shining.",
    rail: { pull: 0.18, tilt: 1.3, nudge: 0 },
    pieces: [
      {
        name: "topLeft",
        outline: [
          [0.5, 0.6],
          [54.8, 0.6],
          [54.8, 12],
          [51.8, 16],
          [51.3, 27],
          [46.6, 37],
          [38, 42.2],
          [27, 42],
          [14, 35],
          [7, 30.8],
          [0.5, 24.8],
        ],
      },
      {
        name: "topRight",
        outline: [
          [62, 0.6],
          [99.5, 0.6],
          [99.5, 27.5],
          [94, 33],
          [92.3, 38.8],
          [84.5, 41.8],
          [79.5, 41.4],
          [77.2, 40.2],
          [76.8, 42.8],
          [74.4, 42.4],
          [67.6, 32.8],
          [60.6, 26.4],
          [58.8, 20],
          [56.8, 14],
          [57.2, 12.6],
          [60, 16],
          [60.3, 9],
        ],
      },
      {
        name: "right",
        outline: [
          [99.5, 28],
          [94.3, 33.5],
          [92.6, 39],
          [89, 41],
          [84, 45],
          [84, 50],
          [79, 57],
          [77, 65],
          [77, 69],
          [75.4, 71.3],
          [80.5, 72],
          [84.2, 75],
          [85.6, 80],
          [84.6, 87],
          [83.6, 92],
          [83.6, 99.4],
          [99.5, 99.4],
        ],
      },
      {
        name: "bottomLeft",
        outline: [
          [0.5, 62.5],
          [4, 62.5],
          [8, 60.5],
          [14, 59],
          [23.5, 59],
          [29.5, 67],
          [31.5, 75],
          [32.2, 80.5],
          [34.6, 83],
          [34.2, 88],
          [31, 93.2],
          [28, 93.5],
          [24.5, 99.4],
          [0.5, 99.4],
        ],
      },
      {
        name: "bottom",
        outline: [
          [75.2, 71.6],
          [80.5, 72.2],
          [84, 75],
          [85.4, 80],
          [84.4, 87],
          [82, 92],
          [82.6, 99.4],
          [38, 99.4],
          [37, 96],
          [34.5, 90],
          [34.8, 83],
          [37, 80.3],
          [39.4, 80],
          [40.3, 73],
          [44, 67],
          [50, 62],
          [58, 59.5],
          [62, 60],
          [69.5, 65],
        ],
      },
      {
        name: "bubble",
        outline: [
          [43.6, 45],
          [49.5, 33.5],
          [52.7, 31.6],
          [60.6, 35],
          [63.5, 42],
          [63.4, 46.5],
          [65.2, 48.4],
          [67.6, 47],
          [74, 51.6],
          [71.9, 54.4],
          [67, 52],
          [63, 53],
          [59.7, 50.5],
          [54.6, 55.9],
          [46.5, 53.2],
        ],
      },
    ],
  },
  {
    file: "20-planting",
    alt: "Two apes plant a tree together.",
    rail: { pull: 0.16, tilt: -2.5, nudge: 15 },
  },
  {
    file: "21-helping",
    alt: "Two apes help a fallen companion get back up.",
    rail: { pull: 0.24, tilt: 2.5, nudge: 15 },
  },
  {
    file: "22-reaching",
    alt: "Two soldiers from opposite sides reach out to each other.",
    rail: { pull: 0.17, tilt: -0.9, nudge: 0 },
    pieces: [
      {
        name: "left",
        outline: [
          [0.5, 1],
          [40, 1],
          [40, 30],
          [47.25, 30],
          [47.25, 99],
          [0.5, 99],
        ],
      },
      {
        name: "right",
        outline: [
          [40, 1],
          [99.5, 1],
          [99.5, 99],
          [47.25, 99],
          [47.25, 30],
          [40, 30],
        ],
      },
    ],
  },
  {
    file: "23-ascent",
    alt: "The ape raises its hand to a ship that takes off among the planets, with everyone beside it.",
    rail: { pull: 0.11, tilt: 0.4, nudge: 0 },
  },
];

/** The original page: rows, made of columns, made of panels. Merged panels have no place. */
export const rows: readonly (readonly (readonly number[])[])[] = [
  [[0]],
  [[1], [2], [3]],
  [[4]],
  [[5]],
  [[7], [8]],
  [[9]],
  [[10], [11, 12]],
  [[13], [14]],
  [[15]],
  [[16]],
  [[17]],
  [[18]],
  [[19], [20]],
  [[21]],
  [[22]],
];

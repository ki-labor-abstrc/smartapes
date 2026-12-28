import { describe, expect, test } from "bun:test";
import { Effects } from "../src/comic/effects.ts";
import { MAX_BENDS } from "../src/comic/ink.ts";
import { growth, poseAt, type Box } from "../src/comic/rail.ts";
import { scenes } from "../src/comic/scenes.ts";
import { rows, story } from "../src/data/story.ts";

const aspects = [
  2.32, 1.016, 0.492, 0.492, 1.887, 3.098, 3.426, 1.151, 1.143, 1.532, 0.736, 1.502, 1.502, 1.605,
  1.6, 1.648, 2.411, 2.83, 1.184, 1.396, 1.396, 2.167, 0.619,
];

/** The page as the browser lays it out, for a given width. */
function layOut(width: number, gutter: number): Box[] {
  const boxes: Box[] = [];
  let top = 100;
  for (const row of rows) {
    // Every column is as tall as the row, so widths follow from the aspect ratios.
    const shape = row.map((column) => {
      const slope = column.reduce((sum, id) => sum + 1 / aspects[id]!, 0);
      return { column, slope, gaps: gutter * (column.length - 1) };
    });
    const free = width - gutter * (row.length - 1);
    const height =
      (free + shape.reduce((sum, { slope, gaps }) => sum + gaps / slope, 0)) /
      shape.reduce((sum, { slope }) => sum + 1 / slope, 0);
    let left = 0;
    for (const { column, slope, gaps } of shape) {
      const columnWidth = (height - gaps) / slope;
      let y = top;
      for (const id of column) {
        boxes[id] = { left, top: y, width: columnWidth, height: columnWidth / aspects[id]! };
        y += boxes[id].height + gutter;
      }
      left += columnWidth + gutter;
    }
    top += height + gutter;
  }
  return boxes;
}

describe("rows", () => {
  test("hold every panel once, in reading order, except merged ones", () => {
    const told = story.flatMap(({ merged }, i) => (merged ? [] : [i]));
    expect(rows.flat(2)).toEqual(told);
  });

  const screens = [
    { name: "desktop", width: 1297, gutter: 12, screen: 900, scale: 1 },
    { name: "phone", width: 358, gutter: 8, screen: 844, scale: 0.35 },
  ];

  test.each(screens)("never let panels touch on $name", ({ width, gutter, screen, scale }) => {
    const boxes = layOut(width, gutter);
    const end = boxes.at(-1)!.top + boxes.at(-1)!.height;
    for (let scroll = 0; scroll < end; scroll += 23) {
      const poses = poseAt(boxes, scroll, screen, scale);
      const placed = rows.flat(2).map((i) => {
        const box = boxes[i]!;
        const { x, y, rotation } = poses[i]!;
        const extra = growth(box, rotation);
        return {
          left: box.left + x - extra.x,
          right: box.left + box.width + x + extra.x,
          top: box.top + y - extra.y,
          bottom: box.top + box.height + y + extra.y,
        };
      });
      placed.forEach((a, i) =>
        placed.slice(i + 1).forEach((b) => {
          const apart = Math.max(
            b.left - a.right,
            a.left - b.right,
            b.top - a.bottom,
            a.top - b.bottom,
          );
          expect(apart).toBeGreaterThan(gutter - 0.01);
        }),
      );
    }
  });

  test("lock into the original page while they cross the middle", () => {
    const boxes = layOut(1297, 12);
    boxes.forEach(({ top, height }, i) => {
      const pose = poseAt(boxes, top + height / 2 - 450, 900, 1)[i]!;
      expect(Math.abs(pose.x) + Math.abs(pose.y) + Math.abs(pose.rotation)).toBeCloseTo(0);
    });
  });
});

const moment = { time: 0, seen: 10 };

describe("scenes", () => {
  test("cover every panel", () => {
    const files = story.filter(({ merged }) => !merged).map(({ file }) => file);
    expect(Object.keys(scenes).toSorted()).toEqual(files.toSorted());
  });

  test("only bend what really sways: smoke, hair and the strand of DNA", () => {
    const bent = Object.entries(scenes).filter(([, { bends }]) => bends);
    expect(bent.map(([file]) => file)).toEqual(["04-crash", "11-awakening", "15-dna", "23-ascent"]);
    for (const [, { bends }] of bent) expect(bends!.length).toBeWithin(1, MAX_BENDS + 1);
  });

  test("only move pieces that exist, and move all of them", () => {
    for (const { file, pieces = [] } of story) {
      const moved = Object.keys(scenes[file]?.move?.({ ...moment, progress: 0.5 }) ?? {});
      expect(moved.toSorted()).toEqual(pieces.map(({ name }) => name).toSorted());
    }
  });

  test.each(["18-gathering", "19-circle", "22-reaching"])("%s ends as it was drawn", (file) => {
    const moves = scenes[file]!.move!({ ...moment, progress: 0.55 });
    for (const { x = 0, y = 0, scale = 1 } of Object.values(moves)) {
      expect(x).toBeCloseTo(0);
      expect(y).toBeCloseTo(0);
      expect(scale).toBeCloseTo(1);
    }
  });

  test("the valley starts empty and is a whole city by the middle of the screen", () => {
    const { morph } = scenes["06-valley"]!;
    expect(morph!(0.2)).toBe(0);
    expect(morph!(0.38)).toBeWithin(0.3, 0.7);
    expect(morph!(0.5)).toBe(1);
  });
});

describe("effects", () => {
  const at = (x: number, y: number) => ({ x: x * 10, y: y * 20 });

  test("the impact throws rocks out of its frame, and they come to an end", () => {
    const effects = new Effects();
    scenes["03-impact"]!.beat!.run({ ...moment, progress: 0.4, delta: 0.016, effects, at });
    const rocks = effects.particles.filter(({ kind }) => kind === "rock");
    expect(rocks.length).toBeGreaterThan(10);
    let escaped = false;
    for (let i = 0; i < 240; i++) {
      effects.step(1 / 60);
      escaped ||= rocks.some(({ x }) => x < 0 || x > 1000);
    }
    expect(escaped).toBe(true);
    expect(effects.particles).toHaveLength(0);
  });

  test("never pile up, however long a panel is watched", () => {
    for (const { play } of Object.values(scenes)) {
      const effects = new Effects();
      for (let i = 0; i < 1200; i++) {
        play?.({ ...moment, progress: 0.5, delta: 1 / 60, effects, at });
        effects.step(1 / 60);
      }
      expect(effects.particles.length).toBeLessThan(100);
    }
  });
});

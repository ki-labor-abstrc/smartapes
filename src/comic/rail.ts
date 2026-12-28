import { rows, story } from "../data/story.ts";

/** Where a panel sits on the page while nothing moves it. */
export interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface Pose {
  x: number;
  y: number;
  /** In degrees. */
  rotation: number;
}

/** Distance from the middle of the screen, in screens, at which a row is fully loose. */
const REACH = 0.48;

/** How much a rectangle grows on each side of its axis when it is tilted. */
export function growth({ width, height }: Box, rotation: number) {
  const angle = (Math.abs(rotation) * Math.PI) / 180;
  const [sin, cos] = [Math.sin(angle), Math.cos(angle)];
  return {
    x: (width * cos + height * sin - width) / 2,
    y: (width * sin + height * cos - height) / 2,
  };
}

/**
 * Places every panel for a scroll position. Rows hang loose away from the middle of the
 * screen and lock into the original page as they cross it. Gutters may open but never
 * close: each panel clears the tilted corners of the ones before it.
 */
export function poseAt(
  boxes: readonly Box[],
  scroll: number,
  screen: number,
  scale: number,
): Pose[] {
  const middle = scroll + screen / 2;
  const reach = screen * REACH;
  const poses = boxes.map((): Pose => ({ x: 0, y: 0, rotation: 0 }));

  const looseness = rows.map((row) => {
    const panels = row.flat().map((id) => boxes[id]!);
    const top = Math.min(...panels.map((box) => box.top));
    const bottom = Math.max(...panels.map((box) => box.top + box.height));
    const distance = top > middle ? top - middle : bottom < middle ? bottom - middle : 0;
    const linear = Math.max(-1, Math.min(1, distance / reach));
    // Softened around zero, so rows settle instead of stopping dead.
    return Math.sign(linear) * Math.abs(linear) ** 1.15;
  });

  const place = (rowIndex: number, side: 1 | -1, cleared: number) => {
    const loose = looseness[rowIndex]!;
    const amount = Math.abs(loose);
    const row = rows[rowIndex]!;
    let farthest = cleared;

    row.forEach((column) => {
      let limit = cleared;
      for (const id of side > 0 ? column : column.toReversed()) {
        const { pull, tilt } = story[id]!.rail;
        const pose = poses[id]!;
        pose.rotation = tilt * loose;
        const extra = growth(boxes[id]!, pose.rotation).y;
        const shift = Math.max(pull * reach * amount, limit + extra);
        pose.y = shift * side;
        limit = shift + extra;
      }
      farthest = Math.max(farthest, limit);
    });

    // Columns spread from the centre of the row, clearing each other's corners.
    const spread = (column: readonly number[]) => {
      const grown = column.map((id) => growth(boxes[id]!, poses[id]!.rotation).x);
      return Math.max(...grown);
    };
    const nudge = (id: number) => story[id]!.rail.nudge * scale;
    if (row.length === 1) {
      for (const id of row[0]!) poses[id]!.x = nudge(id) * loose;
    } else {
      const center = (row.length - 1) / 2;
      row.forEach((column, index) => {
        const direction = Math.sign(index - center);
        const anchor = row.length % 2 ? spread(row[center]!) : 0;
        for (const id of column) {
          poses[id]!.x = direction * (nudge(id) * amount + anchor + spread(column));
        }
      });
    }
    return farthest;
  };

  let cleared = 0;
  looseness.forEach((loose, index) => {
    if (loose >= 0 && (loose > 0 || cleared > 0)) cleared = place(index, 1, cleared);
  });
  cleared = 0;
  for (let index = rows.length - 1; index >= 0; index--) {
    if (looseness[index]! < 0) cleared = place(index, -1, cleared);
  }
  return poses;
}

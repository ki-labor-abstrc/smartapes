import gsap from "gsap";
import { story, type Point } from "../data/story.ts";
import { Effects } from "./effects.ts";
import { InkPress, type Drawing } from "./ink.ts";
import { poseAt, type Box } from "./rail.ts";
import { scenes, type Move, type Scene } from "./scenes.ts";

const SHAKE_SECONDS = 0.75;
/** Panels are prepared this many screens before they are needed. */
const AHEAD = 1;

class LivePanel {
  readonly effects = new Effects();
  readonly scene: Scene;
  readonly canvas: HTMLCanvasElement;
  readonly ctx: CanvasRenderingContext2D;
  drawing: Drawing | undefined;
  loading = false;
  seen = 0;
  /** Time left until the beat repeats. Undefined until it happens for the first time. */
  nextBeat: number | undefined;

  constructor(
    readonly index: number,
    readonly element: HTMLElement,
  ) {
    this.scene = scenes[story[index]!.file] ?? {};
    this.canvas = element.querySelector("canvas")!;
    this.ctx = this.canvas.getContext("2d")!;
  }
}

/** Brings the comic to life. Returns a function that puts the still page back. */
export function mountComic(root: HTMLElement): (() => void) | undefined {
  const press = InkPress.create();
  if (!press) return undefined;

  root.dataset.alive = "";
  const abort = new AbortController();
  const panels = new Map(
    [...root.querySelectorAll<HTMLElement>("[data-panel]")]
      .map((element) => ({ element, index: Number(element.dataset.panel) }))
      .filter(({ index }) => !story[index]!.merged)
      .map(({ element, index }) => [index, new LivePanel(index, element)]),
  );
  let boxes: Box[] = [];
  let ratio = 1;
  let quality = 1;
  let slow = 0;
  let jolt: { x: number; y: number; strength: number; since: number } | undefined;

  const measure = () => {
    const page = root.getBoundingClientRect().top + scrollY;
    boxes = story.map((_, index) => {
      const element = panels.get(index)?.element;
      const box = {
        left: 0,
        top: page,
        width: element?.offsetWidth ?? 0,
        height: element?.offsetHeight ?? 0,
      };
      // Offsets ignore transforms, so this works at any moment of the animation.
      for (
        let el = element ?? null;
        el && el !== root;
        el = el.offsetParent as HTMLElement | null
      ) {
        box.left += el.offsetLeft;
        box.top += el.offsetTop;
      }
      return box;
    });
    ratio = Math.min(devicePixelRatio, innerWidth < 768 ? 2 : 1.5) * quality;
    for (const { canvas } of panels.values()) canvas.width = 0;
  };

  const load = async (panel: LivePanel) => {
    panel.loading = true;
    const image = panel.element.querySelector("img")!;
    const next = story[panel.index + 1]?.merged
      ? root.querySelector<HTMLImageElement>(`[data-panel="${panel.index + 1}"] img`)
      : null;
    try {
      const images = next ? [image, next] : [image];
      for (const item of images) item.loading = "eager";
      await Promise.all(images.map((item) => item.decode()));
      if (abort.signal.aborted) return;
      panel.drawing = { ink: press.load(image), ...(next && { next: press.load(next) }) };
    } catch (error) {
      // The still image remains in place.
      console.error(error);
    }
    panel.loading = false;
  };

  const unload = (panel: LivePanel) => {
    if (panel.drawing) press.free(panel.drawing);
    panel.drawing = undefined;
    panel.canvas.width = 0;
    delete panel.element.dataset.live;
  };

  const rest = (panel: LivePanel) => {
    panel.seen = 0;
    panel.nextBeat = undefined;
    panel.effects.clear();
  };

  const act = (panel: LivePanel, box: Box, progress: number, time: number, delta: number) => {
    const { scene, effects } = panel;
    const tall = (1000 * box.height) / box.width;
    const stage = {
      progress,
      time,
      delta,
      seen: panel.seen,
      effects,
      at: (x: number, y: number) => ({ x: x * 10, y: (y / 100) * tall }),
    };
    scene.play?.(stage);

    const { beat } = scene;
    if (beat) {
      if (panel.nextBeat === undefined) {
        if (progress >= beat.at) {
          beat.run(stage);
          panel.nextBeat = beat.every ?? Infinity;
          if (beat.jolt) {
            jolt = {
              x: box.left + box.width / 2,
              y: box.top + box.height / 2,
              strength: beat.jolt,
              since: time,
            };
          }
        }
      } else if ((panel.nextBeat -= delta) <= 0) {
        beat.run(stage);
        panel.nextBeat = beat.every!;
      }
    }
    effects.step(delta);
  };

  const trace = (ctx: CanvasRenderingContext2D, outline: readonly Point[], box: Box) => {
    ctx.beginPath();
    for (const [x, y] of outline) ctx.lineTo((x / 100) * box.width, (y / 100) * box.height);
    ctx.closePath();
  };

  const paint = (panel: LivePanel, box: Box, progress: number, time: number, top: number) => {
    const { scene, ctx, canvas, drawing } = panel;
    const { width, height } = box;
    const bleed = Math.round((scene.bleed ?? 0.02) * width);
    const pixels = (value: number) => Math.round(value * ratio);
    if (canvas.width === 0) {
      canvas.width = pixels(width + bleed * 2);
      canvas.height = pixels(height + bleed * 2);
      canvas.style.cssText = `left:${-bleed}px;top:${-bleed}px;width:${width + bleed * 2}px;height:${height + bleed * 2}px`;
    }

    // Tall panels are longer than the screen: only the part in view is worth drawing.
    const from = Math.max(0, Math.floor(-top - 40));
    const to = Math.min(height, Math.ceil(innerHeight - top + 40));
    if (to <= from) return;
    press.print(
      drawing!,
      { width: pixels(width), height: pixels(height), from: pixels(from), to: pixels(to) },
      scene.bends ?? [],
      time,
      scene.morph?.(progress) ?? 0,
    );
    const art = (x0: number, y0: number, x1: number, y1: number, dx = 0, dy = 0) => {
      const [left, right] = [Math.max(0, x0), Math.min(width, x1)];
      const [up, down] = [Math.max(from, y0), Math.min(to, y1)];
      if (right <= left || down <= up) return;
      ctx.drawImage(
        press.canvas,
        left * ratio,
        up * ratio,
        (right - left) * ratio,
        (down - up) * ratio,
        left + dx,
        up + dy,
        right - left,
        down - up,
      );
    };

    ctx.setTransform(ratio, 0, 0, ratio, bleed * ratio, bleed * ratio);
    ctx.clearRect(-bleed, from - bleed, width + bleed * 2, to - from + bleed * 2);

    const pieces = story[panel.index]!.pieces ?? [];
    const moves = scene.move?.({ progress, time, seen: panel.seen }) ?? {};
    const loose = pieces.filter(({ name }) => moves[name] && !atHome(moves[name]));
    const framed = !pieces.some(({ name }) => name.startsWith("paper"));

    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, width, height);
    ctx.clip();
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, from, width, to - from);
    const tremble = ((scene.shake ?? 0) / 1000) * width;
    art(0, 0, width, height, Math.sin(time * 53) * tremble, Math.sin(time * 61) * tremble);

    for (const { outline } of loose) {
      ctx.save();
      trace(ctx, outline, box);
      ctx.clip();
      ctx.fillRect(0, 0, width, height);
      if (scene.patch) {
        const [dx, dy] = [(-scene.patch.x / 100) * width, (-scene.patch.y / 100) * height];
        art(0, 0, width, height, dx, dy);
      }
      ctx.restore();
    }

    const drawPieces = () => {
      for (const { name, outline } of loose) {
        const { x = 0, y = 0, rotation = 0, scale = 1 } = moves[name]!;
        const xs = outline.map(([px]) => (px / 100) * width);
        const ys = outline.map(([, py]) => (py / 100) * height);
        const [x0, x1] = [Math.min(...xs), Math.max(...xs)];
        const [y0, y1] = [Math.min(...ys), Math.max(...ys)];
        const pivot = scene.pivots?.[name];
        const px = pivot ? (pivot[0] / 100) * width : (x0 + x1) / 2;
        const py = pivot ? (pivot[1] / 100) * height : (y0 + y1) / 2;
        ctx.save();
        ctx.translate(px + (x / 100) * width, py + (y / 100) * height);
        ctx.rotate((rotation * Math.PI) / 180);
        ctx.scale(scale, scale);
        ctx.translate(-px, -py);
        trace(ctx, outline, box);
        ctx.clip();
        art(x0, y0, x1, y1);
        ctx.restore();
      }
    };

    if (framed) drawPieces();
    ctx.restore();

    const border = 1.5 + width * 0.0025;
    ctx.lineWidth = border;
    ctx.strokeStyle = "#000";
    ctx.strokeRect(border / 2, border / 2, width - border, height - border);

    if (!framed) drawPieces();
    ctx.scale(width / 1000, width / 1000);
    // The pen is the same for every panel, whatever its size.
    panel.effects.draw(ctx, (Math.max(1.1, innerWidth / 850) * 1000) / width);
    panel.element.dataset.live = "";
  };

  let last = 0;
  const tick = (time: number) => {
    const elapsed = time - last;
    last = time;
    const delta = Math.min(elapsed, 0.05);
    const scroll = scrollY;
    const scale = Math.max(0.35, Math.min(1.2, innerWidth / 1440));
    const poses = poseAt(boxes, scroll, innerHeight, scale);
    if (jolt && time - jolt.since > SHAKE_SECONDS) jolt = undefined;

    for (const panel of panels.values()) {
      const box = boxes[panel.index]!;
      let { x, y, rotation } = poses[panel.index]!;
      const top = box.top + y - scroll;
      const margin = (panel.scene.bleed ?? 0) * box.width * 0.5;

      if (top > innerHeight * (1 + AHEAD) || top + box.height < -innerHeight * AHEAD) {
        if (panel.drawing) unload(panel);
        rest(panel);
        continue;
      }
      if (!panel.drawing && !panel.loading) void load(panel);

      if (jolt) {
        const dx = box.left + box.width / 2 - jolt.x;
        const dy = box.top + box.height / 2 - jolt.y;
        const distance = Math.hypot(dx, dy);
        const age = time - jolt.since;
        const wave = Math.exp(-6 * age) * Math.cos(age * Math.PI * 16) * jolt.strength * scale;
        // The panel that takes the hit bounces in place; the others are pushed away from it.
        x += distance > 1 ? (dx / distance) * wave : 0;
        y += distance > 1 ? (dy / distance) * wave : wave * 0.6;
        rotation += wave * 0.06 * (Math.sign(dx) || 1);
      }
      panel.element.style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0) rotate(${rotation.toFixed(3)}deg)`;

      const visible = top < innerHeight + margin && top + box.height > -margin;
      if (!visible) {
        rest(panel);
        continue;
      }
      if (!panel.drawing) continue;
      panel.seen += delta;
      const progress = (innerHeight - (box.top - scroll)) / (innerHeight + box.height);
      act(panel, box, progress, time, delta);
      paint(panel, box, progress, time, top);
    }

    // On devices that cannot keep up, draw with less detail instead of dropping frames.
    slow = Math.max(0, slow + (elapsed > 0.028 && elapsed < 0.25 ? 1 : -0.4));
    if (slow > 70 && quality > 0.6) {
      slow = 0;
      quality *= 0.8;
      measure();
    }
  };

  measure();
  const resize = new ResizeObserver(measure);
  resize.observe(root);
  addEventListener("resize", measure, { signal: abort.signal });
  gsap.ticker.add(tick);

  return () => {
    abort.abort();
    gsap.ticker.remove(tick);
    resize.disconnect();
    for (const panel of panels.values()) {
      unload(panel);
      panel.element.style.transform = "";
    }
    delete root.dataset.alive;
  };
}

/** A piece that has not moved is left as part of the drawing, so no seam can show. */
function atHome({ x = 0, y = 0, rotation = 0, scale = 1 }: Move) {
  return Math.abs(x) + Math.abs(y) + Math.abs(rotation) < 0.02 && Math.abs(scale - 1) < 0.002;
}

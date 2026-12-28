/**
 * Things drawn in ink on top of a panel: rocks, dust, wind. They may leave the frame.
 * Distances are in thousandths of the panel width.
 */

export type Kind =
  "rock" | "dust" | "gust" | "streak" | "smoke" | "clod" | "paper" | "ray" | "mote";

export interface Particle {
  kind: Kind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  gravity: number;
  size: number;
  rotation: number;
  spin: number;
  age: number;
  life: number;
  /** Seconds to wait before showing up. */
  delay: number;
  seed: number;
}

export type Spawn = Partial<Particle> & Pick<Particle, "kind" | "x" | "y" | "size" | "life">;

const LIMIT = 140;
const TAU = Math.PI * 2;

/** Stable pseudo-random numbers, so a rock keeps its shape from frame to frame. */
const wobble = (seed: number, index: number) => {
  const value = Math.sin(seed * 127.1 + index * 311.7) * 43758.5453;
  return value - Math.floor(value);
};

export class Effects {
  readonly particles: Particle[] = [];

  add(spawn: Spawn) {
    if (this.particles.length >= LIMIT) return;
    this.particles.push({
      vx: 0,
      vy: 0,
      gravity: 0,
      rotation: 0,
      spin: 0,
      age: 0,
      delay: 0,
      seed: Math.random() * 100,
      ...spawn,
    });
  }

  step(delta: number) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i]!;
      if (p.delay > 0) {
        p.delay -= delta;
        continue;
      }
      p.age += delta;
      if (p.age >= p.life) {
        this.particles.splice(i, 1);
        continue;
      }
      p.vy += p.gravity * delta;
      p.x += p.vx * delta;
      p.y += p.vy * delta;
      p.rotation += p.spin * delta;
    }
  }

  clear() {
    this.particles.length = 0;
  }

  /** `line` is the pen width, in the same units as everything else. */
  draw(ctx: CanvasRenderingContext2D, line: number) {
    ctx.lineCap = ctx.lineJoin = "round";
    for (const p of this.particles) {
      if (p.delay > 0) continue;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rotation);
      ctx.fillStyle = "#fff";
      ctx.strokeStyle = "#000";
      ctx.lineWidth = line;
      draw[p.kind](ctx, p, p.age / p.life, line);
      ctx.restore();
    }
  }
}

type Draw = (ctx: CanvasRenderingContext2D, p: Particle, t: number, line: number) => void;

/** Strokes a path with a brush that starts thin, swells and thins out again. */
function brush(
  ctx: CanvasRenderingContext2D,
  at: (u: number) => [x: number, y: number],
  from: number,
  to: number,
  width: number,
) {
  if (to <= from) return;
  const steps = 16;
  let previous = at(from);
  for (let i = 1; i <= steps; i++) {
    const next = at(from + ((to - from) * i) / steps);
    ctx.lineWidth = Math.max(0.6, width * Math.sin((Math.PI * (i - 0.4)) / steps));
    ctx.beginPath();
    ctx.moveTo(...previous);
    ctx.lineTo(...next);
    ctx.stroke();
    previous = next;
  }
}

const draw: Record<Kind, Draw> = {
  rock: (ctx, { size, seed }, _t, line) => {
    const corners = 7;
    ctx.beginPath();
    for (let i = 0; i < corners; i++) {
      const angle = (i / corners) * TAU;
      const radius = size * (0.62 + wobble(seed, i) * 0.5);
      ctx.lineTo(Math.cos(angle) * radius, Math.sin(angle) * radius);
    }
    ctx.closePath();
    ctx.fill();
    ctx.lineWidth = Math.min(line * 2, size * 0.2);
    ctx.stroke();
    ctx.clip();
    // A shaded side, hatched like the rest of the drawing.
    ctx.lineWidth = line * 0.8;
    ctx.beginPath();
    for (let i = 0, x = -size * 0.2; x < size; i++, x += Math.max(line * 2, size * 0.12)) {
      ctx.moveTo(x, size);
      ctx.lineTo(x + size * 0.3, size * (0.1 - wobble(seed, i + 20) * 0.5));
    }
    ctx.stroke();
  },
  dust: (ctx, { size, seed }, t, line) => {
    const radius = size * (0.35 + 0.65 * Math.sqrt(t)) * (t > 0.7 ? 1 - (t - 0.7) / 0.3 : 1);
    if (radius < line * 2) return;
    const lobes = Array.from({ length: 7 }, (_, i) => {
      const angle = (i / 7) * TAU + seed;
      const reach = radius * (0.5 + wobble(seed, i + 10) * 0.2);
      return {
        x: Math.cos(angle) * reach,
        y: Math.sin(angle) * reach * 0.75,
        r: radius * (0.3 + wobble(seed, i) * 0.2),
      };
    });
    const pen = Math.min(line * 2, radius * 0.16);
    const cloud = new Path2D();
    for (const { x, y, r } of [...lobes, { x: 0, y: 0, r: radius * 0.45 }]) {
      cloud.moveTo(x + r, y);
      cloud.ellipse(x, y, r, r * (0.85 + wobble(seed, r) * 0.15), 0, 0, TAU);
    }
    // Stroking first and filling after leaves only the outer contour. Filling a little up and
    // to the left makes the line swell on the shaded side, as a brush does.
    ctx.lineWidth = pen * 2;
    ctx.stroke(cloud);
    ctx.translate(-pen * 0.35, -pen * 0.35);
    ctx.fill(cloud);
    ctx.clip(cloud);

    // Hatching over the shaded side, crossed where it is darkest.
    const gap = Math.max(line * 1.9, radius * 0.085);
    const hatch = (from: number, slant: number) => {
      ctx.beginPath();
      for (let i = 0, x = from; x < radius * 1.3; i++, x += gap * (0.8 + wobble(seed, i) * 0.5)) {
        const top = radius * (0.3 - (x / radius) * 0.8 + wobble(seed, i + 30) * 0.3);
        ctx.moveTo(x + slant * (radius - top), top);
        ctx.lineTo(x, radius * 1.2);
      }
      ctx.stroke();
    };
    ctx.lineWidth = line * 0.85;
    hatch(-radius * 0.6, 0.3);
    if (radius > line * 10) hatch(radius * 0.1, -0.35);

    // The curls inside the billows.
    for (const { x, y, r } of [lobes[1]!, lobes[4]!]) {
      const start = wobble(seed, x) * TAU;
      brush(
        ctx,
        (u) => {
          const angle = start + u * 4.2;
          const curl = r * (0.85 - u * 0.45);
          return [x * 0.8 + Math.cos(angle) * curl, y * 0.8 + Math.sin(angle) * curl];
        },
        0,
        1,
        pen * 0.9,
      );
    }
  },
  gust: (ctx, { size, seed }, t, line) => {
    const curl = size * (0.06 + wobble(seed, 1) * 0.05);
    const head = t * 1.55;
    brush(
      ctx,
      (u) => {
        if (u < 0.7) return [(u / 0.7) * size, Math.sin(u * 7 + seed) * size * 0.025];
        const turn = ((u - 0.7) / 0.3) * TAU * 1.35;
        const radius = curl * (1 - ((u - 0.7) / 0.3) * 0.65);
        const start = Math.sin(0.7 * 7 + seed) * size * 0.025;
        return [size + Math.sin(turn) * radius, start - curl + Math.cos(turn) * radius];
      },
      Math.max(0, head - 0.55),
      Math.min(1, head),
      line * 2.6,
    );
  },
  streak: (ctx, { size }, t, line) => {
    brush(ctx, (u) => [u * size, 0], 0, 1, line * 2.2 * Math.sin(Math.PI * t));
  },
  smoke: (ctx, { size, seed }, t, line) => {
    brush(
      ctx,
      (u) => [Math.sin(u * 8 + seed + t * 5) * size * 0.09 * (0.3 + u), -u * size],
      Math.max(0, t * 1.9 - 0.9),
      Math.min(1, t * 1.9),
      line * 2.4,
    );
  },
  clod: (ctx, { size, seed }) => {
    ctx.fillStyle = "#000";
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const angle = (i / 6) * TAU;
      const radius = size * (0.55 + wobble(seed, i) * 0.45);
      ctx.lineTo(Math.cos(angle) * radius, Math.sin(angle) * radius);
    }
    ctx.fill();
  },
  paper: (ctx, { size, seed, age }, _t, line) => {
    ctx.lineWidth = line * 1.6;
    // Squashing it reads as a sheet tumbling in the air.
    ctx.scale(1, 0.25 + Math.abs(Math.sin(age * 4 + seed)) * 0.75);
    ctx.beginPath();
    ctx.moveTo(-size * 0.5, -size * 0.36);
    ctx.quadraticCurveTo(0, -size * 0.5, size * 0.5, -size * 0.36);
    ctx.lineTo(size * 0.46, size * 0.36);
    ctx.quadraticCurveTo(0, size * 0.22, -size * 0.54, size * 0.36);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  },
  ray: (ctx, { size }, t, line) => {
    const eased = 1 - (1 - t) ** 3;
    brush(
      ctx,
      (u) => [u * size, 0],
      Math.max(0, eased * 1.4 - 0.4),
      Math.min(1, eased * 1.6),
      line * 2.4,
    );
  },
  mote: (ctx, { size }, t) => {
    ctx.globalAlpha = Math.sin(Math.PI * t);
    ctx.beginPath();
    ctx.arc(0, 0, size, 0, TAU);
    ctx.fill();
  },
};

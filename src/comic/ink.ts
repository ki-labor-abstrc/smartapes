/** Bends drawings as if they were alive: hair, arms, smoke. One WebGL context serves every panel. */

export const MAX_BENDS = 8;

/** A soft region that swings on its own. Positions are percentages of the panel. */
export interface Bend {
  x: number;
  y: number;
  /** Relative to the panel width. */
  r: number;
  dx: number;
  dy: number;
  /** Swings per second. */
  speed: number;
  phase?: number;
}

export interface Drawing {
  ink: WebGLTexture;
  /** What the drawing turns into. */
  next?: WebGLTexture;
}

const vertex = `#version 300 es
in vec2 corner;
out vec2 vUv;
void main() {
  vUv = vec2(corner.x, 1.0 - corner.y);
  gl_Position = vec4(corner * 2.0 - 1.0, 0.0, 1.0);
}`;

const fragment = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 color;
uniform sampler2D uInk;
uniform sampler2D uNext;
uniform float uAspect;
uniform float uTime;
uniform float uMorph;
uniform vec3 uSpots[${MAX_BENDS}];
uniform vec2 uPushes[${MAX_BENDS}];

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x),
    mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}

void main() {
  vec2 uv = vUv;
  vec2 square = uv * vec2(uAspect, 1.0);
  // The border stays put, so the drawing never comes off its frame.
  vec2 margin = min(uv, 1.0 - uv) * vec2(uAspect, 1.0);
  float free = smoothstep(0.0, 0.06, min(margin.x, margin.y));

  for (int i = 0; i < ${MAX_BENDS}; i++) {
    vec3 spot = uSpots[i];
    if (spot.z <= 0.0) continue;
    float d = length((uv - spot.xy) * vec2(1.0, 1.0 / uAspect)) / spot.z;
    float pull = 1.0 - smoothstep(0.0, 1.0, d);
    uv -= uPushes[i] * pull * free;
  }
  // Redrawn eight times per second, as in hand animation.
  float redraw = floor(uTime * 8.0) * 7.31;
  vec2 boil = vec2(noise(square * 24.0 + redraw), noise(square * 24.0 - redraw)) - 0.5;
  uv += boil * vec2(1.0 / uAspect, 1.0) * 0.003 * free;

  float ink = texture(uInk, uv).r;
  if (uMorph > 0.0) {
    // Each strip of land grows its own building, from the ground up.
    float plot = floor(uv.x * 34.0);
    float field = (1.0 - uv.y) * 0.55 + hash(vec2(plot, 3.0)) * 0.45;
    float grown = uMorph * 1.12 - 0.04 - field;
    float settled = smoothstep(0.0, 0.16, grown);
    float next = texture(uNext, vec2(uv.x, uv.y - (1.0 - settled) * 0.22)).r;
    ink = mix(ink, next, step(0.0, grown));
    ink *= 1.0 - (1.0 - smoothstep(0.004, 0.012, abs(grown))) * step(uMorph, 0.99);
  }
  color = vec4(vec3(ink), 1.0);
}`;

export class InkPress {
  readonly canvas = document.createElement("canvas");
  readonly #gl: WebGL2RenderingContext;
  readonly #at: (name: string) => WebGLUniformLocation | null;
  readonly #spots = new Float32Array(MAX_BENDS * 3);
  readonly #pushes = new Float32Array(MAX_BENDS * 2);

  /** Returns nothing when the device cannot do it, so the still comic is used instead. */
  static create(): InkPress | undefined {
    try {
      return new InkPress();
    } catch {
      return undefined;
    }
  }

  private constructor() {
    const gl = this.canvas.getContext("webgl2", { alpha: false, antialias: false });
    if (!gl) throw new Error("WebGL 2 is not available");
    this.#gl = gl;

    const program = gl.createProgram();
    for (const [type, source] of [
      [gl.VERTEX_SHADER, vertex],
      [gl.FRAGMENT_SHADER, fragment],
    ] as const) {
      const shader = gl.createShader(type)!;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
    }
    gl.bindAttribLocation(program, 0, "corner");
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      throw new Error(gl.getProgramInfoLog(program) ?? "The ink shader did not link");
    }
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.enable(gl.SCISSOR_TEST);

    const locations = new Map<string, WebGLUniformLocation | null>();
    this.#at = (name) => {
      if (!locations.has(name)) locations.set(name, gl.getUniformLocation(program, name));
      return locations.get(name)!;
    };
    gl.uniform1i(this.#at("uInk"), 0);
    gl.uniform1i(this.#at("uNext"), 1);
  }

  load(image: HTMLImageElement): WebGLTexture {
    const gl = this.#gl;
    const texture = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    // The art is grey: one channel is enough.
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, image);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return texture;
  }

  free({ ink, next }: Drawing) {
    this.#gl.deleteTexture(ink);
    if (next) this.#gl.deleteTexture(next);
  }

  /** Draws into the top-left corner of the canvas, only between two rows of pixels. */
  print(
    { ink, next }: Drawing,
    size: { width: number; height: number; from: number; to: number },
    bends: readonly Bend[],
    time: number,
    morph: number,
  ) {
    const gl = this.#gl;
    const { width, height, from, to } = size;
    // Growing it reallocates memory, so it only ever grows.
    if (this.canvas.width < width) this.canvas.width = width;
    if (this.canvas.height < height) this.canvas.height = height;
    const bottom = this.canvas.height - height;
    gl.viewport(0, bottom, width, height);
    gl.scissor(0, bottom + height - to, width, to - from);

    this.#spots.fill(0);
    bends.slice(0, MAX_BENDS).forEach((bend, i) => {
      const swing = Math.sin((time * bend.speed + (bend.phase ?? 0)) * Math.PI * 2);
      this.#spots.set([bend.x / 100, bend.y / 100, bend.r / 100], i * 3);
      this.#pushes.set([(bend.dx / 100) * swing, (bend.dy / 100) * swing], i * 2);
    });
    gl.uniform3fv(this.#at("uSpots"), this.#spots);
    gl.uniform2fv(this.#at("uPushes"), this.#pushes);
    gl.uniform1f(this.#at("uAspect"), width / height);
    gl.uniform1f(this.#at("uTime"), time % 1000);
    gl.uniform1f(this.#at("uMorph"), next ? morph : 0);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, next ?? ink);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, ink);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
}

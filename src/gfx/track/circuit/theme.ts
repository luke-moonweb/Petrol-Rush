import type { Rng } from '../../../sim/rng';
import { shade } from '../../sprites';

/** The scenery props of the cockpit view (src/gfx/fpv/props.ts). */
export type Prop3d = 'containers' | 'cactus' | 'buildings' | 'pines' | 'stands';

/** The cockpit view's look of a circuit; every field is optional, with a default that fits any track. */
export interface FpvTheme {
  /** Props standing where the top-down view draws `prop` (default: pines). */
  props?: Prop3d;
  /** The sky and the distant horizon (default: the oval's night sky over a city). */
  sky?: FpvSky;
}

/** Silhouettes on the horizon. */
export type SkylineKind = 'city' | 'cranes' | 'mesas' | 'pines' | 'hills';

/**
 * A night or dusk sky (always dark enough for headlights): gradient, stars, an optional low sun or moon,
 * a haze band and a skyline. Angles in radians; `az` is a world heading (0 = east, the main straight).
 */
export interface FpvSky {
  top: string;
  horizon: string;
  /** Share of the stars shown, 0..1. */
  stars: number;
  /** Glow just above the horizon all round, 'r,g,b,a'. */
  haze?: string;
  /** A sun low on the horizon (r = 0: only its afterglow), its colour and its glow 'r,g,b'. */
  sun?: { az: number; e: number; r: number; color: string; glow: string };
  moon?: { az: number; e: number };
  /** Height 1 = the oval's city; `lit` = share of lit windows or lights. */
  skyline: { kind: SkylineKind; h: number; color: string; lit: number };
}

/** Scenery of one circuit. Tarmac, walls and kerbs look the same everywhere, so cars always stand out. */
export interface CircuitTheme {
  outside: string;
  infield: string;
  shoulder: string;
  speckle: string;
  lamp: string;
  /** Props per 100 × 100 px of free ground. */
  density: number;
  prop(g: CanvasRenderingContext2D, x: number, y: number, rng: Rng): void;
  /** Size of the area a prop needs, so it keeps off the track. */
  propR: number;
  /** Glow drawn after the night tint (windows, neon, lanterns). */
  glow?(g: CanvasRenderingContext2D, x: number, y: number, rng: Rng): void;
  /** Ground far from the track (water, dunes) and how wide the strip of `outside` ground along the track is. */
  far?: string;
  nearW: number;
  farDetail?(g: CanvasRenderingContext2D, w: number, h: number, rng: Rng): void;
  /** Drawn once over the whole ground, under the props and the road (city streets). */
  groundDetail?(g: CanvasRenderingContext2D, w: number, h: number): void;
  /** Extra scenery of the top-down view only (the cockpit never sees it); each layer has its own random stream. */
  decor?: Decor[];
  fpv?: FpvTheme;
}

/**
 * One kind of extra scenery. `draw` and `glow` get a generator seeded from the spot, so the glow lands on
 * exactly what `draw` painted. Standing on land by default; `water` puts it on the far ground instead.
 */
export interface Decor {
  /** Spots per 100 × 100 px of free ground. */
  density: number;
  /** Size of the area one needs, so it keeps off the track. */
  r: number;
  water?: boolean;
  /** Drawn before the props (clearings), not after. */
  under?: boolean;
  draw(g: CanvasRenderingContext2D, x: number, y: number, rng: Rng): void;
  /** Drawn after the night tint. */
  glow?(g: CanvasRenderingContext2D, x: number, y: number, rng: Rng): void;
}

/** A soft pool of light, added to what is under it. */
function pool(g: CanvasRenderingContext2D, x: number, y: number, r: number, rgb: string, a: number): void {
  const gr = g.createRadialGradient(x, y, 1, x, y, r);
  gr.addColorStop(0, `rgba(${rgb},${a})`);
  gr.addColorStop(1, `rgba(${rgb},0)`);
  g.save();
  g.globalCompositeOperation = 'lighter';
  g.fillStyle = gr;
  g.fillRect(x - r, y - r, 2 * r, 2 * r);
  g.restore();
}

function shadowRect(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void {
  g.fillStyle = 'rgba(0,0,0,0.4)';
  g.fillRect(x + 4, y + 4, w, h);
}

const NEON = ['#FF4FA3', '#4FE3FF', '#FFC85A', '#9B6BFF', '#6BFF9B'];

// ---- city ----

/** Dim streets in a grid under the blocks. */
function streets(g: CanvasRenderingContext2D, w: number, h: number): void {
  const step = 220;
  g.fillStyle = 'rgba(8,8,14,0.55)';
  for (let x = 90; x < w; x += step) g.fillRect(x, 0, 26, h);
  for (let y = 130; y < h; y += step) g.fillRect(0, y, w, 26);
  g.fillStyle = 'rgba(200,190,150,0.22)';
  for (let x = 103; x < w; x += step) for (let y = 0; y < h; y += 28) g.fillRect(x - 1, y, 2, 12);
  for (let y = 143; y < h; y += step) for (let x = 0; x < w; x += 28) g.fillRect(x, y - 1, 12, 2);
}

function lowrise(g: CanvasRenderingContext2D, x: number, y: number, rng: Rng): void {
  const w = 24 + ((rng() * 3) | 0) * 6;
  const h = 20 + ((rng() * 3) | 0) * 6;
  shadowRect(g, x - w / 2, y - h / 2, w, h);
  g.fillStyle = ['#3A3750', '#44405A', '#322F45'][(rng() * 3) | 0]!;
  g.fillRect(x - w / 2, y - h / 2, w, h);
  g.fillStyle = '#524E6C';
  g.fillRect(x - w / 2, y - h / 2, w, 2);
}

/** A grid of lit windows on the roof edge of a low block (the same cells the glow lights). */
function lowriseGlow(g: CanvasRenderingContext2D, x: number, y: number, rng: Rng): void {
  const w = 24 + ((rng() * 3) | 0) * 6;
  const h = 20 + ((rng() * 3) | 0) * 6;
  rng();
  const warm = rng() < 0.6;
  for (let cx = x - w / 2 + 3; cx < x + w / 2 - 4; cx += 5) {
    for (let cy = y - h / 2 + 5; cy < y + h / 2 - 4; cy += 5) {
      if (rng() < 0.45) continue;
      g.fillStyle = warm ? (rng() < 0.7 ? '#FFD98A' : '#FFF4D0') : rng() < 0.7 ? '#9FDCFF' : '#E8F6FF';
      g.fillRect(cx, cy, 3, 2);
    }
  }
}

function neonSign(g: CanvasRenderingContext2D, x: number, y: number, rng: Rng): void {
  const len = 20 + ((rng() * 3) | 0) * 8;
  g.fillStyle = '#1B1A26';
  g.fillRect(x - len / 2 - 2, y - 3, len + 4, 6);
}

function neonGlow(g: CanvasRenderingContext2D, x: number, y: number, rng: Rng): void {
  const len = 20 + ((rng() * 3) | 0) * 8;
  const c = NEON[(rng() * NEON.length) | 0]!;
  pool(g, x, y, 34, c === '#4FE3FF' ? '79,227,255' : c === '#FF4FA3' ? '255,79,163' : '200,170,255', 0.16);
  g.save();
  g.shadowColor = c;
  g.shadowBlur = 10;
  g.fillStyle = c;
  g.fillRect(x - len / 2, y - 1, len, 2);
  g.restore();
}

// ---- harbour ----

function crane(g: CanvasRenderingContext2D, x: number, y: number, rng: Rng): void {
  const len = 50 + ((rng() * 3) | 0) * 10;
  g.fillStyle = 'rgba(0,0,0,0.4)';
  g.fillRect(x - len / 2 + 5, y - 3 + 5, len, 6);
  g.fillStyle = '#C8A21E';
  g.fillRect(x - len / 2, y - 3, len, 6);
  g.fillStyle = '#7A6212';
  for (let k = 0; k < len; k += 6) g.fillRect(x - len / 2 + k, y - 3, 1, 6);
  g.fillStyle = '#4A4A56';
  g.fillRect(x - 5, y - 10, 10, 20);
  g.fillStyle = '#8A8A96';
  g.fillRect(x - 3, y - 8, 6, 6);
}

function craneGlow(g: CanvasRenderingContext2D, x: number, y: number, rng: Rng): void {
  const len = 50 + ((rng() * 3) | 0) * 10;
  for (const ex of [x - len / 2, x + len / 2]) {
    pool(g, ex, y, 14, '255,60,50', 0.5);
    g.fillStyle = '#FF6A5A';
    g.fillRect(ex - 1, y - 1, 2, 2);
  }
}

function boat(g: CanvasRenderingContext2D, x: number, y: number, rng: Rng): void {
  const a = rng() * Math.PI;
  g.save();
  g.translate(x, y);
  g.rotate(a);
  g.fillStyle = 'rgba(0,0,0,0.35)';
  g.beginPath();
  g.ellipse(2, 3, 14, 5, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#C9CCD6';
  g.beginPath();
  g.moveTo(-12, -4);
  g.lineTo(8, -4);
  g.lineTo(15, 0);
  g.lineTo(8, 4);
  g.lineTo(-12, 4);
  g.closePath();
  g.fill();
  g.fillStyle = '#6A7388';
  g.fillRect(-6, -2, 8, 4);
  g.restore();
}

function boatGlow(g: CanvasRenderingContext2D, x: number, y: number, rng: Rng): void {
  const a = rng() * Math.PI;
  const ex = x + Math.cos(a) * 14;
  const ey = y + Math.sin(a) * 14;
  pool(g, ex, ey, 22, '255,220,150', 0.35);
  g.fillStyle = '#FFF0C0';
  g.fillRect(ex - 1, ey - 1, 2, 2);
  g.fillStyle = '#FF5A4A';
  g.fillRect(x - Math.cos(a) * 12 - 1, y - Math.sin(a) * 12 - 1, 2, 2);
}

/** Streaks of light on the water, as the harbour's lamps and the moon would leave them. */
function reflection(g: CanvasRenderingContext2D, x: number, y: number, rng: Rng): void {
  const warm = rng() < 0.6;
  const rgb = warm ? '255,200,130' : '120,190,255';
  const n = 4 + ((rng() * 4) | 0);
  for (let i = 0; i < n; i++) {
    const w = 3 + rng() * 14;
    const yy = y - 14 + i * 7 + rng() * 3;
    g.fillStyle = `rgba(${rgb},${0.14 + rng() * 0.2})`;
    g.fillRect(x - w / 2 + (rng() - 0.5) * 6, yy, w, 1.5);
  }
  pool(g, x, y, 26, rgb, 0.08);
}

function buoy(g: CanvasRenderingContext2D, x: number, y: number): void {
  g.fillStyle = '#B8442E';
  g.beginPath();
  g.arc(x, y, 3, 0, Math.PI * 2);
  g.fill();
}

function buoyGlow(g: CanvasRenderingContext2D, x: number, y: number, rng: Rng): void {
  const rgb = rng() < 0.5 ? '255,60,50' : '80,255,130';
  pool(g, x, y, 22, rgb, 0.5);
  g.fillStyle = `rgb(${rgb})`;
  g.fillRect(x - 1, y - 1, 2, 2);
}

// ---- desert ----

function rock(g: CanvasRenderingContext2D, x: number, y: number, rng: Rng): void {
  const r = 5 + rng() * 11;
  const n = 6 + ((rng() * 3) | 0);
  const a0 = rng() * Math.PI;
  const pts: [number, number][] = [];
  for (let i = 0; i < n; i++) {
    const a = a0 + (i / n) * Math.PI * 2;
    const rr = r * (0.7 + rng() * 0.4);
    pts.push([Math.cos(a) * rr, Math.sin(a) * rr * 0.8]);
  }
  const path = (ox: number, oy: number, s = 1) => {
    g.beginPath();
    for (const [i, [px, py]] of pts.entries()) {
      if (i) g.lineTo(x + ox + px * s, y + oy + py * s);
      else g.moveTo(x + ox + px * s, y + oy + py * s);
    }
    g.closePath();
  };
  g.fillStyle = 'rgba(0,0,0,0.4)';
  path(4, 4);
  g.fill();
  g.fillStyle = rng() < 0.5 ? '#6A5240' : '#7A6048';
  path(0, 0);
  g.fill();
  g.fillStyle = '#9A7C5E';
  path(-r * 0.15, -r * 0.2, 0.55);
  g.fill();
}

function campfire(g: CanvasRenderingContext2D, x: number, y: number, rng: Rng): void {
  g.fillStyle = '#2A1E14';
  g.beginPath();
  g.arc(x, y, 6, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#5A4430';
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + rng();
    g.fillRect(x + Math.cos(a) * 8 - 1, y + Math.sin(a) * 8 - 1, 3, 3);
  }
}

function campfireGlow(g: CanvasRenderingContext2D, x: number, y: number, rng: Rng): void {
  pool(g, x, y, 60 + rng() * 15, '255,150,60', 0.5);
  pool(g, x, y, 14, '255,220,150', 0.8);
}

function scrub(g: CanvasRenderingContext2D, x: number, y: number, rng: Rng): void {
  g.fillStyle = rng() < 0.5 ? '#5A5030' : '#4A4228';
  for (let i = 0; i < 5; i++) g.fillRect(x + (rng() - 0.5) * 12, y + (rng() - 0.5) * 8, 3, 2);
}

// ---- forest ----

function bush(g: CanvasRenderingContext2D, x: number, y: number, rng: Rng): void {
  const r = 4 + rng() * 5;
  g.fillStyle = 'rgba(0,0,0,0.35)';
  g.beginPath();
  g.arc(x + 2, y + 2, r, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = rng() < 0.5 ? '#2C6A3A' : '#357A44';
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#4A9A56';
  g.fillRect(x - 1, y - r * 0.5, 2, 2);
}

/** A glade: lighter grass, a log and a stump. */
function clearing(g: CanvasRenderingContext2D, x: number, y: number, rng: Rng): void {
  const r = 26 + rng() * 14;
  g.fillStyle = '#1C4A2A';
  g.beginPath();
  g.ellipse(x, y, r, r * 0.75, rng() * 3, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#245A34';
  g.beginPath();
  g.ellipse(x, y, r * 0.7, r * 0.5, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#4A3420';
  g.fillRect(x - 8, y + 4, 16, 4);
  g.fillStyle = '#6A4C30';
  g.beginPath();
  g.arc(x + 9, y - 5, 4, 0, Math.PI * 2);
  g.fill();
}

function lantern(g: CanvasRenderingContext2D, x: number, y: number): void {
  g.fillStyle = '#26242F';
  g.fillRect(x - 1, y - 1, 3, 3);
}

function lanternGlow(g: CanvasRenderingContext2D, x: number, y: number, rng: Rng): void {
  pool(g, x, y, 38, '255,210,130', 0.4 + rng() * 0.15);
  g.fillStyle = '#FFF0C0';
  g.fillRect(x - 1, y - 1, 2, 2);
}

// ---- finale ----

function grandstand(g: CanvasRenderingContext2D, x: number, y: number, rng: Rng): void {
  const w = 56 + ((rng() * 3) | 0) * 12;
  const h = 22;
  shadowRect(g, x - w / 2, y - h / 2, w, h);
  g.fillStyle = '#3A3A4A';
  g.fillRect(x - w / 2, y - h / 2, w, h);
  const cols = ['#D8141E', '#FFD200', '#FFF8E8', '#1E5BC6', '#FF8000', '#E04F9A', '#4FD0E0'];
  for (let r = 0; r < 4; r++) {
    for (let cx = x - w / 2 + 2; cx < x + w / 2 - 2; cx += 3) {
      g.fillStyle = rng() < 0.15 ? '#2A2A38' : cols[(rng() * cols.length) | 0]!;
      g.fillRect(cx, y - h / 2 + 3 + r * 4, 2, 2);
    }
  }
  g.fillStyle = '#2633C5';
  g.fillRect(x - w / 2 - 1, y - h / 2 - 4, w + 2, 4);
  g.fillStyle = '#FFF8E8';
  g.fillRect(x - w / 2 + 3, y - h / 2 - 3, 8, 1);
}

function banner(g: CanvasRenderingContext2D, x: number, y: number, rng: Rng): void {
  const w = 34 + ((rng() * 3) | 0) * 8;
  const c = ['#D8141E', '#FFD200', '#1E5BC6', '#FF8000', '#3C8C5A'][(rng() * 5) | 0]!;
  shadowRect(g, x - w / 2, y - 3, w, 6);
  g.fillStyle = c;
  g.fillRect(x - w / 2, y - 3, w, 6);
  g.fillStyle = '#FFF8E8';
  for (let k = 3; k < w - 3; k += 6) g.fillRect(x - w / 2 + k, y - 1, 3, 2);
}

/** The crowd catches the floodlights: a warm haze and bright specks over the rows. */
function crowdGlow(g: CanvasRenderingContext2D, x: number, y: number, rng: Rng): void {
  const w = 56 + ((rng() * 3) | 0) * 12;
  pool(g, x, y, w * 0.7, '255,220,170', 0.14);
  for (let k = 0; k < 14; k++) {
    g.fillStyle = k % 2 ? '#FFF8E8' : '#FFD27A';
    g.fillRect(x - w / 2 + 3 + rng() * (w - 6), y - 8 + rng() * 16, 2, 2);
  }
}

function bannerGlow(g: CanvasRenderingContext2D, x: number, y: number): void {
  pool(g, x, y, 30, '255,240,210', 0.18);
}

function floodlight(g: CanvasRenderingContext2D, x: number, y: number): void {
  g.fillStyle = 'rgba(0,0,0,0.4)';
  g.fillRect(x - 1 + 4, y - 1 + 4, 3, 3);
  g.fillStyle = '#3A3A46';
  g.fillRect(x - 2, y - 2, 4, 4);
}

function floodlightGlow(g: CanvasRenderingContext2D, x: number, y: number): void {
  pool(g, x, y, 90, '255,240,200', 0.28);
  g.fillStyle = '#FFFAE0';
  g.shadowColor = '#FFF0B0';
  g.shadowBlur = 10;
  g.fillRect(x - 3, y - 2, 6, 3);
  g.shadowBlur = 0;
}

function waves(g: CanvasRenderingContext2D, w: number, h: number, rng: Rng): void {
  for (let i = 0; i < (w * h) / 2500; i++) {
    const x = rng() * w;
    const y = rng() * h;
    g.fillStyle = rng() < 0.5 ? 'rgba(120,170,220,0.18)' : 'rgba(80,120,170,0.25)';
    g.fillRect(x, y, 6 + rng() * 14, 1);
  }
}

function dunes(g: CanvasRenderingContext2D, w: number, h: number, rng: Rng): void {
  g.strokeStyle = 'rgba(120,90,60,0.35)';
  g.lineWidth = 2;
  for (let i = 0; i < (w * h) / 40000; i++) {
    const x = rng() * w;
    const y = rng() * h;
    const r = 40 + rng() * 90;
    g.beginPath();
    g.arc(x, y, r, Math.PI * 1.1, Math.PI * 1.9);
    g.stroke();
  }
}

export const CONTAINERS = ['#B8442E', '#2E6AB8', '#D9A21E', '#3C8C5A', '#8A8A96', '#C8582E'];

function container(g: CanvasRenderingContext2D, x: number, y: number, rng: Rng): void {
  const rows = 1 + ((rng() * 3) | 0);
  const vertical = rng() < 0.3;
  for (let r = 0; r < rows; r++) {
    const c = CONTAINERS[(rng() * CONTAINERS.length) | 0]!;
    const w = vertical ? 12 : 38;
    const h = vertical ? 38 : 12;
    const ox = vertical ? r * 14 : 0;
    const oy = vertical ? 0 : r * 14;
    g.fillStyle = 'rgba(0,0,0,0.35)';
    g.fillRect(x + ox + 3, y + oy + 3, w, h);
    g.fillStyle = c;
    g.fillRect(x + ox, y + oy, w, h);
    g.fillStyle = shade(c, -0.3);
    for (let k = 3; k < (vertical ? h : w); k += 4) {
      if (vertical) g.fillRect(x + ox, y + oy + k, w, 1);
      else g.fillRect(x + ox + k, y + oy, 1, h);
    }
  }
}

function cactus(g: CanvasRenderingContext2D, x: number, y: number, rng: Rng): void {
  if (rng() < 0.45) {
    const r = 4 + rng() * 7;
    g.fillStyle = 'rgba(0,0,0,0.35)';
    g.beginPath();
    g.ellipse(x + 3, y + 3, r * 1.2, r * 0.8, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = rng() < 0.5 ? '#6E5440' : '#5A4636';
    g.beginPath();
    g.ellipse(x, y, r * 1.2, r * 0.8, rng(), 0, Math.PI * 2);
    g.fill();
    return;
  }
  g.fillStyle = 'rgba(0,0,0,0.35)';
  g.beginPath();
  g.arc(x + 3, y + 3, 7, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#2E6A3A';
  g.beginPath();
  g.arc(x, y, 8, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#3E8A4C';
  for (const [dx, dy] of [
    [-10, -3],
    [10, 2],
  ] as const) {
    g.beginPath();
    g.arc(x + dx, y + dy, 4, 0, Math.PI * 2);
    g.fill();
  }
  g.fillStyle = '#5AAA66';
  g.fillRect(x - 1, y - 3, 2, 2);
}

function building(g: CanvasRenderingContext2D, x: number, y: number, rng: Rng): void {
  const w = 40 + ((rng() * 4) | 0) * 10;
  const h = 40 + ((rng() * 4) | 0) * 10;
  g.fillStyle = 'rgba(0,0,0,0.45)';
  g.fillRect(x - w / 2 + 5, y - h / 2 + 5, w, h);
  const roof = ['#2A2838', '#33313F', '#252433', '#3A3446'][(rng() * 4) | 0]!;
  g.fillStyle = roof;
  g.fillRect(x - w / 2, y - h / 2, w, h);
  g.fillStyle = shade('#3A3446', 0.15);
  g.fillRect(x - w / 2, y - h / 2, w, 2);
  g.fillStyle = '#1A1822';
  g.fillRect(x - w / 2 + 6, y - h / 2 + 6, 8, 6);
  if (rng() < 0.5) g.fillRect(x + w / 2 - 14, y + h / 2 - 12, 8, 8);
}

function buildingGlow(g: CanvasRenderingContext2D, x: number, y: number, rng: Rng): void {
  const colors = ['#FF4FA3', '#4FE3FF', '#FFC85A', '#9B6BFF'];
  const c = colors[(rng() * colors.length) | 0]!;
  g.save();
  g.shadowColor = c;
  g.shadowBlur = 8;
  g.fillStyle = c;
  g.fillRect(x - 10, y - 2, 20, 2);
  g.restore();
}

function tree(g: CanvasRenderingContext2D, x: number, y: number, rng: Rng): void {
  const r = 8 + rng() * 9;
  g.fillStyle = 'rgba(0,0,0,0.4)';
  g.beginPath();
  g.arc(x + 4, y + 4, r, 0, Math.PI * 2);
  g.fill();
  const base = rng() < 0.5 ? '#1E4A2A' : '#24563A';
  g.fillStyle = base;
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = shade(base, 0.18);
  g.beginPath();
  g.arc(x - r * 0.3, y - r * 0.3, r * 0.55, 0, Math.PI * 2);
  g.fill();
}

function stand(g: CanvasRenderingContext2D, x: number, y: number, rng: Rng): void {
  if (rng() < 0.6) {
    tree(g, x, y, rng);
    return;
  }
  g.fillStyle = 'rgba(0,0,0,0.4)';
  g.fillRect(x - 26 + 4, y - 9 + 4, 52, 18);
  g.fillStyle = '#3E3E4C';
  g.fillRect(x - 26, y - 9, 52, 18);
  for (let k = 0; k < 40; k++) {
    g.fillStyle = ['#D8141E', '#FFD200', '#FFF8E8', '#1E5BC6', '#FF8000'][(rng() * 5) | 0]!;
    g.fillRect(x - 24 + ((rng() * 48) | 0), y - 7 + ((rng() * 14) | 0), 2, 2);
  }
  g.fillStyle = '#2633C5';
  g.fillRect(x - 26, y - 11, 52, 3);
}

export const THEMES: Record<string, CircuitTheme> = {
  harbour: {
    outside: '#232A33',
    infield: '#2A313A',
    shoulder: '#30373F',
    speckle: '#3A424C',
    lamp: '255,214,150',
    density: 0.35,
    propR: 30,
    prop: container,
    far: '#0B1E36',
    nearW: 230,
    farDetail: waves,
    decor: [
      { density: 0.05, r: 40, draw: crane, glow: craneGlow },
      { density: 0.5, r: 20, water: true, draw: reflection },
      { density: 0.07, r: 22, water: true, draw: boat, glow: boatGlow },
      { density: 0.08, r: 8, water: true, draw: buoy, glow: buoyGlow },
    ],
    fpv: {
      props: 'containers',
      sky: {
        top: '#02050E',
        horizon: '#12304A',
        stars: 0.6,
        haze: '90,150,210,0.16',
        moon: { az: -1.1, e: 0.22 },
        skyline: { kind: 'cranes', h: 1.1, color: '#081018', lit: 0.5 },
      },
    },
  },
  desert: {
    outside: '#3A2A1C',
    infield: '#43301F',
    shoulder: '#4E3A28',
    speckle: '#5A4430',
    lamp: '255,190,120',
    density: 0.3,
    propR: 14,
    prop: cactus,
    far: '#33241A',
    nearW: 260,
    farDetail: dunes,
    decor: [
      { density: 0.3, r: 18, draw: rock },
      { density: 0.03, r: 26, draw: campfire, glow: campfireGlow },
      { density: 0.5, r: 8, draw: scrub },
    ],
    fpv: {
      props: 'cactus',
      sky: {
        top: '#120A2A',
        horizon: '#D0582E',
        stars: 0.3,
        haze: '255,140,70,0.22',
        sun: { az: -0.3, e: 0.015, r: 0.07, color: '#FFB25A', glow: '255,110,50' },
        skyline: { kind: 'mesas', h: 1, color: '#1E0E16', lit: 0 },
      },
    },
  },
  city: {
    outside: '#191823',
    infield: '#1F1E2B',
    shoulder: '#2A2936',
    speckle: '#2E2C3A',
    lamp: '200,220,255',
    density: 0.3,
    propR: 40,
    prop: building,
    glow: buildingGlow,
    nearW: 0,
    groundDetail: streets,
    decor: [
      { density: 0.6, r: 18, draw: lowrise, glow: lowriseGlow },
      { density: 0.3, r: 24, draw: neonSign, glow: neonGlow },
    ],
    fpv: {
      props: 'buildings',
      sky: {
        top: '#090316',
        horizon: '#45164E',
        stars: 0.08,
        haze: '255,79,163,0.14',
        skyline: { kind: 'city', h: 2.3, color: '#0C0818', lit: 0.7 },
      },
    },
  },
  forest: {
    outside: '#10281A',
    infield: '#14301E',
    shoulder: '#1F3A26',
    speckle: '#1C3A26',
    lamp: '255,220,160',
    density: 0.45,
    propR: 18,
    prop: tree,
    nearW: 0,
    decor: [
      { density: 0.05, r: 46, under: true, draw: clearing },
      { density: 0.9, r: 10, draw: bush },
      { density: 0.07, r: 8, draw: lantern, glow: lanternGlow },
    ],
    fpv: {
      props: 'pines',
      sky: {
        top: '#010407',
        horizon: '#0F2626',
        stars: 1,
        moon: { az: 0.9, e: 0.3 },
        skyline: { kind: 'pines', h: 1, color: '#030D08', lit: 0 },
      },
    },
  },
  finale: {
    outside: '#163E26',
    infield: '#1E5A34',
    shoulder: '#2A4E36',
    speckle: '#24603A',
    lamp: '255,236,190',
    density: 0.1,
    propR: 30,
    prop: stand,
    nearW: 0,
    decor: [
      { density: 0.12, r: 40, draw: grandstand, glow: crowdGlow },
      { density: 0.18, r: 26, draw: banner, glow: bannerGlow },
      { density: 0.06, r: 8, draw: floodlight, glow: floodlightGlow },
    ],
    fpv: {
      props: 'stands',
      sky: {
        top: '#080C2C',
        horizon: '#4E3870',
        stars: 0.45,
        sun: { az: 2.7, e: -0.05, r: 0, color: '#FF9A5A', glow: '255,140,90' },
        skyline: { kind: 'hills', h: 1, color: '#0A1210', lit: 0.35 },
      },
    },
  },
};

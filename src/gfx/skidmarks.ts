import type { Car } from '../race/car';
import { slideAmount } from '../race/warnings';
import type { Cam } from './world';

/** Most segments kept: a bounded ring, so a long race never grows the memory; the oldest marks are overwritten. */
export const SKID_CAPACITY = 6000;
/** A mark is only laid when the wheel has moved this far (px) since the last one. */
const MIN_STEP_PX = 3;
/** Wheel positions in the car's frame (px): along the heading, and to the side. */
const REAR_ALONG = -7;
const WHEEL_SIDE = 4.5;
/** Braking harder than this (mph/s) leaves a mark, when also quick enough. */
const HARD_BRAKE_MPH_S = 42;
const HARD_BRAKE_MIN_MPH = 40;
const SLIDE_MIN = 0.35;
const LEVELS = 4;

/** How strongly the wheels are marking the road now (0 = not at all): a spin, a slide or a hard stop. */
export function skidStrength(car: Car, decel: number): number {
  if (car.spinTime > 0 && Math.abs(car.speed) > 8) return 1;
  const slide = slideAmount(car);
  if (slide > SLIDE_MIN && car.speed > 20) return 0.45 + 0.55 * slide;
  if (decel > HARD_BRAKE_MPH_S && car.speed > HARD_BRAKE_MIN_MPH) return Math.min(0.7, 0.35 + (decel - HARD_BRAKE_MPH_S) / 120);
  return 0;
}

/** Tyre marks of the top-down view. Reads the cars only; lives with the race screen and is cleared with it. */
export class SkidMarks {
  private readonly x1 = new Float32Array(SKID_CAPACITY);
  private readonly y1 = new Float32Array(SKID_CAPACITY);
  private readonly x2 = new Float32Array(SKID_CAPACITY);
  private readonly y2 = new Float32Array(SKID_CAPACITY);
  /** 0 = empty slot, else 1..255. */
  private readonly strength = new Uint8Array(SKID_CAPACITY);
  private head = 0;
  private count = 0;
  private readonly last = new Map<number, number[]>();
  private readonly speeds = new Map<number, number>();

  clear(): void {
    this.strength.fill(0);
    this.head = 0;
    this.count = 0;
    this.last.clear();
    this.speeds.clear();
  }

  /** Number of segments held (never above SKID_CAPACITY). */
  size(): number {
    return this.count;
  }

  update(cars: Car[], dt: number): void {
    for (const car of cars) {
      const prev = this.speeds.get(car.id) ?? car.speed;
      this.speeds.set(car.id, car.speed);
      const strength = dt > 0 ? skidStrength(car, (prev - car.speed) / dt) : 0;
      if (strength <= 0) {
        this.last.delete(car.id);
        continue;
      }
      this.lay(car, Math.round(strength * 255));
    }
  }

  private lay(car: Car, strength: number): void {
    const ch = Math.cos(car.heading);
    const sh = Math.sin(car.heading);
    const before = this.last.get(car.id);
    const now: number[] = [];
    for (let i = 0; i < 2; i++) {
      const side = i === 0 ? -WHEEL_SIDE : WHEEL_SIDE;
      const x = car.x + ch * REAR_ALONG - sh * side;
      const y = car.y + sh * REAR_ALONG + ch * side;
      const px = before?.[i * 2];
      const py = before?.[i * 2 + 1];
      if (px === undefined || py === undefined) {
        now.push(x, y);
        continue;
      }
      if (Math.hypot(x - px, y - py) < MIN_STEP_PX) {
        now.push(px, py);
        continue;
      }
      this.push(px, py, x, y, strength);
      now.push(x, y);
    }
    this.last.set(car.id, now);
  }

  private push(ax: number, ay: number, bx: number, by: number, strength: number): void {
    const i = this.head;
    this.x1[i] = ax;
    this.y1[i] = ay;
    this.x2[i] = bx;
    this.y2[i] = by;
    this.strength[i] = Math.max(1, strength);
    this.head = (i + 1) % SKID_CAPACITY;
    this.count = Math.min(SKID_CAPACITY, this.count + 1);
  }

  /** Draws the marks inside the camera; the older, the fainter (the oldest at a third of their strength). */
  render(g: CanvasRenderingContext2D, cam: Cam): void {
    if (this.count === 0) return;
    g.save();
    g.lineCap = 'round';
    g.lineWidth = 2;
    g.strokeStyle = '#000';
    const margin = 4;
    for (let level = 1; level <= LEVELS; level++) {
      g.globalAlpha = 0.5 * (level / LEVELS);
      g.beginPath();
      let any = false;
      for (let k = 0; k < this.count; k++) {
        const i = (this.head - 1 - k + SKID_CAPACITY) % SKID_CAPACITY;
        const age = k / SKID_CAPACITY;
        const a = (this.strength[i]! / 255) * (1 - 0.67 * age);
        if (Math.min(LEVELS, Math.max(1, Math.ceil(a * LEVELS))) !== level) continue;
        const ax = this.x1[i]! - cam.x;
        const ay = this.y1[i]! - cam.y;
        const bx = this.x2[i]! - cam.x;
        const by = this.y2[i]! - cam.y;
        if (Math.max(ax, bx) < -margin || Math.min(ax, bx) > cam.w + margin) continue;
        if (Math.max(ay, by) < -margin || Math.min(ay, by) > cam.h + margin) continue;
        g.moveTo(ax, ay);
        g.lineTo(bx, by);
        any = true;
      }
      if (any) g.stroke();
    }
    g.restore();
  }
}

/** Heat of the brake discs (0..1) per car: builds up while braking at speed, cools off after. Game time, so deterministic. */
export class BrakeHeat {
  private readonly heat = new Map<number, number>();

  clear(): void {
    this.heat.clear();
  }

  update(cars: Car[], dt: number): void {
    for (const car of cars) {
      const h = this.heat.get(car.id) ?? 0;
      const hot = car.braking && car.speed > 60;
      const next = hot ? h + dt * (car.speed / 180) * 0.5 : h - dt * 0.35;
      this.heat.set(car.id, Math.min(1, Math.max(0, next)));
    }
  }

  of(car: Car): number {
    return this.heat.get(car.id) ?? 0;
  }
}

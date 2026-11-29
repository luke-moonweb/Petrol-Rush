import type { Car } from '../race/car';
import type { Race } from '../race/race';
import { reducedMotion, smoothstep } from './motion';

/** A row slides to its new place in this many seconds of game time. */
export const ROW_SLIDE_S = 0.3;
/** The green or red flash of a place gained or lost fades out in this long. */
export const FLASH_S = 1.1;
/** Needle smoothing: the time constant (s) of the pull towards the true value. */
const NEEDLE_TAU_S = 0.08;

interface Row {
  from: number;
  to: number;
  t: number;
  /** Seconds left of the flash, and its sign (+1 gained a place, -1 lost one). */
  flash: number;
  sign: number;
}

/**
 * What the HUD panel remembers between frames: where each timing-tower row is on its way to its place, the
 * flash of a changed place, and the shown needle values. The race stays untouched; this is stepped by
 * `RaceState.update` in game time, so the screens are deterministic. With reduced motion everything snaps.
 */
export class HudView {
  private readonly rows = new Map<Car, Row>();
  private speed: number | null = null;
  private fuel: number | null = null;

  step(race: Race, dt: number): void {
    const still = reducedMotion();
    race.standings().forEach((car, i) => {
      let r = this.rows.get(car);
      if (!r) {
        r = { from: i, to: i, t: ROW_SLIDE_S, flash: 0, sign: 0 };
        this.rows.set(car, r);
      }
      if (r.to !== i) {
        const at = this.slot(r);
        r.sign = i < r.to ? 1 : -1;
        r.from = still ? i : at;
        r.to = i;
        r.t = still ? ROW_SLIDE_S : 0;
        r.flash = still ? 0 : FLASH_S;
      }
      r.t = Math.min(ROW_SLIDE_S, r.t + dt);
      r.flash = Math.max(0, r.flash - dt);
    });
    const k = still ? 1 : 1 - Math.exp(-dt / NEEDLE_TAU_S);
    this.speed = this.speed === null ? race.player.speed : this.speed + (race.player.speed - this.speed) * k;
    this.fuel = this.fuel === null ? race.player.fuel : this.fuel + (race.player.fuel - this.fuel) * k;
  }

  private slot(r: Row): number {
    return r.from + (r.to - r.from) * smoothstep(r.t / ROW_SLIDE_S);
  }

  /** The row's place as a fractional index: its target while still, in between while sliding. */
  place(car: Car, target: number): number {
    const r = this.rows.get(car);
    return r && r.to === target ? this.slot(r) : target;
  }

  /** The flash: sign +1 (gain) or -1 (loss) and strength 0..1, or null. */
  flash(car: Car): { sign: number; k: number } | null {
    const r = this.rows.get(car);
    return r && r.flash > 0 ? { sign: r.sign, k: r.flash / FLASH_S } : null;
  }

  shownSpeed(actual: number): number {
    return this.speed ?? actual;
  }

  shownFuel(actual: number): number {
    return this.fuel ?? actual;
  }
}

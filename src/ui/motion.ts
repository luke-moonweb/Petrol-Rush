// Shared motion helpers of the screens: the reduced-motion switch, the menu clock, the fade between screens
// and the selection highlight. Everything runs on game time (the `Game.step` clock), never on the wall clock,
// so the screen fingerprints stay deterministic. With reduced motion every effect is off.

let motion: MediaQueryList | null = null;
export function reducedMotion(): boolean {
  if (!motion && typeof matchMedia === 'function') motion = matchMedia('(prefers-reduced-motion: reduce)');
  return motion?.matches ?? false;
}

export function smoothstep(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
}

/** Longest fade over a screen change; it never delays input (the new screen is live at once). */
export const FADE_S = 0.2;
const FADE_FROM = 0.7;

let clock = 0;
let fadeLeft = 0;
const selSince = new Map<string, number>();

/** Advances the menu clock and the fade; called once per game step. */
export function stepMotion(dt: number): void {
  clock += dt;
  fadeLeft = Math.max(0, fadeLeft - dt);
}

/** A screen change: the new screen starts dark and clears up in `FADE_S`. */
export function startFade(): void {
  fadeLeft = reducedMotion() ? 0 : FADE_S;
  selSince.clear();
}

/** The black veil over the new screen, 0 when no fade runs. */
export function fadeAlpha(): number {
  return fadeLeft <= 0 ? 0 : FADE_FROM * (fadeLeft / FADE_S) ** 2;
}

export function drawFade(g: CanvasRenderingContext2D, w: number, h: number): void {
  const a = fadeAlpha();
  if (a <= 0) return;
  g.fillStyle = `rgba(14,12,28,${a.toFixed(3)})`;
  g.fillRect(0, 0, w, h);
}

const SELECT_S = 0.16;

/**
 * How far a menu item's highlight has grown (0..1) and its pulse (0..1) for the item `key`. The item
 * must be asked about every frame it is drawn: an item drawn unselected forgets its time.
 */
export function selection(key: string, sel: boolean): { grow: number; pulse: number } {
  if (!sel) {
    selSince.delete(key);
    return { grow: 0, pulse: 0 };
  }
  if (reducedMotion()) return { grow: 1, pulse: 0 };
  let since = selSince.get(key);
  if (since === undefined) {
    since = clock;
    selSince.set(key, since);
  }
  const age = clock - since;
  return { grow: smoothstep(age / SELECT_S), pulse: age < SELECT_S ? 0 : 0.5 + 0.5 * Math.sin((age - SELECT_S) * 5) };
}

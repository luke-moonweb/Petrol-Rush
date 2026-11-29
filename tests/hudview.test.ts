import { describe, expect, it } from 'vitest';
import type { Car } from '../src/race/car';
import type { Race } from '../src/race/race';
import { FLASH_S, HudView, ROW_SLIDE_S } from '../src/ui/hudview';
import { fadeAlpha, selection, startFade, stepMotion } from '../src/ui/motion';

function fake(order: Car[], speed = 0, fuel = 1): Race {
  return { standings: () => order, player: { speed, fuel } } as unknown as Race;
}

describe('HudView', () => {
  const a = { isPlayer: true } as Car;
  const b = { isPlayer: false } as Car;

  it('slides a row over ROW_SLIDE_S and flashes the gain', () => {
    const v = new HudView();
    v.step(fake([b, a]), 0.01);
    expect(v.place(a, 1)).toBe(1);
    v.step(fake([a, b]), 0.01);
    expect(v.flash(a)?.sign).toBe(1);
    expect(v.flash(b)?.sign).toBe(-1);
    const mid = v.place(a, 0);
    expect(mid).toBeGreaterThan(0);
    expect(mid).toBeLessThan(1);
    for (let t = 0; t < ROW_SLIDE_S; t += 0.01) v.step(fake([a, b]), 0.01);
    expect(v.place(a, 0)).toBe(0);
    for (let t = 0; t < FLASH_S; t += 0.05) v.step(fake([a, b]), 0.05);
    expect(v.flash(a)).toBeNull();
  });

  it('pulls the needle towards the value instead of jumping', () => {
    const v = new HudView();
    v.step(fake([a], 0), 0.016);
    v.step(fake([a], 100), 0.016);
    expect(v.shownSpeed(100)).toBeGreaterThan(0);
    expect(v.shownSpeed(100)).toBeLessThan(100);
  });
});

describe('motion', () => {
  it('fades a screen change out within 0.25 s', () => {
    startFade();
    expect(fadeAlpha()).toBeGreaterThan(0);
    for (let i = 0; i < 15; i++) stepMotion(1 / 60);
    expect(fadeAlpha()).toBe(0);
  });

  it('grows the selection highlight and forgets an unselected item', () => {
    expect(selection('x', true).grow).toBe(0);
    for (let i = 0; i < 12; i++) stepMotion(1 / 60);
    expect(selection('x', true).grow).toBe(1);
    selection('x', false);
    expect(selection('x', true).grow).toBe(0);
  });
});

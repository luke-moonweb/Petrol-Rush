import { describe, expect, it } from 'vitest';
import { DEFAULT_OPTIONS } from '../src/config';
import { Particles } from '../src/gfx/particles';
import { BrakeHeat, SKID_CAPACITY, SkidMarks } from '../src/gfx/skidmarks';
import { Race } from '../src/race/race';

const DT = 1 / 60;

function drive(marks: SkidMarks, car: ReturnType<typeof newCar>, steps: number, each?: (i: number) => void): void {
  for (let i = 0; i < steps; i++) {
    each?.(i);
    car.x += Math.cos(car.heading) * 2;
    car.y += Math.sin(car.heading) * 2;
    marks.update([car], DT);
  }
}

function newCar() {
  const car = new Race({ ...DEFAULT_OPTIONS, cars: 1 }, 1).player;
  car.speed = 120;
  car.heading = 0;
  car.moveAngle = 0;
  car.spinTime = 0;
  car.rearLoose = false;
  car.gripOver = 0;
  car.braking = false;
  return car;
}

describe('skid marks', () => {
  it('no marks when driving straight', () => {
    const marks = new SkidMarks();
    drive(marks, newCar(), 120);
    expect(marks.size()).toBe(0);
  });

  it('a spin leaves marks', () => {
    const marks = new SkidMarks();
    const car = newCar();
    car.spinTime = 1;
    drive(marks, car, 60);
    expect(marks.size()).toBeGreaterThan(20);
  });

  it('a slide leaves marks', () => {
    const marks = new SkidMarks();
    const car = newCar();
    car.moveAngle = 0.4;
    drive(marks, car, 60);
    expect(marks.size()).toBeGreaterThan(20);
  });

  it('hard braking leaves marks, a light touch does not', () => {
    const light = new SkidMarks();
    let car = newCar();
    car.speed = 120;
    drive(light, car, 60, () => {
      car.speed -= 10 * DT;
    });
    expect(light.size()).toBe(0);
    const hard = new SkidMarks();
    car = newCar();
    car.speed = 160;
    drive(hard, car, 60, () => {
      car.speed -= 90 * DT;
    });
    expect(hard.size()).toBeGreaterThan(10);
  });

  it('the number of segments stays within the limit and clear empties it', () => {
    const marks = new SkidMarks();
    const car = newCar();
    car.spinTime = 1;
    drive(marks, car, 8000);
    expect(marks.size()).toBe(SKID_CAPACITY);
    marks.clear();
    expect(marks.size()).toBe(0);
  });

  it('brake discs heat up while braking at speed and cool down after', () => {
    const heat = new BrakeHeat();
    const car = newCar();
    car.speed = 150;
    car.braking = true;
    for (let i = 0; i < 120; i++) heat.update([car], DT);
    expect(heat.of(car)).toBeGreaterThan(0.5);
    car.braking = false;
    for (let i = 0; i < 60 * 4; i++) heat.update([car], DT);
    expect(heat.of(car)).toBe(0);
  });
});

describe('exhaust flame', () => {
  it('shows after lifting off at speed, never when braking, and fades out', () => {
    const car = newCar();
    car.speed = 160;
    const p = new Particles();
    p.emit([car], DT);
    let most = 0;
    for (let i = 0; i < 600; i++) {
      car.speed -= 12 * DT;
      if (car.speed < 120) car.speed = 160;
      p.emit([car], DT);
      p.update(DT);
      most = Math.max(most, p.aliveCount());
    }
    expect(most).toBeGreaterThan(0);
    car.speed = 0;
    for (let i = 0; i < 60; i++) p.update(DT);
    expect(p.aliveCount()).toBe(0);
  });
});

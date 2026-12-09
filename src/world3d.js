// World3D: app-level state for the cubic automaton (cells + age).
import { makeGrid3, step3, parseRule3d, ruleToString3d, CUBE_SIZES } from "./engine/life3d.js";

export const MAX_AGE_3D = 12;

export class World3D {
  /** @param {{n?: number, rule?: {b:number[],s:number[]}}} [opts] */
  constructor(opts = {}) {
    this.n = opts.n ?? CUBE_SIZES.m;
    this.cells = makeGrid3(this.n);
    this.ages = new Uint8Array(this.n * this.n * this.n);
    this.rule = opts.rule ?? parseRule3d("B5/S4,5");
    this.gen = 0;
    this.pop = 0;
  }

  ruleText() {
    return ruleToString3d(this.rule.b, this.rule.s);
  }

  setRule(b, s) {
    this.rule = { b: [...b].sort((a, z) => a - z), s: [...s].sort((a, z) => a - z) };
  }

  stepOnce() {
    const { grid, pop } = step3(this.cells, this.n, this.rule);
    for (let i = 0; i < this.cells.length; i++) {
      this.ages[i] = grid[i] === 1 ? (this.cells[i] === 1 ? Math.min(this.ages[i] + 1, MAX_AGE_3D) : 1) : 0;
    }
    this.cells = grid;
    this.gen += 1;
    this.pop = pop;
    return { pop };
  }

  paint(x, y, z, value) {
    const i = (z * this.n + y) * this.n + x;
    this.cells[i] = value;
    this.ages[i] = value ? 1 : 0;
    this.recount();
  }

  toggle(x, y, z) {
    const i = (z * this.n + y) * this.n + x;
    this.paint(x, y, z, this.cells[i] ? 0 : 1);
  }

  clear() {
    this.cells.fill(0);
    this.ages.fill(0);
    this.gen = 0;
    this.pop = 0;
  }

  randomize(density) {
    this.clear();
    for (let i = 0; i < this.cells.length; i++) {
      if (Math.random() < density) {
        this.cells[i] = 1;
        this.ages[i] = 1 + Math.floor(Math.random() * 3);
      }
    }
    this.recount();
  }

  /** Sphere seed around the cube center — pretty first state for 3D. */
  seedSphere(radius) {
    this.clear();
    const c = (this.n - 1) / 2;
    const r2 = radius * radius;
    for (let z = 0; z < this.n; z++) {
      for (let y = 0; y < this.n; y++) {
        for (let x = 0; x < this.n; x++) {
          const d = (x - c) ** 2 + (y - c) ** 2 + (z - c) ** 2;
          if (d <= r2 && Math.random() < 0.55) this.paint(x, y, z, 1);
        }
      }
    }
    this.recount();
  }

  /** Live neighbour count for a voxel (torus). */
  neighbours(x, y, z) {
    let count = 0;
    for (let dz = -1; dz <= 1; dz++) {
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (dx === 0 && dy === 0 && dz === 0) continue;
          const tx = (x + dx + this.n) % this.n;
          const ty = (y + dy + this.n) % this.n;
          const tz = (z + dz + this.n) % this.n;
          count += this.cells[(tz * this.n + ty) * this.n + tx];
        }
      }
    }
    return count;
  }

  recount() {
    let pop = 0;
    for (let i = 0; i < this.cells.length; i++) pop += this.cells[i];
    this.pop = pop;
    return pop;
  }

  serialize() {
    return {
      n: this.n,
      rule: this.ruleText(),
      gen: this.gen,
      cells: Array.from(this.cells),
      ages: Array.from(this.ages),
    };
  }

  /** @param {ReturnType<World3D['serialize']>} data */
  static restore(data) {
    const w = new World3D({ n: data.n, rule: parseRule3d(data.rule) });
    if (Array.isArray(data.cells) && data.cells.length === w.cells.length) w.cells.set(data.cells);
    if (Array.isArray(data.ages) && data.ages.length === w.ages.length) w.ages.set(data.ages);
    w.gen = data.gen ?? 0;
    w.recount();
    return w;
  }
}

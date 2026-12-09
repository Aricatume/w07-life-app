// World: app-level state over the pure engine. Cells + age + death fade.
import { makeGrid, step, parseRule, ruleToString } from "./engine/life.js";

export const MAX_AGE = 12; // generations of colour ramp for a living cell
export const FADE_MAX = 28; // frames an ember glows after death

export const GRID_SIZES = {
  s: { cols: 36, rows: 24 },
  m: { cols: 48, rows: 32 },
  l: { cols: 72, rows: 48 },
};

export class World {
  /** @param {{cols?: number, rows?: number, rule?: {b:number[],s:number[]}}} [opts] */
  constructor(opts = {}) {
    this.cols = opts.cols ?? GRID_SIZES.m.cols;
    this.rows = opts.rows ?? GRID_SIZES.m.rows;
    this.cells = makeGrid(this.cols, this.rows);
    this.ages = new Uint8Array(this.cols * this.rows); // 0 dead, 1..MAX_AGE alive
    this.fade = new Uint8Array(this.cols * this.rows); // 0..FADE_MAX ember
    this.rule = opts.rule ?? parseRule("B3/S23");
    this.gen = 0;
    this.pop = 0;
  }

  ruleText() {
    return ruleToString(this.rule.b, this.rule.s);
  }

  setRule(b, s) {
    this.rule = { b: [...b].sort((a, z) => a - z), s: [...s].sort((a, z) => a - z) };
  }

  /** One generation: engine step + age bookkeeping. */
  stepOnce() {
    const { grid, born, died, pop } = step(this.cells, this.cols, this.rows, this.rule);
    for (let i = 0; i < this.cells.length; i++) {
      if (grid[i] === 1) {
        this.ages[i] = this.cells[i] === 1 ? Math.min(this.ages[i] + 1, MAX_AGE) : 1;
        this.fade[i] = 0;
      } else {
        if (this.cells[i] === 1) this.fade[i] = FADE_MAX; // just died -> ember
        this.ages[i] = 0;
      }
    }
    this.cells = grid;
    this.gen += 1;
    this.pop = pop;
    this.born = born;
    this.died = died;
    return { born, died };
  }

  /** Decays every ember by one frame step. */
  decayFade() {
    for (let i = 0; i < this.fade.length; i++) {
      if (this.fade[i] > 0) this.fade[i] -= 1;
    }
  }

  paint(x, y, value) {
    const i = y * this.cols + x;
    this.cells[i] = value;
    this.ages[i] = value ? 1 : 0;
    if (!value) this.fade[i] = FADE_MAX;
    this.recount();
  }

  toggle(x, y) {
    const i = y * this.cols + x;
    this.paint(x, y, this.cells[i] ? 0 : 1);
  }

  clear() {
    this.cells.fill(0);
    this.ages.fill(0);
    this.fade.fill(0);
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

  /** Stamps a pattern ([[x,y],...]) centered at (cx, cy). */
  stamp(patternCells, cx, cy) {
    const minX = Math.min(...patternCells.map(([x]) => x));
    const maxX = Math.max(...patternCells.map(([x]) => x));
    const minY = Math.min(...patternCells.map(([, y]) => y));
    const maxY = Math.max(...patternCells.map(([, y]) => y));
    const w = maxX - minX + 1;
    const h = maxY - minY + 1;
    const ox = Math.floor(cx - w / 2 - minX);
    const oy = Math.floor(cy - h / 2 - minY);
    for (const [x, y] of patternCells) {
      const tx = ((x + ox) % this.cols + this.cols) % this.cols;
      const ty = ((y + oy) % this.rows + this.rows) % this.rows;
      this.paint(tx, ty, 1);
    }
    this.recount();
  }

  /** Live neighbour count for a cell (torus). */
  neighbours(x, y) {
    let n = 0;
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        if (dx === 0 && dy === 0) continue;
        const tx = (x + dx + this.cols) % this.cols;
        const ty = (y + dy + this.rows) % this.rows;
        n += this.cells[ty * this.cols + tx];
      }
    }
    return n;
  }

  recount() {
    let pop = 0;
    for (let i = 0; i < this.cells.length; i++) pop += this.cells[i];
    this.pop = pop;
    return pop;
  }

  serialize() {
    return {
      cols: this.cols,
      rows: this.rows,
      rule: this.ruleText(),
      gen: this.gen,
      cells: Array.from(this.cells),
      ages: Array.from(this.ages),
    };
  }

  /** @param {ReturnType<World['serialize']>} data */
  static restore(data) {
    const w = new World({ cols: data.cols, rows: data.rows, rule: parseRule(data.rule) });
    if (Array.isArray(data.cells) && data.cells.length === w.cells.length) {
      w.cells.set(data.cells);
    }
    if (Array.isArray(data.ages) && data.ages.length === w.ages.length) {
      w.ages.set(data.ages);
    }
    w.gen = data.gen ?? 0;
    w.recount();
    return w;
  }
}

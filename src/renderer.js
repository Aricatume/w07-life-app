// BoardRenderer: canvas drawing. Neon cells by age, dying embers, crisp pixels.
import { MAX_AGE, FADE_MAX } from "./world.js";

// hsl colour ramp: newborn flash (near-white cyan) -> living cyan -> aged violet.
function cellColor(age) {
  const a = Math.min(age, MAX_AGE);
  if (a <= 1) return "hsl(185 100% 92%)";
  const t = (a - 1) / (MAX_AGE - 1);
  const hue = 190 + t * 75; // 190 -> 265
  const light = 72 - t * 32; // 72% -> 40%
  return `hsl(${hue} 95% ${light}%)`;
}

function emberColor(f) {
  const k = f / FADE_MAX;
  return `hsla(285 90% 62% / ${(k * 0.85).toFixed(3)})`;
}

export class BoardRenderer {
  /**
   * @param {HTMLCanvasElement} canvas
   * @param {{cols:number, rows:number, cells:Uint8Array, ages:Uint8Array, fade:Uint8Array}} world
   */
  constructor(canvas, world) {
    this.canvas = canvas;
    this.world = world;
    this.ctx = canvas.getContext("2d");
    this.cell = 1;
    this.reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }

  resize() {
    const wrap = this.canvas.parentElement;
    const cssW = Math.max(120, wrap.clientWidth - 12);
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const cssH = Math.round((cssW * this.world.rows) / this.world.cols);
    this.canvas.style.width = `${cssW}px`;
    this.canvas.style.height = `${cssH}px`;
    this.canvas.width = Math.round(cssW * dpr);
    this.canvas.height = Math.round(cssH * dpr);
    this.dpr = dpr;
    this.cell = this.canvas.width / this.world.cols;
  }

  draw() {
    const { ctx, world } = this;
    const c = this.cell;
    const w = this.canvas.width;
    const h = this.canvas.height;
    ctx.fillStyle = "#04060b";
    ctx.fillRect(0, 0, w, h);

    // dead embers (one rect each, faded out)
    for (let i = 0; i < world.fade.length; i++) {
      if (world.fade[i] === 0) continue;
      ctx.fillStyle = emberColor(world.fade[i]);
      ctx.fillRect((i % world.cols) * c, Math.floor(i / world.cols) * c, c, c);
    }

    // living cells: colour by age, slight halo for the youngest
    for (let i = 0; i < world.cells.length; i++) {
      if (world.cells[i] === 0) continue;
      const x = (i % world.cols) * c;
      const y = Math.floor(i / world.cols) * c;
      ctx.fillStyle = cellColor(world.ages[i]);
      ctx.fillRect(x, y, c, c);
      if (!this.reducedMotion && world.ages[i] <= 2 && c >= 4) {
        ctx.fillStyle = "hsla(185 100% 80% / 0.28)";
        ctx.fillRect(x - c * 0.5, y - c * 0.5, c * 2, c * 2);
      }
    }

    // faint grid lines on large cells only
    if (c >= 6) {
      ctx.strokeStyle = "rgba(70, 90, 130, 0.12)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let x = 0; x <= world.cols; x++) {
        ctx.moveTo(x * c, 0);
        ctx.lineTo(x * c, h);
      }
      for (let y = 0; y <= world.rows; y++) {
        ctx.moveTo(0, y * c);
        ctx.lineTo(w, y * c);
      }
      ctx.stroke();
    }
  }

  /** Canvas pixel -> cell coordinates (or null). */
  cellAt(clientX, clientY) {
    const r = this.canvas.getBoundingClientRect();
    const x = Math.floor(((clientX - r.left) / r.width) * this.world.cols);
    const y = Math.floor(((clientY - r.top) / r.height) * this.world.rows);
    if (x < 0 || y < 0 || x >= this.world.cols || y >= this.world.rows) return null;
    return { x, y };
  }
}

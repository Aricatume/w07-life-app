// SliceView: 2D editor for one plane of the 3D cube (axis X/Y/Z + layer index).
import { MAX_AGE_3D } from "./world3d.js";

function cellColor(age) {
  const a = Math.min(age, MAX_AGE_3D);
  if (a <= 1) return "hsl(185 100% 92%)";
  const t = (a - 1) / (MAX_AGE_3D - 1);
  return `hsl(${190 + t * 75} 95% ${72 - t * 32}%)`;
}

export class SliceView {
  /**
   * @param {HTMLCanvasElement} canvas
   * @param {import('./world3d.js').World3D} world
   */
  constructor(canvas, world) {
    this.canvas = canvas;
    this.world = world;
    this.ctx = canvas.getContext("2d");
    this.axis = "z";
    this.layer = Math.floor((world.n - 1) / 2);
    this.resize();
  }

  resize() {
    const n = this.world.n;
    const wrap = this.canvas.parentElement;
    const css = Math.min(360, wrap.clientWidth - 16);
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    this.canvas.style.width = `${css}px`;
    this.canvas.style.height = `${css}px`;
    this.canvas.width = Math.round(css * dpr);
    this.canvas.height = Math.round(css * dpr);
    this.cell = this.canvas.width / n;
  }

  clampLayer() {
    this.layer = Math.max(0, Math.min(this.layer, this.world.n - 1));
  }

  /** Grid row/col -> world coords on the current slice. */
  toCoords(r, c) {
    const l = this.layer;
    switch (this.axis) {
      case "y":
        return { x: c, y: l, z: r };
      case "x":
        return { x: l, y: r, z: c };
      default:
        return { x: c, y: r, z: l };
    }
  }

  indexOf(r, c) {
    const { x, y, z } = this.toCoords(r, c);
    const n = this.world.n;
    return (z * n + y) * n + x;
  }

  render() {
    const { ctx, world } = this;
    const n = world.n;
    const c = this.cell;
    ctx.fillStyle = "#04060b";
    ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    for (let r = 0; r < n; r++) {
      for (let col = 0; col < n; col++) {
        const i = this.indexOf(r, col);
        if (world.cells[i] === 0) continue;
        ctx.fillStyle = cellColor(world.ages[i]);
        ctx.fillRect(col * c, r * c, c, c);
      }
    }
    if (c >= 6) {
      ctx.strokeStyle = "rgba(70, 90, 130, 0.14)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let k = 0; k <= n; k++) {
        ctx.moveTo(k * c, 0);
        ctx.lineTo(k * c, this.canvas.height);
        ctx.moveTo(0, k * c);
        ctx.lineTo(this.canvas.width, k * c);
      }
      ctx.stroke();
    }
  }

  /** Canvas pixel -> slice grid {r, c} (or null). */
  cellAt(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    const n = this.world.n;
    const c = Math.floor(((clientX - rect.left) / rect.width) * n);
    const r = Math.floor(((clientY - rect.top) / rect.height) * n);
    if (c < 0 || r < 0 || c >= n || r >= n) return null;
    return { r, c };
  }
}

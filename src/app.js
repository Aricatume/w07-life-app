// App controller: 2D world + 3D cube, renderers, loop, controls, persistence.
import { World, GRID_SIZES } from "./world.js";
import { BoardRenderer } from "./renderer.js";
import { World3D } from "./world3d.js";
import { SliceView } from "./sliceview.js";
import { PRESETS, PATTERNS } from "./engine/life.js";
import { PRESETS3D, CUBE_SIZES } from "./engine/life3d.js";
import { t } from "./i18n.js";
import { load, save } from "./storage.js";

// slider 0..10 -> generations per second
const RATES = [0.5, 1, 1.5, 2, 3, 5, 8, 12, 16, 20, 24];
const CUBE_SIDE = [CUBE_SIZES.s, CUBE_SIZES.m, CUBE_SIZES.l];

export class App {
  constructor(uiHooks) {
    this.hooks = uiHooks; // { openHint, openHint3d, openConstructor, openConstructor3d }
    this.running = false;
    this.drawMode = "pen";
    this.acc = 0;
    this.lastT = performance.now();
    this.history = [];
    this.saveTimer = null;
    this.mode = load("mode", "2d");

    this.world = this.restore2d();
    this.world3d = this.restore3d();
    this.speedIdx = load("speed", 5);
    this.density = load("density", 20);

    this.canvas = document.getElementById("board");
    this.canvas3d = document.getElementById("view3d");
    this.renderer = new BoardRenderer(this.canvas, this.world);
    this.renderer3d = null; // lazy: three.js loads on first "Куб" switch
    this.sliceView = new SliceView(document.getElementById("slice"), this.world3d);
    this.sliceDirty = true;

    this.el = {
      play: document.getElementById("btn-play"),
      step: document.getElementById("btn-step"),
      clear: document.getElementById("btn-clear"),
      random: document.getElementById("btn-random"),
      eraser: document.getElementById("btn-eraser"),
      patterns: document.getElementById("btn-patterns"),
      speed: document.getElementById("speed"),
      density: document.getElementById("density"),
      gen: document.getElementById("stat-gen"),
      pop: document.getElementById("stat-pop"),
      ruleLabel: document.getElementById("rule-label"),
      spark: document.getElementById("spark"),
      presets: document.querySelectorAll(".preset"),
      presets3d: document.querySelectorAll(".preset3d"),
      view2d: document.getElementById("btn-view2d"),
      view3d: document.getElementById("btn-view3d"),
      cubeSize: document.getElementById("cube-size"),
      cubeSizeLabel: document.getElementById("cube-size-label"),
      boardWrap: document.querySelector(".board-wrap"),
      cubeWrap: document.querySelector(".cube-wrap"),
      presetsWrap3d: document.querySelector(".presets-3d"),
      cubeSizeRow: document.querySelector(".cube-size-row"),
      slicePanel: document.querySelector(".slice-panel"),
      slice: document.getElementById("slice"),
      sliceLayer: document.getElementById("slice-layer"),
      sliceLayerLabel: document.getElementById("slice-layer-label"),
      axisX: document.getElementById("axis-x"),
      axisY: document.getElementById("axis-y"),
      axisZ: document.getElementById("axis-z"),
    };

    this.wireControls();
    this.wireSliceControls();
    this.refreshSliceLayerUi();
    this.setMode(this.mode === "3d" ? "3d" : "2d", { initial: true });
    this.renderer.resize();
    if (this.mode === "3d") this.ensure3d();
    this.reflectRule();
    this.refreshStats();
    this.scheduleSave();
    requestAnimationFrame((ts) => this.loop(ts));
  }

  /** Lazily loads three.js and builds the 3D renderer. */
  async ensure3d() {
    if (this.renderer3d) return this.renderer3d;
    const { Renderer3D } = await import("./renderer3d.js");
    this.renderer3d = new Renderer3D(this.canvas3d, this.world3d);
    this.renderer3d.resize();
    this.renderer3d.syncVoxels();
    return this.renderer3d;
  }

  restore2d() {
    const saved = load("world", null);
    if (saved) return World.restore(saved);
    const w = new World(GRID_SIZES.m);
    const glider = PATTERNS.find((p) => p.id === "glider");
    const rp = PATTERNS.find((p) => p.id === "r-pentomino");
    w.stamp(glider.cells, 12, 6);
    w.stamp(rp.cells, 30, 20);
    w.gen = 0;
    return w;
  }

  restore3d() {
    const saved = load("world3d", null);
    if (saved) return World3D.restore(saved);
    const w = new World3D({ n: CUBE_SIZES.m });
    w.seedSphere(w.n * 0.25);
    w.gen = 0;
    return w;
  }

  activeWorld() {
    return this.mode === "3d" ? this.world3d : this.world;
  }

  rate() {
    return RATES[Math.min(Math.max(this.speedIdx, 0), RATES.length - 1)];
  }

  // ---------- mode ----------

  wireSliceControls() {
    const setAxis = (axis, btn) => {
      this.sliceView.axis = axis;
      this.sliceView.clampLayer();
      [this.el.axisX, this.el.axisY, this.el.axisZ].forEach((b) => b.classList.toggle("is-active", b === btn));
      this.refreshSliceLayerUi();
      this.sliceDirty = true;
      if (this.renderer3d) this.renderer3d.setSlice(axis, this.sliceView.layer);
    };
    this.el.axisX.addEventListener("click", () => setAxis("x", this.el.axisX));
    this.el.axisY.addEventListener("click", () => setAxis("y", this.el.axisY));
    this.el.axisZ.addEventListener("click", () => setAxis("z", this.el.axisZ));

    this.el.sliceLayer.addEventListener("input", () => {
      this.sliceView.layer = Number(this.el.sliceLayer.value);
      this.refreshSliceLayerUi();
      this.sliceDirty = true;
      if (this.renderer3d) this.renderer3d.setSlice(this.sliceView.axis, this.sliceView.layer);
    });

    // draw on the slice with drag (same pen/eraser as everywhere)
    let drawing = false;
    const apply = (e) => {
      const cell = this.sliceView.cellAt(e.clientX, e.clientY);
      if (!cell) return;
      const i = this.sliceView.indexOf(cell.r, cell.c);
      const value = this.drawMode === "pen" ? 1 : 0;
      if (this.world3d.cells[i] !== value) {
        const { x, y, z } = this.sliceView.toCoords(cell.r, cell.c);
        this.world3d.paint(x, y, z, value);
        if (this.renderer3d) this.renderer3d.syncVoxels();
        this.sliceDirty = true;
      }
    };
    const onDown = (e) => {
      drawing = true;
      this.el.slice.setPointerCapture(e.pointerId);
      apply(e);
    };
    const onMove = (e) => {
      if (drawing) apply(e);
    };
    const onUp = (e) => {
      if (!drawing) return;
      drawing = false;
      this.pushHistory();
      this.refreshStats();
      this.scheduleSave();
      if (this.renderer3d) this.renderer3d.syncVoxels();
    };
    this.el.slice.addEventListener("pointerdown", onDown);
    this.el.slice.addEventListener("pointermove", onMove);
    this.el.slice.addEventListener("pointerup", onUp);
    this.el.slice.addEventListener("pointercancel", () => (drawing = false));
  }

  refreshSliceLayerUi() {
    const n = this.world3d.n;
    this.el.sliceLayer.max = String(n - 1);
    this.el.sliceLayer.value = String(this.sliceView.layer);
    this.el.sliceLayerLabel.textContent = `${this.sliceView.layer + 1}/${n}`;
  }

  setMode(mode, opts = {}) {
    this.mode = mode;
    this.pause();
    this.acc = 0;
    this.history = [];
    const is3d = mode === "3d";
    this.el.view2d.classList.toggle("is-active", !is3d);
    this.el.view3d.classList.toggle("is-active", is3d);
    this.el.boardWrap.hidden = is3d;
    this.el.cubeWrap.hidden = !is3d;
    this.el.presetsWrap3d.hidden = !is3d;
    this.el.cubeSizeRow.hidden = !is3d;
    this.el.slicePanel.hidden = !is3d;
    this.el.patterns.hidden = is3d;
    this.el.eraser.hidden = false;
    this.sliceDirty = true;
    if (is3d) {
      this.ensure3d().then((r) => {
        r.resize();
        r.setSlice(this.sliceView.axis, this.sliceView.layer);
      });
      this.sliceView.resize();
    }
    if (!opts.initial) {
      save("mode", mode);
      this.refreshStats();
    }
    this.reflectRule();
  }

  // ---------- controls ----------

  wireControls() {
    this.el.play.addEventListener("click", () => this.toggleRun());
    this.el.step.addEventListener("click", () => {
      this.pause();
      this.activeWorld().stepOnce();
      this.pushHistory();
      this.afterStep();
    });
    this.el.clear.addEventListener("click", () => {
      this.activeWorld().clear();
      this.pushHistory();
      this.afterStep();
    });
    this.el.random.addEventListener("click", () => {
      const w = this.activeWorld();
      w.randomize(this.density / 100);
      this.pushHistory();
      this.afterStep();
      if (this.mode === "3d" && this.renderer3d) this.renderer3d.syncVoxels();
    });
    this.el.eraser.addEventListener("click", () => this.toggleEraser());
    this.el.view2d.addEventListener("click", () => this.setMode("2d"));
    this.el.view3d.addEventListener("click", () => this.setMode("3d"));
    this.el.speed.value = String(this.speedIdx);
    this.el.speed.addEventListener("input", () => {
      this.speedIdx = Number(this.el.speed.value);
      save("speed", this.speedIdx);
    });
    this.el.density.value = String(this.density);
    this.el.density.addEventListener("input", () => {
      this.density = Number(this.el.density.value);
      save("density", this.density);
    });
    this.el.cubeSize.addEventListener("input", () => this.setCubeSize(Number(this.el.cubeSize.value)));
    this.el.presets.forEach((chip) => {
      chip.addEventListener("click", () => this.applyPreset(chip.dataset.preset));
    });
    this.el.presets3d.forEach((chip) => {
      chip.addEventListener("click", () => this.applyPreset3d(chip.dataset.preset3d));
    });
    this.wireBoardPointer();
    this.wireCubePointer();
  }

  setCubeSize(idx) {
    const n = CUBE_SIDE[idx];
    if (n === this.world3d.n) return;
    this.pause();
    this.world3d = new World3D({ n });
    this.world3d.seedSphere(n * 0.25);
    this.sliceView.world = this.world3d;
    this.sliceView.clampLayer();
    this.refreshSliceLayerUi();
    if (this.renderer3d) {
      this.renderer3d.world = this.world3d;
      this.renderer3d.rebuild();
      this.renderer3d.setSlice(this.sliceView.axis, this.sliceView.layer);
    }
    this.el.cubeSizeLabel.setAttribute("data-arg", String(n));
    this.el.cubeSizeLabel.textContent = t("cubeSizeLabel", [n]);
    this.sliceDirty = true;
    this.reflectRule();
    this.refreshStats();
    this.scheduleSave();
  }

  wireBoardPointer() {
    let drawing = false;
    let moved = 0;
    let lastX = 0;
    let lastY = 0;
    const apply = (e) => {
      const cell = this.renderer.cellAt(e.clientX, e.clientY);
      if (!cell) return;
      const cur = this.world.cells[cell.y * this.world.cols + cell.x];
      if (this.drawMode === "pen" && cur !== 1) this.world.paint(cell.x, cell.y, 1);
      else if (this.drawMode === "eraser" && cur !== 0) this.world.paint(cell.x, cell.y, 0);
    };
    this.canvas.addEventListener("pointerdown", (e) => {
      drawing = true;
      moved = 0;
      lastX = e.clientX;
      lastY = e.clientY;
      this.canvas.setPointerCapture(e.pointerId);
      apply(e);
    });
    this.canvas.addEventListener("pointermove", (e) => {
      if (!drawing) return;
      moved += Math.abs(e.clientX - lastX) + Math.abs(e.clientY - lastY);
      lastX = e.clientX;
      lastY = e.clientY;
      apply(e);
    });
    const up = (e) => {
      if (!drawing) return;
      drawing = false;
      this.pushHistory();
      this.refreshStats();
      this.scheduleSave();
      if (moved < 8) this.hooks.openHint(this.renderer.cellAt(e.clientX, e.clientY));
    };
    this.canvas.addEventListener("pointerup", up);
    this.canvas.addEventListener("pointercancel", () => (drawing = false));
  }

  wireCubePointer() {
    let downX = 0;
    let downY = 0;
    let moved = 0;
    this.canvas3d.addEventListener("pointerdown", (e) => {
      downX = e.clientX;
      downY = e.clientY;
      moved = 0;
    });
    this.canvas3d.addEventListener("pointermove", (e) => {
      moved += Math.abs(e.clientX - downX) + Math.abs(e.clientY - downY);
      downX = e.clientX;
      downY = e.clientY;
    });
    this.canvas3d.addEventListener("pointerup", (e) => {
      if (moved >= 8) return; // rotation drag, not a tap
      if (!this.renderer3d) return;
      const hit = this.renderer3d.voxelAt(e.clientX, e.clientY);
      if (this.drawMode === "eraser") {
        if (!hit) return;
        this.world3d.paint(hit.x, hit.y, hit.z, 0);
      } else {
        if (hit && this.world3d.cells[(hit.z * this.world3d.n + hit.y) * this.world3d.n + hit.x] === 1) {
          this.hooks.openHint3d({ x: hit.x, y: hit.y, z: hit.z });
          return;
        }
        const target = this.renderer3d.paintTarget(e.clientX, e.clientY);
        if (!target) return;
        this.world3d.paint(target.x, target.y, target.z, 1);
      }
      this.renderer3d.syncVoxels();
      this.sliceDirty = true;
      this.pushHistory();
      this.refreshStats();
      this.scheduleSave();
    });
  }

  toggleEraser() {
    this.drawMode = this.drawMode === "pen" ? "eraser" : "pen";
    this.el.eraser.textContent = this.drawMode === "pen" ? t("eraser") : t("pen");
    this.el.eraser.classList.toggle("on", this.drawMode === "eraser");
    this.canvas.style.cursor = this.drawMode === "eraser" ? "cell" : "crosshair";
  }

  toggleRun() {
    this.running = !this.running;
    this.el.play.textContent = this.running ? t("pause") : t("play");
    this.el.play.classList.toggle("is-running", this.running);
    save("running", this.running);
  }

  pause() {
    if (!this.running) return;
    this.running = false;
    this.el.play.textContent = t("play");
    this.el.play.classList.remove("is-running");
  }

  // ---------- rules ----------

  applyPreset(id) {
    const p = PRESETS.find((x) => x.id === id);
    if (!p) return;
    this.world.setRule(p.b, p.s);
    this.el.presets.forEach((c) => c.classList.toggle("is-active", c.dataset.preset === id));
    this.reflectRule();
    this.scheduleSave();
    if (this.hooks.afterRuleChange) this.hooks.afterRuleChange(false);
  }

  applyPreset3d(id) {
    const p = PRESETS3D.find((x) => x.id === id);
    if (!p) return;
    this.world3d.setRule(p.b, p.s);
    this.el.presets3d.forEach((c) => c.classList.toggle("is-active", c.dataset.preset3d === id));
    this.reflectRule();
    this.scheduleSave();
  }

  applyCustomRule(b, s) {
    this.world.setRule(b, s);
    this.el.presets.forEach((c) => c.classList.remove("is-active"));
    this.reflectRule();
    this.scheduleSave();
    if (this.hooks.afterRuleChange) this.hooks.afterRuleChange(true);
  }

  applyCustomRule3d(b, s) {
    this.world3d.setRule(b, s);
    this.el.presets3d.forEach((c) => c.classList.remove("is-active"));
    this.reflectRule();
    this.scheduleSave();
  }

  reflectRule() {
    const w = this.activeWorld();
    this.el.ruleLabel.setAttribute("data-arg", w.ruleText());
    this.el.ruleLabel.textContent = t("ruleLabel", [w.ruleText()]);
  }

  // ---------- loop ----------

  loop(ts) {
    const dt = Math.min(0.25, (ts - this.lastT) / 1000);
    this.lastT = ts;
    if (this.running) {
      this.acc += dt * this.rate();
      let n = 0;
      while (this.acc >= 1 && n < 8) {
        this.activeWorld().stepOnce();
        this.pushHistory();
        this.acc -= 1;
        n++;
      }
      if (n > 0) this.afterStep();
      if (n === 8) this.acc = 0;
    } else {
      this.acc = 0;
    }
    if (this.mode === "3d") {
      if (this.renderer3d) {
        this.renderer3d.syncVoxels();
        this.renderer3d.render(dt);
      }
      if (this.sliceDirty) {
        this.sliceDirty = false;
        this.sliceView.render();
      }
    } else {
      this.world.decayFade();
      this.renderer.draw();
    }
    requestAnimationFrame((t2) => this.loop(t2));
  }

  afterStep() {
    this.sliceDirty = true;
    this.refreshStats();
    this.scheduleSave();
  }

  pushHistory() {
    this.history.push(this.activeWorld().pop);
    if (this.history.length > 72) this.history.shift();
  }

  // ---------- stats ----------

  refreshStats() {
    const w = this.activeWorld();
    this.el.gen.setAttribute("data-arg", String(w.gen));
    this.el.gen.textContent = t("statGen", [w.gen]);
    this.el.pop.setAttribute("data-arg", String(w.pop));
    this.el.pop.textContent = t("statPop", [w.pop]);
    this.drawSpark();
  }

  drawSpark() {
    const c = this.el.spark;
    const ctx = c.getContext("2d");
    const w = c.width;
    const h = c.height;
    ctx.clearRect(0, 0, w, h);
    const data = this.history;
    if (data.length < 2) return;
    const max = Math.max(1, ...data);
    ctx.strokeStyle = "#22d3ee";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    data.forEach((v, i) => {
      const x = (i / (data.length - 1)) * (w - 2) + 1;
      const y = h - 2 - (v / max) * (h - 4);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();
  }

  // ---------- persistence ----------

  scheduleSave() {
    if (this.saveTimer) return;
    this.saveTimer = setTimeout(() => {
      this.saveTimer = null;
      save("world", this.world.serialize());
      save("world3d", this.world3d.serialize());
    }, 400);
  }
}

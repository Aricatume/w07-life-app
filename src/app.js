// App controller: world + renderer + loop + controls + persistence.
import { World, GRID_SIZES } from "./world.js";
import { BoardRenderer } from "./renderer.js";
import { PRESETS, PATTERNS, parseRule } from "./engine/life.js";
import { t } from "./i18n.js";
import { load, save } from "./storage.js";

// slider 0..10 -> generations per second
const RATES = [0.5, 1, 1.5, 2, 3, 5, 8, 12, 16, 20, 24];

export class App {
  constructor(uiHooks) {
    this.hooks = uiHooks; // { openHint, openConstructor, openPatterns, openTutorial, afterRuleChange }
    this.running = false;
    this.drawMode = "pen"; // "pen" | "eraser"
    this.acc = 0;
    this.lastT = performance.now();
    this.history = [];
    this.saveTimer = null;

    const saved = load("world", null);
    this.world = saved ? World.restore(saved) : this.freshWorld();
    this.speedIdx = load("speed", 5);
    this.density = load("density", 20);

    this.canvas = document.getElementById("board");
    this.renderer = new BoardRenderer(this.canvas, this.world);
    this.el = {
      play: document.getElementById("btn-play"),
      step: document.getElementById("btn-step"),
      clear: document.getElementById("btn-clear"),
      random: document.getElementById("btn-random"),
      eraser: document.getElementById("btn-eraser"),
      speed: document.getElementById("speed"),
      density: document.getElementById("density"),
      gen: document.getElementById("stat-gen"),
      pop: document.getElementById("stat-pop"),
      ruleLabel: document.getElementById("rule-label"),
      spark: document.getElementById("spark"),
      presets: document.querySelectorAll(".preset"),
    };
    this.wireControls();
    this.renderer.resize();
    this.reflectRule();
    this.refreshStats();
    this.scheduleSave();
    requestAnimationFrame((ts) => this.loop(ts));
  }

  freshWorld() {
    const w = new World(GRID_SIZES.m);
    // friendly first board: glider + R-pentomino so Play shows life immediately
    const glider = PATTERNS.find((p) => p.id === "glider");
    const rp = PATTERNS.find((p) => p.id === "r-pentomino");
    w.stamp(glider.cells, 12, 6);
    w.stamp(rp.cells, 30, 20);
    w.gen = 0;
    return w;
  }

  rate() {
    return RATES[Math.min(Math.max(this.speedIdx, 0), RATES.length - 1)];
  }

  // ---------- controls ----------

  wireControls() {
    this.el.play.addEventListener("click", () => this.toggleRun());
    this.el.step.addEventListener("click", () => {
      this.pause();
      this.world.stepOnce();
      this.pushHistory();
      this.afterStep();
    });
    this.el.clear.addEventListener("click", () => {
      this.world.clear();
      this.pushHistory();
      this.afterStep();
    });
    this.el.random.addEventListener("click", () => {
      this.world.randomize(this.density / 100);
      this.pushHistory();
      this.afterStep();
    });
    this.el.eraser.addEventListener("click", () => this.toggleEraser());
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
    this.el.presets.forEach((chip) => {
      chip.addEventListener("click", () => this.applyPreset(chip.dataset.preset));
    });
    this.wireBoardPointer();
  }

  wireBoardPointer() {
    let drawing = false;
    let moved = 0;
    let lastX = 0;
    let lastY = 0;
    const apply = (e) => {
      const cell = this.renderer.cellAt(e.clientX, e.clientY);
      if (!cell) return;
      if (this.drawMode === "pen" && this.world.cells[cell.y * this.world.cols + cell.x] !== 1) {
        this.world.paint(cell.x, cell.y, 1);
      } else if (this.drawMode === "eraser" && this.world.cells[cell.y * this.world.cols + cell.x] !== 0) {
        this.world.paint(cell.x, cell.y, 0);
      }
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
      if (moved < 8) this.tapHint(e.clientX, e.clientY);
    };
    this.canvas.addEventListener("pointerup", up);
    this.canvas.addEventListener("pointercancel", () => (drawing = false));
  }

  tapHint(clientX, clientY) {
    const cell = this.renderer.cellAt(clientX, clientY);
    if (!cell) return;
    this.hooks.openHint(cell);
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

  applyCustomRule(b, s) {
    this.world.setRule(b, s);
    this.el.presets.forEach((c) => c.classList.remove("is-active"));
    this.reflectRule();
    this.scheduleSave();
    if (this.hooks.afterRuleChange) this.hooks.afterRuleChange(true);
  }

  reflectRule() {
    this.el.ruleLabel.setAttribute("data-arg", this.world.ruleText());
    this.el.ruleLabel.textContent = t("ruleLabel", [this.world.ruleText()]);
  }

  // ---------- loop ----------

  loop(ts) {
    const dt = Math.min(0.25, (ts - this.lastT) / 1000);
    this.lastT = ts;
    if (this.running) {
      this.acc += dt * this.rate();
      let n = 0;
      while (this.acc >= 1 && n < 8) {
        this.world.stepOnce();
        this.pushHistory();
        this.acc -= 1;
        n++;
      }
      if (n > 0) this.afterStep();
      if (n === 8) this.acc = 0; // dropped behind -> don't burst
    } else {
      this.acc = 0;
    }
    this.world.decayFade();
    this.renderer.draw();
    requestAnimationFrame((t2) => this.loop(t2));
  }

  afterStep() {
    this.refreshStats();
    this.scheduleSave();
  }

  pushHistory() {
    this.history.push(this.world.pop);
    if (this.history.length > 72) this.history.shift();
  }

  // ---------- stats ----------

  refreshStats() {
    this.el.gen.setAttribute("data-arg", String(this.world.gen));
    this.el.gen.textContent = t("statGen", [this.world.gen]);
    this.el.pop.setAttribute("data-arg", String(this.world.pop));
    this.el.pop.textContent = t("statPop", [this.world.pop]);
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
    }, 400);
  }
}

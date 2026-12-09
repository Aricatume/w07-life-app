// Modals: rule builder, pattern gallery, "why did it die" hints.
import { t } from "./i18n.js";
import { PATTERNS } from "./engine/life.js";

const PATTERN_NAME_KEY = {
  glider: "patGlider",
  block: "patBlock",
  blinker: "patBlinker",
  pulsar: "patPulsar",
  "r-pentomino": "patRpento",
  "gosper-gun": "patGun",
};

/** Mounts a bottom-sheet modal; returns the content root and a close() fn. */
function openModal(titleKey) {
  const root = document.getElementById("overlay-root");
  const backdrop = document.createElement("div");
  backdrop.className = "modal-backdrop";
  const modal = document.createElement("div");
  modal.className = "modal";
  modal.setAttribute("role", "dialog");
  modal.setAttribute("aria-modal", "true");
  const h = document.createElement("h2");
  h.textContent = t(titleKey);
  const closeBtn = document.createElement("button");
  closeBtn.type = "button";
  closeBtn.className = "btn modal-close";
  closeBtn.textContent = t("close");
  const body = document.createElement("div");
  modal.append(h, closeBtn, body);
  backdrop.append(modal);
  root.append(backdrop);
  const close = () => backdrop.remove();
  closeBtn.addEventListener("click", close);
  backdrop.addEventListener("click", (e) => {
    if (e.target === backdrop) close();
  });
  const esc = (e) => {
    if (e.key === "Escape") close();
  };
  document.addEventListener("keydown", esc, { once: true });
  return { body, close };
}

/** B/S builder: two rows of toggles, live formula, reset. */
export function openConstructor(app) {
  const { body, close } = openModal("ctorTitle");

  const formula = document.createElement("p");
  formula.className = "ctor-formula";
  const updFormula = () => {
    formula.textContent = t("ctorFormula", [app.world.ruleText()]);
  };

  const mkRow = (labelKey, setKey) => {
    const label = document.createElement("p");
    label.textContent = t(labelKey);
    const grid = document.createElement("div");
    grid.className = "bs-grid";
    const cells = [];
    for (let n = 0; n <= 8; n++) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "bs-cell";
      b.textContent = String(n);
      b.setAttribute("aria-pressed", "false");
      b.addEventListener("click", () => {
        const cur = new Set(app.world.rule[setKey]);
        cur.has(n) ? cur.delete(n) : cur.add(n);
        b.classList.toggle("on", cur.has(n));
        b.setAttribute("aria-pressed", String(cur.has(n)));
        app.applyCustomRule([...cur].sort((a, z) => a - z), app.world.rule.s);
        updFormula();
      });
      grid.append(b);
      cells.push(b);
    }
    body.append(label, grid);
    return cells;
  };

  const bRow = mkRow("ctorBorn", "b");
  const sRow = mkRow("ctorSurvive", "s");
  const mark = (row, set) => row.forEach((c, n) => {
    const on = set.has(n);
    c.classList.toggle("on", on);
    c.setAttribute("aria-pressed", String(on));
  });
  mark(bRow, new Set(app.world.rule.b));
  mark(sRow, new Set(app.world.rule.s));

  const reset = document.createElement("button");
  reset.type = "button";
  reset.className = "btn";
  reset.textContent = t("ctorReset");
  reset.addEventListener("click", () => {
    app.applyCustomRule([3], [2, 3]);
    mark(bRow, new Set([3]));
    mark(sRow, new Set([2, 3]));
    updFormula();
  });
  body.append(formula, reset);
  updFormula();
}

/** Pattern gallery: tap "Add" to stamp onto the board center. */
export function openPatterns(app) {
  const { body, close } = openModal("patTitle");
  for (const p of PATTERNS) {
    const row = document.createElement("div");
    row.className = "pattern-row";
    const info = document.createElement("div");
    info.className = "pattern-info";
    const name = document.createElement("strong");
    name.textContent = t(PATTERN_NAME_KEY[p.id] || p.id);
    const hint = document.createElement("span");
    hint.textContent = `${p.cells.length} × 1`;
    info.append(name, hint);
    const add = document.createElement("button");
    add.type = "button";
    add.className = "btn";
    add.textContent = t("patAdd");
    add.addEventListener("click", () => {
      app.pause();
      app.world.stamp(p.cells, Math.floor(app.world.cols / 2), Math.floor(app.world.rows / 2));
      app.pushHistory();
      app.refreshStats();
      app.scheduleSave();
      close();
    });
    row.append(info, add);
    body.append(row);
  }
}

/** "Why did this cell die / why was it born" hint for a tapped cell. */
export function openHint(app, cell) {
  const { body, close } = openModal("hintTitle");
  const n = app.world.neighbours(cell.x, cell.y);
  const alive = app.world.cells[cell.y * app.world.cols + cell.x] === 1;
  let key;
  if (alive) {
    key = n < 2 ? "hintLonely" : n <= 3 ? "hintAlive" : "hintOvercrowd";
  } else {
    key = app.world.rule.b.includes(n) ? "hintBorn" : "hintDead";
  }
  const p = document.createElement("p");
  p.textContent = t(key, [n]);
  const ok = document.createElement("button");
  ok.type = "button";
  ok.className = "btn primary";
  ok.textContent = t("hintClose");
  ok.addEventListener("click", close);
  body.append(p, ok);
}

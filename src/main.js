// App boot: i18n, onboarding, UI wiring.
import "./style.css";
import { applyLang, t } from "./i18n.js";
import { load, save } from "./storage.js";
import { initOnboarding } from "./onboarding.js";

function wireLangToggle() {
  const btn = document.getElementById("btn-lang");
  btn.addEventListener("click", () => {
    const next = applyLang(document.documentElement.lang === "ru" ? "en" : "ru");
    save("lang", next);
    // Re-render dynamic labels that i18n owns.
    document.getElementById("btn-play").textContent = running ? t("pause") : t("play");
    updateStats();
  });
  return btn;
}

let running = false;
let generation = 0;
let population = 0;

function setRunning(next) {
  running = next;
  document.getElementById("btn-play").textContent = running ? t("pause") : t("play");
}

function updateStats() {
  document.getElementById("stat-gen").setAttribute("data-arg", String(generation));
  document.getElementById("stat-pop").setAttribute("data-arg", String(population));
  document.getElementById("stat-gen").textContent = t("statGen", [generation]);
  document.getElementById("stat-pop").textContent = t("statPop", [population]);
}

function wirePlay() {
  const btn = document.getElementById("btn-play");
  btn.addEventListener("click", () => {
    setRunning(!running);
    if (running) generation += 1;
    updateStats();
  });
}

function wireGuide() {
  document.getElementById("btn-open-guide").addEventListener("click", () => {
    initOnboarding(() => {}, { force: true });
  });
}

function boot() {
  applyLang(load("lang", "ru"));
  wireLangToggle();
  wirePlay();
  wireGuide();
  updateStats();
  initOnboarding(() => {});
}

boot();

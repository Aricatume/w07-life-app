// App boot: i18n -> onboarding -> game. One thin orchestrator.
import "./style.css";
import { applyLang, t } from "./i18n.js";
import { load, save } from "./storage.js";
import { initOnboarding } from "./onboarding.js";
import { App } from "./app.js";
import { openConstructor, openConstructor3d, openPatterns, openHint, openHint3d } from "./modals.js";
import { openTutorial } from "./tutorial.js";

let app = null;

function initApp() {
  app = new App({
    openHint: (cell) => cell && openHint(app, cell),
    openHint3d: (cell) => openHint3d(app, cell),
  });

  document.getElementById("btn-constructor").addEventListener("click", () => {
    if (app.mode === "3d") openConstructor3d(app);
    else openConstructor(app);
  });
  document.getElementById("btn-patterns").addEventListener("click", () => openPatterns(app));
  document.getElementById("btn-open-guide").addEventListener("click", () => openTutorial(app));

  const langBtn = document.getElementById("btn-lang");
  langBtn.addEventListener("click", () => {
    const next = applyLang(document.documentElement.lang === "ru" ? "en" : "ru");
    save("lang", next);
    refreshDynamicLabels();
  });

  // keep the board crisp on rotation / resize
  new ResizeObserver(() => app.renderer.resize()).observe(document.getElementById("board").parentElement);
  window.addEventListener("orientationchange", () => app.renderer.resize());
}

function refreshDynamicLabels() {
  if (!app) return;
  document.getElementById("btn-play").textContent = app.running ? t("pause") : t("play");
  document.getElementById("btn-eraser").textContent = app.drawMode === "pen" ? t("eraser") : t("pen");
  app.reflectRule();
  app.refreshStats();
}

function boot() {
  applyLang(load("lang", "ru"));
  initOnboarding(initApp);
}

boot();

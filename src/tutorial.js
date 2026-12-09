// Guided tutorial: 5 spotlight steps over the real UI.
import { t } from "./i18n.js";
import { load, save } from "./storage.js";

const STEPS = [
  { target: "#board", title: "tut1Title", text: "tut1Text" },
  { target: "#btn-play", title: "tut2Title", text: "tut2Text" },
  { target: ".presets", title: "tut3Title", text: "tut3Text" },
  { target: ".speed-row", title: "tut4Title", text: "tut4Text" },
  { target: "#btn-constructor", title: "tut5Title", text: "tut5Text" },
  { target: "#btn-view3d", title: "tut6Title", text: "tut6Text" },
];

/** Shows the 5-step tutorial; marks it done in storage when finished. */
export function openTutorial(app, onDone = () => {}) {
  const dim = document.createElement("div");
  dim.className = "tut-dim";
  const tip = document.createElement("div");
  tip.className = "tut-tip";
  tip.setAttribute("role", "dialog");
  tip.setAttribute("aria-modal", "true");
  const title = document.createElement("strong");
  const text = document.createElement("p");
  const next = document.createElement("button");
  next.type = "button";
  next.className = "btn primary";
  const skip = document.createElement("button");
  skip.type = "button";
  skip.className = "btn ghost";
  skip.textContent = t("tutSkip");
  tip.append(title, text, next, skip);
  document.body.append(dim, tip);

  let step = 0;
  const teardown = () => {
    dim.remove();
    tip.remove();
    window.removeEventListener("resize", place);
  };
  const finish = () => {
    save("tutorial", "done");
    teardown();
    onDone();
  };

  const place = () => {
    const el = document.querySelector(STEPS[step].target);
    if (!el) return finish();
    el.scrollIntoView({ block: "center", behavior: "instant" });
    const r = el.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    tip.style.width = `${Math.min(300, vw - 24)}px`;
    const tw = tip.offsetWidth;
    const th = tip.offsetHeight;
    let left = Math.round(r.left + r.width / 2 - tw / 2);
    left = Math.max(10, Math.min(left, vw - tw - 10));
    let top = r.bottom + 10;
    if (top + th > vh - 10) top = Math.max(10, r.top - th - 10);
    tip.style.left = `${left}px`;
    tip.style.top = `${top}px`;
    tip.style.display = "block";
  };

  const show = (i) => {
    step = i;
    title.textContent = t(STEPS[i].title);
    text.textContent = t(STEPS[i].text);
    next.textContent = i === STEPS.length - 1 ? t("tutDone") : t("tutNext");
    requestAnimationFrame(place);
  };
  window.addEventListener("resize", place);

  next.addEventListener("click", () => (step === STEPS.length - 1 ? finish() : show(step + 1)));
  skip.addEventListener("click", finish);
  show(0);
}

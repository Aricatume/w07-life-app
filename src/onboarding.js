// Onboarding: 3-slide carousel + skip. First visit only (storage flag).
import { load, save } from "./storage.js";
import { t } from "./i18n.js";

const SLIDE_COUNT = 3;

/**
 * Shows onboarding when the user has never completed it.
 * @param {() => void} onDone called when the user finished or skipped
 * @param {{force?: boolean}} [opts]
 */
export function initOnboarding(onDone, opts = {}) {
  const section = document.getElementById("onboarding");
  const slides = [...section.querySelectorAll(".slide")];
  const dots = [...section.querySelectorAll(".dot")];
  const nextBtn = document.getElementById("btn-ob-next");
  const skipBtn = document.getElementById("btn-ob-skip");

  const done = load("onboarding", null);
  if (done === "done" && !opts.force) {
    onDone();
    return;
  }

  let slide = 0;
  const show = (i) => {
    slide = i;
    slides.forEach((s, idx) => (s.hidden = idx !== i));
    dots.forEach((d, idx) => d.classList.toggle("is-active", idx === i));
    nextBtn.textContent = i === SLIDE_COUNT - 1 ? t("obStart") : t("obNext");
  };
  const finish = () => {
    save("onboarding", "done");
    section.hidden = true;
    document.body.classList.remove("has-onboarding");
    onDone();
  };

  document.body.classList.add("has-onboarding");
  section.hidden = false;
  nextBtn.addEventListener("click", () => (slide === SLIDE_COUNT - 1 ? finish() : show(slide + 1)));
  skipBtn.addEventListener("click", finish);
  show(0);
}

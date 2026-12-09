# Жизнь — клеточные автоматы (W07)

Мобильный-first веб-апп игры «Жизнь»: клетки загораются, тлеют по возрасту и
гаснут по разным правилам. Рисуй пальцем, запускай время, выбирай пресет или
собирай свою формулу B/S в конструкторе.

Live: **https://aricatume.github.io/w07-life-app/**

## Возможности

- 8 Life-like пресетов: Conway B3/S23, HighLife B36/S23, Day&Night B3678/S34678,
  Seeds B2/S, Life without Death B3/S012345678, Replicator B1357/S1357,
  Maze B3/S12345, Diamoeba B35678/S5678.
- Конструктор правила: пороги рождения B0–B8 и выживания S0–S8, живая формула.
- Неоновая тёмная тема: вспышка у новорождённых, тление по возрасту, тлеющие
  следы умерших; `prefers-reduced-motion` отключает эффекты.
- Онбординг-карусель (3 слайда) + туториал 5 шагов с подсветкой UI.
- Обучение: подсказка «почему клетка погибла» по тапу, галерея узоров
  (глайдер, блок, мигалка, пульсар, R-пентамино, пушка Госпера).
- RU/EN переключатель, состояние поля сохраняется локально.
- Тор-обёртка поля, скорость 0.5–24 поколений/с, плотность случайного
  заполнения 5–60%.

## Сборка и проверка

```bash
npm install
npm run build   # Vite -> webapp/ (выход для Cognition OS builder)
npm test        # движок (node tests/test_engine.js) + смоук-инварианты
```

Гейты Cognition OS (из `cognition-os/`):

```bash
LLM_ENABLED=false ./cos check
LLM_ENABLED=false ./cos gate W07   # все 5 слоёв: контент, воспроизводимая сборка, тесты, DOM, флоу
```

## Публикация (GitHub Pages)

`webapp/` → `python3 ~/.cognition-os/apps/.builders/W07/app/cd/build_static.py`
(env: `COS_APP_ROOT`, `COS_VAULT_ROOT`, `COS_OUTPUT_DIR`) → содержимое
`dist-static/` пушится в ветку `gh-pages`; Pages source — `gh-pages` `/`.

## Структура

- `src/engine/life.js` — чистый движок (сетка, шаг, B/S, пресеты, паттерны)
- `src/world.js` — состояние приложения: возраст клеток, следы, сериализация
- `src/renderer.js` — canvas-рендер (неон, тление)
- `src/app.js` — цикл, контролы, персистентность
- `src/modals.js` — конструктор, узоры, подсказки
- `src/tutorial.js`, `src/onboarding.js` — обучение
- `src/i18n.js` — RU/EN
- `tests/test_engine.js` — приёмочные тесты движка (гоняются гейтом)

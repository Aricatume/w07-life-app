// W07 engine acceptance tests — run by `node tests/test_engine.js` (gate behavior_tests)
// and locally via `npm test`. Pure Node ESM, no framework.
import assert from "node:assert/strict";
import { makeGrid, setCell, getCell, step, diff, parseRule, ruleToString, PRESETS, PATTERNS } from "../src/engine/life.js";

const C = (arr, cols, rows) => {
  const g = makeGrid(cols, rows);
  for (const [x, y] of arr) setCell(g, cols, x, y, 1);
  return g;
};
const alive = (g, cols, rows) => {
  const out = [];
  for (let i = 0; i < g.length; i++) if (g[i]) out.push([i % cols, Math.floor(i / cols)]);
  return out;
};

// --- Conway B3/S23 (classic acceptance) ---
{
  // Block: 2x2 still life — identical after one step.
  const g = C([[5, 5], [6, 5], [5, 6], [6, 6]], 20, 20);
  const { grid } = step(g, 20, 20, parseRule("B3/S23"));
  assert.deepEqual(alive(grid, 20, 20).sort(), [[5, 5], [6, 5], [5, 6], [6, 6]].sort(), "block must stay");
}
{
  // Blinker: 3 horizontal cells oscillate to vertical with period 2.
  const g = C([[5, 5], [6, 5], [7, 5]], 20, 20);
  const one = step(g, 20, 20, parseRule("B3/S23")).grid;
  assert.deepEqual(alive(one, 20, 20).sort(), [[6, 4], [6, 5], [6, 6]].sort(), "blinker -> vertical");
  const two = step(one, 20, 20, parseRule("B3/S23")).grid;
  assert.deepEqual(alive(two, 20, 20).sort(), [[5, 5], [6, 5], [7, 5]].sort(), "blinker period 2");
}
{
  // Glider: shifts (1,1) every 4 generations.
  let g = C([[1, 0], [2, 1], [0, 2], [1, 2], [2, 2]], 16, 16);
  const rule = parseRule("B3/S23");
  for (let i = 0; i < 4; i++) g = step(g, 16, 16, rule).grid;
  assert.deepEqual(alive(g, 16, 16).sort(), [[2, 1], [3, 2], [1, 3], [2, 3], [3, 3]].sort(), "glider moves (1,1) in 4 gens");
}
{
  // Loneliness: a single cell dies (S2/S3 unmet).
  const g = C([[4, 4]], 10, 10);
  const { grid, pop } = step(g, 10, 10, parseRule("B3/S23"));
  assert.equal(pop, 0, "lone cell dies");
  assert.equal(getCell(grid, 10, 4, 4), 0);
}
{
  // Overcrowding: 4 neighbours -> dies.
  const g = C([[4, 4], [3, 4], [5, 4], [4, 3], [4, 5]], 10, 10);
  const { grid } = step(g, 10, 10, parseRule("B3/S23"));
  assert.equal(getCell(grid, 10, 4, 4), 0, "center dies of overcrowding");
}
{
  // Birth: exactly 3 neighbours.
  const g = C([[3, 4], [4, 4], [5, 4]], 10, 10);
  const { grid, born } = step(g, 10, 10, parseRule("B3/S23"));
  assert.equal(born, 2, "two births above/below the line");
  assert.equal(getCell(grid, 10, 4, 3), 1);
  assert.equal(getCell(grid, 10, 4, 5), 1);
}
{
  // Torus wrap: cells at (0,0), (9,0), (9,9) on 10x10 -> (0,9) sees all three across both edges and is born.
  const g = C([[0, 0], [9, 0], [9, 9]], 10, 10);
  const { grid } = step(g, 10, 10, parseRule("B3/S23"));
  assert.equal(getCell(grid, 10, 0, 9), 1, "birth across both wrapped edges");
  assert.equal(getCell(grid, 10, 0, 0), 1, "corner survives via wrap");
}

// --- Rule parsing / formatting ---
{
  const r = parseRule("B36/S23");
  assert.deepEqual(r.b, [3, 6]);
  assert.deepEqual(r.s, [2, 3]);
  assert.equal(ruleToString(r.b, r.s), "B36/S23");
  assert.equal(ruleToString([3], [2, 3]), "B3/S23");
  assert.throws(() => parseRule("X3/S23"), /invalid/i);
  assert.throws(() => parseRule("B9/S23"), /0-8/i);
}

// --- Presets and patterns ---
{
  assert.equal(PRESETS.length, 8, "eight presets");
  for (const p of PRESETS) {
    assert.ok(Array.isArray(p.b) && Array.isArray(p.s), `preset ${p.id} has b/s`);
    assert.ok(p.b.every((n) => n >= 0 && n <= 8) && p.s.every((n) => n >= 0 && n <= 8), `preset ${p.id} in 0..8`);
  }
  assert.ok(PATTERNS.some((p) => p.id === "glider"), "glider pattern exists");
  assert.ok(PATTERNS.some((p) => p.id === "gosper-gun"), "gun pattern exists");
}

// --- diff ---
{
  const a = C([[1, 1]], 10, 10);
  const b = C([[1, 1], [2, 1]], 10, 10);
  const d = diff(a, b, 10, 10);
  assert.deepEqual([...d.born], [2 + 1 * 10], "born set");
  assert.equal(d.died.length, 0, "nothing died");
}

console.log(`PASS: engine tests ok (${PRESETS.length} presets, ${PATTERNS.length} patterns)`);

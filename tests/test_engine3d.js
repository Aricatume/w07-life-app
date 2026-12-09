// W07 3D engine acceptance tests — run by `node tests/test_engine3d.js` (gate behavior_tests).
import assert from "node:assert/strict";
import { makeGrid3, neighbours3, step3, parseRule3d, ruleToString3d, PRESETS3D } from "../src/engine/life3d.js";

const N = 8;
const at = (x, y, z) => z * N * N + y * N + x;

// --- Bays 4555: survive 4-5, birth 5 ---
const BAYS = parseRule3d("B5/S4,5");

{
  // Empty stays empty; a lone voxel dies (0 neighbours).
  const g = makeGrid3(N);
  const r = step3(g, N, BAYS);
  assert.equal(r.pop, 0, "empty stays empty");
  assert.equal(r.born, 0);
  assert.equal(r.died, 0);
  g[at(3, 3, 3)] = 1;
  const r2 = step3(g, N, BAYS);
  assert.equal(r2.pop, 0, "lone voxel dies");
}
{
  // Survival boundaries: exactly 4 and 5 neighbours survive; 3 and 6 die.
  const mk = (n) => {
    const g = makeGrid3(N);
    g[at(4, 4, 4)] = 1;
    let placed = 0;
    outer: for (let z = 3; z <= 5; z++) {
      for (let y = 3; y <= 5; y++) {
        for (let x = 3; x <= 5; x++) {
          if (x === 4 && y === 4 && z === 4) continue;
          g[at(x, y, z)] = 1;
          if (++placed === n) break outer;
        }
      }
    }
    return g;
  };
  assert.equal(step3(mk(4), N, BAYS).grid[at(4, 4, 4)], 1, "survives with 4 neighbours");
  assert.equal(step3(mk(5), N, BAYS).grid[at(4, 4, 4)], 1, "survives with 5 neighbours");
  assert.equal(step3(mk(3), N, BAYS).grid[at(4, 4, 4)], 0, "dies with 3 neighbours");
  assert.equal(step3(mk(6), N, BAYS).grid[at(4, 4, 4)], 0, "dies with 6 neighbours");
}
{
  // Birth boundary: empty cell with exactly 5 neighbours is born; with 4 it is not.
  const mk = (n) => {
    const g = makeGrid3(N);
    let placed = 0;
    outer: for (let z = 3; z <= 5; z++) {
      for (let y = 3; y <= 5; y++) {
        for (let x = 3; x <= 5; x++) {
          if (x === 4 && y === 4 && z === 4) continue;
          g[at(x, y, z)] = 1;
          if (++placed === n) break outer;
        }
      }
    }
    return g;
  };
  assert.equal(step3(mk(5), N, BAYS).grid[at(4, 4, 4)], 1, "born with exactly 5 neighbours");
  assert.equal(step3(mk(4), N, BAYS).grid[at(4, 4, 4)], 0, "not born with 4 neighbours");
}
{
  // Torus wrap: (0,0,0) sees the voxel at (N-1,0,0) across the x-edge.
  const g = makeGrid3(N);
  g[at(0, 0, 0)] = 1;
  g[at(N - 1, 0, 0)] = 1;
  assert.equal(neighbours3(g, N, 0, 0, 0), 1, "x-wrap counts");
  assert.equal(neighbours3(g, N, N - 1, 0, 0), 1, "x-wrap counts from the other side");
  // diagonal wrap across all three edges: (0,0,0) sees (N-1,N-1,N-1)
  const g2 = makeGrid3(N);
  g2[at(0, 0, 0)] = 1;
  g2[at(N - 1, N - 1, N - 1)] = 1;
  assert.equal(neighbours3(g2, N, 0, 0, 0), 1, "triple-corner wrap counts");
}

// --- Rule parsing ---
{
  const r = parseRule3d("B4,5/S4,5");
  assert.deepEqual(r.b, [4, 5]);
  assert.deepEqual(r.s, [4, 5]);
  assert.equal(ruleToString3d([5], [4, 5]), "B5/S4,5");
  assert.equal(ruleToString3d([2, 26, 10], []), "B2,10,26/S");
  assert.throws(() => parseRule3d("B27/S4"), /0-26/);
  assert.throws(() => parseRule3d("hello"), /invalid/i);
}

// --- Presets ---
{
  assert.ok(PRESETS3D.length >= 4, "at least four 3D presets");
  for (const p of PRESETS3D) {
    assert.ok(p.b.every((n) => n >= 0 && n <= 26), `${p.id} b in 0-26`);
    assert.ok(p.s.every((n) => n >= 0 && n <= 26), `${p.id} s in 0-26`);
  }
}

console.log(`PASS: engine3d tests ok (${PRESETS3D.length} presets)`);

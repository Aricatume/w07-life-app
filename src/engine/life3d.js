// 3D cellular automaton engine: cubic grid, 26 neighbours, torus wrap. Pure functions.
// Domain: grid is a flat Uint8Array of size n*n*n, index = (z*n + y)*n + x.

/** @param {number} n side length */
export function makeGrid3(n) {
  return new Uint8Array(n * n * n);
}

/** @param {Uint8Array} g @param {number} n */
export function getCell3(g, n, x, y, z) {
  return g[(z * n + y) * n + x];
}

/** @param {Uint8Array} g @param {number} n */
export function setCell3(g, n, x, y, z, v) {
  g[(z * n + y) * n + x] = v;
}

/** Live neighbour count (26-cell Moore neighbourhood, torus). */
export function neighbours3(g, n, x, y, z) {
  let count = 0;
  for (let dz = -1; dz <= 1; dz++) {
    const zz = (z + dz + n) % n;
    for (let dy = -1; dy <= 1; dy++) {
      const yy = (y + dy + n) % n;
      for (let dx = -1; dx <= 1; dx++) {
        if (dx === 0 && dy === 0 && dz === 0) continue;
        const xx = (x + dx + n) % n;
        count += g[(zz * n + yy) * n + xx];
      }
    }
  }
  return count;
}

/** Rule string like "B4,5/S4,5" -> {b:[4,5], s:[4,5]}. Throws on garbage. */
export function parseRule3d(str) {
  if (typeof str !== "string" || !/^B\d*(,\d+)*\/S\d*(,\d+)*$/.test(str.trim())) {
    throw new Error("invalid 3D rule: expected Bn,m/Sn,m");
  }
  const [bPart, sPart] = str.trim().split("/");
  const nums = (p) => {
    const body = p.slice(1);
    if (body === "") return [];
    const set = [...new Set(body.split(",").map((v) => Number(v)))].sort((a, z) => a - z);
    return set;
  };
  const b = nums(bPart);
  const s = nums(sPart);
  for (const n of [...b, ...s]) {
    if (!Number.isInteger(n) || n < 0 || n > 26) throw new Error("invalid 3D rule: neighbour counts must be 0-26");
  }
  return { b, s };
}

/** {b,s} arrays -> "B4,5/S4,5". Empty set renders as "S" / "B". */
export function ruleToString3d(b, s) {
  const fmt = (arr) => [...arr].sort((a, z) => a - z).join(",");
  return `B${fmt(b)}/S${fmt(s)}`;
}

/**
 * One generation. Pure: returns a new grid plus deltas.
 * @param {Uint8Array} grid
 * @param {number} n side length
 * @param {{b: number[], s: number[]}} rule
 * @returns {{grid: Uint8Array, born: number, died: number, pop: number}}
 */
export function step3(grid, n, rule) {
  const next = new Uint8Array(n * n * n);
  const bSet = new Set(rule.b);
  const sSet = new Set(rule.s);
  let born = 0;
  let died = 0;
  let pop = 0;
  for (let z = 0; z < n; z++) {
    const zzUp = (z - 1 + n) % n;
    const zzDn = (z + 1) % n;
    for (let y = 0; y < n; y++) {
      const yyUp = (y - 1 + n) % n;
      const yyDn = (y + 1) % n;
      for (let x = 0; x < n; x++) {
        const xxL = (x - 1 + n) % n;
        const xxR = (x + 1) % n;
        const base = (z * n + y) * n + x;
        // 26 neighbours: 8 outer rows x 3 cols + the two same-plane side cells.
        let count =
          grid[((zzUp * n + yyUp) * n) + xxL] + grid[((zzUp * n + yyUp) * n) + x] + grid[((zzUp * n + yyUp) * n) + xxR] +
          grid[((zzUp * n + y) * n) + xxL] + grid[((zzUp * n + y) * n) + x] + grid[((zzUp * n + y) * n) + xxR] +
          grid[((zzUp * n + yyDn) * n) + xxL] + grid[((zzUp * n + yyDn) * n) + x] + grid[((zzUp * n + yyDn) * n) + xxR] +
          grid[((z * n + yyUp) * n) + xxL] + grid[((z * n + yyUp) * n) + x] + grid[((z * n + yyUp) * n) + xxR] +
          grid[((z * n + yyDn) * n) + xxL] + grid[((z * n + yyDn) * n) + x] + grid[((z * n + yyDn) * n) + xxR] +
          grid[((zzDn * n + yyUp) * n) + xxL] + grid[((zzDn * n + yyUp) * n) + x] + grid[((zzDn * n + yyUp) * n) + xxR] +
          grid[((zzDn * n + y) * n) + xxL] + grid[((zzDn * n + y) * n) + x] + grid[((zzDn * n + y) * n) + xxR] +
          grid[((zzDn * n + yyDn) * n) + xxL] + grid[((zzDn * n + yyDn) * n) + x] + grid[((zzDn * n + yyDn) * n) + xxR] +
          grid[((z * n + y) * n) + xxL] + grid[((z * n + y) * n) + xxR];
        const alive = grid[base] === 1;
        const stay = alive && sSet.has(count);
        const birth = !alive && bSet.has(count);
        next[base] = stay || birth ? 1 : 0;
        if (birth) born++;
        if (alive && !stay) died++;
        if (next[base]) pop++;
      }
    }
  }
  return { grid: next, born, died, pop };
}

/**
 * Preset 3D rule families (26-neighbour cube). i18n keys live in the app dictionary.
 */
export const PRESETS3D = [
  { id: "bays4555", b: [5], s: [4, 5] },
  { id: "dense5766", b: [6], s: [5, 6, 7] },
  { id: "seeds3d", b: [2], s: [] },
  { id: "conway3d", b: [3], s: [2, 3] },
];

/** Grid sizes for the 3D cube (side length). */
export const CUBE_SIZES = { s: 16, m: 24, l: 32 };

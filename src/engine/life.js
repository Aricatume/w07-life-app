// Life-like cellular automaton engine. Pure functions, no DOM.
// Domain: grid is a flat Uint8Array of 0/1, cols*rows cells, torus (wrap-around) edges.

/**
 * @param {number} cols
 * @param {number} rows
 * @returns {Uint8Array}
 */
export function makeGrid(cols, rows) {
  return new Uint8Array(cols * rows);
}

/** @param {Uint8Array} g @param {number} cols */
export function getCell(g, cols, x, y) {
  return g[y * cols + x];
}

/** @param {Uint8Array} g @param {number} cols */
export function setCell(g, cols, x, y, v) {
  g[y * cols + x] = v;
}

/** Rule string like "B3/S23" -> {b:[3], s:[2,3]}. Throws on garbage. */
export function parseRule(str) {
  if (typeof str !== "string" || !/^B\d*\/S\d*$/.test(str.trim())) {
    throw new Error("invalid rule: expected Bn/Sn");
  }
  const [bPart, sPart] = str.trim().split("/");
  const nums = (p) => [...new Set([...p.slice(1)].map((c) => Number(c)))].sort((a, z) => a - z);
  const b = nums(bPart);
  const s = nums(sPart);
  for (const n of [...b, ...s]) {
    if (n < 0 || n > 8) throw new Error("invalid rule: neighbour counts must be 0-8");
  }
  return { b, s };
}

/** {b,s} arrays -> "B3/S23". Empty set renders as B/S. */
export function ruleToString(b, s) {
  return `B${[...b].sort((a, z) => a - z).join("")}/S${[...s].sort((a, z) => a - z).join("")}`;
}

/**
 * One generation. Pure: returns a new grid plus deltas.
 * @param {Uint8Array} grid
 * @param {number} cols
 * @param {number} rows
 * @param {{b: number[], s: number[]}} rule
 * @returns {{grid: Uint8Array, born: number, died: number, pop: number}}
 */
export function step(grid, cols, rows, rule) {
  const next = new Uint8Array(cols * rows);
  const bSet = new Set(rule.b);
  const sSet = new Set(rule.s);
  let born = 0;
  let died = 0;
  let pop = 0;
  for (let y = 0; y < rows; y++) {
    const yUp = (y - 1 + rows) % rows;
    const yDown = (y + 1) % rows;
    const rowBase = y * cols;
    const rowUp = yUp * cols;
    const rowDown = yDown * cols;
    for (let x = 0; x < cols; x++) {
      const xL = (x - 1 + cols) % cols;
      const xR = (x + 1) % cols;
      const n =
        grid[rowUp + xL] + grid[rowUp + x] + grid[rowUp + xR] +
        grid[rowBase + xL] + grid[rowBase + xR] +
        grid[rowDown + xL] + grid[rowDown + x] + grid[rowDown + xR];
      const alive = grid[rowBase + x] === 1;
      const stay = alive && sSet.has(n);
      const birth = !alive && bSet.has(n);
      next[rowBase + x] = stay || birth ? 1 : 0;
      if (birth) born++;
      if (alive && !stay) died++;
      if (next[rowBase + x]) pop++;
    }
  }
  return { grid: next, born, died, pop };
}

/**
 * Diffs two same-size grids into born/died cell indexes.
 * @returns {{born: number[], died: number[]}}
 */
export function diff(oldGrid, newGrid, cols, rows) {
  const born = [];
  const died = [];
  for (let i = 0; i < cols * rows; i++) {
    if (oldGrid[i] === 0 && newGrid[i] === 1) born.push(i);
    else if (oldGrid[i] === 1 && newGrid[i] === 0) died.push(i);
  }
  return { born, died };
}

/**
 * Preset rule families. i18n keys live in the app's dictionary;
 * the engine keeps only ids and the math.
 */
export const PRESETS = [
  { id: "conway", b: [3], s: [2, 3] },
  { id: "highlife", b: [3, 6], s: [2, 3] },
  { id: "daynight", b: [3, 6, 7, 8], s: [3, 4, 6, 7, 8] },
  { id: "seeds", b: [2], s: [] },
  { id: "lifewithoutdeath", b: [3], s: [0, 1, 2, 3, 4, 5, 6, 7, 8] },
  { id: "replicator", b: [1, 3, 5, 7], s: [1, 3, 5, 7] },
  { id: "maze", b: [3], s: [1, 2, 3, 4, 5] },
  { id: "diamoeba", b: [3, 5, 6, 7, 8], s: [5, 6, 7, 8] },
];

/**
 * Named starting patterns as [x,y] offsets relative to top-left.
 */
export const PATTERNS = [
  { id: "glider", cells: [[1, 0], [2, 1], [0, 2], [1, 2], [2, 2]] },
  { id: "block", cells: [[0, 0], [1, 0], [0, 1], [1, 1]] },
  { id: "blinker", cells: [[0, 1], [1, 1], [2, 1]] },
  {
    id: "pulsar",
    cells: (() => {
      const pts = [];
      for (const dy of [-6, -1, 1, 6]) for (const dx of [-4, -3, -2, 2, 3, 4]) pts.push([6 + dx, 6 + dy]);
      for (const dx of [-6, -1, 1, 6]) for (const dy of [-4, -3, -2, 2, 3, 4]) pts.push([6 + dx, 6 + dy]);
      return pts;
    })(),
  },
  { id: "r-pentomino", cells: [[1, 0], [2, 0], [0, 1], [1, 1], [1, 2]] },
  {
    id: "gosper-gun",
    cells: (() => {
      const pts = [];
      const rows = [
        "........................O",
        "......................O.O",
        "............OO......OO............OO",
        "...........O...O....OO............OO",
        "OO........O.....O...OO",
        "OO........O...O.OO....O.O",
        "..........O.....O.......O",
        "...........O...O",
        "............OO",
      ];
      for (let y = 0; y < rows.length; y++) {
        for (let x = 0; x < rows[y].length; x++) {
          if (rows[y][x] === "O") pts.push([x, y]);
        }
      }
      return pts;
    })(),
  },
];

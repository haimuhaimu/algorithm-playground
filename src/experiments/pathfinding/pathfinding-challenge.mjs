import { search } from './pathfinding-core.mjs';

export const CHALLENGE_BOARD = Object.freeze({ cols: 9, rows: 7, start: 28, goal: 35 });
export const WALL_LIMIT = 8;

function validateWalls(walls) {
  const { cols, rows, start, goal } = CHALLENGE_BOARD;
  if (!Array.isArray(walls) || walls.length > WALL_LIMIT ||
      new Set(walls).size !== walls.length ||
      walls.some(n => !Number.isInteger(n) || n < 0 || n >= cols * rows || n === start || n === goal)) {
    throw new Error('Invalid challenge');
  }
  return [...walls].sort((a, b) => a - b);
}

// A deliberately different policy, not a weakened A*. Discovery fixes parents;
// lowest h wins, with stable insertion order for ties. It is not shortest-path optimal.
function greedySearch(map) {
  const { cols, rows, start, goal } = map;
  const walls = new Set(map.walls), seen = new Set([start]), parents = new Map();
  const open = [start], visited = [];
  const h = n => Math.abs(n % cols - goal % cols) + Math.abs(Math.floor(n / cols) - Math.floor(goal / cols));
  while (open.length) {
    open.sort((a, b) => h(a) - h(b));
    const current = open.shift();
    visited.push(current);
    if (current === goal) {
      const path = [];
      for (let n = current; n !== undefined; n = parents.get(n)) path.push(n);
      path.reverse();
      return { visited, path, found: true, distance: path.length - 1 };
    }
    const x = current % cols, y = Math.floor(current / cols);
    for (const [nx, ny] of [[x + 1, y], [x, y + 1], [x - 1, y], [x, y - 1]]) {
      if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
      const next = ny * cols + nx;
      if (walls.has(next) || seen.has(next)) continue;
      seen.add(next); parents.set(next, current); open.push(next);
    }
  }
  return { visited, path: [], found: false, distance: null };
}

export function evaluateChallenge(walls) {
  const map = { ...CHALLENGE_BOARD, walls: validateWalls(walls) };
  const traces = { greedy: greedySearch(map), bfs: search(map, 'bfs'), astar: search(map, 'astar') };
  const extraSteps = traces.bfs.found ? traces.greedy.distance - traces.bfs.distance : null;
  return { map, traces, extraSteps, outcome: extraSteps === null ? 'blocked' : extraSteps > 0 ? 'detour' : 'equal' };
}

export function encodeChallenge(walls) {
  return 'v1:' + validateWalls(walls).map(n => n.toString(36)).join('.');
}

export function decodeChallenge(code) {
  if (typeof code !== 'string' || code.length > 64 || !/^v1:(?:[0-9a-z]+(?:\.[0-9a-z]+)*)?$/.test(code)) {
    throw new Error('Invalid challenge');
  }
  const parts = code.slice(3) ? code.slice(3).split('.') : [];
  const walls = parts.map(part => Number.parseInt(part, 36));
  if (parts.some((part, i) => walls[i].toString(36) !== part)) throw new Error('Invalid challenge');
  return validateWalls(walls);
}

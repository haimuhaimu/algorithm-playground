import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluateChallenge, encodeChallenge, decodeChallenge } from '../../../dist/pathfinding-challenge.mjs';

test('a player-made three-wall map separates greedy distance from the real shortest route', () => {
  const result = evaluateChallenge([29, 30, 40]);
  assert.equal(result.outcome, 'detour');
  assert.equal(result.extraSteps, 2);
  assert.equal(result.traces.greedy.distance, 11);
  assert.equal(result.traces.bfs.distance, 9);
  assert.equal(result.traces.astar.distance, 9);
  assert.deepEqual(result.traces.greedy.path, [28,37,38,39,48,49,50,51,52,53,44,35]);
  assert.deepEqual(result.traces.bfs.path, [28,19,20,21,22,23,24,25,26,35]);
});

test('one further wall can increase the detour without increasing the shortest distance', () => {
  const result = evaluateChallenge([29, 30, 40, 50]);
  assert.equal(result.traces.greedy.distance, 13);
  assert.equal(result.traces.bfs.distance, 9);
  assert.equal(result.extraSteps, 4);
});

test('an ordinary detour for every cat is not a counterexample', () => {
  for (const [walls, distance] of [[[], 7], [[29], 9], [[29, 30], 9]]) {
    const result = evaluateChallenge(walls);
    assert.equal(result.outcome, 'equal');
    assert.equal(result.extraSteps, 0);
    assert.deepEqual(Object.values(result.traces).map(trace => trace.distance), [distance, distance, distance]);
  }
});

test('blocking the start produces no fabricated success or distance', () => {
  const result = evaluateChallenge([19, 27, 29, 37]);
  assert.equal(result.outcome, 'blocked');
  assert.equal(result.extraSteps, null);
  for (const trace of Object.values(result.traces)) {
    assert.equal(trace.found, false);
    assert.equal(trace.distance, null);
    assert.deepEqual(trace.path, []);
  }
});

test('input and previous result cannot mutate a later run', () => {
  const walls = [40, 30, 29];
  const result = evaluateChallenge(walls);
  assert.deepEqual(walls, [40, 30, 29]);
  walls.length = 0;
  assert.deepEqual(result.map.walls, [29, 30, 40]);
  result.traces.greedy.path.length = 0;
  result.map.walls.push(50);
  assert.equal(evaluateChallenge([29, 30, 40]).traces.greedy.distance, 11);
});

test('untrusted maps reject invalid locations, duplicate walls and excess budget', () => {
  for (const walls of [null, {}, '29', [28], [35], [-1], [63], [2.1], ['29'], [NaN], [Infinity], [2,2], [0,1,2,3,4,5,6,7,8]]) {
    assert.throws(() => evaluateChallenge(walls), /Invalid challenge/);
    assert.throws(() => encodeChallenge(walls), /Invalid challenge/);
  }
});

test('a versioned share code roundtrips only wall positions and is canonical', () => {
  assert.equal(encodeChallenge([40,29,30]), 'v1:t.u.14');
  assert.deepEqual(decodeChallenge('v1:t.u.14'), [29,30,40]);
  assert.deepEqual(decodeChallenge('v1:'), []);
  assert.deepEqual(evaluateChallenge(decodeChallenge('v1:t.u.14')), evaluateChallenge([29,30,40]));
  for (const code of ['', 'v2:t', 'v1:t.t', 'v1:1s', 'v1:z', 'v1:1r', 'v1:-1', 'v1:0.1.2.3.4.5.6.7.8', 'v1:00', 'v1:T', 'v1:t.', '<script>', 'v1:'+'0'.repeat(200), null]) {
    assert.throws(() => decodeChallenge(code), /Invalid challenge/, String(code));
  }
});

test('generated map results remain deterministic with valid paths and independently checked shortest lengths', () => {
  let seed = 43;
  const random = () => { seed = (Math.imul(seed,1664525)+1013904223)>>>0; return seed; };
  for (let trial=0;trial<80;trial++) {
    const walls = new Set();
    const size = trial % 9;
    while (walls.size < size) { const n=random()%63; if(n!==28&&n!==35) walls.add(n); }
    const result=evaluateChallenge([...walls]);
    assert.deepEqual(evaluateChallenge([...walls].reverse()), result);
    // Independent repeated relaxation from the goal, without the search engine.
    const distances=Array(63).fill(Infinity);distances[35]=0;
    for(let pass=0;pass<63;pass++) for(let n=0;n<63;n++) {
      if(walls.has(n))continue;
      for(let other=0;other<63;other++) if(!walls.has(other)&&
        Math.abs(n%9-other%9)+Math.abs(Math.floor(n/9)-Math.floor(other/9))===1)
        distances[n]=Math.min(distances[n],distances[other]+1);
    }
    const shortest=Number.isFinite(distances[28])?distances[28]:null;
    assert.equal(result.traces.bfs.distance, shortest);
    assert.equal(result.traces.astar.distance, shortest);
    for(const trace of Object.values(result.traces)) {
      assert.equal(trace.found, shortest!==null);
      if(!trace.found)continue;
      assert.equal(trace.path[0],28);assert.equal(trace.path.at(-1),35);
      assert.equal(trace.distance, trace.path.length-1);
      assert.ok(trace.distance>=shortest);
      trace.path.forEach((n,i)=>{
        assert.ok(!walls.has(n));
        if(i) {const p=trace.path[i-1];assert.equal(Math.abs(n%9-p%9)+Math.abs(Math.floor(n/9)-Math.floor(p/9)),1);}
      });
    }
  }
});

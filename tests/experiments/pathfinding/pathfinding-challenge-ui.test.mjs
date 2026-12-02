import test from 'node:test';
import assert from 'node:assert/strict';
import { mountChallenge } from '../../../dist/pathfinding-challenge-ui.mjs';

// Exercise the real controller, challenge evaluator and search engines. Only the
// DOM and the browser clipboard boundary are represented. The actual HTML wiring
// is checked separately: this fixture models the agreed challenge entry points.
function boot(t, { url = 'https://example.test/play/pathfinding.html', clipboard } = {}) {
  let doc;
  class Element extends EventTarget {
    constructor(tag = 'div') {
      super(); this.tagName = tag.toUpperCase(); this.attributes = new Map();
      this.children = []; this.dataset = {}; this.className = ''; this._text = '';
      this.hidden = false; this.disabled = false; this.tabIndex = -1;
      this.value = ''; this.open = false; this.readOnly = false;
      this.classList = {
        contains: name => this.className.split(/\s+/).includes(name),
        add: (...names) => { this.className = [...new Set([...this.className.split(/\s+/).filter(Boolean), ...names])].join(' '); },
        remove: (...names) => { this.className = this.className.split(/\s+/).filter(name => !names.includes(name)).join(' '); },
        toggle: (name, force) => {
          const on = force ?? !this.classList.contains(name);
          if (on) this.classList.add(name); else this.classList.remove(name);
          return on;
        },
      };
    }
    set textContent(value) { this._text = String(value); this.children = []; }
    get textContent() { return this._text + this.children.map(child => child.textContent).join(''); }
    append(...children) { for (const child of children) { this.children.push(child); child.parentElement = this; } }
    replaceChildren(...children) { this._text = ''; this.children = []; this.append(...children); }
    setAttribute(name, value) {
      this.attributes.set(name, String(value));
      if (name.startsWith('data-')) this.dataset[name.slice(5).replace(/-([a-z])/g, (_, c) => c.toUpperCase())] = String(value);
    }
    getAttribute(name) { return this.attributes.get(name) ?? null; }
    removeAttribute(name) { this.attributes.delete(name); }
    focus() { doc.activeElement = this; }
    select() { this.selected = true; }
  }
  const ids = {
    'pathfinding-challenge': 'details', 'ce-grid': 'div', 'ce-track': 'svg',
    'ce-count': 'span', 'ce-message': 'p', 'ce-result': 'h3',
    'ce-previous': 'p', 'ce-detail': 'p',
    'ce-greedy': 'button', 'ce-bfs': 'button', 'ce-astar': 'button',
    'ce-greedy-distance': 'span', 'ce-bfs-distance': 'span', 'ce-astar-distance': 'span',
    'ce-run': 'button', 'ce-undo': 'button', 'ce-clear': 'button',
    'ce-starter': 'button', 'ce-share': 'button', 'ce-link': 'input', 'ce-link-wrap': 'div',
  };
  const elements = new Map(Object.entries(ids).map(([id, tag]) => [id, new Element(tag)]));
  elements.get('ce-message').setAttribute('role', 'status');
  elements.get('ce-link-wrap').hidden = true;
  elements.get('ce-link').readOnly = true;
  const location = new URL(url);
  const navigator = clipboard ? { clipboard } : {};
  doc = Object.assign(new EventTarget(), {
    activeElement: null, hidden: false, documentElement: new Element('html'),
    getElementById: id => elements.get(id) ?? null,
    createElement: tag => new Element(tag), createElementNS: (_, tag) => new Element(tag),
    defaultView: { location, navigator },
  });
  let storageAccesses = 0;
  const storage = new Proxy({}, {
    get() { storageAccesses++; throw new Error('challenge must not access learning storage'); },
    set() { storageAccesses++; throw new Error('challenge must not write learning storage'); },
  });
  const oldStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const descriptor = { configurable: true, get() { storageAccesses++; return storage; } };
  Object.defineProperty(globalThis, 'localStorage', descriptor);
  Object.defineProperty(doc.defaultView, 'localStorage', descriptor);
  t.after(() => {
    if (oldStorage) Object.defineProperty(globalThis, 'localStorage', oldStorage);
    else delete globalThis.localStorage;
    assert.equal(storageAccesses, 0, 'challenge interactions never read or write personal learning records');
  });
  mountChallenge({ document: doc, location, navigator });
  const get = id => {
    assert.ok(elements.has(id), `missing test fixture entry: ${id}`);
    return elements.get(id);
  };
  const fire = (element, type, props = {}) => {
    const event = new Event(type, { cancelable: true });
    for (const [key, value] of Object.entries(props)) Object.defineProperty(event, key, { value });
    element.dispatchEvent(event);
    return event;
  };
  return {
    get, doc, fire,
    click: id => fire(get(id), 'click'),
    cell: index => get('ce-grid').children[index],
    edit(index) { fire(this.cell(index), 'click'); },
    walls() { return get('ce-grid').children.flatMap((cell, index) => cell.getAttribute('aria-pressed') === 'true' ? [index] : []); },
    text: id => get(id).textContent,
  };
}

function distances(u) {
  return ['greedy', 'bfs', 'astar'].map(name => {
    const match = u.text(`ce-${name}-distance`).match(/\d+/);
    return match ? Number(match[0]) : null;
  });
}
function traceSnapshot(u) {
  const visit = node => [node.tagName, [...node.attributes], node.children.map(visit)];
  return JSON.stringify(u.get('ce-track').children.map(visit));
}
function setWalls(u, walls) { for (const index of walls) u.edit(index); }
const flush = () => new Promise(resolve => setImmediate(resolve));

test('opening the challenge does not invent a completed run or reveal an unplayed route', t => {
  const u = boot(t);
  assert.equal(u.get('ce-grid').children.length, 63);
  assert.deepEqual(u.walls(), []);
  assert.deepEqual(distances(u), [null, null, null]);
  assert.equal(u.get('ce-track').children.length, 0);
  assert.equal(u.get('ce-share').disabled, true);
  assert.equal(u.get('ce-undo').disabled, true);
  assert.doesNotMatch(u.text('ce-result'), /成功|已完成/);
});

test('a three-wall player map renders real distances and route selection keeps the map unchanged', t => {
  const u = boot(t);
  setWalls(u, [29, 30, 40]); u.click('ce-run');
  assert.deepEqual(distances(u), [11, 9, 9]);
  assert.match(u.text('ce-result'), /2/);
  assert.ok(u.get('ce-track').children.length > 0, 'a verified route is visible');
  assert.equal(u.get('ce-share').disabled, false);
  u.click('ce-greedy'); const greedy = traceSnapshot(u);
  u.click('ce-bfs');
  assert.equal(u.get('ce-bfs').getAttribute('aria-pressed'), 'true');
  assert.notEqual(traceSnapshot(u), greedy, 'the selected algorithm displays its own actual path');
  u.click('ce-astar');
  assert.equal(u.get('ce-astar').getAttribute('aria-pressed'), 'true');
  assert.deepEqual(u.walls(), [29, 30, 40]);
  assert.deepEqual(distances(u), [11, 9, 9]);
});

test('editing invalidates current evidence while the prior verified detour remains clearly historical', t => {
  const u = boot(t);
  setWalls(u, [29, 30, 40]); u.click('ce-run'); u.edit(50);
  assert.deepEqual(distances(u), [null, null, null]);
  assert.equal(u.get('ce-track').children.length, 0);
  assert.equal(u.get('ce-share').disabled, true);
  assert.match(u.text('ce-result'), /待|未|检验|运行/);
  assert.match(u.text('ce-previous'), /上|前/);
  assert.match(u.text('ce-previous'), /2/);
  u.click('ce-run');
  assert.deepEqual(distances(u), [13, 9, 9]);
  assert.match(u.text('ce-result'), /4/);
  assert.match(u.text('ce-previous') + u.text('ce-detail'), /(?:多|增加|\+)\s*2|2\s*步.*(?:多|增加)/);
});

test('undo restores the edited geometry but requires a fresh run before showing its result', t => {
  const u = boot(t);
  setWalls(u, [29, 30, 40]); u.click('ce-run'); u.edit(50); u.click('ce-run');
  u.click('ce-undo');
  assert.deepEqual(u.walls(), [29, 30, 40]);
  assert.deepEqual(distances(u), [null, null, null]);
  assert.equal(u.get('ce-share').disabled, true);
  assert.equal(u.get('ce-track').children.length, 0);
  u.click('ce-run');
  assert.deepEqual(distances(u), [11, 9, 9]);
  u.click('ce-clear');
  assert.deepEqual(u.walls(), []);
  assert.deepEqual(distances(u), [null, null, null]);
  assert.equal(u.get('ce-track').children.length, 0);
});

test('rerunning the same map labels the retained comparison as a different map, not the previous run', t => {
  const u = boot(t);
  setWalls(u, [29, 30, 40]); u.click('ce-run'); u.edit(50); u.click('ce-run'); u.click('ce-run');
  assert.deepEqual(distances(u), [13, 9, 9]);
  assert.match(u.text('ce-previous'), /不同地图/);
  assert.match(u.text('ce-previous'), /11/);
  u.edit(50);
  assert.match(u.text('ce-previous'), /上一轮/);
  assert.match(u.text('ce-previous'), /13/);
});

test('blocking the start is visibly unreachable rather than a successful counterexample', t => {
  const u = boot(t);
  setWalls(u, [19, 27, 29, 37]); u.click('ce-run');
  assert.deepEqual(distances(u), [null, null, null]);
  assert.match(u.text('ce-result') + u.text('ce-detail'), /无路|走不通|到不了|无法到达|堵|封/);
  assert.doesNotMatch(u.text('ce-result'), /成功|多\s*\d+\s*步/);
  assert.equal(u.get('ce-track').children.length, 0);
});

test('protected endpoints and the wall budget give feedback without preventing wall removal', t => {
  const u = boot(t);
  for (const index of [28, 35]) {
    assert.equal(u.cell(index).getAttribute('aria-disabled'), 'true');
    u.edit(index);
  }
  assert.deepEqual(u.walls(), []);
  setWalls(u, [0, 1, 2, 3, 4, 5, 6, 7]);
  u.edit(8);
  assert.deepEqual(u.walls(), [0, 1, 2, 3, 4, 5, 6, 7]);
  assert.match(u.text('ce-message'), /8/);
  assert.match(u.text('ce-message'), /最多|上限|用完|满|删除|移除/);
  u.edit(0); u.edit(8);
  assert.deepEqual(u.walls(), [1, 2, 3, 4, 5, 6, 7, 8]);
});

test('arrow keys move within the grid and a keyboard click edits the focused cell', t => {
  const u = boot(t);
  u.cell(0).focus();
  const right = u.fire(u.cell(0), 'keydown', { key: 'ArrowRight' });
  assert.equal(right.defaultPrevented, true);
  assert.equal(u.doc.activeElement, u.cell(1));
  u.fire(u.cell(1), 'keydown', { key: 'ArrowDown' });
  assert.equal(u.doc.activeElement, u.cell(10));
  // Native button activation emits click; do not fabricate document bubbling.
  u.fire(u.doc.activeElement, 'click', { detail: 0 });
  assert.deepEqual(u.walls(), [10]);
});

test('challenge undo shortcuts are isolated from the arena while link-input editing stays native', t => {
  const u = boot(t);
  const panel = u.get('pathfinding-challenge');
  for (const modifier of ['ctrlKey', 'metaKey']) {
    u.edit(29);
    const undo = u.fire(panel, 'keydown', { key: 'z', [modifier]: true, target: u.cell(29) });
    assert.equal(undo.defaultPrevented, true, 'the old arena must not also handle challenge undo');
    assert.deepEqual(u.walls(), []);
  }
  u.edit(30);
  for (const props of [{ key: 'y', ctrlKey: true }, { key: 'z', ctrlKey: true, shiftKey: true }]) {
    const redo = u.fire(panel, 'keydown', { ...props, target: u.cell(30) });
    assert.equal(redo.defaultPrevented, true, 'unsupported challenge redo must not leak to the arena');
    assert.deepEqual(u.walls(), [30]);
    assert.match(u.text('ce-message'), /重做|redo/i);
  }
  for (const props of [{ key: 'z', ctrlKey: true }, { key: 'z', metaKey: true }, { key: 'y', ctrlKey: true }, { key: 'z', ctrlKey: true, shiftKey: true }]) {
    const nativeEdit = u.fire(panel, 'keydown', { ...props, target: u.get('ce-link') });
    assert.equal(nativeEdit.defaultPrevented, false, 'input fields retain their native editing commands');
    assert.deepEqual(u.walls(), [30]);
  }
});

test('the starter is an unverified two-wall hint and does not supply the winning answer', t => {
  const u = boot(t);
  u.click('ce-starter');
  assert.deepEqual(u.walls(), [29, 30]);
  assert.deepEqual(distances(u), [null, null, null]);
  assert.equal(u.get('ce-track').children.length, 0);
  u.click('ce-run');
  assert.deepEqual(distances(u), [9, 9, 9]);
  assert.doesNotMatch(u.text('ce-result'), /成功|多\s*[1-9]\d*\s*步/);
});

test('a shared URL loads only the puzzle and still waits for the recipient to run it', t => {
  const u = boot(t, { url: 'https://example.test/pathfinding.html?challenge=v1:t.u.14' });
  assert.deepEqual(u.walls(), [29, 30, 40]);
  assert.equal(u.get('pathfinding-challenge').open, true);
  assert.deepEqual(distances(u), [null, null, null]);
  assert.equal(u.get('ce-track').children.length, 0);
  assert.equal(u.get('ce-share').disabled, true);
  assert.doesNotMatch(u.text('ce-result'), /成功|已完成|已掌握/);
  u.click('ce-run');
  assert.deepEqual(distances(u), [11, 9, 9]);
});

test('an invalid URL has visible rejection feedback and does not run an alternative map', t => {
  const u = boot(t, { url: 'https://example.test/pathfinding.html?challenge=v1:t.t' });
  assert.equal(u.get('pathfinding-challenge').open, true);
  assert.deepEqual(u.walls(), []);
  assert.match(u.text('ce-message'), /无效|非法|损坏|不能|无法|错误/);
  assert.deepEqual(distances(u), [null, null, null]);
  assert.equal(u.get('ce-track').children.length, 0);
  assert.equal(u.get('ce-share').disabled, true);
});

test('clipboard rejection exposes a clean puzzle-only URL for manual copying', async t => {
  const u = boot(t, {
    url: 'https://example.test/play/pathfinding.html?token=private&other=discard#old-result',
    clipboard: { writeText: async () => { throw new Error('permission denied'); } },
  });
  setWalls(u, [29, 30, 40]); u.click('ce-run'); u.click('ce-share'); await flush();
  assert.equal(u.get('ce-link-wrap').hidden, false);
  assert.equal(u.get('ce-link').readOnly, true);
  const link = new URL(u.get('ce-link').value);
  assert.equal(link.origin, 'https://example.test');
  assert.equal(link.pathname, '/play/pathfinding.html');
  assert.deepEqual([...link.searchParams], [['challenge', 'v1:t.u.14']]);
  assert.notEqual(link.hash, '#old-result');
  assert.match(u.text('ce-message'), /手动|复制.*链接|选择.*复制/);
});

test('successful sharing copies only the verified map and not unrelated URL data', async t => {
  let copied;
  const u = boot(t, {
    url: 'https://example.test/play/pathfinding.html?token=private#old-result',
    clipboard: { writeText: async text => { copied = text; } },
  });
  setWalls(u, [29, 30, 40]); u.click('ce-run'); u.click('ce-share'); await flush();
  const link = new URL(copied);
  assert.deepEqual([...link.searchParams], [['challenge', 'v1:t.u.14']]);
  assert.equal(link.pathname, '/play/pathfinding.html');
  assert.notEqual(link.hash, '#old-result');
  assert.match(u.text('ce-message'), /已.*复制|复制.*成功/);
});

test('a late clipboard response cannot announce a stale copy after the player changes the map', async t => {
  let completeCopy;
  const u = boot(t, { clipboard: { writeText: () => new Promise(resolve => { completeCopy = resolve; }) } });
  setWalls(u, [29, 30, 40]); u.click('ce-run'); u.click('ce-share');
  assert.equal(typeof completeCopy, 'function');
  u.edit(50);
  const pendingMessage = u.text('ce-message');
  completeCopy(); await flush();
  assert.equal(u.text('ce-message'), pendingMessage, 'the response from the old map cannot replace current feedback');
  assert.equal(u.get('ce-share').disabled, true);
  assert.equal(u.get('ce-link-wrap').hidden, true);
  assert.deepEqual(distances(u), [null, null, null]);
});

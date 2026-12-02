import { CHALLENGE_BOARD, WALL_LIMIT, evaluateChallenge, encodeChallenge, decodeChallenge } from './pathfinding-challenge.mjs';

const CATS = {
  greedy: { name: '波比', rule: '贪心优先', portrait: 'studio-bobby-portrait.png' },
  bfs: { name: '嘿姆', rule: 'BFS', portrait: 'studio-heim-portrait.png' },
  astar: { name: '臭臭', rule: 'A*', portrait: 'studio-chouchou-portrait.png' },
};
const sameMap = (a, b) => encodeChallenge(a) === encodeChallenge(b);
const distance = trace => trace.found ? `${trace.distance} 步` : '无路可走';
const delta = n => n === 0 ? '不变' : n > 0 ? `多 ${n} 步` : `少 ${-n} 步`;

export function mountChallenge({ document, location, navigator }) {
  const $ = id => document.getElementById(id);
  const panel = $('pathfinding-challenge');
  if (!panel) return;
  const { cols, rows, start, goal } = CHALLENGE_BOARD;
  let walls = [], history = [], current = null, lastRun = null, previous = null;
  let selected = 'greedy', focusIndex = 0, revision = 0, copying = false;
  let message = '点空格放墙，再点一次擦掉。三只猫同一起点、同一个零食点。';
  const url = new URL(location.href);
  if (url.searchParams.has('challenge')) {
    panel.open = true;
    try {
      walls = decodeChallenge(url.searchParams.get('challenge'));
      message = '已载入这张题目，还没有运行。先让三猫试走，也可以接着改图。';
    } catch {
      message = '题目链接无效，已打开空白地图；没有替你运行或记下成绩。';
    }
  } else if (url.hash === '#pathfinding-challenge') panel.open = true;

  const cells = Array.from({ length: cols * rows }, (_, index) => {
    const cell = document.createElement('button');
    cell.type = 'button'; cell.dataset.index = String(index);
    cell.addEventListener('click', () => toggle(index));
    cell.addEventListener('focus', () => { focusIndex = index; setTabStops(); });
    cell.addEventListener('keydown', event => {
      const x = index % cols, y = Math.floor(index / cols);
      const moves = {
        ArrowRight: y * cols + Math.min(x + 1, cols - 1),
        ArrowLeft: y * cols + Math.max(x - 1, 0),
        ArrowDown: Math.min(y + 1, rows - 1) * cols + x,
        ArrowUp: Math.max(y - 1, 0) * cols + x,
      };
      if (Object.hasOwn(moves, event.key)) {
        event.preventDefault(); focusIndex = moves[event.key]; setTabStops(); cells[focusIndex].focus();
      }
    });
    return cell;
  });
  $('ce-grid').replaceChildren(...cells);

  function setTabStops() { cells.forEach((cell, i) => { cell.tabIndex = i === focusIndex ? 0 : -1; }); }
  function tell(text) { message = text; $('ce-message').textContent = text; }
  function change(next, text) {
    if (sameMap(walls, next)) { tell('地图没变，可以直接让三猫试走。'); return; }
    history.push([...walls]); walls = [...next].sort((a, b) => a - b); invalidate(text);
  }
  function invalidate(text) {
    revision++; copying = false; current = null; message = text;
    $('ce-link-wrap').hidden = true; $('ce-link').value = ''; render();
  }
  function toggle(index) {
    if (index === start || index === goal) { tell('起点和零食点固定，三只猫才能公平对照。请改其他格。'); return; }
    const removing = walls.includes(index);
    if (!removing && walls.length >= WALL_LIMIT) { tell('8 格墙已经用完，先擦掉一格，再试新的位置。'); return; }
    change(removing ? walls.filter(n => n !== index) : [...walls, index], `${removing ? '擦掉' : '放好'}一格墙，路线和步数待重新检验。`);
  }
  function undo() {
    if (!history.length) { tell('还没有可撤销的改图。'); return; }
    walls = history.pop(); invalidate('已撤销最后一次改图。请重新试走，旧成绩不会套到这张图。');
  }
  function run() {
    const result = evaluateChallenge(walls);
    if (lastRun && !sameMap(lastRun.map.walls, walls)) previous = lastRun;
    current = result; lastRun = result;
    message = result.outcome === 'detour' ? '这次确实绕远了。点猫卡，切换查看各自的真实路线。'
      : result.outcome === 'blocked' ? '大家都到不了零食点。先擦开一格，保留通路再试。'
      : '这次一样短，不是失败。再改一格，看结论会不会变。';
    render();
  }
  function render() {
    const route = current?.traces[selected].path ?? [];
    const blocked = new Set(walls);
    $('ce-count').textContent = `${walls.length} / ${WALL_LIMIT} 格墙`;
    cells.forEach((cell, index) => {
      const endpoint = index === start || index === goal;
      const step = route.indexOf(index);
      cell.className = `ce-cell${blocked.has(index) ? ' ce-wall' : ''}${index === start ? ' ce-start' : ''}${index === goal ? ' ce-goal' : ''}${step >= 0 ? ' ce-on-route' : ''}`;
      cell.setAttribute('aria-pressed', String(blocked.has(index)));
      cell.setAttribute('aria-disabled', String(endpoint));
      cell.setAttribute('aria-label', `第 ${Math.floor(index / cols) + 1} 行，第 ${index % cols + 1} 列，${index === start ? '三猫共同起点' : index === goal ? '零食点' : blocked.has(index) ? '墙，点击擦掉' : '空地，点击放墙'}${step >= 0 ? `，${CATS[selected].name}路线第 ${step} 步` : ''}`);
      cell.textContent = index === goal ? '零食' : blocked.has(index) ? '▧' : '';
      if (index === start) {
        const portrait = document.createElement('img');
        portrait.src = `./${CATS[selected].portrait}`; portrait.alt = ''; portrait.draggable = false;
        cell.append(portrait);
      }
    });
    setTabStops();
    $('ce-track').replaceChildren();
    if (route.length) {
      const path = document.createElementNS('http://www.w3.org/2000/svg', 'polyline');
      path.setAttribute('points', route.map(n => `${(n % cols) * 10 + 5},${Math.floor(n / cols) * 10 + 5}`).join(' '));
      path.setAttribute('class', `ce-line ce-line-${selected}`); $('ce-track').append(path);
    }
    for (const name of Object.keys(CATS)) {
      $(`ce-${name}`).setAttribute('aria-pressed', String(name === selected));
      $(`ce-${name}-distance`).textContent = current ? distance(current.traces[name]) : '待试走';
    }
    $('ce-result').textContent = !current ? '这张图还待检验' : current.outcome === 'detour'
      ? `波比多走了 ${current.extraSteps} 步` : current.outcome === 'blocked' ? '路被堵住了，不算绕远反例' : '这张图，三条路线一样短';
    $('ce-detail').textContent = !current ? '点「让三猫试走」，看你摆的墙改变了什么。'
      : current.outcome === 'detour' ? `波比走 ${current.traces.greedy.distance} 步，最短只要 ${current.traces.bfs.distance} 步。只优先看离零食多近，可能错过先往远处绕的短路。`
      : current.outcome === 'blocked' ? '挑战要让波比绕远，而不是把零食封死。起点和终点之间仍要有路。'
      : '这只能说明本图没有反例，不代表贪心总能最短。试试留下两条通路，让看着近的方向多拐个弯。';
    const old = current ? previous : lastRun;
    $('ce-previous').hidden = !old;
    if (old) {
      const summary = `${current ? '上一张不同地图已检验' : '上一轮已检验'}：波比 ${distance(old.traces.greedy)}，BFS / A* ${distance(old.traces.bfs)}${old.extraSteps !== null ? `，相差 ${old.extraSteps} 步` : ''}。`;
      const comparison = current?.traces.bfs.found && old.traces.bfs.found
        ? `这次波比${delta(current.traces.greedy.distance - old.traces.greedy.distance)}，最短路${delta(current.traces.bfs.distance - old.traces.bfs.distance)}。` : '';
      $('ce-previous').textContent = summary + comparison;
    }
    $('ce-undo').disabled = history.length === 0;
    $('ce-clear').disabled = walls.length === 0;
    $('ce-share').disabled = !current || copying;
    $('ce-share').textContent = copying ? '正在复制…' : '复制我出的题';
    tell(message);
  }
  async function share() {
    if (!current || copying) return;
    const ticket = revision;
    const link = new URL('./pathfinding.html', location.href);
    link.searchParams.set('challenge', encodeChallenge(walls)); link.hash = 'pathfinding-challenge';
    copying = true; render(); tell('正在复制题目链接，只带地图，不带成绩或学习记录。');
    try {
      if (!navigator.clipboard?.writeText) throw new Error('Clipboard unavailable');
      await navigator.clipboard.writeText(link.href);
      if (ticket !== revision) return;
      copying = false; render(); tell('题目链接已复制。对方打开后还要亲手试走，不会直接获得你的成绩。');
    } catch {
      if (ticket !== revision) return;
      copying = false; render();
      $('ce-link').value = link.href; $('ce-link-wrap').hidden = false;
      $('ce-link').focus(); $('ce-link').select(); tell('自动复制未完成，已显示题目链接，可以手动复制。');
    }
  }
  $('ce-run').addEventListener('click', run);
  $('ce-undo').addEventListener('click', undo);
  $('ce-clear').addEventListener('click', () => change([], '已清空墙，可以从头出题；上一轮真实结果仍保留。'));
  $('ce-starter').addEventListener('click', () => change([29, 30], '借来起点右侧的两块墙，这还不是反例。先试走，再自己改一格；不喜欢可以撤销。'));
  $('ce-share').addEventListener('click', share);
  for (const name of Object.keys(CATS)) $(`ce-${name}`).addEventListener('click', () => {
    selected = name; render();
    tell(current ? `正在看${CATS[name].name}的${CATS[name].rule}路线：${distance(current.traces[name])}。` : `已选${CATS[name].name}，先试走才能看到这张图的真实路线。`);
  });
  // The original arena has document-wide undo. Keep challenge shortcuts local.
  panel.addEventListener('keydown', event => {
    if (event.defaultPrevented || event.target?.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(event.target?.tagName) || !(event.ctrlKey || event.metaKey)) return;
    const key = event.key.toLowerCase();
    if (key === 'z' || key === 'y') {
      event.preventDefault();
      if (key === 'z' && !event.shiftKey) undo();
      else tell('本挑战暂不支持重做；可以重新点格子修改，不会改动下面的寻路竞技场。');
    }
  });
  render();
}

if (typeof document !== 'undefined') mountChallenge({ document, location: window.location, navigator: window.navigator });

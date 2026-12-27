(function () {
  'use strict';
  const E = window.Octopus;
  const $ = id => document.getElementById(id);
  const STORAGE = 'octopus-lab-v1';

  function el(tag, cls, text) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined) node.textContent = text;
    return node;
  }
  function button(text, cls, action, label) {
    const b = el('button', cls, text);
    b.type = 'button';
    if (label) { b.setAttribute('aria-label', label); b.title = label; }
    b.addEventListener('click', action);
    return b;
  }

  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(STORAGE) || '{}') || {}; } catch (_) {}
  if (typeof saved !== 'object' || Array.isArray(saved)) saved = {};

  const state = {
    mode: 'lessons',
    lesson: E.lessons.some(l => l.id === saved.lesson) ? saved.lesson : E.lessons[0].id,
    completed: new Set(Array.isArray(saved.completed) ? saved.completed.filter(id => E.lessons.some(l => l.id === id)) : []),
    drafts: {},
    sandbox: E.validMap(saved.sandbox) ? saved.sandbox : E.defaultSandbox().map,
    mapIndex: 0,
    view: 'blocks',
    target: { key: 'root', after: null },
    history: {},
    run: null,
    timer: null,
    activeBlock: null,
    brush: 'F',
    sound: saved.sound === true,
    best: saved.best && typeof saved.best === 'object' ? saved.best : {},
    hint: 0,
    textDirty: false
  };

  for (const l of E.lessons) {
    const draft = saved.drafts && saved.drafts[l.id];
    state.drafts[l.id] = E.validProgram(draft) ? draft : l.starter();
  }
  state.drafts.sandbox = E.validProgram(saved.drafts && saved.drafts.sandbox)
    ? saved.drafts.sandbox
    : [E.make('say'), E.make('repeat', { count: 2, body: [E.make('move', { dir: 'up' })] })];

  function save() {
    try {
      localStorage.setItem(STORAGE, JSON.stringify({
        lesson: state.lesson,
        mode: state.mode,
        completed: [...state.completed],
        drafts: state.drafts,
        sandbox: state.sandbox,
        sound: state.sound,
        best: state.best
      }));
    } catch (_) {}
  }

  const audioCache = {};
  function sound(name) {
    if (!state.sound) return;
    try {
      const base = audioCache[name] || (audioCache[name] = new Audio('assets/' + name + '.wav'));
      const a = base.cloneNode();
      a.volume = name === 'bubbles' ? 0.25 : 0.45;
      a.play().catch(() => {});
    } catch (_) {}
  }
  function renderSound() {
    $('sound').textContent = state.sound ? 'Sound on' : 'Sound off';
    $('sound').setAttribute('aria-pressed', String(state.sound));
  }

  const key = () => state.mode === 'sandbox' ? 'sandbox' : state.lesson;
  function current() {
    if (state.mode === 'sandbox') {
      return {
        id: 'sandbox', sandbox: true, title: 'Build your own reef', concept: 'Free coding',
        description: 'Create a map and experiment with any combination of blocks. Choose a map tool, then click or tap a tile to place or remove something.',
        task: 'There is no single solution here. Try loops, conditions, score changes, and speech.',
        maps: [state.sandbox], initialScore: 0,
        hint: 'Select a loop’s inner area to put blocks inside it. Switch to Text to see the same program as written commands.'
      };
    }
    return E.lessons.find(l => l.id === state.lesson);
  }
  const program = () => state.drafts[key()];

  function setFeedback(message, type = '') {
    $('feedback').textContent = message;
    $('feedback').className = 'feedback ' + type;
  }

  function clearTimer() {
    if (state.timer !== null) clearTimeout(state.timer);
    state.timer = null;
  }

  function resetRun() {
    clearTimer();
    state.run = null;
    state.activeBlock = null;
    const l = current();
    if (state.mapIndex >= l.maps.length) state.mapIndex = 0;
    renderStage(E.parseMap(l.maps[state.mapIndex], l.initialScore || 0));
    renderMaps();
    updateRunControls();
    highlight();
    $('next-lesson').hidden = true;
  }

  function renderProgress() {
    const n = state.completed.size;
    $('progress-text').textContent = `${n} / ${E.lessons.length}`;
    $('progress-bar').style.width = (100 * n / E.lessons.length) + '%';
    const strip = $('lesson-strip');
    strip.replaceChildren();
    E.lessons.forEach((l, i) => {
      const done = state.completed.has(l.id);
      const b = button('', 'lesson-chip' + (l.id === state.lesson ? ' active' : '') + (done ? ' done' : ''), () => selectLesson(l.id));
      b.append(el('span', 'lesson-num', done ? '✓' : String(i + 1)));
      const labels = el('span', 'lesson-label');
      labels.append(el('strong', '', l.title), el('small', '', l.concept));
      b.append(labels);
      if (l.id === state.lesson) b.setAttribute('aria-current', 'step');
      if (done) b.setAttribute('aria-label', `${i + 1}. ${l.title}, completed`);
      strip.append(b);
    });
  }

  function renderMaps() {
    const l = current();
    const box = $('map-tabs');
    box.replaceChildren();
    if (l.maps.length < 2) return;
    l.maps.forEach((_, i) => {
      const b = button('Map ' + (i + 1), 'map-tab' + (i === state.mapIndex ? ' active' : ''), () => {
        state.mapIndex = i;
        resetRun();
        setFeedback(`Previewing map ${i + 1}. Running your program tests every map.`);
      });
      b.setAttribute('aria-pressed', String(i === state.mapIndex));
      box.append(b);
    });
  }

  function place(node, x, y) {
    node.style.left = ((x + 0.5) / E.COLS * 100) + '%';
    node.style.top = ((y + 0.5) / E.ROWS * 100) + '%';
  }

  function sprite(name, cls, x, y) {
    const s = el('div', 'sprite ' + cls);
    const img = el('img');
    img.src = 'assets/' + name + '.svg';
    img.alt = '';
    img.draggable = false;
    s.append(img);
    place(s, x, y);
    return s;
  }

  let displayed = null;
  function renderStage(s) {
    displayed = s;
    const grid = $('grid');
    const sandbox = state.mode === 'sandbox';
    grid.replaceChildren();
    for (let y = 0; y < E.ROWS; y++) {
      for (let x = 0; x < E.COLS; x++) {
        if (sandbox) {
          const ch = state.sandbox[y][x];
          const names = { '.': 'empty', O: 'octopus', F: 'fish', D: 'diver', C: 'crab' };
          const cell = button('', 'cell editable', () => editMap(x, y), `Row ${y + 1}, column ${x + 1}: ${names[ch]}`);
          grid.append(cell);
        } else {
          grid.append(el('div', 'cell'));
        }
      }
    }
    const sprites = $('sprites');
    sprites.replaceChildren();
    if (s.crab) {
      const crab = sprite('crab-a', 'crab', s.crab.x, s.crab.y);
      sprites.append(crab);
    }
    s.divers.forEach(d => sprites.append(sprite('diver1', 'diver', d.x, d.y)));
    s.fish.forEach(f => sprites.append(sprite('fish-' + 'abcd'[f.kind], 'fish', f.x, f.y)));
    place($('octopus'), s.x, s.y);
    $('score').textContent = s.score;
    $('fish-count').textContent = `${s.eaten} / ${s.total}`;
    const speech = $('speech');
    speech.hidden = !s.say;
    speech.textContent = s.say;
    if (s.say) {
      speech.style.left = Math.max(18, Math.min(82, (s.x + 0.5) / E.COLS * 100)) + '%';
      speech.style.top = ((s.y === 0 ? s.y + 1 : s.y) / E.ROWS * 100) + '%';
      speech.classList.toggle('below', s.y === 0);
    }
  }

  function editMap(x, y) {
    const rows = state.sandbox.map(r => [...r]);
    const brush = state.brush;
    if (rows[y][x] === 'O' && brush !== 'O') {
      setFeedback('The octopus needs a starting tile. Choose the Octopus tool and place it on another tile to move it.', 'error');
      return;
    }
    if (brush === 'O' || brush === 'C') {
      for (let r = 0; r < E.ROWS; r++) {
        for (let c = 0; c < E.COLS; c++) {
          if (rows[r][c] === brush) rows[r][c] = '.';
        }
      }
    }
    rows[y][x] = brush;
    state.sandbox = rows.map(r => r.join(''));
    save();
    resetRun();
    setFeedback('Map updated. Run your program to try it.');
  }

  function findList(k, p = program()) {
    if (k === 'root') return p;
    const [id, branch] = k.split(':');
    let found = null;
    E.walk(p, b => { if (b.id === id && Array.isArray(b[branch])) found = b[branch]; });
    return found;
  }

  function locate(id, list = program(), k = 'root') {
    for (let i = 0; i < list.length; i++) {
      const b = list[i];
      if (b.id === id) return { list, index: i, key: k, block: b };
      if (b.body) {
        const a = locate(id, b.body, b.id + ':body');
        if (a) return a;
        if (b.otherwise) {
          const c = locate(id, b.otherwise, b.id + ':otherwise');
          if (c) return c;
        }
      }
    }
    return null;
  }

  function depthOfList(k) {
    if (k === 'root') return 0;
    const [id] = k.split(':');
    let depth = 0;
    E.walk(program(), (b, d) => { if (b.id === id) depth = d + 1; });
    return depth;
  }
  function treeDepth(b) {
    if (!b.body) return 1;
    return 1 + Math.max(0, ...b.body.map(treeDepth), ...(b.otherwise || []).map(treeDepth));
  }

  function remember() {
    const k = key();
    if (!state.history[k]) state.history[k] = [];
    state.history[k].push(E.clone(program()));
    if (state.history[k].length > 60) state.history[k].shift();
  }

  function changed() {
    resetRun();
    save();
    renderEditor();
    setFeedback('Program updated. Run it or use Step to see what happens.');
  }

  function targetName() {
    const t = state.target;
    if (t.after) {
      const loc = locate(t.after);
      if (loc) return 'after “' + blockName(loc.block) + '”';
    }
    if (t.key === 'root') return 'at the end of the main program';
    const [id, branch] = t.key.split(':');
    const loc = locate(id);
    if (!loc) return 'at the end of the main program';
    return 'inside ' + (branch === 'otherwise' ? 'the else branch' : '“' + blockName(loc.block) + '”');
  }

  function blockName(b) {
    switch (b.type) {
      case 'move': return 'move ' + b.dir;
      case 'repeat': return 'repeat ' + b.count;
      case 'until': return 'repeat until crab';
      case 'if': return `if ${b.object} ${b.dir}`;
      case 'set': return 'set score to ' + b.value;
      case 'change': return 'change score by ' + b.value;
      case 'say': return 'say';
      default: return '';
    }
  }

  const categories = {
    move: 'motion', repeat: 'control', until: 'control', if: 'control',
    set: 'variable', change: 'variable', say: 'looks'
  };
  const palette = [
    ['move', 'up', '↑ Move up'],
    ['move', 'down', '↓ Move down'],
    ['move', 'left', '← Move left'],
    ['move', 'right', '→ Move right'],
    ['repeat', null, '↻ Repeat'],
    ['until', null, '↻ Repeat until crab'],
    ['if', null, 'If / else'],
    ['set', null, 'Set score'],
    ['change', null, 'Change score'],
    ['say', null, 'Say']
  ];

  function addBlock(type, dir) {
    if (E.countBlocks(program()) >= 80) {
      setFeedback('Your program has reached the limit of 80 blocks. Remove a block or use a loop.', 'error');
      return;
    }
    let list = findList(state.target.key);
    if (!list) {
      state.target = { key: 'root', after: null };
      list = program();
    }
    const b = E.make(type, dir ? { dir } : {});
    if (depthOfList(state.target.key) + treeDepth(b) - 1 > 4) {
      setFeedback('You can nest blocks up to 5 levels deep. Add this block to an outer part of the program.', 'error');
      return;
    }
    remember();
    let index = list.length;
    if (state.target.after) {
      const i = list.findIndex(x => x.id === state.target.after);
      if (i >= 0) index = i + 1;
    }
    list.splice(index, 0, b);
    if (b.body) state.target = { key: b.id + ':body', after: null };
    else state.target = { key: state.target.key, after: b.id };
    changed();
  }

  function renderPalette() {
    const p = $('palette');
    p.replaceChildren();
    palette.forEach(([type, dir, label]) => {
      const b = button(label, 'palette-block ' + categories[type], () => addBlock(type, dir));
      b.dataset.add = dir ? 'move-' + dir : type;
      p.append(b);
    });
  }

  function selectField(b, field, options, label) {
    const s = el('select', 'block-input');
    s.setAttribute('aria-label', label);
    options.forEach(o => {
      const opt = el('option', '', o);
      opt.value = o;
      s.append(opt);
    });
    s.value = b[field];
    s.addEventListener('change', () => {
      remember();
      b[field] = s.value;
      changed();
    });
    return s;
  }

  function inputField(b, field, label) {
    const input = el('input', 'block-input ' + (field === 'text' ? 'text-input' : 'number-input'));
    input.setAttribute('aria-label', label);
    if (field === 'text') {
      input.type = 'text';
      input.maxLength = 80;
    } else {
      input.type = 'number';
      input.min = field === 'count' ? '1' : '-100';
      input.max = field === 'count' ? '20' : '100';
      input.step = '1';
    }
    input.value = Number.isNaN(b[field]) ? '' : String(b[field]);
    input.addEventListener('change', () => {
      remember();
      if (field === 'text') b[field] = input.value;
      else b[field] = input.value.trim() === '' ? null : Number(input.value);
      // Keep stored values valid for reloading; execution reports invalid numbers.
      if (b[field] === null) {
        b[field] = field === 'count' ? 0 : 101;
        changed();
        setFeedback(field === 'count'
          ? 'Enter a repeat count from 1 to 20. The empty value was set to 0.'
          : 'Enter a score value from −100 to 100. The empty value was set to 101.', 'error');
        return;
      }
      changed();
    });
    return input;
  }

  let dragged = null;

  function moveBlock(id, delta) {
    const loc = locate(id);
    if (!loc) return;
    const dest = loc.index + delta;
    remember();
    if (dest >= 0 && dest < loc.list.length) {
      loc.list.splice(loc.index, 1);
      loc.list.splice(dest, 0, loc.block);
    } else if (loc.key !== 'root') {
      const parent = locate(loc.key.split(':')[0]);
      loc.list.splice(loc.index, 1);
      parent.list.splice(parent.index + (delta > 0 ? 1 : 0), 0, loc.block);
    } else {
      state.history[key()].pop();
      return;
    }
    state.target = { key: locate(id).key, after: id };
    changed();
  }

  function dropBlock(targetKey, beforeId) {
    if (!dragged) return;
    const source = locate(dragged);
    dragged = null;
    if (!source || dragged === beforeId || source.block.id === beforeId) return;
    let inside = false;
    if (targetKey !== 'root') {
      const targetId = targetKey.split(':')[0];
      E.walk([source.block], b => { if (b.id === targetId) inside = true; });
    }
    if (inside) {
      setFeedback('A block cannot be placed inside itself.', 'error');
      return;
    }
    const list = findList(targetKey);
    if (!list) return;
    if (depthOfList(targetKey) + treeDepth(source.block) - 1 > 4) {
      setFeedback('You can nest blocks up to 5 levels deep.', 'error');
      return;
    }
    remember();
    source.list.splice(source.index, 1);
    const index = beforeId ? list.findIndex(b => b.id === beforeId) : -1;
    list.splice(index < 0 ? list.length : index, 0, source.block);
    state.target = { key: targetKey, after: source.block.id };
    changed();
  }

  function allowDrop(node, getKey, beforeId = null) {
    node.addEventListener('dragover', e => {
      if (!dragged) return;
      e.preventDefault();
      e.stopPropagation();
      e.dataTransfer.dropEffect = 'move';
    });
    node.addEventListener('drop', e => {
      if (!dragged) return;
      e.preventDefault();
      e.stopPropagation();
      dropBlock(getKey(), beforeId);
    });
  }

  function renderList(list, k) {
    const wrap = el('div', 'block-list' + (k === 'root' ? ' root-list' : ''));
    list.forEach((b, i) => {
      const node = el('div', 'block ' + categories[b.type] + (b.body ? ' container' : ''));
      node.dataset.id = b.id;
      const row = el('div', 'block-row');
      const handle = el('span', 'drag-handle', '⠿');
      handle.draggable = true;
      handle.title = 'Drag to move';
      handle.setAttribute('aria-hidden', 'true');
      handle.addEventListener('dragstart', e => {
        e.stopPropagation();
        dragged = b.id;
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', b.id);
        e.dataTransfer.setDragImage(node, 10, 10);
      });
      handle.addEventListener('dragend', () => { dragged = null; });
      row.append(handle);

      const content = el('div', 'block-content');
      const word = text => content.append(el('span', '', text));
      switch (b.type) {
        case 'move':
          word('move');
          content.append(selectField(b, 'dir', ['up', 'down', 'left', 'right'], 'Movement direction'));
          break;
        case 'repeat':
          word('repeat');
          content.append(inputField(b, 'count', 'Number of repetitions'));
          word('times');
          break;
        case 'until': word('repeat until crab'); break;
        case 'if':
          word('if');
          content.append(selectField(b, 'object', ['fish', 'diver'], 'Condition object'));
          content.append(selectField(b, 'dir', ['above', 'below', 'left', 'right'], 'Condition direction'));
          break;
        case 'set':
          word('set score to');
          content.append(inputField(b, 'value', 'Set score value'));
          break;
        case 'change':
          word('change score by');
          content.append(inputField(b, 'value', 'Score change'));
          break;
        case 'say':
          word('say');
          content.append(inputField(b, 'text', 'Octopus message'));
          break;
      }
      row.append(content);

      const actions = el('div', 'block-actions');
      const select = button('↳', 'icon-button select-button', () => {
        state.target = { key: k, after: b.id };
        renderEditor();
      }, 'Insert next block after ' + blockName(b));
      const up = button('↑', 'icon-button', () => moveBlock(b.id, -1), 'Move block up');
      const down = button('↓', 'icon-button', () => moveBlock(b.id, 1), 'Move block down');
      up.disabled = k === 'root' && i === 0;
      down.disabled = k === 'root' && i === list.length - 1;
      const del = button('×', 'icon-button delete', () => {
        remember();
        list.splice(i, 1);
        state.target = { key: k, after: null };
        changed();
      }, 'Delete block');
      actions.append(select, up, down, del);
      row.append(actions);
      node.append(row);

      if (b.body) {
        node.append(renderList(b.body, b.id + ':body'));
        if (b.type === 'if') {
          node.append(el('div', 'else-label', 'else'));
          node.append(renderList(b.otherwise, b.id + ':otherwise'));
        }
      }
      allowDrop(node, () => k, b.id);
      wrap.append(node);
    });

    const active = state.target.key === k && !state.target.after;
    const end = button(
      active ? '＋ New blocks go here' : (k === 'root' ? '＋ Add to end of program' : '＋ Add inside'),
      'insert-slot' + (active ? ' active' : ''),
      () => {
        state.target = { key: k, after: null };
        renderEditor();
      }
    );
    end.dataset.slot = k;
    end.setAttribute('aria-pressed', String(active));
    wrap.append(end);
    allowDrop(wrap, () => k);
    return wrap;
  }

  function renderEditor() {
    const p = $('program');
    if (!findList(state.target.key)) state.target = { key: 'root', after: null };
    p.replaceChildren();
    const start = el('div', 'start-block', '⚑ when program starts');
    p.append(start);
    if (!program().length) p.append(el('p', 'empty-program', 'Your program is empty. Add a movement block to begin.'));
    p.append(renderList(program(), 'root'));
    $('insertion-status').textContent = 'Next block will be added ' + targetName() + '.';
    const l = current();
    const n = E.countBlocks(program());
    $('block-count').textContent = `${n} ${n === 1 ? 'block' : 'blocks'}` + (l.maxBlocks ? ` · limit ${l.maxBlocks}` : '');
    $('undo').disabled = !(state.history[key()] || []).length;
    highlight();
  }

  function highlight() {
    document.querySelectorAll('.block').forEach(b => {
      b.classList.toggle('executing', b.dataset.id === state.activeBlock);
      b.classList.toggle('selected', b.dataset.id === state.target.after);
    });
  }

  function syncText() {
    if (state.view !== 'text' || !state.textDirty) return true;
    try {
      const parsed = E.parseText($('code').value);
      remember();
      state.drafts[key()] = parsed;
      state.textDirty = false;
      state.target = { key: 'root', after: null };
      $('code-error').textContent = '';
      resetRun();
      save();
      renderEditor();
      return true;
    } catch (e) {
      $('code-error').textContent = e.message;
      setFeedback(e.message, 'error');
      return false;
    }
  }

  function setView(view) {
    if (view === state.view) return;
    if (state.view === 'text' && !syncText()) return;
    state.view = view;
    $('blocks-panel').hidden = view !== 'blocks';
    $('text-panel').hidden = view !== 'text';
    for (const v of ['blocks', 'text']) {
      $(v === 'blocks' ? 'blocks-tab' : 'text-tab').classList.toggle('active', v === view);
      $(v === 'blocks' ? 'blocks-tab' : 'text-tab').setAttribute('aria-pressed', String(v === view));
    }
    if (view === 'text') {
      $('code').value = E.toText(program());
      $('code-error').textContent = '';
    } else renderEditor();
  }

  function updateRunControls() {
    const running = state.run && state.run.playing;
    $('run').textContent = running ? 'Ⅱ Pause' : (state.run && !state.run.done ? '▶ Continue' : '▶ Run program');
    $('step').disabled = !!running;
    $('mobile-run').textContent = running ? 'Ⅱ Pause' : (state.run && !state.run.done ? '▶ Continue' : '▶ Run program');
  }

  function beginRun() {
    if (!syncText()) return false;
    const l = current();
    if (!program().length) {
      setFeedback('Add some blocks to your program first.', 'error');
      return false;
    }
    resetRun();
    const results = l.maps.map((_, i) => E.check(l, program(), i));
    state.mapIndex = 0;
    state.run = { results, map: 0, frame: 0, playing: false, done: false, between: false };
    renderMaps();
    renderStage(results[0].initial);
    return true;
  }

  function finishMap() {
    const r = state.run;
    const result = r.results[r.map];
    const l = current();
    if (!result.success) {
      r.done = true;
      r.playing = false;
      clearTimer();
      const prefix = l.maps.length > 1 ? `Map ${r.map + 1}: ` : '';
      setFeedback(prefix + result.message, 'error');
      if (result.error && result.error.blockId) {
        state.activeBlock = result.error.blockId;
        highlight();
      }
      updateRunControls();
      return;
    }
    if (r.map < r.results.length - 1) {
      r.between = true;
      setFeedback(`Map ${r.map + 1} passed. Checking the next map…`, 'success');
      return;
    }
    r.done = true;
    r.playing = false;
    clearTimer();
    if (!l.sandbox) {
      state.completed.add(l.id);
      save();
      renderProgress();
      const index = E.lessons.findIndex(x => x.id === l.id);
      const last = index === E.lessons.length - 1;
      $('next-lesson').hidden = false;
      $('next-lesson').textContent = last ? 'Open sandbox →' : 'Next lesson →';
      setFeedback(l.maps.length > 1 ? `Great work! Your program passed all ${l.maps.length} maps.` : result.message, 'success');
      sound('bubbles');
    } else {
      setFeedback(result.message, 'success');
    }
    updateRunControls();
  }

  function advance() {
    const r = state.run;
    if (!r || r.done) return;
    if (r.between) {
      r.between = false;
      r.map++;
      r.frame = 0;
      state.mapIndex = r.map;
      state.activeBlock = null;
      renderMaps();
      renderStage(r.results[r.map].initial);
      highlight();
      setFeedback(`Running map ${r.map + 1} of ${r.results.length}.`);
      if (!r.results[r.map].frames.length) finishMap();
      return;
    }
    const result = r.results[r.map];
    if (r.frame < result.frames.length) {
      const previous = displayed;
      const frame = result.frames[r.frame++];
      state.activeBlock = frame.blockId;
      renderStage(frame.state);
      highlight();
      if (frame.state.eaten > previous.eaten) sound('pop');
      if (result.error && r.frame === result.frames.length && frame.message.includes('diver')) sound('splash');
      setFeedback(frame.message);
      const active = [...document.querySelectorAll('.block')].find(b => b.dataset.id === frame.blockId);
      if (active && state.view === 'blocks') {
        // Keep the executing block visible within the editor without scrolling the whole page.
        const panel = $('program');
        const a = active.getBoundingClientRect(), p = panel.getBoundingClientRect();
        if (panel.scrollHeight > panel.clientHeight) {
          if (a.top < p.top) panel.scrollTop -= p.top - a.top;
          else if (a.top + 40 > p.bottom) panel.scrollTop += a.top + 40 - p.bottom;
        }
      }
    }
    if (r.frame >= result.frames.length) finishMap();
  }

  function schedule() {
    clearTimer();
    if (!state.run || !state.run.playing || state.run.done) return;
    const delay = Number($('speed').value) * (state.run.between ? 1.6 : 1);
    state.timer = setTimeout(() => {
      state.timer = null;
      advance();
      schedule();
    }, delay);
  }

  function runProgram() {
    if (state.run && state.run.playing) {
      state.run.playing = false;
      clearTimer();
      updateRunControls();
      return;
    }
    if (state.textDirty || !state.run || state.run.done) {
      if (!beginRun()) return;
    }
    state.run.playing = true;
    updateRunControls();
    if (!state.run.results[state.run.map].frames.length) {
      finishMap();
      if (state.run.done) return;
    }
    schedule();
  }

  function stepProgram() {
    if (state.textDirty || !state.run || state.run.done) {
      if (!beginRun()) return;
    }
    state.run.playing = false;
    advance();
    if (state.run && state.run.between) {
      // Prepare the next map so the following step executes its first instruction.
      advance();
    }
    updateRunControls();
  }

  function loadCurrent() {
    state.mapIndex = 0;
    state.target = { key: 'root', after: null };
    state.hint = 0;
    state.textDirty = false;
    $('code-error').textContent = '';
    const l = current();
    $('concept').textContent = l.concept;
    $('lesson-title').textContent = l.title;
    $('lesson-description').textContent = l.description;
    $('lesson-task').textContent = l.task;
    const sandbox = state.mode === 'sandbox';
    $('lesson-number').textContent = sandbox ? 'Sandbox' : `Lesson ${E.lessons.indexOf(l) + 1} of ${E.lessons.length}`;
    $('lesson-strip').hidden = sandbox;
    $('progress-card').hidden = sandbox;
    $('map-editor').hidden = !sandbox;
    $('intro-eyebrow').textContent = sandbox ? 'SANDBOX' : 'YOUR UNDERWATER CODING PRACTICE';
    $('intro-title').textContent = sandbox ? 'Make the reef your own.' : 'Teach the octopus to swim.';
    $('intro-text').textContent = sandbox
      ? 'Design a map, write a program, and see what your octopus does.'
      : 'Build a program, run it, and help the octopus collect fish while avoiding divers.';
    $('help-title').textContent = sandbox ? 'Ideas to try' : 'Need a hint from the crab?';
    $('help-text').textContent = sandbox ? l.hint : 'Take your time and experiment. You can change your program and run it again.';
    $('hint').hidden = sandbox;
    $('hint').textContent = 'Show hint';
    $('solution').hidden = true;
    $('restart-lesson').textContent = sandbox ? 'Restore example' : 'Restore starter';

    // Start inside the first empty container when a lesson provides one.
    const p = program();
    if (p.length === 1 && p[0].body && p[0].body.length === 0) {
      state.target = { key: p[0].id + ':body', after: null };
    }
    resetRun();
    renderEditor();
    renderProgress();
    $('code').value = E.toText(program());
    setFeedback(sandbox ? 'Choose a map tool or add blocks to start creating.' : 'Add blocks to your program, then select Run program.');
  }

  function canLeave() {
    if (syncText()) return true;
    $('code').focus();
    $('code').scrollIntoView({ block: 'center', behavior: 'smooth' });
    return false;
  }

  function selectLesson(id) {
    if (!canLeave()) return;
    state.lesson = id;
    save();
    loadCurrent();
  }

  function setMode(mode) {
    if (mode === state.mode) return;
    if (state.mode !== 'play' && !canLeave()) return;
    if (state.mode === 'play') window.Arcade.stop();
    else {
      clearTimer();
      if (state.run && state.run.playing) {
        state.run.playing = false;
        updateRunControls();
      }
    }
    state.mode = mode;
    save();
    document.querySelectorAll('[data-mode]').forEach(b => {
      const active = b.dataset.mode === mode;
      b.classList.toggle('active', active);
      if (active) b.setAttribute('aria-current', 'page');
      else b.removeAttribute('aria-current');
    });
    $('lab').hidden = mode === 'play';
    $('play').hidden = mode !== 'play';
    if (mode === 'play') window.Arcade.open();
    else loadCurrent();
  }

  function replaceProgram(p) {
    remember();
    state.drafts[key()] = p;
    state.target = { key: 'root', after: null };
    state.textDirty = false;
    $('code-error').textContent = '';
    $('code').value = E.toText(p);
    changed();
  }

  document.querySelectorAll('[data-mode]').forEach(b => b.addEventListener('click', () => setMode(b.dataset.mode)));
  $('run').addEventListener('click', runProgram);
  $('mobile-run').addEventListener('click', () => {
    const wasPlaying = state.run && state.run.playing;
    runProgram();
    if (!wasPlaying && state.run && state.run.playing) {
      $('stage').scrollIntoView({ block: 'center', behavior: 'smooth' });
    }
  });
  $('step').addEventListener('click', stepProgram);
  $('reset-stage').addEventListener('click', () => {
    resetRun();
    setFeedback('The map is back to its starting state. Your program is unchanged.');
  });
  $('blocks-tab').addEventListener('click', () => setView('blocks'));
  $('text-tab').addEventListener('click', () => setView('text'));
  $('code').addEventListener('input', () => {
    state.textDirty = true;
    $('code-error').textContent = '';
    $('block-count').textContent = 'Text changes not yet applied';
    $('undo').disabled = false;
    resetRun();
    setFeedback('Text changed. Run the program to apply and test your changes.');
  });
  $('undo').addEventListener('click', () => {
    if (state.view === 'text' && state.textDirty) {
      state.textDirty = false;
      $('code').value = E.toText(program());
      $('code-error').textContent = '';
      setFeedback('Discarded the unapplied text changes.');
      return;
    }
    const h = state.history[key()] || [];
    if (!h.length) return;
    state.drafts[key()] = h.pop();
    state.target = { key: 'root', after: null };
    $('code').value = E.toText(program());
    changed();
  });
  $('clear').addEventListener('click', () => replaceProgram([]));
  $('restart-lesson').addEventListener('click', () => {
    const l = current();
    replaceProgram(l.sandbox
      ? [E.make('say'), E.make('repeat', { count: 2, body: [E.make('move', { dir: 'up' })] })]
      : l.starter());
  });
  $('hint').addEventListener('click', () => {
    state.hint = state.hint ? 0 : 1;
    $('help-text').textContent = state.hint
      ? current().hint
      : 'Take your time and experiment. You can change your program and run it again.';
    $('hint').textContent = state.hint ? 'Hide hint' : 'Show hint';
    $('solution').hidden = false;
  });
  $('solution').addEventListener('click', () => {
    const l = current();
    replaceProgram(l.solution());
    setFeedback('The solution is now in your program editor. Use Step to follow each instruction, or run the whole program.');
  });
  $('next-lesson').addEventListener('click', () => {
    const i = E.lessons.findIndex(l => l.id === state.lesson);
    if (i < E.lessons.length - 1) selectLesson(E.lessons[i + 1].id);
    else setMode('sandbox');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });
  document.querySelectorAll('[data-brush]').forEach(b => b.addEventListener('click', () => {
    state.brush = b.dataset.brush;
    document.querySelectorAll('[data-brush]').forEach(x => {
      x.classList.toggle('active', x === b);
      x.setAttribute('aria-pressed', String(x === b));
    });
  }));
  $('reset-map').addEventListener('click', () => {
    state.sandbox = E.defaultSandbox().map;
    save();
    resetRun();
    setFeedback('Sandbox map restored.');
  });
  $('sound').addEventListener('click', () => {
    state.sound = !state.sound;
    renderSound();
    save();
    sound('pop');
  });

  let animation = 0;
  setInterval(() => {
    animation++;
    $('octopus').querySelector('img').src = `assets/octopus-${animation % 2 ? 'b' : 'a'}.svg`;
  }, 350);

  window.Lab = { sound, save, state };
  renderPalette();
  renderSound();
  loadCurrent();
  if (saved.mode === 'sandbox' || saved.mode === 'play') setMode(saved.mode);
})();

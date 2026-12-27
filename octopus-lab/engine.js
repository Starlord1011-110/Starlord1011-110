(function (root) {
  'use strict';

  const COLS = 8;
  const ROWS = 5;
  const DIRS = {
    up: [0, -1],
    down: [0, 1],
    left: [-1, 0],
    right: [1, 0]
  };
  let nextId = 1;
  const uid = () => 'b' + Date.now().toString(36) + '_' + (nextId++);
  const clone = value => JSON.parse(JSON.stringify(value));

  function make(type, props = {}) {
    const b = { id: uid(), type };
    if (type === 'move') b.dir = 'right';
    if (type === 'repeat') { b.count = 3; b.body = []; }
    if (type === 'until') b.body = [];
    if (type === 'if') {
      b.object = 'fish';
      b.dir = 'above';
      b.body = [];
      b.otherwise = [];
    }
    if (type === 'set') b.value = 0;
    if (type === 'change') b.value = 5;
    if (type === 'say') b.text = 'Hello, ocean!';
    return Object.assign(b, props);
  }

  const M = dir => make('move', { dir });
  const R = (count, ...body) => make('repeat', { count, body });
  const U = (...body) => make('until', { body });
  const I = (object, dir, body, otherwise = []) => make('if', { object, dir, body, otherwise });
  const S = value => make('set', { value });
  const C = value => make('change', { value });

  const lessons = [
    {
      id: 'sequence',
      title: 'First swim',
      concept: 'Sequences',
      description: 'Programs run one instruction at a time, from top to bottom. Add movement blocks to help the octopus eat the fish and reach the crab.',
      task: 'Eat the fish, then finish on the crab’s tile.',
      maps: [[
        '........',
        '........',
        'O.F.C...',
        '........',
        '........'
      ]],
      starter: () => [],
      solution: () => [M('right'), M('right'), M('right'), M('right')],
      hint: 'The crab is four tiles to the right of the octopus. Add four “move right” blocks. Swimming onto a fish eats it automatically.'
    },
    {
      id: 'turns',
      title: 'Around the corner',
      concept: 'Directions',
      description: 'Combine directions to follow a longer path. The octopus eats every fish it swims onto, and each fish is worth 5 points.',
      task: 'Eat all three fish and finish at the crab.',
      maps: [[
        '........',
        '..F.C...',
        '..F.....',
        'OF......',
        '........'
      ]],
      starter: () => [],
      solution: () => [M('right'), M('right'), M('up'), M('up'), M('right'), M('right')],
      hint: 'Move right twice, then up twice, then right twice. Use the arrows on a block to change its position.'
    },
    {
      id: 'loops',
      title: 'Loop the reef',
      concept: 'Loops',
      description: 'A repeat block runs the instructions inside it several times. Use a loop to write a shorter program.',
      task: 'Eat all five fish and reach the crab using a loop and no more than 3 blocks.',
      maps: [[
        '........',
        '........',
        'OFFFFFC.',
        '........',
        '........'
      ]],
      starter: () => [R(2)],
      solution: () => [R(6, M('right'))],
      requires: ['repeat'],
      maxBlocks: 3,
      hint: 'Select the inside of the repeat block, add “move right”, and change the number of repetitions to 6.'
    },
    {
      id: 'debug',
      title: 'Fix the route',
      concept: 'Debugging',
      description: 'The crab wrote a program, but it sends the octopus straight into a diver. Run it, find the mistake, and repair the program.',
      task: 'Avoid the divers, eat all three fish, and reach the crab.',
      maps: [[
        '........',
        '........',
        '.FFF....',
        'ODDDC...',
        '........'
      ]],
      starter: () => [R(4, M('right'))],
      solution: () => [M('up'), R(4, M('right')), M('down')],
      hint: 'Move up before swimming right. Swim right four times across the upper row, then move down to the crab.'
    },
    {
      id: 'variables',
      title: 'Keep score',
      concept: 'Variables',
      description: 'A variable stores a value that can change. The last round left 12 points in score. Start a new round at zero, collect the fish, and give the octopus a bonus.',
      task: 'Start by setting score to 0. Eat all three fish, add a bonus of 10, and finish at the crab with 25 points.',
      initialScore: 12,
      targetScore: 25,
      maps: [[
        '........',
        '...FFC..',
        '...F....',
        'O.......',
        '........'
      ]],
      starter: () => [],
      solution: () => [S(0), R(3, M('right')), R(2, M('up')), R(2, M('right')), C(10)],
      requires: ['set', 'change'],
      hint: 'Set score to 0 first. Move right 3 times, up 2 times, and right 2 times. At the end, change score by 10.'
    },
    {
      id: 'conditions',
      title: 'Make a decision',
      concept: 'Conditions',
      description: 'An if block runs its instructions only when a condition is true. The fish and divers are in different places in each test map, so your program needs to check its surroundings.',
      task: 'Use an if block to eat every fish and reach the crab on all three maps.',
      maps: [
        [
          '........',
          '.FDD.F..',
          'O.....C.',
          '........',
          '........'
        ],
        [
          '........',
          '.D.FDFD.',
          'O.....C.',
          '........',
          '........'
        ],
        [
          '........',
          '..F.D.D.',
          'O.....C.',
          '........',
          '........'
        ]
      ],
      starter: () => [R(6, M('right'))],
      solution: () => [R(6, M('right'), I('fish', 'above', [M('up'), M('down')]))],
      requires: ['if'],
      hint: 'Inside the loop, after moving right, add “if fish above”. Inside that if block, move up to eat the fish and move down to return.'
    },
    {
      id: 'nested',
      title: 'Loops inside loops',
      concept: 'Nested loops',
      description: 'You can put a loop inside another loop. Look for a small pattern in the staircase, then repeat that pattern.',
      task: 'Eat all the fish and reach the crab using nested loops and no more than 5 blocks.',
      maps: [[
        '........',
        '......C.',
        '.....FF.',
        '...FF...',
        'O.F.....',
      ]],
      starter: () => [R(3)],
      solution: () => [R(3, R(2, M('right')), M('up'))],
      requires: ['nested'],
      maxBlocks: 5,
      hint: 'Repeat this pattern 3 times: move right 2 times, then move up once.'
    },
    {
      id: 'final',
      title: 'The final dive',
      concept: 'Combining ideas',
      description: 'Divers block different parts of the reef on each map. Combine a loop with an if/else block so the octopus can choose a safe route.',
      task: 'Reach the crab and eat every fish on all three maps. Use an if block and finish with at least 20 points by adding a bonus.',
      maps: [
        [
          '........',
          '........',
          '.F......',
          'OFD.F.C.',
          '........'
        ],
        [
          '........',
          '........',
          '...F....',
          'O.FD.FC.',
          '........'
        ],
        [
          '........',
          '........',
          '.....F..',
          'OFF.FDC.',
          '........'
        ]
      ],
      minScore: 20,
      starter: () => [U()],
      solution: () => [U(
        I('diver', 'right',
          [M('up'), R(2, M('right')), M('down')],
          [M('right')])
      ), C(10)],
      requires: ['if', 'change'],
      hint: 'Repeat until reaching the crab. If a diver is to the right, move up, move right twice, and move down. Otherwise, move right. After the loop, change score by 10.'
    }
  ];

  const defaultSandbox = () => ({
    map: [
      '........',
      '.F..F...',
      'O..D..C.',
      '..F..F..',
      '........'
    ],
    initialScore: 0
  });

  function parseMap(map, initialScore = 0) {
    const state = {
      x: 0, y: 0, score: initialScore, fish: [], divers: [],
      crab: null, say: '', eaten: 0, total: 0
    };
    map.forEach((row, y) => {
      [...row].forEach((ch, x) => {
        if (ch === 'O') { state.x = x; state.y = y; }
        if (ch === 'F') state.fish.push({ x, y, kind: (x + y) % 4 });
        if (ch === 'D') state.divers.push({ x, y });
        if (ch === 'C') state.crab = { x, y };
      });
    });
    state.total = state.fish.length;
    return state;
  }

  function walk(program, fn, depth = 0) {
    for (const b of program) {
      fn(b, depth);
      if (b.body) walk(b.body, fn, depth + 1);
      if (b.otherwise) walk(b.otherwise, fn, depth + 1);
    }
  }

  function countBlocks(program) {
    let n = 0;
    walk(program, () => n++);
    return n;
  }

  function hasNested(program, insideLoop = false) {
    return program.some(b => {
      const loop = b.type === 'repeat' || b.type === 'until';
      if (loop && insideLoop) return true;
      return hasNested(b.body || [], insideLoop || loop) ||
        hasNested(b.otherwise || [], insideLoop || loop);
    });
  }

  const relative = { above: 'up', below: 'down', left: 'left', right: 'right' };

  function condition(b, s) {
    const [dx, dy] = DIRS[relative[b.dir]];
    const x = s.x + dx, y = s.y + dy;
    if (b.object === 'fish') return s.fish.some(f => f.x === x && f.y === y);
    if (b.object === 'diver') return s.divers.some(d => d.x === x && d.y === y);
    return false;
  }

  function simulate(program, map, initialScore = 0) {
    let s = parseMap(map, initialScore);
    const initial = clone(s);
    const frames = [];
    let error = null;
    let operations = 0;

    function fail(message, b) {
      const e = new Error(message);
      e.blockId = b && b.id;
      throw e;
    }
    function record(b, message) {
      frames.push({ state: clone(s), blockId: b.id, message });
    }
    function atCrab() {
      return !!s.crab && s.x === s.crab.x && s.y === s.crab.y;
    }

    function run(list) {
      for (const b of list) {
        if (++operations > 400) fail('This program ran for too long. Check whether a loop can reach the crab.', b);
        switch (b.type) {
          case 'move': {
            const d = DIRS[b.dir];
            if (!d) fail('Choose a direction for the movement block.', b);
            const x = s.x + d[0], y = s.y + d[1];
            if (x < 0 || x >= COLS || y < 0 || y >= ROWS) {
              fail('The octopus reached the edge of the reef. Change this movement block.', b);
            }
            s.x = x; s.y = y; s.say = '';
            if (s.divers.some(v => v.x === x && v.y === y)) {
              s.score -= 10;
              record(b, 'The octopus bumped into a diver.');
              fail('The octopus bumped into a diver (−10 points). Find another route.', b);
            }
            const fi = s.fish.findIndex(f => f.x === x && f.y === y);
            let message = 'Moved ' + b.dir + '.';
            if (fi !== -1) {
              s.fish.splice(fi, 1);
              s.score += 5;
              s.eaten++;
              message = 'Ate a fish: +5 points.';
            }
            record(b, message);
            break;
          }
          case 'repeat': {
            if (!Number.isInteger(b.count) || b.count < 1 || b.count > 20) {
              fail('Set the repeat count to a whole number from 1 to 20.', b);
            }
            if (!b.body.length) fail('Add at least one block inside the repeat loop.', b);
            for (let i = 0; i < b.count; i++) {
              if (++operations > 400) fail('This program ran for too long. Try fewer repetitions.', b);
              run(b.body);
            }
            break;
          }
          case 'until': {
            if (!s.crab) fail('Place a crab on the map before using “repeat until crab”.', b);
            if (!b.body.length) fail('Add at least one block inside the “repeat until crab” loop.', b);
            while (!atCrab()) {
              if (++operations > 400) fail('This loop never reached the crab. Check the blocks inside it.', b);
              run(b.body);
            }
            break;
          }
          case 'if': {
            const yes = condition(b, s);
            record(b, `Checked for a ${b.object} ${b.dir === 'left' || b.dir === 'right' ? 'to the ' : ''}${b.dir}: ${yes ? 'yes' : 'no'}.`);
            run(yes ? b.body : (b.otherwise || []));
            break;
          }
          case 'set':
          case 'change': {
            if (!Number.isInteger(b.value) || b.value < -100 || b.value > 100) {
              fail('Enter a whole number from −100 to 100 for the score.', b);
            }
            s.score = b.type === 'set' ? b.value : s.score + b.value;
            record(b, `Score is now ${s.score}.`);
            break;
          }
          case 'say':
            s.say = String(b.text).slice(0, 80);
            record(b, 'Octopus says: ' + s.say);
            break;
          default:
            fail('Unknown block.', b);
        }
      }
    }

    try {
      if (!program.length) fail('Add some blocks to your program first.');
      run(program);
    } catch (e) {
      error = { message: e.message, blockId: e.blockId || null };
    }
    return { initial, frames, final: s, error };
  }

  function check(lesson, program, mapIndex = 0) {
    const result = simulate(program, lesson.maps[mapIndex], lesson.initialScore || 0);
    if (result.error) return { ...result, success: false, message: result.error.message };
    const s = result.final;
    let message = '';
    if (lesson.sandbox) {
      return { ...result, success: true, message: `Program finished. Score: ${s.score}. Fish eaten: ${s.eaten} of ${s.total}.` };
    }
    if (s.fish.length) {
      message = `${s.fish.length} ${s.fish.length === 1 ? 'fish is' : 'fish are'} still swimming. Collect every fish.`;
    } else if (s.crab && (s.x !== s.crab.x || s.y !== s.crab.y)) {
      message = 'All fish eaten! Now finish your program on the crab’s tile.';
    } else if (lesson.targetScore !== undefined && s.score !== lesson.targetScore) {
      message = `Your score is ${s.score}. This lesson asks for a final score of ${lesson.targetScore}.`;
    } else if (lesson.minScore !== undefined && s.score < lesson.minScore) {
      message = `Your score is ${s.score}. Add a bonus to finish with at least ${lesson.minScore} points.`;
    }

    const types = new Set();
    walk(program, b => types.add(b.type));
    const names = { repeat: 'a repeat loop', set: 'a “set score” block', change: 'a “change score” block', if: 'an if block' };
    if (!message) {
      for (const req of lesson.requires || []) {
        if (req === 'nested') {
          if (!hasNested(program)) message = 'Put one loop inside another loop to complete this lesson.';
        } else if (!types.has(req)) {
          message = `Your route works. Now complete the lesson using ${names[req]}.`;
        }
        if (message) break;
      }
    }
    if (!message && lesson.maxBlocks && countBlocks(program) > lesson.maxBlocks) {
      message = `Your route works, but it uses ${countBlocks(program)} blocks. Try to use ${lesson.maxBlocks} or fewer by repeating instructions.`;
    }
    if (!message && lesson.id === 'variables') {
      const first = program[0];
      if (!first || first.type !== 'set' || first.value !== 0) {
        message = 'Start this program by setting score to 0.';
      } else {
        const last = result.frames[result.frames.length - 1];
        let bonus = false;
        walk(program, b => { if (b.type === 'change' && b.value === 10 && last && last.blockId === b.id) bonus = true; });
        if (!bonus) message = 'Finish by changing score by 10 to give the octopus its bonus.';
      }
    }
    return { ...result, success: !message, message: message || 'Great work! The octopus completed this challenge.' };
  }

  function toText(program, depth = 0) {
    const pad = '  '.repeat(depth);
    const lines = [];
    for (const b of program) {
      switch (b.type) {
        case 'move': lines.push(pad + 'move ' + b.dir); break;
        case 'repeat':
          lines.push(pad + 'repeat ' + b.count);
          if (b.body.length) lines.push(toText(b.body, depth + 1));
          lines.push(pad + 'end');
          break;
        case 'until':
          lines.push(pad + 'repeat until crab');
          if (b.body.length) lines.push(toText(b.body, depth + 1));
          lines.push(pad + 'end');
          break;
        case 'if':
          lines.push(pad + `if ${b.object} ${b.dir}`);
          if (b.body.length) lines.push(toText(b.body, depth + 1));
          if (b.otherwise && b.otherwise.length) {
            lines.push(pad + 'else');
            lines.push(toText(b.otherwise, depth + 1));
          }
          lines.push(pad + 'end');
          break;
        case 'set': lines.push(pad + 'set score to ' + b.value); break;
        case 'change': lines.push(pad + 'change score by ' + b.value); break;
        case 'say': lines.push(pad + 'say ' + JSON.stringify(b.text)); break;
      }
    }
    return lines.join('\n');
  }

  function parseText(text) {
    if (text.length > 10000) throw new Error('This program is too long. Keep it under 10,000 characters.');
    const rootProgram = [];
    const stack = [{ list: rootProgram, block: null, line: 0 }];
    let count = 0;
    const lines = text.split(/\r?\n/);
    lines.forEach((raw, index) => {
      const line = raw.trim();
      const n = index + 1;
      if (!line || line.startsWith('#')) return;
      const err = msg => { throw new Error(`Line ${n}: ${msg}`); };
      const current = stack[stack.length - 1];
      const lower = line.toLowerCase();
      if (lower === 'end') {
        if (stack.length === 1) err('There is an extra “end”.');
        stack.pop();
        return;
      }
      if (lower === 'else') {
        if (!current.block || current.block.type !== 'if' || current.isElse) err('“else” must be inside an if block.');
        current.list = current.block.otherwise;
        current.isElse = true;
        return;
      }
      let b = null, m;
      if ((m = lower.match(/^move\s+(up|down|left|right)$/))) b = M(m[1]);
      else if ((m = lower.match(/^repeat\s+(-?\d+)$/))) {
        const v = Number(m[1]);
        if (v < 1 || v > 20) err('Repeat count must be from 1 to 20.');
        b = R(v);
      } else if (/^repeat\s+until\s+crab$/.test(lower)) b = U();
      else if ((m = lower.match(/^if\s+(fish|diver)\s+(above|below|left|right)$/))) b = I(m[1], m[2], []);
      else if ((m = lower.match(/^(set score to|change score by)\s+(-?\d+)$/))) {
        const v = Number(m[2]);
        if (v < -100 || v > 100) err('Score value must be from −100 to 100.');
        b = m[1] === 'set score to' ? S(v) : C(v);
      } else if (/^say\s+/i.test(line)) {
        const content = line.replace(/^say\s+/i, '');
        let value = content;
        if (content.startsWith('"')) {
          try { value = JSON.parse(content); } catch (_) { err('Close the quotation marks around the message.'); }
        }
        if (typeof value !== 'string') err('The message must be text.');
        if (value.length > 80) err('Keep messages to 80 characters.');
        b = make('say', { text: value });
      }
      if (!b) err(`Could not read “${line}”. Check the command reference.`);
      if (++count > 80) err('Use no more than 80 blocks.');
      current.list.push(b);
      if (b.body) {
        if (stack.length > 5) err('Nest blocks no more than 5 levels deep.');
        stack.push({ list: b.body, block: b, line: n });
      }
    });
    if (stack.length > 1) {
      const open = stack[stack.length - 1];
      throw new Error(`Line ${open.line}: Add an “end” to close this block.`);
    }
    return rootProgram;
  }

  function validProgram(program, depth = 0, counter = { n: 0 }) {
    if (!Array.isArray(program) || depth > 5) return false;
    const ids = new Set();
    let ok = true;
    for (const b of program) {
      if (!b || typeof b !== 'object' || ++counter.n > 80) return false;
      if (typeof b.id !== 'string' || !/^[\w-]+$/.test(b.id)) return false;
      if (!['move', 'repeat', 'until', 'if', 'set', 'change', 'say'].includes(b.type)) return false;
      if (b.type === 'move' && !Object.hasOwn(DIRS, b.dir)) return false;
      if (b.type === 'repeat' && typeof b.count !== 'number') return false;
      if ((b.type === 'set' || b.type === 'change') && typeof b.value !== 'number') return false;
      if (b.type === 'say' && (typeof b.text !== 'string' || b.text.length > 80)) return false;
      if (b.type === 'if') {
        if (!['fish', 'diver'].includes(b.object) || !Object.hasOwn(relative, b.dir)) return false;
        if (!validProgram(b.otherwise, depth + 1, counter)) return false;
      }
      if (['repeat', 'until', 'if'].includes(b.type) && !validProgram(b.body, depth + 1, counter)) return false;
    }
    if (depth === 0) walk(program, b => { if (ids.has(b.id)) ok = false; ids.add(b.id); });
    return ok;
  }

  function validMap(map) {
    return Array.isArray(map) && map.length === ROWS &&
      map.every(r => typeof r === 'string' && r.length === COLS && /^[.OFDC]+$/.test(r)) &&
      map.join('').split('O').length === 2 &&
      map.join('').split('C').length <= 2;
  }

  const api = {
    COLS, ROWS, DIRS, lessons, make, clone, uid, parseMap, walk,
    countBlocks, simulate, check, toText, parseText, defaultSandbox,
    validProgram, validMap
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Octopus = api;
})(typeof window !== 'undefined' ? window : globalThis);

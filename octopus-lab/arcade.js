(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const canvas = $('arcade');
  const ctx = canvas.getContext('2d');
  const W = 480, H = 360;
  const images = {};
  for (const name of ['octopus-a', 'octopus-b', 'fish-a', 'fish-b', 'fish-c', 'fish-d', 'diver1', 'crab-a']) {
    const img = new Image();
    img.src = 'assets/' + name + '.svg';
    img.onload = () => { if (!raf) draw(); };
    images[name] = img;
  }
  const background = new Image();
  background.src = 'assets/underwater.png';
  background.onload = () => { if (!raf) draw(); };

  const settings = {
    relaxed: { speed: 0.55, fish: [0.8, 1.2], diver: [2.5, 3.5], lives: Infinity },
    normal: { speed: 0.85, fish: [0.65, 1.0], diver: [1.5, 2.4], lives: 3 },
    hard: { speed: 1.2, fish: [0.55, 0.9], diver: [0.8, 1.4], lives: 3 }
  };

  let difficulty = 'relaxed';
  let status = 'ready';
  let raf = 0, last = 0;
  let g;
  const keys = new Set();
  const random = (a, b) => a + Math.random() * (b - a);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  function reset() {
    g = {
      x: W / 2, y: H / 2, score: 0, lives: settings[difficulty].lives,
      time: 0, fish: [], divers: [], effects: [],
      fishTimer: 0.1, diverTimer: 1.2, invulnerable: 0, target: null
    };
    keys.clear();
    status = 'ready';
    updateHUD();
    overlay('Ready to dive?', 'Collect fish and stay away from the divers.', 'Start game');
    draw();
  }

  function overlay(title, message, action) {
    $('game-overlay').hidden = false;
    $('game-title').textContent = title;
    $('game-message').textContent = message;
    $('start-game').textContent = action;
  }

  function best() {
    const value = Number(window.Lab.state.best[difficulty]);
    return Number.isFinite(value) ? value : 0;
  }

  function recordBest() {
    if (g.score > best()) {
      window.Lab.state.best[difficulty] = g.score;
      window.Lab.save();
    }
    $('best-score').textContent = best();
  }

  function updateHUD() {
    $('play-score').textContent = g.score;
    $('play-lives').textContent = difficulty === 'relaxed'
      ? 'Unlimited lives'
      : `${g.lives} ${g.lives === 1 ? 'life' : 'lives'}`;
    $('pause').disabled = !(status === 'playing' || status === 'paused');
    $('pause').textContent = status === 'paused' ? 'Resume' : 'Pause';
    if (window.Lab) $('best-score').textContent = best();
  }

  function start() {
    if (status === 'paused') {
      status = 'playing';
    } else {
      reset();
      status = 'playing';
    }
    $('game-overlay').hidden = true;
    last = performance.now();
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(loop);
    canvas.focus({ preventScroll: true });
    updateHUD();
  }

  function pause() {
    if (status !== 'playing') return;
    status = 'paused';
    keys.clear();
    g.target = null;
    cancelAnimationFrame(raf);
    raf = 0;
    overlay('Game paused', 'Take a breath and continue when you’re ready.', 'Resume game');
    updateHUD();
  }

  function end(won) {
    status = won ? 'won' : 'lost';
    keys.clear();
    cancelAnimationFrame(raf);
    raf = 0;
    recordBest();
    overlay(
      won ? 'I think I’m full now!' : 'The divers caught you!',
      won ? `You collected enough fish and finished with ${g.score} points.` : `You finished with ${g.score} points. Try another dive or choose a slower pace.`,
      'Play again'
    );
    window.Lab.sound(won ? 'bubbles' : 'splash');
    updateHUD();
    draw();
  }

  function pressed(dir) {
    const map = {
      up: ['ArrowUp', 'KeyW', 'touch-up'],
      down: ['ArrowDown', 'KeyS', 'touch-down'],
      left: ['ArrowLeft', 'KeyA', 'touch-left'],
      right: ['ArrowRight', 'KeyD', 'touch-right']
    };
    return map[dir].some(k => keys.has(k));
  }

  function update(dt) {
    const cfg = settings[difficulty];
    g.time += dt;
    g.invulnerable = Math.max(0, g.invulnerable - dt);
    let dx = Number(pressed('right')) - Number(pressed('left'));
    let dy = Number(pressed('down')) - Number(pressed('up'));
    if (dx || dy) {
      const len = Math.hypot(dx, dy);
      g.x += dx / len * 220 * dt;
      g.y += dy / len * 220 * dt;
      g.target = null;
    } else if (g.target) {
      const tx = g.target.x - g.x, ty = g.target.y - g.y;
      const dist = Math.hypot(tx, ty);
      const step = 360 * dt;
      if (dist <= step) {
        g.x = g.target.x;
        g.y = g.target.y;
      } else {
        g.x += tx / dist * step;
        g.y += ty / dist * step;
      }
    }
    g.x = clamp(g.x, 22, W - 22);
    g.y = clamp(g.y, 28, H - 28);

    g.fishTimer -= dt;
    g.diverTimer -= dt;
    if (g.fishTimer <= 0) {
      g.fish.push({
        x: random(30, W - 30), y: -20,
        speed: random(65, 115) * cfg.speed,
        kind: Math.floor(Math.random() * 4),
        phase: random(0, Math.PI * 2)
      });
      g.fishTimer = random(...cfg.fish);
    }
    if (g.diverTimer <= 0) {
      if ($('divers-toggle').checked) {
        g.divers.push({
          x: -45, y: random(35, H - 40),
          speed: random(65, 110) * cfg.speed
        });
      }
      g.diverTimer = random(...cfg.diver);
    }

    for (const f of g.fish) {
      f.y += f.speed * dt;
      f.x += Math.sin(g.time * 2 + f.phase) * 12 * dt;
      if (!f.removed && Math.abs(f.x - g.x) < 29 && Math.abs(f.y - g.y) < 32) {
        f.removed = true;
        g.score += 5;
        g.effects.push({ x: f.x, y: f.y, text: '+5', life: 0.8, color: '#fff4b0' });
        window.Lab.sound('pop');
      }
    }
    for (const d of g.divers) {
      d.x += d.speed * dt;
      if (!d.removed && g.invulnerable <= 0 && Math.abs(d.x - g.x) < 34 && Math.abs(d.y - g.y) < 25) {
        d.removed = true;
        g.score -= 10;
        g.invulnerable = 1.2;
        if (difficulty !== 'relaxed') g.lives--;
        g.effects.push({ x: g.x, y: g.y - 20, text: '−10', life: 0.8, color: '#ffb4a8' });
        window.Lab.sound('splash');
      }
    }
    g.fish = g.fish.filter(f => !f.removed && f.y < H + 30);
    g.divers = g.divers.filter(d => !d.removed && d.x < W + 50);
    g.effects.forEach(e => { e.life -= dt; e.y -= 25 * dt; });
    g.effects = g.effects.filter(e => e.life > 0);
    recordBest();
    updateHUD();

    if (g.lives <= 0) end(false);
    else if (g.score >= 50) end(true);
  }

  function drawImage(name, x, y, width) {
    const img = images[name];
    if (!img || !img.complete || !img.naturalWidth) return;
    const height = width * img.naturalHeight / img.naturalWidth;
    ctx.drawImage(img, x - width / 2, y - height / 2, width, height);
  }

  function draw() {
    if (!g) return;
    ctx.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
    ctx.fillStyle = '#168eae';
    ctx.fillRect(0, 0, W, H);
    if (background.complete && background.naturalWidth) ctx.drawImage(background, 0, 0, W, H);
    drawImage('crab-a', 438, 337, 48);
    for (const f of g.fish) drawImage('fish-' + 'abcd'[f.kind], f.x, f.y, 39);
    for (const d of g.divers) drawImage('diver1', d.x, d.y, 65);
    ctx.save();
    if (g.invulnerable > 0 && Math.floor(g.invulnerable * 10) % 2 === 0) ctx.globalAlpha = 0.4;
    drawImage(Math.floor(g.time * 4) % 2 ? 'octopus-b' : 'octopus-a', g.x, g.y, 48);
    ctx.restore();
    ctx.textAlign = 'center';
    ctx.font = 'bold 18px system-ui, sans-serif';
    ctx.lineWidth = 3;
    for (const e of g.effects) {
      ctx.globalAlpha = Math.min(1, e.life * 2);
      ctx.strokeStyle = '#073c50';
      ctx.strokeText(e.text, e.x, e.y);
      ctx.fillStyle = e.color;
      ctx.fillText(e.text, e.x, e.y);
    }
    ctx.globalAlpha = 1;
  }

  function loop(now) {
    raf = 0;
    if (status !== 'playing') return;
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
    last = now;
    update(dt);
    draw();
    if (status === 'playing') raf = requestAnimationFrame(loop);
  }

  function pointer(e) {
    if (status !== 'playing') return;
    const r = canvas.getBoundingClientRect();
    g.target = {
      x: clamp((e.clientX - r.left) / r.width * W, 22, W - 22),
      y: clamp((e.clientY - r.top) / r.height * H, 28, H - 28)
    };
  }
  canvas.addEventListener('pointermove', pointer);
  canvas.addEventListener('pointerdown', e => {
    if (status !== 'playing') return;
    canvas.setPointerCapture(e.pointerId);
    pointer(e);
  });
  canvas.addEventListener('pointerup', e => {
    if (e.pointerType !== 'mouse' && g) g.target = null;
  });
  canvas.addEventListener('pointercancel', () => { if (g) g.target = null; });

  const movement = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyW', 'KeyA', 'KeyS', 'KeyD'];
  document.addEventListener('keydown', e => {
    if ($('play').hidden) return;
    if (movement.includes(e.code) && status === 'playing') {
      e.preventDefault();
      keys.add(e.code);
      g.target = null;
    }
    if ((e.code === 'KeyP' || e.code === 'Escape') && !e.repeat) {
      if (status === 'playing') pause();
      else if (status === 'paused') start();
    }
  });
  document.addEventListener('keyup', e => keys.delete(e.code));
  window.addEventListener('blur', () => { keys.clear(); pause(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });

  document.querySelectorAll('[data-dir]').forEach(b => {
    const k = 'touch-' + b.dataset.dir;
    b.addEventListener('pointerdown', e => {
      e.preventDefault();
      if (status !== 'playing') return;
      b.setPointerCapture(e.pointerId);
      keys.add(k);
      g.target = null;
    });
    for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      b.addEventListener(event, () => keys.delete(k));
    }
    b.addEventListener('keydown', e => {
      if ((e.key === 'Enter' || e.key === ' ') && status === 'playing') {
        e.preventDefault();
        keys.add(k);
      }
    });
    b.addEventListener('keyup', e => {
      if (e.key === 'Enter' || e.key === ' ') keys.delete(k);
    });
  });

  function restart() {
    cancelAnimationFrame(raf);
    raf = 0;
    reset();
  }

  $('start-game').addEventListener('click', start);
  $('pause').addEventListener('click', () => status === 'paused' ? start() : pause());
  $('restart-game').addEventListener('click', () => { restart(); start(); });
  document.querySelectorAll('input[name="difficulty"]').forEach(input => {
    input.addEventListener('change', () => {
      difficulty = input.value;
      restart();
    });
  });
  $('divers-toggle').addEventListener('change', restart);

  window.Arcade = {
    open() { restart(); },
    stop() { pause(); keys.clear(); }
  };
})();

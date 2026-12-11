/* Snake: the pixel screen, keypad and input. The rules live in js/core.js (window.Snake).
   Everything is drawn on a 96 x 60 grid of screen pixels, then scaled up without smoothing. */
(function () {
  var S = window.Snake;
  var embed = /[?&]embed=1/.test(location.search);
  if (embed) document.documentElement.classList.add('embed');
  // Inside the portfolio, Escape asks the page around the game to close it.
  if (embed) document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && window.parent !== window) window.parent.postMessage({ type: 'arcade:close' }, '*');
  });
  var calm = window.matchMedia('(prefers-reduced-motion: reduce)');

  var W = 96, H = 60, COLS = 23, ROWS = 12, CELL = 4, FX = 2, FY = 9; // field starts at pixel (2, 9)
  var LCD = '#c7f0d8', INK = '#43523d', GHOST = 'rgba(67, 82, 61, 0.07)';

  var canvas = document.querySelector('.lcd'), ctx = canvas.getContext('2d');
  var screen = document.createElement('canvas'); screen.width = W; screen.height = H;
  var px = screen.getContext('2d');
  var statusEl = document.getElementById('status');
  var lvOut = document.querySelector('.lv'), wallsBtn = document.querySelector('.walls');

  function read(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function write(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* storage unavailable */ } }
  function say(msg) { statusEl.textContent = statusEl.textContent === msg ? msg + ' ' : msg; }

  var level = parseInt(read('snake-level'), 10) || 5;
  var walls = read('snake-walls') !== 'off';
  var best = parseInt(read('snake-best'), 10) || 0;
  var mode = 'title';          // title, play, paused, over
  var g = null, lastStep = 0, overAt = 0, raf = 0;

  // ---- 3 x 5 pixel font ----
  var FONT = {
    A: '010101111101101', B: '110101110101110', C: '011100100100011', D: '110101101101110', E: '111100110100111',
    F: '111100110100100', G: '011100101101011', H: '101101111101101', I: '111010010010111', K: '101101110101101',
    L: '100100100100111', M: '101111111101101', N: '110101101101101', O: '010101101101010', P: '110101110100100',
    R: '110101110101101', S: '011100010001110', T: '111010010010010', U: '101101101101111', V: '101101101101010',
    W: '101101111111101', Y: '101101010010010', 0: '111101101101111', 1: '010110010010111', 2: '110001010100111',
    3: '110001010001110', 4: '101101111001001', 5: '111100110001110', 6: '011100110101010', 7: '111001010010010',
    8: '010101010101010', 9: '010101011001110', ' ': '000000000000000'
  };
  function textWidth(t, k) { return (t.length * 4 - 1) * k; }
  function text(t, x, y, k) {
    k = k || 1;
    for (var i = 0; i < t.length; i++) {
      var f = FONT[t[i]] || FONT[' '];
      for (var j = 0; j < 15; j++) if (f[j] === '1') px.fillRect(x + (i * 4 + j % 3) * k, y + Math.floor(j / 3) * k, k, k);
    }
  }
  function centred(t, y, k) { text(t, Math.round((W - textWidth(t, k || 1)) / 2), y, k); }

  // ---- sprites (4 x 4 per cell) ----
  var FOOD = ['0100', '1010', '0100', '0000'];
  var CRITTER = ['1001', '0110', '1111', '1001'];
  function sprite(rows, cx, cy) {
    for (var r = 0; r < 4; r++) for (var c = 0; c < 4; c++) if (rows[r][c] === '1') px.fillRect(FX + cx * CELL + c, FY + cy * CELL + r, 1, 1);
  }

  function drawField(blinkOff) {
    // border: solid with walls, dotted when the snake wraps round
    if (g.walls) px.strokeRect(1.5, 8.5, COLS * CELL + 1, ROWS * CELL + 1);
    else for (var x = 1; x <= COLS * CELL + 2; x += 2) { px.fillRect(x, 8, 1, 1); px.fillRect(x, FY + ROWS * CELL, 1, 1); }
    if (!g.walls) for (var y = 8; y <= FY + ROWS * CELL; y += 2) { px.fillRect(1, y, 1, 1); px.fillRect(FX + COLS * CELL, y, 1, 1); }
    if (g.food) sprite(FOOD, g.food.x, g.food.y);
    if (g.critter) sprite(CRITTER, g.critter.x, g.critter.y);
    if (blinkOff) return;
    g.snake.forEach(function (p, i) {
      var x = FX + p.x * CELL, y = FY + p.y * CELL;
      px.fillRect(x, y, 3, 3);
      if (i === 0) { // the head gets an eye facing where it is going
        px.fillStyle = LCD;
        var e = { right: [2, 0], left: [0, 0], up: [0, 0], down: [0, 2] }[g.dir];
        px.fillRect(x + e[0], y + e[1], 1, 1);
        px.fillStyle = INK;
      }
    });
  }

  function render(now) {
    px.fillStyle = LCD; px.fillRect(0, 0, W, H);
    px.fillStyle = INK; px.strokeStyle = INK; px.lineWidth = 1;
    if (mode === 'title') {
      centred('SNAKE', 14, 3);
      centred('PRESS 5 TO PLAY', 36);
      centred('LEVEL ' + level + (walls ? '  WALLS' : '  NO WALLS'), 44);
      if (best) centred('BEST ' + best, 52);
    } else {
      var blinkOff = mode === 'over' && !calm.matches && now - overAt < 1200 && Math.floor((now - overAt) / 200) % 2 === 0;
      drawField(blinkOff);
      var s = String(g.score); while (s.length < 4) s = '0' + s;
      text(s, 2, 1);
      if (g.critter) {
        var w = Math.max(1, Math.round(26 * g.critter.left / g.critter.total));
        for (var r = 0; r < 4; r++) for (var c = 0; c < 4; c++) if (CRITTER[r][c] === '1') px.fillRect(W - 34 + c, 2 + r, 1, 1);
        px.fillRect(W - 28, 3, w, 2);
      }
      if (mode === 'paused') box(['PAUSED', 'PRESS 5']);
      if (mode === 'over' && (calm.matches || now - overAt >= 1200)) box(['GAME OVER', 'SCORE ' + g.score, best ? 'BEST ' + best : '', 'PRESS 5']);
    }
    // scale up: nearest-neighbour, then a faint pixel grid like an old screen
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(screen, 0, 0, canvas.width, canvas.height);
    var k = canvas.width / W;
    if (k >= 4) {
      ctx.fillStyle = GHOST;
      for (var gx = 1; gx < W; gx++) ctx.fillRect(Math.round(gx * k) - 1, 0, 1, canvas.height);
      for (var gy = 1; gy < H; gy++) ctx.fillRect(0, Math.round(gy * k) - 1, canvas.width, 1);
    }
  }
  function box(lines) {
    lines = lines.filter(Boolean);
    var h = lines.length * 7 + 5, y0 = Math.round((H - h) / 2) + 3;
    px.fillStyle = LCD; px.fillRect(14, y0 - 3, W - 28, h + 2);
    px.fillStyle = INK; px.strokeRect(14.5, y0 - 2.5, W - 29, h + 1);
    lines.forEach(function (t, i) { centred(t, y0 + 1 + i * 7); });
  }

  function size() {
    var w = canvas.getBoundingClientRect().width || 300, dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(w * dpr * H / W);
    render(performance.now());
  }

  // ---- game flow ----
  function start() {
    g = S.create({ cols: COLS, rows: ROWS, level: level, walls: walls });
    mode = 'play'; lastStep = performance.now();
    say('Level ' + level + (walls ? ', walls on.' : ', walls off.') + ' Go!');
    loop();
  }
  function pause() { if (mode === 'play') { mode = 'paused'; say('Paused. Press 5 to carry on.'); render(performance.now()); } }
  function resume() { mode = 'play'; lastStep = performance.now(); say('Carry on.'); loop(); }
  function ok() {
    if (mode === 'title' || mode === 'over') start();
    else if (mode === 'play') pause();
    else if (mode === 'paused') resume();
  }
  function finish() {
    mode = 'over'; overAt = performance.now();
    var record = g.score > best;
    if (record) { best = g.score; write('snake-best', String(best)); }
    say((g.status === 'won' ? 'You filled the screen! ' : 'Game over. ') + 'Score ' + g.score + (record ? ', a new best.' : '. Best ' + best + '.') + ' Press 5 to play again.');
    loop();
  }
  function loop() {
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(function tick(now) {
      if (mode === 'play') {
        var every = S.interval(g.level);
        while (now - lastStep >= every && mode === 'play') {
          lastStep += every;
          S.step(g);
          if (g.status !== 'playing') { finish(); break; }
        }
      }
      render(now);
      if (mode === 'play' || (mode === 'over' && now - overAt < 1300)) raf = requestAnimationFrame(tick);
    });
  }

  function steer(d) {
    if (mode === 'paused') resume();
    if (mode !== 'play') return;
    S.turn(g, d);
  }

  // ---- input ----
  var KEYS = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', w: 'up', s: 'down', a: 'left', d: 'right',
    W: 'up', S: 'down', A: 'left', D: 'right', 2: 'up', 8: 'down', 4: 'left', 6: 'right' };
  document.addEventListener('keydown', function (e) {
    if (e.target.closest && e.target.closest('button') && (e.key === 'Enter' || e.key === ' ')) return; // let buttons work
    if (KEYS[e.key]) { e.preventDefault(); steer(KEYS[e.key]); }
    else if (e.key === 'Enter' || e.key === ' ' || e.key === '5') { e.preventDefault(); ok(); }
    else if (e.key === 'Escape' || e.key === 'p' || e.key === 'P') pause();
  });

  // Keypad: act on press, not release, so it feels as quick as a real key
  Array.prototype.forEach.call(document.querySelectorAll('.key'), function (k) {
    k.addEventListener('pointerdown', function (e) {
      e.preventDefault();
      k.classList.add('is-down');
      if (k.dataset.key === 'ok') ok(); else steer(k.dataset.key);
    });
    ['pointerup', 'pointerleave', 'pointercancel'].forEach(function (t) { k.addEventListener(t, function () { k.classList.remove('is-down'); }); });
    k.addEventListener('click', function (e) { if (e.detail === 0) { if (k.dataset.key === 'ok') ok(); else steer(k.dataset.key); } }); // keyboard activation
  });

  // Swipe on the screen to steer; tap it to start or pause
  var touch = null;
  canvas.addEventListener('pointerdown', function (e) { touch = { x: e.clientX, y: e.clientY, turned: false }; canvas.setPointerCapture && canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', function (e) {
    if (!touch || touch.turned) return;
    var dx = e.clientX - touch.x, dy = e.clientY - touch.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 18) return;
    steer(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'));
    touch = { x: e.clientX, y: e.clientY, turned: false };
  });
  canvas.addEventListener('pointerup', function (e) {
    if (touch && Math.hypot(e.clientX - touch.x, e.clientY - touch.y) < 10 && mode !== 'play') ok();
    else if (touch && mode === 'play' && Math.hypot(e.clientX - touch.x, e.clientY - touch.y) < 10 && e.pointerType === 'mouse') pause();
    touch = null;
  });

  // ---- settings ----
  function showSettings() {
    lvOut.textContent = String(level);
    document.querySelector('.lv-down').disabled = level <= 1;
    document.querySelector('.lv-up').disabled = level >= 9;
    wallsBtn.setAttribute('aria-pressed', walls ? 'true' : 'false');
    wallsBtn.querySelector('.walls-state').textContent = walls ? 'On' : 'Off';
    if (mode === 'title') render(performance.now());
  }
  function changed(what) { if (mode === 'play' || mode === 'paused') say(what + ' changes from the next game.'); }
  document.querySelector('.lv-down').addEventListener('click', function () { level = Math.max(1, level - 1); write('snake-level', level); showSettings(); changed('Level'); });
  document.querySelector('.lv-up').addEventListener('click', function () { level = Math.min(9, level + 1); write('snake-level', level); showSettings(); changed('Level'); });
  wallsBtn.addEventListener('click', function () { walls = !walls; write('snake-walls', walls ? 'on' : 'off'); showSettings(); changed('Walls'); });

  document.addEventListener('visibilitychange', function () { if (document.hidden) pause(); });
  window.addEventListener('blur', function () { if (embed) pause(); });
  window.addEventListener('resize', size);

  canvas.setAttribute('aria-label', 'Snake screen');
  window.SnakeGame = { state: function () { return { mode: mode, g: g }; }, start: start };
  showSettings();
  size();
})();

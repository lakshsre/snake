/* Snake rules, with no drawing or input code, so they can be tested on their own.
   Cells are {x, y}; the snake is a list of cells, head first. */
(function (root) {
  var DIRS = { up: { x: 0, y: -1 }, down: { x: 0, y: 1 }, left: { x: -1, y: 0 }, right: { x: 1, y: 0 } };
  var OPPOSITE = { up: 'down', down: 'up', left: 'right', right: 'left' };
  var SPEED = [300, 250, 210, 175, 145, 120, 100, 85, 70]; // milliseconds per step, levels 1 to 9
  var CRITTER_EVERY = 5;  // meals between critters
  var CRITTER_STEPS = 24; // how long a critter stays

  function interval(level) { return SPEED[Math.max(1, Math.min(9, level)) - 1]; }

  function create(opts) {
    var cx = Math.floor(opts.cols / 2), cy = Math.floor(opts.rows / 2);
    var g = {
      cols: opts.cols, rows: opts.rows, level: opts.level || 1, walls: opts.walls !== false, rng: opts.rng || Math.random,
      snake: [{ x: cx, y: cy }, { x: cx - 1, y: cy }, { x: cx - 2, y: cy }, { x: cx - 3, y: cy }],
      dir: 'right', queue: [], score: 0, meals: 0, food: null, critter: null, status: 'playing', ate: false
    };
    g.food = freeCell(g);
    return g;
  }

  function same(a, b) { return !!a && !!b && a.x === b.x && a.y === b.y; }

  function freeCell(g) {
    var free = [];
    for (var y = 0; y < g.rows; y++) for (var x = 0; x < g.cols; x++) {
      var c = { x: x, y: y };
      if (g.snake.some(function (p) { return same(p, c); }) || same(g.food, c) || same(g.critter, c)) continue;
      free.push(c);
    }
    return free.length ? free[Math.floor(g.rng() * free.length)] : null;
  }

  // Turns are queued (at most two) so quick presses between steps are all kept.
  // A turn that would reverse the snake into itself is dropped.
  function turn(g, d) {
    if (!DIRS[d] || g.status !== 'playing') return false;
    var last = g.queue.length ? g.queue[g.queue.length - 1] : g.dir;
    if (d === last || d === OPPOSITE[last] || g.queue.length >= 2) return false;
    g.queue.push(d);
    return true;
  }

  function step(g) {
    if (g.status !== 'playing') return g;
    g.ate = false;
    if (g.queue.length) g.dir = g.queue.shift();
    var h = g.snake[0], v = DIRS[g.dir], next = { x: h.x + v.x, y: h.y + v.y };
    if (next.x < 0 || next.y < 0 || next.x >= g.cols || next.y >= g.rows) {
      if (g.walls) { g.status = 'over'; return g; }
      next.x = (next.x + g.cols) % g.cols; next.y = (next.y + g.rows) % g.rows;
    }
    var eats = same(next, g.food);
    // The tail moves out of the way this step unless the snake is growing.
    var body = eats ? g.snake : g.snake.slice(0, -1);
    if (body.some(function (p) { return same(p, next); })) { g.status = 'over'; return g; }
    g.snake.unshift(next);
    if (!eats) g.snake.pop();

    if (eats) {
      g.ate = true;
      g.score += g.level;
      g.meals++;
      g.food = freeCell(g);
      if (g.meals % CRITTER_EVERY === 0 && !g.critter) {
        var spot = freeCell(g);
        if (spot) g.critter = { x: spot.x, y: spot.y, left: CRITTER_STEPS, total: CRITTER_STEPS };
      }
      if (!g.food) g.status = 'won'; // the snake fills the screen
    } else if (g.critter && same(next, g.critter)) {
      // The quicker the catch, the bigger the bonus: 10 to 50 times the level.
      g.score += g.level * (10 + Math.round(40 * g.critter.left / g.critter.total));
      g.critter = null;
      g.ate = true;
    } else if (g.critter && --g.critter.left <= 0) {
      g.critter = null;
    }
    return g;
  }

  var api = { create: create, turn: turn, step: step, interval: interval, DIRS: DIRS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Snake = api;
})(this);

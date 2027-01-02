/* Homepage background: a circuit board with signals running along the traces.
   The board is drawn once; only the signals move. Visitors who ask for reduced
   motion get the still board, and everyone else has a pause button. */
(function () {
  var host = document.getElementById('board'), btn = document.getElementById('board-toggle');
  if (!host) return;
  var base = document.createElement('canvas'), live = document.createElement('canvas');
  var bg = base.getContext && base.getContext('2d'), fx = live.getContext && live.getContext('2d');
  if (!bg || !fx) return;
  [live, base].forEach(function (c) { c.setAttribute('aria-hidden', 'true'); host.insertBefore(c, host.firstChild); });

  var G = 14, TAIL = 110, DIRS = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];
  var still = window.matchMedia('(prefers-reduced-motion: reduce)');
  var W = 0, H = 0, traces = [], pulses = [], paused = false, raf = 0, last = 0, seed = 1;
  function rnd() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }

  function build() {
    W = host.clientWidth; H = host.clientHeight; seed = 20270; traces = []; pulses = [];
    var dpr = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(9e6 / (W * H)));
    [base, live].forEach(function (c) {
      c.width = Math.round(W * dpr); c.height = Math.round(H * dpr);
      c.style.width = W + 'px'; c.style.height = H + 'px';
      c.getContext('2d').setTransform(dpr, 0, 0, dpr, 0, 0);
    });
    var cols = Math.ceil(W / G), rows = Math.ceil(H / G), used = new Uint8Array(cols * rows), chips = [];
    function free(x, y) { return x >= 0 && y >= 0 && x < cols && y < rows && !used[y * cols + x]; }

    /* Walk from a cell, turning 45 degrees where the shared plan says so. */
    function walk(x, y, plan, len) {
      var pts = [[x, y]], d = plan.d, k = 0;
      if (!free(x, y)) return;
      used[y * cols + x] = 1;
      for (var n = 1; n < len; n++) {
        if (k < plan.turns.length && n >= plan.turns[k][0]) { d = (d + plan.turns[k][1] + 8) % 8; k++; }
        var nx = x + DIRS[d][0], ny = y + DIRS[d][1];
        if (!free(nx, ny)) break;
        if (d % 2 && !free(nx, y) && !free(x, ny)) break;
        x = nx; y = ny; used[y * cols + x] = 1; pts.push([x, y]);
      }
      if (pts.length < 4) return;
      traces.push({ pts: pts.map(function (p) { return [p[0] * G + G / 2, p[1] * G + G / 2]; }) });
    }
    function plan(d) {
      var turns = [], at = 2, off = 0;
      for (var i = 0; i < 5; i++) {
        at += 3 + Math.floor(rnd() * 9);
        var t = off ? -off : (rnd() < .5 ? 1 : -1); off += t; turns.push([at, t]);
      }
      return { d: d, turns: turns };
    }

    /* Chips, with a bundle of traces leaving every side */
    var wanted = Math.max(3, Math.round(W * H / 150000));
    for (var tries = 0; chips.length < wanted && tries < 200; tries++) {
      var cw = 5 + Math.floor(rnd() * 4), ch = 5 + Math.floor(rnd() * 4);
      var edge = chips.length % 3, cx = edge === 0 ? Math.floor(rnd() * 3) : edge === 1 ? cols - cw - 1 - Math.floor(rnd() * 3) : Math.floor(rnd() * (cols - cw)), cy = Math.floor(rnd() * (rows - ch));
      if (chips.some(function (c) { return cx < c.x + c.w + 7 && c.x < cx + cw + 7 && cy < c.y + c.h + 7 && c.y < cy + ch + 7; })) continue;
      chips.push({ x: cx, y: cy, w: cw, h: ch });
      for (var j = cy; j < cy + ch; j++) for (var i = cx; i < cx + cw; i++) if (i >= 0 && i < cols) used[j * cols + i] = 1;
    }
    chips.forEach(function (c) {
      var k, p = [plan(0), plan(4), plan(2), plan(6)], L = function () { return 12 + Math.floor(rnd() * 34); };
      for (k = 0; k < c.h; k++) { walk(c.x + c.w, c.y + k, p[0], L()); walk(c.x - 1, c.y + k, p[1], L()); }
      for (k = 0; k < c.w; k++) { walk(c.x + k, c.y + c.h, p[2], L()); walk(c.x + k, c.y - 1, p[3], L()); }
    });
    /* Loose bundles fill the rest */
    for (var b = Math.round(cols * rows / 110); b > 0; b--) {
      var d = [0, 2, 4, 6][Math.floor(rnd() * 4)], pl = plan(d), n = 1 + Math.floor(rnd() * 4), sx = Math.floor(rnd() * cols), sy = Math.floor(rnd() * rows);
      for (var q = 0; q < n; q++) walk(sx + (d % 4 ? q : 0), sy + (d % 4 ? 0 : q), pl, 8 + Math.floor(rnd() * 30));
    }

    bg.lineJoin = 'round'; bg.lineWidth = 1.5;
    traces.forEach(function (t) {
      t.len = 0; t.at = [0];
      for (var i = 1; i < t.pts.length; i++) { t.len += Math.hypot(t.pts[i][0] - t.pts[i - 1][0], t.pts[i][1] - t.pts[i - 1][1]); t.at.push(t.len); }
      bg.strokeStyle = 'rgba(214,156,70,.3)';
      bg.beginPath(); t.pts.forEach(function (p, i) { if (i) bg.lineTo(p[0], p[1]); else bg.moveTo(p[0], p[1]); }); bg.stroke();
      var e = t.pts[t.pts.length - 1];
      bg.beginPath(); bg.arc(e[0], e[1], 3.4, 0, 6.2832); bg.fillStyle = '#100c07'; bg.fill(); bg.strokeStyle = 'rgba(230,178,90,.55)'; bg.stroke();
    });
    chips.forEach(function (c) {
      var x = c.x * G, y = c.y * G, w = c.w * G, h = c.h * G, k;
      bg.fillStyle = 'rgba(214,156,70,.5)';
      for (k = 0; k < c.h; k++) { bg.fillRect(x - 3, y + k * G + 5, 7, 4); bg.fillRect(x + w - 4, y + k * G + 5, 7, 4); }
      for (k = 0; k < c.w; k++) { bg.fillRect(x + k * G + 5, y - 3, 4, 7); bg.fillRect(x + k * G + 5, y + h - 4, 4, 7); }
      bg.fillStyle = '#1b140b'; bg.fillRect(x + 3, y + 3, w - 6, h - 6);
      bg.strokeStyle = 'rgba(214,156,70,.5)'; bg.strokeRect(x + 3, y + 3, w - 6, h - 6);
      bg.strokeStyle = 'rgba(214,156,70,.22)'; bg.strokeRect(x + 14, y + 14, w - 28, h - 28);
      bg.beginPath(); bg.arc(x + 10, y + 10, 2, 0, 6.2832); bg.fillStyle = 'rgba(230,178,90,.6)'; bg.fill();
    });
  }

  function point(t, s) {
    var i = 1; while (i < t.at.length - 1 && t.at[i] < s) i++;
    var a = t.pts[i - 1], b = t.pts[i], k = (s - t.at[i - 1]) / (t.at[i] - t.at[i - 1]);
    return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
  }
  function drawPulse(p) {
    var t = p.t, head = Math.min(p.s, t.len), tail = Math.max(0, p.s - TAIL), step = 10, a, b;
    fx.lineWidth = 2; fx.lineCap = 'round';
    for (var s = tail; s < head; s += step) {
      a = point(t, s); b = point(t, Math.min(head, s + step));
      fx.strokeStyle = 'rgba(255,190,84,' + (.85 * Math.pow(Math.max(0, 1 - (p.s - s) / TAIL), 1.5)).toFixed(3) + ')';
      fx.beginPath(); fx.moveTo(a[0], a[1]); fx.lineTo(b[0], b[1]); fx.stroke();
    }
    var over = p.s - t.len, e = point(t, head), glow = over > 0 ? Math.max(0, 1 - over / TAIL) : 1;
    fx.fillStyle = 'rgba(255,176,60,' + (.22 * glow).toFixed(3) + ')'; fx.beginPath(); fx.arc(e[0], e[1], over > 0 ? 11 : 7, 0, 6.2832); fx.fill();
    fx.fillStyle = 'rgba(255,226,160,' + glow.toFixed(3) + ')'; fx.beginPath(); fx.arc(e[0], e[1], 2.4, 0, 6.2832); fx.fill();
  }
  function frame(now) {
    raf = requestAnimationFrame(frame);
    var dt = now - last; if (dt < 30) return; /* about 30 frames a second is plenty */
    last = now; dt = Math.min(dt, 80) / 1000;
    var top = -host.getBoundingClientRect().top, bottom = top + window.innerHeight;
    fx.clearRect(0, top - 250, W, window.innerHeight + 500);
    if (top > H) return;
    pulses = pulses.filter(function (p) { var y = p.t.pts[0][1]; return p.s < p.t.len + TAIL && y > top - 300 && y < bottom + 300; });
    var max = W < 768 ? 9 : 26;
    for (var i = 0; i < 3 && pulses.length < max; i++) {
      var t = traces[Math.floor(Math.random() * traces.length)], y = t ? t.pts[0][1] : -1;
      if (t && t.len > 90 && y > top && y < bottom && !pulses.some(function (p) { return p.t === t; })) pulses.push({ t: t, s: 0, v: 90 + Math.random() * 110 });
    }
    pulses.forEach(function (p) { p.s += p.v * dt; drawPulse(p); });
  }
  function run() {
    var go = !paused && !still.matches;
    if (go && !raf) { last = performance.now(); raf = requestAnimationFrame(frame); }
    if (!go && raf) { cancelAnimationFrame(raf); raf = 0; }
    if (still.matches) fx.clearRect(0, 0, W, H);
    if (btn) btn.hidden = still.matches;
  }
  if (btn) btn.addEventListener('click', function () {
    paused = !paused;
    btn.setAttribute('aria-pressed', String(paused));
    btn.textContent = paused ? 'Play background' : 'Pause background';
    run();
  });
  build(); run();
  if (still.addEventListener) still.addEventListener('change', run);
  var timer = 0;
  function resized() { clearTimeout(timer); timer = setTimeout(function () { if (host.clientWidth !== W || host.clientHeight !== H) build(); }, 200); }
  if (window.ResizeObserver) new ResizeObserver(resized).observe(host); else window.addEventListener('resize', resized);
})();

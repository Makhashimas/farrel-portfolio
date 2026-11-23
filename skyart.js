/* ============================================================================
   skyart.js - animated ASCII sky pieces for the FARREL.OS hero.

   The five piece generators below are ported from ascii.rest (MIT licensed,
   https://github.com/bas3line/ascii) so the page keeps zero third-party
   runtime: no remote script, no network call, works offline on Pages, and the
   pieces can be tinted with the site palette. The renderer is local.

   Pieces are authored on a 64-column grid where one row is about two columns
   tall, so they are drawn in a monospace <pre> with a square-ish cell.
   ========================================================================== */
(function () {
  'use strict';

  /* ---------- shared helpers ---------- */
  function mulberry32(a) {
    return function () {
      a = (a + 0x6d2b79f5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function hash(x, y) {
    var h = Math.imul(x, 0x27d4eb2d) ^ Math.imul(y, 0x165667b1);
    h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
    h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }
  function ease(t) { return t * t * (3 - 2 * t); }
  function clamp01(x) { return Math.min(1, Math.max(0, x)); }
  function noise(x, y) {
    var i = Math.floor(x), j = Math.floor(y), u = ease(x - i), v = ease(y - j);
    var a = hash(i, j), b = hash(i + 1, j), c = hash(i, j + 1), d = hash(i + 1, j + 1);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }

  /* ============================================================
     galaxy: a two-armed spiral seen at a tilt. The arm pattern
     turns slowly as a whole while its stars orbit faster near
     the core, as in a real disc.
     ============================================================ */
  function galaxy() {
    var cols = 64, rows = 26;
    var RAMP = ' .:-=+*#%@';
    var TAU = Math.PI * 2;
    var cx = cols / 2, cy = rows / 2;
    var R = 28;
    var INC = 0.78;
    var PA = -0.14;
    var cpa = Math.cos(PA), spa = Math.sin(PA);
    var WIND = 1 / Math.tan(0.5);
    var PATTERN = 0.1;
    var rand = mulberry32(11);
    var stars = [];
    for (var i = 0; i < 110; i++) {
      stars.push({ r: 0.3 + 0.62 * Math.sqrt(rand()), a: rand() * TAU, b: 0.2 + 0.2 * rand() });
    }
    var field = new Float32Array(cols * rows);
    var bg = [];
    for (var gy = 0; gy < 4; gy++) {
      for (var gx = 0; gx < 6; gx++) {
        for (var tries = 0; tries < 6; tries++) {
          var c = 1 + Math.floor(((gx + rand()) / 6) * (cols - 2));
          var r = 1 + Math.floor(((gy + rand()) / 4) * (rows - 2));
          var x = c - cx, y = (r - cy) * 2;
          var u = (x * cpa + y * spa) / R, v = (-x * spa + y * cpa) / (R * INC);
          if (u * u + v * v < 1.4) continue;
          bg.push([c + r * cols, rand() < 0.2 ? '+' : '.']);
          break;
        }
      }
    }
    function light(x, y, turn) {
      var u = (x * cpa + y * spa) / R;
      var v = (-x * spa + y * cpa) / (R * INC);
      var r = Math.hypot(u, v);
      if (r > 1.1) return 0;
      var phi = Math.atan2(v, u);
      var bulge = 1.6 * Math.exp(-((Math.hypot(u, v * INC * 1.4) / 0.17) ** 2));
      var disc = 0.15 * Math.exp(-r / 0.3);
      var w = 2 * (phi - turn - Math.log(r + 1e-6) * WIND);
      var arm = Math.pow(0.5 + 0.5 * Math.cos(w), 3.5);
      var dust = Math.pow(0.5 + 0.5 * Math.cos(w - 1.3), 8);
      var s = clamp01((r - 0.12) / 0.16);
      var reach = s * s * (3 - 2 * s) * (1.3 - 0.8 * r) * Math.exp(-((r / 0.8) ** 3));
      return (bulge + disc + arm * reach) * (1 - 0.75 * dust * reach * Math.min(1, r / 0.3));
    }
    return {
      fps: 20,
      frame: function (t) {
        var turn = -PATTERN * t;
        var rr, cc, xx, yy, yy2;
        for (rr = 0; rr < rows; rr++) {
          for (cc = 0; cc < cols; cc++) {
            xx = cc + 0.5 - cx;
            yy = (rr + 0.25 - cy) * 2;
            yy2 = (rr + 0.75 - cy) * 2;
            field[cc + rr * cols] = (light(xx, yy, turn) + light(xx, yy2, turn)) / 2;
          }
        }
        for (var k = 0; k < stars.length; k++) {
          var st = stars[k];
          var a = st.a - (st.b * t) / (st.r + 0.08);
          var su = st.r * Math.cos(a) * R, sv = st.r * Math.sin(a) * R * INC;
          var sx = su * cpa - sv * spa, sy = su * spa + sv * cpa;
          var sc = Math.floor(cx + sx), sr = Math.floor(cy + sy / 2);
          if (sc >= 0 && sc < cols && sr >= 0 && sr < rows) field[sc + sr * cols] *= 1.6;
        }
        var out = new Array(cols * rows);
        for (var q = 0; q < cols * rows; q++) {
          var b = 1 - Math.exp(-1.8 * field[q]);
          out[q] = RAMP[Math.min(RAMP.length - 1, Math.floor(b * RAMP.length))];
        }
        for (var e = 0; e < bg.length; e++) if (out[bg[e][0]] === ' ') out[bg[e][0]] = bg[e][1];
        var lines = [];
        for (var row = 0; row < rows; row++) lines.push(out.slice(row * cols, (row + 1) * cols).join(''));
        return lines.join('\n');
      }
    };
  }

  /* ============================================================
     planet: a ringed gas giant, banded and turning, lit from the
     upper left. The rings throw a shadow across the globe and the
     globe one across the rings.
     ============================================================ */
  function planet() {
    var cols = 64, rows = 18;
    var RAMP = ' .,:-=+*#%@';
    var RP = 6.5, TILT = 0.4, ROLL = 0.2, DAY = 18;
    var RINGS = [
      [1.22, 1.48, 0.3, 0.5, 0.1],
      [1.5, 1.9, 0.85, 1, 1],
      [1.98, 2.16, 0.8, 0.65, 0.85]
    ];
    function unit(v) { var m = Math.hypot(v[0], v[1], v[2]); return [v[0] / m, v[1] / m, v[2] / m]; }
    var SUN = unit([-0.42, 0.34, 0.84]);
    var AXIS = [0, Math.cos(TILT), Math.sin(TILT)];
    var E2 = [0, -Math.sin(TILT), Math.cos(TILT)];
    function dot3(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
    function smooth(e0, e1, x) { var u = clamp01((x - e0) / (e1 - e0)); return u * u * (3 - 2 * u); }
    var albedo = 0;
    function ring(r) {
      for (var i = 0; i < RINGS.length; i++) {
        var g = RINGS[i];
        if (r >= g[0] && r < g[1]) { albedo = g[4]; return g[2] + ((g[3] - g[2]) * (r - g[0])) / (g[1] - g[0]); }
      }
      return 0;
    }
    function cloud(lat, lon) {
      var w = lat + 0.05 * Math.sin(4 * lon + 6 * lat) + 0.03 * Math.sin(9 * lon - 4 * lat + 1);
      var s = Math.cos(w * 7.2);
      var v = 0.5 + 0.42 * smooth(-0.35, 0.35, s) - 0.28 * Math.exp(-((s / 0.16) ** 2));
      v += 0.06 * Math.sin(lon * 7 + lat * 21);
      var dl = ((((lon + 0.6) % (2 * Math.PI)) + 3 * Math.PI) % (2 * Math.PI)) - Math.PI;
      var d = ((dl * Math.cos(lat)) / 0.42) ** 2 + ((lat - 0.42) / 0.12) ** 2;
      if (d < 1) v = d > 0.45 ? 0.3 : 1;
      return v * (1 - 0.35 * Math.abs(Math.sin(lat)) ** 4);
    }
    var cr = Math.cos(ROLL), sr = Math.sin(ROLL);
    var rand = mulberry32(7);
    var stars = [];
    for (var i = 0; i < 14; i++) stars.push([1 + Math.floor(rand() * (cols - 2)), Math.floor(rand() * rows), rand() * 6.283]);

    function sample(px, py, spin) {
      var x = cr * px - sr * py, y = sr * px + cr * py;
      var r2 = x * x + y * y;
      var globe = -1, gz = -Infinity;
      if (r2 < RP * RP) {
        var z = Math.sqrt(RP * RP - r2);
        var n = [x / RP, y / RP, z / RP];
        gz = z;
        var lat = Math.asin(dot3(n, AXIS));
        var lon = Math.atan2(n[0], dot3(n, E2)) - spin;
        var lit = smooth(-0.08, 0.4, dot3(n, SUN));
        var sh = -(y * AXIS[1] + z * AXIS[2]) / dot3(SUN, AXIS);
        var shade = sh > 0 ? 1 - 0.75 * ring(Math.hypot(x + sh * SUN[0], y + sh * SUN[1], z + sh * SUN[2]) / RP) : 1;
        globe = 0.86 * cloud(lat, lon) * lit * shade * (0.7 + 0.3 * n[2]);
      }
      var zr = (-y * AXIS[1]) / AXIS[2];
      var op = ring(Math.sqrt(r2 + zr * zr) / RP);
      if (op > 0 && zr > gz) {
        var bb = x * SUN[0] + y * SUN[1] + zr * SUN[2];
        var cc2 = r2 + zr * zr - RP * RP;
        var vv = op * albedo * (bb < 0 && bb * bb > cc2 ? 0.04 : 1);
        return globe < 0 ? vv : globe * (1 - op) + vv;
      }
      return globe;
    }

    return {
      fps: 20,
      frame: function (t) {
        var spin = (2 * Math.PI * t) / DAY;
        var lines = new Array(rows);
        for (var r = 0; r < rows; r++) {
          var line = '';
          for (var c = 0; c < cols; c++) {
            var sum = 0, hits = 0;
            for (var k = 0; k < 4; k++) {
              var px = (c + 0.25 + 0.5 * (k & 1) - cols / 2) * 0.5;
              var py = rows / 2 - r - 0.25 - 0.5 * (k >> 1);
              var v = sample(px, py, spin);
              if (v >= 0) { sum += v; hits++; }
            }
            if (hits < 2) { line += ' '; continue; }
            var idx = Math.min(RAMP.length - 1, Math.max(1, Math.round((sum / hits) * (RAMP.length - 1))));
            line += RAMP[idx];
          }
          lines[r] = line;
        }
        for (var s2 = 0; s2 < stars.length; s2++) {
          var st = stars[s2];
          if (lines[st[1]][st[0]] !== ' ') continue;
          var ch = st[2] < 2 && Math.sin(t * 0.9 + st[2] * 3) < -0.3 ? ' ' : st[2] < 4 ? '·' : '.';
          lines[st[1]] = lines[st[1]].slice(0, st[0]) + ch + lines[st[1]].slice(st[0] + 1);
        }
        return lines.join('\n');
      }
    };
  }

  /* ============================================================
     saptarishi: the seven stars of the Big Dipper where they
     really sit, with Alcor beside Mizar, in a strip of twinkling
     sky crossed now and then by a meteor.
     ============================================================ */
  function saptarishi() {
    var cols = 64, rows = 18;
    var SEVEN = [
      [11.062, 61.751, '*'], [11.031, 56.383, '*'], [11.897, 53.695, '*'],
      [12.257, 57.033, '+'], [12.901, 55.96, '*'], [13.399, 54.925, '*'], [13.792, 49.313, '*']
    ];
    var EDGES = [[6, 5], [5, 4], [4, 3], [3, 0], [0, 1], [1, 2], [2, 3]];
    var METEOR = 11;
    function dotCh(sub) { return sub < 0.36 ? "'" : sub < 0.64 ? '·' : '.'; }
    var rad = Math.PI / 180, a0 = 186 * rad, d0 = 55.5 * rad;
    var plane = SEVEN.map(function (s) {
      var a = s[0] * 15 * rad - a0, d = s[1] * rad;
      var k = Math.sin(d0) * Math.sin(d) + Math.cos(d0) * Math.cos(d) * Math.cos(a);
      return [(-Math.cos(d) * Math.sin(a)) / k, (Math.sin(d0) * Math.cos(d) * Math.cos(a) - Math.cos(d0) * Math.sin(d)) / k];
    });
    var xs = plane.map(function (p) { return p[0]; });
    var ys = plane.map(function (p) { return p[1]; });
    var minX = Math.min.apply(null, xs), maxX = Math.max.apply(null, xs);
    var minY = Math.min.apply(null, ys), maxY = Math.max.apply(null, ys);
    var s = (cols - 12) / (maxX - minX);
    var pts = plane.map(function (p) {
      return [cols / 2 - 0.5 + s * (p[0] - (maxX + minX) / 2), rows / 2 - 0.5 + (s / 2) * (p[1] - (maxY + minY) / 2)];
    });
    var sky = new Array(cols * rows).fill(' ');
    var used = new Uint8Array(cols * rows);
    function keep(c, r, mc, mr) {
      for (var j = -mr; j <= mr; j++) {
        for (var i = -mc; i <= mc; i++) {
          if (r + j >= 0 && r + j < rows && c + i >= 0 && c + i < cols) used[(r + j) * cols + c + i] = 1;
        }
      }
    }
    var cell = pts.map(function (p) { return [Math.round(p[0]), Math.round(p[1])]; });
    cell.forEach(function (c, i) { sky[c[1] * cols + c[0]] = SEVEN[i][2]; keep(c[0], c[1], 3, 1); });
    sky[(cell[5][1] - 1) * cols + cell[5][0] - 1] = '.';

    for (var ei = 0; ei < EDGES.length; ei++) {
      var i0 = EDGES[ei][0], j0 = EDGES[ei][1];
      var x0 = cell[i0][0], y0 = cell[i0][1], x1 = cell[j0][0], y1 = cell[j0][1];
      var n = Math.ceil(Math.hypot(x1 - x0, 2 * (y1 - y0)) * 8);
      var run = [];
      for (var q = 0; q <= n; q++) {
        var x = x0 + ((x1 - x0) * q) / n, y = y0 + ((y1 - y0) * q) / n;
        var c2 = Math.round(x), r2 = Math.round(y), sub = y - r2 + 0.5;
        keep(c2, r2, 1, 1);
        var off = (x - c2) ** 2 + (2 * (sub - 0.5)) ** 2;
        var last = run[run.length - 1];
        if (last && last.c === c2 && last.r === r2) { if (off < last.off) { last.off = off; last.sub = sub; } }
        else run.push({ c: c2, r: r2, off: off, sub: sub });
      }
      var ends = [cell[i0], cell[j0]];
      var lc = -9, ly = -9;
      for (var p2 = 0; p2 < run.length; p2++) {
        var pp = run[p2];
        var clear = ends.every(function (sc) {
          return Math.abs(sc[1] - pp.r) > 1 || Math.abs(sc[0] - pp.c) > (sc[1] === pp.r ? 2 : 1);
        });
        if (!clear || Math.hypot(pp.c - lc, 2 * (pp.r + pp.sub - ly)) < 1.8) continue;
        lc = pp.c; ly = pp.r + pp.sub;
        if (sky[pp.r * cols + pp.c] === ' ') sky[pp.r * cols + pp.c] = dotCh(pp.sub);
      }
    }

    var field = [];
    for (var rr = 0; rr < rows; rr++) {
      for (var cc = 0; cc < cols; cc++) {
        if (used[rr * cols + cc] || hash(cc, rr) >= 0.058 * ease(clamp01(Math.min(cc, cols - 1 - cc) / 9))) continue;
        field.push({ k: rr * cols + cc, ch: hash(rr, cc + 99) > 0.85 ? '·' : '.', rate: 0.35 + 0.7 * hash(cc, rr + 7) });
        keep(cc, rr, 2, 1);
      }
    }

    var out = new Array(cols * rows);
    return {
      fps: 12,
      frame: function (t) {
        for (var i = 0; i < out.length; i++) out[i] = sky[i];
        for (var fi = 0; fi < field.length; fi++) {
          var f = field[fi];
          var xw = t * f.rate, kk = Math.floor(xw), ee = ease(xw - kk);
          var w = hash(kk, fi + 7) + (hash(kk + 1, fi + 7) - hash(kk, fi + 7)) * ee;
          out[f.k] = w < 0.2 ? ' ' : f.ch;
        }
        var m0 = Math.max(0, Math.floor((t - 2 + 2.5) / METEOR));
        var ms = [m0 - 1, m0];
        for (var mi = 0; mi < ms.length; mi++) {
          var m = ms[mi];
          if (m < 0) continue;
          var start = 2 + m * METEOR + (m ? hash(m, 3) * 4 - 2 : 0);
          var age = (t - start) / 0.8;
          if (age <= 0 || age >= 1.45) continue;
          var dir = hash(m, 5) < 0.5 ? 1 : -1;
          var len = 18 + 8 * hash(m, 6), drop = 3 + 3 * hash(m, 7);
          var mx0 = dir > 0 ? 4 + hash(m, 8) * (cols - len - 8) : cols - 5 - hash(m, 8) * (cols - len - 8);
          var my0 = 0.6 + hash(m, 9) * (rows - drop - 2.2);
          var front = Math.min(age, 1), back = Math.max(0, age - 0.45);
          for (var qq = Math.ceil(back * 40); qq <= front * 40; qq++) {
            var fq = qq / 40, xq = mx0 + dir * len * fq, yq = my0 + drop * fq;
            var cq = Math.round(xq), rq = Math.floor(yq), subq = yq - rq;
            var kq = rq * cols + cq;
            if (cq < 0 || cq >= cols || rq < 0 || rq >= rows || '*+'.indexOf(sky[kq]) >= 0) continue;
            var fresh = (fq - back) / Math.max(1e-6, front - back);
            out[kq] = fresh > 0.5 ? (subq < 0.34 ? "'" : subq < 0.67 ? '-' : '_') : subq < 0.5 ? '·' : '.';
          }
          if (age < 1) {
            var hc = Math.round(mx0 + dir * len * age), hr = Math.floor(my0 + drop * age);
            if (hc >= 0 && hc < cols && hr >= 0 && hr < rows && '*+'.indexOf(sky[hr * cols + hc]) < 0) out[hr * cols + hc] = 'o';
          }
        }
        var res = [];
        for (var r3 = 0; r3 < rows; r3++) res.push(out.slice(r3 * cols, (r3 + 1) * cols).join(''));
        return res.join('\n');
      }
    };
  }

  /* ============================================================
     black hole: a Schwarzschild black hole and its disk, seen
     almost edge on. Rays are traced once through the bent space;
     then only the gas turns, faster near the hole, the side
     coming toward us brighter.
     ============================================================ */
  function blackHole() {
    var cols = 64, rows = 20;
    var RAMP = ' .:-=+*#%@';
    var SX = 3, SY = 4;
    var D = 30, IN = 3, OUT = 9;
    var TILT = 0.15, SPAN = 0.34;
    var GAIN = 1.6, FLOOR = 0.03;
    var LOOP = 60, BANDS = 12, SPIN = 7;
    var BMAX = 12, NB = 1500, H = 0.02;

    function paths() {
      var f = function (u) { return 1.5 * u * u - u; };
      var table = [];
      for (var n = 0; n < NB; n++) {
        var b = ((n + 0.5) / NB) * BMAX;
        var u = 1 / D, w = Math.sqrt(1 - (b / D) ** 2) / b;
        var us = [u];
        var guard = 0;
        while (u < 1 && (u > 1 / (OUT + 1) || w > 0) && guard++ < 4000) {
          var k1 = w, l1 = f(u);
          var k2 = w + (H / 2) * l1, l2 = f(u + (H / 2) * k1);
          var k3 = w + (H / 2) * l2, l3 = f(u + (H / 2) * k2);
          var k4 = w + H * l3, l4 = f(u + H * k3);
          u += (H / 6) * (k1 + 2 * k2 + 2 * k3 + k4);
          w += (H / 6) * (l1 + 2 * l2 + 2 * l3 + l4);
          us.push(u);
        }
        table.push(Float32Array.from(us));
      }
      return table;
    }

    var cw = (2 * SPAN) / cols;
    var sn = Math.sin(TILT), cs = Math.cos(TILT);
    var table = paths();

    var rand = mulberry32(17);
    var TAB = 256;
    var band = [];
    for (var bi = 0; bi < BANDS; bi++) {
      var br = IN + ((OUT - IN) * bi) / (BANDS - 1);
      var turns = Math.max(1, Math.round(SPIN * (IN / br) ** 1.5));
      var waves = [2, 3, 5, 8, 13].map(function (k) {
        return [k, rand() * 6.283, (0.5 + rand()) / Math.sqrt(k)];
      });
      var tab = new Float32Array(TAB);
      var lo = Infinity, hi = -Infinity;
      for (var i = 0; i < TAB; i++) {
        for (var wi = 0; wi < waves.length; wi++) {
          tab[i] += waves[wi][2] * Math.sin((waves[wi][0] * 2 * Math.PI * i) / TAB + waves[wi][1]);
        }
        lo = Math.min(lo, tab[i]);
        hi = Math.max(hi, tab[i]);
      }
      for (var j = 0; j < TAB; j++) tab[j] = 0.45 + (0.55 * (tab[j] - lo)) / (hi - lo);
      band.push({ tab: tab, turns: turns });
    }

    var cells = new Array(cols * rows);
    for (var ci = 0; ci < cells.length; ci++) cells[ci] = [];
    var empty = new Uint8Array(cols * rows).fill(1);
    for (var jy = 0; jy < rows * SY; jy++) {
      var yv = (rows / 2 + 0.5 - (jy + 0.5) / SY) * 2 * cw;
      for (var ix = 0; ix < cols * SX; ix++) {
        var xv = ((ix + 0.5) / SX - cols / 2) * cw;
        var k = Math.floor(jy / SY) * cols + Math.floor(ix / SX);
        var nn = Math.hypot(xv, yv, 1);
        var dd = [xv / nn, (yv * cs - sn) / nn, (yv * sn + cs) / nn];
        var outv = dd[1] * sn - dd[2] * cs;
        var side = Math.sqrt(1 - outv * outv);
        var e2 = [dd[0] / side, (dd[1] - outv * sn) / side, (dd[2] + outv * cs) / side];
        var us = table[Math.min(NB - 1, Math.floor((D * side * NB) / BMAX))];
        if (us[us.length - 1] >= 1) empty[k] = 0;
        var end = Math.min((us.length - 1) * H, 5.6);
        var light = 1;
        for (var a = (Math.atan2(-sn, e2[1]) + 2 * Math.PI) % Math.PI; a < end; a += Math.PI) {
          var p = a / H, q = Math.floor(p);
          if (q + 1 >= us.length) break;
          var r = 1 / (us[q] + (us[q + 1] - us[q]) * (p - q));
          if (r <= IN || r >= OUT) continue;
          var phi = Math.atan2(Math.sin(a) * e2[2] - Math.cos(a) * cs, Math.sin(a) * e2[0]);
          var edge = Math.min(1, (r - IN) / 0.7) * (1 - ((r - IN) / (OUT - IN)) ** 2);
          var doppler = 1 - 0.5 * Math.cos(phi);
          var pos = ((r - IN) / (OUT - IN)) * (BANDS - 1);
          var b0 = Math.min(BANDS - 2, Math.floor(pos));
          empty[k] = 0;
          cells[k].push(b0, pos - b0, phi, (light * edge * doppler * (IN / r) ** 1.5) / (SX * SY));
          light *= 0.45;
        }
      }
    }

    var stars = new Uint8Array(cols * rows);
    for (var sk = 0; sk < cols * rows; sk++) stars[sk] = empty[sk] && rand() < 0.03 ? 1 : 0;

    function at(b, a) {
      var i = Math.floor((a / (2 * Math.PI)) * TAB) % TAB;
      return band[b].tab[i < 0 ? i + TAB : i];
    }

    return {
      fps: 15,
      frame: function (t) {
        var turn = (2 * Math.PI * (t % LOOP)) / LOOP;
        var out = '';
        for (var r = 0; r < rows; r++) {
          if (r) out += '\n';
          for (var q = 0; q < cols; q++) {
            var k = r * cols + q;
            var h = cells[k];
            var sum = 0;
            for (var i = 0; i < h.length; i += 4) {
              var b = h[i], fr = h[i + 1], phi = h[i + 2];
              var g0 = at(b, phi - band[b].turns * turn);
              var g1 = at(b + 1, phi - band[b + 1].turns * turn);
              sum += h[i + 3] * (g0 + (g1 - g0) * fr);
            }
            var v = Math.pow(Math.min(1, Math.max(0, sum * GAIN - FLOOR) / (1 - FLOOR)), 0.75);
            var ch = RAMP[Math.round(v * (RAMP.length - 1))];
            out += ch === ' ' && stars[k] ? '.' : ch;
          }
        }
        return out;
      }
    };
  }

  /* ============================================================
     aurora: a curtain of light. Its lower hem is brightest and
     ripples; streaks rise from it and fade out below a clear sky
     of stars. `treeline: false` drops the spruces and the ridge,
     leaving only the aurora itself.
     ============================================================ */
  function aurora(opts) {
    var treeline = !opts || opts.treeline !== false;
    var cols = 64, rows = 20;
    var RAMP = ' .:!|I';
    var TAU = Math.PI * 2;
    var HEM = 12, RIDGE = 18;
    var rand = mulberry32(5);

    var land = new Array(cols * rows).fill(null);
    if (treeline) {
      for (var c = 0; c < cols; c++) {
        land[c + RIDGE * cols] = Math.sin(c * 0.13 + 1) > 0.3 ? '█' : '▄';
        for (var r = RIDGE + 1; r < rows; r++) land[c + r * cols] = '█';
      }
      for (var x = 1 + Math.floor(rand() * 2); x < cols - 1;) {
        var tall = 2 + Math.floor(rand() * 2.2 + rand() * rand() * 2.5);
        for (var k = 0; k < tall; k++) {
          var rr = RIDGE - tall + k, half = 1 + (k >> 1);
          for (var cc = x - half + 1; cc <= x + half; cc++) {
            if (cc < 0 || cc >= cols) continue;
            var left = cc === x - half + 1, right = cc === x + half;
            land[cc + rr * cols] = left ? (k & 1 ? '▟' : '▗') : right ? (k & 1 ? '▙' : '▖') : '█';
          }
        }
        for (var c3 = x - (tall >> 1); c3 <= x + 1 + (tall >> 1); c3++) if (c3 >= 0 && c3 < cols) land[c3 + RIDGE * cols] = '█';
        x += 2 + 2 * (tall >> 1) + 1 + Math.floor(rand() * 3);
      }
    }

    var stars = [];
    while (stars.length < 40) {
      var sc = Math.floor(rand() * cols), sr = Math.floor(rand() * rand() * (HEM + 2));
      stars.push({ k: sc + sr * cols, bright: rand() < 0.2, rate: 0.3 + rand() * 1.1, ph: rand() * TAU });
    }

    var field = new Float32Array(cols * rows);
    var out = new Array(cols * rows);

    return {
      fps: 20,
      frame: function (t) {
        field.fill(0);
        for (var c = 0; c < cols; c++) {
          var x = c + 0.5;
          var y0 = HEM + 1.2 * Math.sin(x * 0.12 + t * 0.35) + 0.55 * Math.sin(x * 0.31 - t * 0.7 + 1);
          var slope = 1.2 * 0.12 * Math.cos(x * 0.12 + t * 0.35) + 0.55 * 0.31 * Math.cos(x * 0.31 - t * 0.7 + 1);
          var lit = (0.62 + 0.4 * ease(noise(x * 0.07 - t * 0.25, 3.3))) * (1 + 0.9 * Math.min(1, Math.abs(slope) * 2));
          var ray = ease(clamp01((noise(x * 0.9 - t * 1.4, 7 + t * 0.3) - 0.3) / 0.45));
          var height = 1.5 + 6.5 * ray * (0.6 + 0.6 * noise(x * 0.12 + t * 0.15, 11));
          for (var r = 0; r < rows; r++) {
            var d = y0 - (r + 0.5);
            var hem = Math.exp(-((Math.max(0, Math.abs(d) - 0.5) / (d > 0 ? 0.6 : 0.35)) ** 2));
            var v = Math.max(hem, d >= 0 ? (0.3 + 0.7 * ray) * Math.pow(Math.max(0, 1 - d / height), 1.4) : Math.exp(d / 1.5) * (0.4 + 0.4 * ray));
            field[c + r * cols] = lit * v;
          }
        }
        for (var k2 = 0; k2 < cols * rows; k2++) {
          var b = field[k2] - 0.12;
          out[k2] = land[k2] || (b > 0 ? RAMP[Math.min(RAMP.length - 1, 1 + Math.floor(b * 5))] : ' ');
        }
        for (var s = 0; s < stars.length; s++) {
          var st = stars[s];
          if (out[st.k] !== ' ') continue;
          var tw = Math.sin(t * st.rate * TAU + st.ph);
          out[st.k] = st.bright ? (tw > 0.3 ? '+' : '*') : tw > -0.6 ? '.' : ' ';
        }
        var lines = [];
        for (var r2 = 0; r2 < rows; r2++) lines.push(out.slice(r2 * cols, (r2 + 1) * cols).join(''));
        return lines.join('\n');
      }
    };
  }

  /* ============================================================
     renderer: one rAF loop, each piece on its own fps, only the
     pieces on screen are drawn.
     ============================================================ */
  var PIECES = {
    galaxy: galaxy,
    planet: planet,
    saptarishi: saptarishi,
    'black-hole': blackHole,
    aurora: aurora
  };

  /* A piece is only shown while it sits in open sky: inside the viewport and
     clear of the panels. A half-hidden galaxy reads as a stray fragment, so
     the pieces fade rather than let a panel slice them. */
  var SKIP = /skyart|sky__|sky$|horizon|crt|^fx\b|themewash|storm|flash|shutdown|field/;
  function covered(x, y) {
    var el = document.elementFromPoint(x, y);
    for (var i = 0; el && i < 14; i++) {
      if (el.nodeType !== 1) break;
      if (el === document.body || el === document.documentElement) return false;
      var cls = el.className && el.className.baseVal !== undefined ? el.className.baseVal : (el.className || '');
      if (typeof cls === 'string' && SKIP.test(cls)) return false;
      var cs = window.getComputedStyle(el);
      if (cs.backgroundImage && cs.backgroundImage !== 'none') return true;
      var bg = cs.backgroundColor || '';
      var m = bg.match(/^rgba?\(([^)]+)\)/);
      if (m) {
        var p = m[1].split(',');
        if (p.length < 4 || parseFloat(p[3]) > 0.35) return true;
      }
      el = el.parentElement;
    }
    return false;
  }
  /* true only if every sampled point is clear sky: one panel corner is enough
     to fail, which also makes the common case cheap */
  function isClear(el) {
    var r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) return false;
    var cols = 5, rows = 4;
    for (var j = 0; j < rows; j++) {
      for (var i = 0; i < cols; i++) {
        var x = r.left + (r.width * (i + 0.5)) / cols;
        var y = r.top + (r.height * (j + 0.5)) / rows;
        if (covered(x, y)) return false;
      }
    }
    return true;
  }

  /* The sky is planned, not hand-placed: pieces sit on the city's plane every
     few hundred pixels of sky, cycling through the five drawings. Only the
     ones standing in clear sky are shown, so whatever the layout is doing,
     the sky keeps offering something. */
  var PLAN = [
    ['galaxy', 'teal', 1], ['saptarishi', 'paper', 0], ['planet', 'gold', 0],
    ['black-hole', 'rose', 0], ['aurora', 'cyan', 1]
  ];
  var XS = [52, 6, 66, 22, 44, 2, 70, 30, 58, 12, 74, 40, 8, 62, 26, 50, 16, 68, 36, 4, 56, 24];
  var OP = { galaxy: 0.80, planet: 0.78, 'black-hole': 0.78, aurora: 0.80, saptarishi: 0.60 };
  function buildSky(host) {
    var n = 78, y = 40, i;
    for (i = 0; i < n; i++) {
      var p = PLAN[i % PLAN.length];
      var el = document.createElement('pre');
      el.className = 'skyart__piece';
      el.setAttribute('data-skyart', p[0]);
      if (p[2]) el.setAttribute('data-treeline', 'false');
      /* never wider than the screen: 64 cells at this size must still fit */
      var fs = Math.min(11 + ((i * 7) % 4) * 0.6, (window.innerWidth * 0.8) / 38.4);
      var op = OP[p[0]] - ((i * 3) % 3) * 0.05;
      /* keep the piece on screen: 64 cells at this size have to fit in the
         viewport, which on a phone leaves only a narrow band on the left */
      var maxX = Math.max(0, (100 * (window.innerWidth - 38.4 * fs)) / window.innerWidth);
      var xp = Math.round(((XS[i % XS.length] / 76) * maxX) * 10) / 10;
      el.style.cssText = '--x:' + xp + '%;--y:' + y + 'px;--fs:' +
        fs + 'px;--c:var(--' + p[1] + ');--o:' + op.toFixed(2);
      host.appendChild(el);
      y -= 78;
    }
    return host.querySelectorAll('[data-skyart]');
  }

  function boot() {
    var host = document.querySelector('.skyart');
    if (!host) return;
    var layer = host;
    if (!host.querySelector('[data-skyart]')) buildSky(host);
    var nodes = document.querySelectorAll('[data-skyart]');
    if (!nodes.length) return;

    var reduce = false;
    try { reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { reduce = false; }

    var items = [], cache = {};
    for (var i = 0; i < nodes.length; i++) {
      var el = nodes[i];
      var make = PIECES[el.getAttribute('data-skyart')];
      if (!make) continue;
      var opts = {};
      if (el.getAttribute('data-treeline') === 'false') opts.treeline = false;
      /* one generator per drawing: the frame functions are pure, so every
         copy of a piece can share it and pay the setup once */
      var key = el.getAttribute('data-skyart') + (opts.treeline === false ? ':bare' : '');
      var gen = cache[key];
      if (!gen) {
        try { gen = cache[key] = make(opts); } catch (err) { continue; }
      }
      var base = parseFloat(getComputedStyle(el).getPropertyValue('--o')) || 0.5;
      /* one frame now so the element has its real size; the loop only keeps
         drawing the pieces that are actually on show */
      el.textContent = gen.frame(0);
      items.push({
        el: el, gen: gen, base: base, last: -1e9, on: false, shown: false,
        x0: el.offsetLeft, y0: el.offsetTop, w: el.offsetWidth, h: el.offsetHeight
      });
    }
    if (!items.length) return;

    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (entries) {
        for (var e = 0; e < entries.length; e++) {
          for (var m = 0; m < items.length; m++) {
            if (items[m].el === entries[e].target) items[m].on = entries[e].isIntersecting;
          }
        }
      }, { rootMargin: '160px 0px 160px 0px' });
      for (var o = 0; o < items.length; o++) {
        items[o].on = true;
        io.observe(items[o].el);
      }
    } else {
      for (var p = 0; p < items.length; p++) items[p].on = true;
    }

    var t0 = 0;
    var lastMask = 0;
    function tick(now) {
      window.requestAnimationFrame(tick);
      if (document.hidden) return;
      if (!t0) t0 = now;
      var t = (now - t0) / 1000;

      /* every so often, decide which pieces are standing in open sky */
      if (now - lastMask > 200) {
        lastMask = now;
        var ty = 0, mt = (layer.style.transform || '').match(/translate3d\([^,]+,\s*(-?[\d.]+)px/);
        if (mt) ty = parseFloat(mt[1]);
        var vw = window.innerWidth, vh = window.innerHeight;
        var cands = [];
        for (var q = 0; q < items.length; q++) {
          var it2 = items[q];
          var top = it2.y0 + ty;
          var fits = it2.x0 >= 0 && it2.x0 + it2.w <= vw && top >= 0 && top + it2.h <= vh;
          if (fits && isClear(it2.el)) cands.push(it2);
        }
        /* two at most: a sky with four galaxies at once reads as a mess */
        for (var h2 = 0; h2 < items.length; h2++) items[h2].shown = false;
        for (var c2 = 0; c2 < cands.length && c2 < 2; c2++) cands[c2].shown = true;
        for (var a2 = 0; a2 < items.length; a2++) {
          var ix = items[a2];
          var want = ix.shown ? ix.base : 0;
          if (ix.want !== want) { ix.want = want; ix.el.style.opacity = want; }
        }
      }

      for (var k = 0; k < items.length; k++) {
        var it = items[k];
        if (reduce || !it.on || !it.shown) continue;
        var gap = 1000 / Math.min(it.gen.fps, 10);
        if (now - it.last < gap) continue;
        it.last = now;
        it.el.textContent = it.gen.frame(t);
      }
    }
    window.requestAnimationFrame(tick);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();

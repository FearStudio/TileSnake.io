// Tile Snake.io — authoritative multiplayer server.
// Run: npm i && node server.js

const http = require('http');
const { WebSocketServer } = require('ws');

const N = 90, STEP = .12, SLOTS = 12, TICK = 40;
const TOWER_PULSE = 5;

const D = [[0, -1], [1, 0], [0, 1], [-1, 0]];

const COLORS = [
  '#00f0ff', '#ff2e88', '#ffd400', '#7cff4d',
  '#b86bff', '#ff7a1a', '#2e7bff', '#ff4d4d',
  '#4dffd2', '#e0e0ff', '#ffa6ff', '#a6ff00'
];

// Expanded bot name pool
const BOTS = [
  'Deadlock','Rifted','HavocX','Wraithen','NoMercy',
  'Recoilz','Shatter','Outaimed','Headtap','Erased',
  'Cracked','OneClip','Destroyd','Unfazed','ZeroPinggo',
  'ShadowRush','ToxicNova','Vortex','BlitzKing','GhostMode',
  'PixelFury','StormByte','NightRaid','CyberWolf','VenomShot',
  'FrostBite','RapidFire','DarkPulse','SteelNerve','WildCard',
  'AimStorm','NovaStrike','EchoBlade','TurboSnake','RedZone',
  'SkyHunter','LunarFang','DuskRunner','ZeroFear','KillSwitch',
  'NeonGhost','RageQuit','ArcFlash','SilentRush','DriftKing',
  'AlphaCore','OmegaRush','FireStorm','IceBreaker','VoidWalker',
  'LuckyShot','MindGames','QuickScope','FinalBoss','SnakeByte',
  'ShadowX','BlueVenom','NightFury','ChaosMode','WarpSpeed',
  'LaserLine','DemonDash','CloudNine','DarkMatter','StarFang',
  'IronClaw','MoonStrike','ThunderX','GhostRider','FeralByte',
  'CyberDash','FlameCore','ApexPred','StormChaser','SwiftKill',
  'HyperNova','GlitchLord','TalonX','EdgeRunner','ColdSnap',
  'MysticRush','SnakeKing','PowerSlide','VoidStorm','NeonBlade',
  'DustDevil','RapidRift','ZeroZone','PixelStorm','FangForce',
  'ShadowByte','CrimsonX','BlueStorm','NightShift','WildFang',
  'TurboFang','NovaGhost','RiftRunner','ToxicRush','SteelSnake',
  'FlashPoint','DreadNova','GhostByte','DarkRunner','StormFang',
  'ViperX','EchoRush','FrostNova','BlazeDash','SilentByte',
  'LoneWolf','ChaosX','HyperFang','RoguePixel','NightBlade',
  'VenomCore','SkyRift','FireByte','IceStorm','SwiftFang',
  'NeonRush','ShadowCore','ArcHunter','VoidFang','PixelRogue',
  'ThunderByte','DuskFang','RapidNova','GhostDash','WildNova',
  'CyberFang','DarkRush','BlitzByte','StormRider','FrostDash',
  'LunarRush','SnakeStorm','FlameDash','ZeroFang','RiftBlade',
  'EchoStorm','IronByte','NightNova','ToxicFang','ApexRush',
  'GlitchX','ColdFang','WarpRider','MysticByte','DemonFang',
  'SkyNova','RogueRush','VenomDash','NeonStorm','VoidRush',
  'ShadowFang','TurboNova','PixelDash','BlazeFang','SilentNova'
];

const ix = (x, y) => y * N + x;

const send = (ws, o) => {
  if (ws && ws.readyState === 1) {
    ws.send(JSON.stringify(o));
  }
};

const clean = n =>
  String(n || 'Player')
    .replace(/[^\w .-]/g, '')
    .trim()
    .slice(0, 12) || 'Player';

function Game(code, onEmpty) {
  const own = new Int8Array(N * N);
  const trl = new Int8Array(N * N);
  const dirty = new Set();

  // Scratch buffers for bot pathfinding (BFS)
  const bfsSeen = new Int32Array(N * N);
  const bfsFirst = new Int8Array(N * N);
  const bfsDist = new Int16Array(N * N);
  const bfsQ = new Int32Array(N * N);
  let bfsStamp = 0;

  const so = (i, v) => {
    if (own[i] !== v) {
      own[i] = v;
      dirty.add(i);
    }
  };

  const st = (i, v) => {
    if (trl[i] !== v) {
      trl[i] = v;
      dirty.add(i);
    }
  };

  let ents = [];
  let pu = [];
  let towers = [];
  let ev = [];
  let puT = 0;
  let arT = 0;
  let last = Date.now();
  let timer = null;
  let emptyTimer = null;

  const say = m => ev.push({ k: 'say', m });

  const pop = (x, y, txt, col) =>
    ev.push({ k: 'pop', x, y, txt, col });

  // Generate towers
  for (let k = 0; k < 500 && towers.length < 7; k++) {
    const x = 8 + (Math.random() * (N - 16) | 0);
    const y = 8 + (Math.random() * (N - 16) | 0);

    if (
      towers.every(
        t => Math.abs(t.x - x) + Math.abs(t.y - y) > 26
      )
    ) {
      towers.push({ x, y, r: 7, o: 0, wv: null });
    }
  }

  // Pick a fresh bot name, avoiding names used by other living bots
  function botName(e) {
    const used = new Set(
      ents
        .filter(x => x !== e && x.bot && x.alive)
        .map(x => x.name)
    );

    const choices = BOTS.filter(n => n !== e.name && !used.has(n));
    const pool = choices.length
      ? choices
      : BOTS.filter(n => n !== e.name);

    return pool[Math.random() * pool.length | 0] || BOTS[0];
  }

  function mk(id) {
    return {
      id,
      name: BOTS[id - 1],
      bot: true,
      ws: null,
      alive: false,
      trail: [],
      acc: 0,
      boost: 0,
      shield: 0,
      out: 0,
      limit: 8,
      respawn: id * .4,
      kills: 0,
      area: 0,
      q: null,
      fuse: null,
      fuseAcc: 0,
      home: { x: 0, y: 0 },
      x: 0,
      y: 0,
      dx: 1,
      dy: 0,
      // bot brain
      aggr: .5,
      caution: .5,
      greed: .5,
      amb: false,
      maxTrail: 30,
      plan: null,
      hadTrail: false
    };
  }

  ents = Array.from({ length: SLOTS }, (_, i) => mk(i + 1));

  function spawn(e) {
    if (e.bot) e.name = botName(e);

    let x = 0;
    let y = 0;
    let found = false;

    for (let k = 0; k < 300; k++) {
      x = 4 + (Math.random() * (N - 8) | 0);
      y = 4 + (Math.random() * (N - 8) | 0);

      let ok = true;

      for (let dy = -3; dy <= 3 && ok; dy++) {
        for (let dx = -3; dx <= 3; dx++) {
          const i = ix(x + dx, y + dy);

          if (own[i] || trl[i]) {
            ok = false;
            break;
          }
        }
      }

      if (
        towers.some(
          t => Math.abs(t.x - x) < 9 &&
               Math.abs(t.y - y) < 9
        )
      ) {
        ok = false;
      }

      if (ok) {
        found = true;
        break;
      }
    }

    // Bots must never spawn on claimed land or trails
    if (!found && e.bot) {
      const start = Math.random() * N * N | 0;

      for (let n = 0; n < N * N && !found; n++) {
        const c = (start + n) % (N * N);
        const cx = c % N;
        const cy = c / N | 0;

        if (cx < 2 || cy < 2 || cx >= N - 2 || cy >= N - 2) continue;

        let ok = true;

        for (let dy = -1; dy <= 1 && ok; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            const i = ix(cx + dx, cy + dy);

            if (own[i] || trl[i]) {
              ok = false;
              break;
            }
          }
        }

        if (ok) {
          x = cx;
          y = cy;
          found = true;
        }
      }

      // No free land anywhere: stay dead and retry shortly
      if (!found) {
        e.alive = false;
        e.respawn = 2;
        return;
      }
    }

    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        so(ix(x + dx, y + dy), e.id);
      }
    }

    const d = D[Math.random() * 4 | 0];

    // ~45% of bot lives are "conquerors": big loops, low fear, full speed
    const amb = e.bot && Math.random() < .45;

    Object.assign(e, {
      x,
      y,
      dx: d[0],
      dy: d[1],
      alive: true,
      trail: [],
      acc: 0,
      boost: 0,
      shield: 0,
      out: 0,
      q: null,
      fuse: null,
      fuseAcc: 0,
      stopped: false,
      home: { x, y },
      // fresh bot personality each life
      amb,
      aggr: .35 + Math.random() * .6,
      caution: amb ? .1 + Math.random() * .3 : .3 + Math.random() * .6,
      greed: amb ? .6 + Math.random() * .4 : Math.random(),
      maxTrail: 30,
      plan: null,
      hadTrail: false
    });
  }

  function clear(e) {
    for (const i of e.trail) {
      st(i, 0);
    }

    e.trail = [];

    for (let i = 0; i < N * N; i++) {
      if (own[i] === e.id) {
        so(i, 0);
      }
    }
  }

  function blocked(e, dx, dy) {
    const x = e.x + dx;
    const y = e.y + dy;

    if (x < 0 || y < 0 || x >= N || y >= N) {
      return true;
    }

    return trl[ix(x, y)] === e.id;
  }

  // ====== BOT AI ======

  // Shortest path (avoiding own trail + walls) back to own territory.
  // Returns { dir: first step direction index or -1, dist: steps }.
  function bfsHome(e, limit) {
    const start = ix(e.x, e.y);

    if (own[start] === e.id) {
      return { dir: -1, dist: 0 };
    }

    bfsStamp++;

    let qh = 0;
    let qt = 0;

    bfsSeen[start] = bfsStamp;
    bfsDist[start] = 0;
    bfsQ[qt++] = start;

    while (qh < qt && qt < limit) {
      const i = bfsQ[qh++];
      const x = i % N;
      const y = i / N | 0;

      for (let d = 0; d < 4; d++) {
        const nx = x + D[d][0];
        const ny = y + D[d][1];

        if (nx < 0 || ny < 0 || nx >= N || ny >= N) continue;

        const j = ix(nx, ny);

        if (bfsSeen[j] === bfsStamp) continue;
        if (trl[j] === e.id) continue;

        if (
          i === start &&
          D[d][0] === -e.dx &&
          D[d][1] === -e.dy
        ) {
          continue;
        }

        bfsSeen[j] = bfsStamp;
        bfsDist[j] = bfsDist[i] + 1;
        bfsFirst[j] = i === start ? d : bfsFirst[i];

        if (own[j] === e.id) {
          return { dir: bfsFirst[j], dist: bfsDist[j] };
        }

        bfsQ[qt++] = j;
      }
    }

    return { dir: -1, dist: 999 };
  }

  // Distance from the nearest living enemy head to any of our trail cells.
  function threat(e) {
    if (!e.trail.length) return 99;

    let best = 99;

    for (const o of ents) {
      if (o === e || !o.alive || o.stopped) continue;

      if (Math.abs(o.x - e.x) + Math.abs(o.y - e.y) > 45) continue;

      for (let k = 0; k < e.trail.length; k++) {
        const c = e.trail[k];
        const d = Math.abs(o.x - c % N) + Math.abs(o.y - (c / N | 0));

        if (d < best) best = d;
      }

      const dh = Math.abs(o.x - e.x) + Math.abs(o.y - e.y);

      if (dh < best) best = dh;
    }

    return best;
  }

  // Nearest enemy trail cell worth cutting (prefers cells near their head).
  function findPrey(e, range) {
    let best = null;
    let bs = range + 1;

    for (const o of ents) {
      if (o === e || !o.alive || !o.trail.length || o.shield > 0) continue;

      const len = o.trail.length;

      for (let k = 0; k < len; k++) {
        const c = o.trail[k];
        const cx = c % N;
        const cy = c / N | 0;
        const d = Math.abs(cx - e.x) + Math.abs(cy - e.y);
        const s = d - 3 * (k / len);

        if (d <= range && s < bs) {
          bs = s;
          best = { x: cx, y: cy, d };
        }
      }
    }

    return best;
  }

  // Penalty for stepping into dead ends / hugging walls.
  function trapPenalty(e, x, y, d) {
    let free = 0;

    for (const nd of D) {
      if (nd[0] === -d[0] && nd[1] === -d[1]) continue;

      const nx = x + nd[0];
      const ny = y + nd[1];

      if (nx < 0 || ny < 0 || nx >= N || ny >= N) continue;
      if (trl[ix(nx, ny)] === e.id) continue;

      free++;
    }

    let p = free === 0 ? 60 : free === 1 ? 1.2 : 0;

    if (x === 0 || y === 0 || x === N - 1 || y === N - 1) {
      p += .6;
    }

    return p;
  }

  // Greedy safe step toward a goal. Grabs enemy trail cells opportunistically.
  function pickDir(e, goal) {
    const cand = [
      [e.dx, e.dy],
      [-e.dy, e.dx],
      [e.dy, -e.dx]
    ];

    if (!e.trail.length) {
      cand.push([-e.dx, -e.dy]);
    }

    let best = null;
    let bs = Infinity;

    for (const d of cand) {
      const x = e.x + d[0];
      const y = e.y + d[1];

      if (x < 0 || y < 0 || x >= N || y >= N) continue;

      const i = ix(x, y);

      if (trl[i] === e.id) continue;

      let s = Math.abs(goal.x - x) + Math.abs(goal.y - y);

      if (d[0] === e.dx && d[1] === e.dy) {
        s -= .3;
      } else if (d[0] === -e.dx && d[1] === -e.dy) {
        s += .5;
      }

      const t = trl[i];

      if (t && t !== e.id && ents[t - 1].shield <= 0) {
        s -= 2 + 4 * e.aggr;
      }

      s += trapPenalty(e, x, y, d);
      s += Math.random() * .2;

      if (s < bs) {
        bs = s;
        best = d;
      }
    }

    if (!best) {
      for (const d of D) {
        const x = e.x + d[0];
        const y = e.y + d[1];

        if (x < 0 || y < 0 || x >= N || y >= N) continue;
        if (trl[ix(x, y)] === e.id) continue;

        best = d;
        break;
      }
    }

    return best;
  }

  // Steps from (e.x,e.y) along m until leaving own territory.
  // Returns step count, or -1 if a wall is hit first.
  function exitDist(e, m) {
    let x = e.x;
    let y = e.y;

    for (let k = 1; k <= 70; k++) {
      x += m[0];
      y += m[1];

      if (x < 0 || y < 0 || x >= N || y >= N) return -1;

      if (own[ix(x, y)] !== e.id) return k;
    }

    return -1;
  }

  // Plan a rectangular capture loop; picks the best-scoring candidate.
  function makePlan(e) {
    const sx = e.x;
    const sy = e.y;

    const clampC = v => Math.max(1, Math.min(N - 2, v));

    const build = (m, l, L, W, a, ext) => {
      const pt = (fm, fl) => ({
        x: clampC(sx + m[0] * fm + l[0] * fl),
        y: clampC(sy + m[1] * fm + l[1] * fl)
      });

      const wp = [];

      if (a !== 0) wp.push(pt(0, a));

      wp.push(pt(L, a), pt(L, a + W), pt(0, a + W));

      return {
        wp,
        ext,
        W,
        maxTrail: 2 * ext + W + 14,
        age: 0
      };
    };

    const score = (p, bonus, k) => {
      let x0 = sx, x1 = sx, y0 = sy, y1 = sy;

      for (const w of p.wp) {
        if (w.x < x0) x0 = w.x;
        if (w.x > x1) x1 = w.x;
        if (w.y < y0) y0 = w.y;
        if (w.y > y1) y1 = w.y;
      }

      let gain = 0;

      for (let y = y0; y <= y1; y++) {
        for (let x = x0; x <= x1; x++) {
          const o = own[ix(x, y)];

          if (o === e.id) continue;

          gain += o ? 1.8 : 1;
        }
      }

      const cost = 2 * p.ext + p.W + 4 + .2 * k;

      let s = gain / cost + bonus + (e.amb ? gain / 350 : 0);

      for (const o of ents) {
        if (o === e || !o.alive) continue;

        if (
          o.x >= x0 - 5 && o.x <= x1 + 5 &&
          o.y >= y0 - 5 && o.y <= y1 + 5
        ) {
          s -= e.caution;
        }
      }

      return s;
    };

    let bestPlan = null;
    let bestScore = -Infinity;

    // Loops scale up with territory so bots keep growing past 30%
    const boost = Math.min(30, e.area * (e.amb ? 1.1 : .7));
    const reach = e.amb ? 14 : 8;

    // Random rectangle candidates launched in each direction
    for (let mi = 0; mi < 4; mi++) {
      const m = D[mi];
      const k = exitDist(e, m);

      if (k < 0) continue;

      const l0 = D[(mi + 1) % 4];

      for (const sgn of [1, -1]) {
        const l = [l0[0] * sgn, l0[1] * sgn];

        for (let t = 0; t < 2; t++) {
          const ext = 3 + (Math.random() * (reach + 10 * e.greed + boost) | 0);
          const W = 4 + (Math.random() * (reach - 3 + 8 * e.greed + boost) | 0);
          const p = build(m, l, k + ext, W, 0, ext);
          const s = score(p, 0, k);

          if (s > bestScore) {
            bestScore = s;
            bestPlan = p;
          }
        }
      }
    }

    // Tower-targeted candidate (nearest tower we don't own)
    let tw = null;
    let td = 1e9;

    for (const t of towers) {
      if (t.o === e.id) continue;

      const d = Math.abs(t.x - sx) + Math.abs(t.y - sy);

      if (d < td) {
        td = d;
        tw = t;
      }
    }

    if (tw && td <= 34) {
      const ox = tw.x - sx;
      const oy = tw.y - sy;

      let m, l, moff, loff;

      if (Math.abs(ox) >= Math.abs(oy)) {
        m = [ox >= 0 ? 1 : -1, 0];
        moff = Math.abs(ox);
        l = [0, oy === 0 ? (Math.random() < .5 ? 1 : -1) : (oy > 0 ? 1 : -1)];
        loff = Math.abs(oy);
      } else {
        m = [0, oy >= 0 ? 1 : -1];
        moff = Math.abs(oy);
        l = [ox === 0 ? (Math.random() < .5 ? 1 : -1) : (ox > 0 ? 1 : -1), 0];
        loff = Math.abs(ox);
      }

      if (moff >= 2) {
        const a = loff >= 3 ? 0 : loff - 3;
        const W = loff - a + 3;
        const L = moff + 3;
        const k = Math.max(0, exitDist(e, m));
        const ext = Math.max(2, L - k);
        const p = build(m, l, L, W, a, ext);
        const s = score(p, 3, k);

        if (s > bestScore) {
          bestScore = s;
          bestPlan = p;
        }
      }
    }

    if (!bestPlan) {
      const ahead = {
        x: clampC(sx + e.dx * 6),
        y: clampC(sy + e.dy * 6)
      };

      bestPlan = {
        wp: [ahead],
        ext: 6,
        W: 4,
        maxTrail: 30,
        age: 0
      };
    }

    return bestPlan;
  }

  function ai(e) {
    const inside = own[ix(e.x, e.y)] === e.id;

    // Track trips: once we're back inside with no trail, the loop is done.
    if (e.trail.length) {
      e.hadTrail = true;
    } else if (inside && e.hadTrail) {
      e.hadTrail = false;
      e.plan = null;
    }

    if (inside && !e.trail.length) {
      e.out = 0;
    } else if (!inside) {
      e.out++;
    }

    const home = inside
      ? { dir: -1, dist: 0 }
      : bfsHome(e, 4000);

    let goal = null;
    let goHome = false;

    // 1) Survival: fuse burning, enemy closing in, trail too long
    if (!inside) {
      if (e.fuse) {
        goHome = true;
      } else {
        const th = threat(e);

        const panic = Math.max(
          1,
          3 + ((e.caution * 5) | 0) - (e.shield > 0 ? 2 : 0) - (e.amb ? 1 : 0)
        );

        if (th <= panic) {
          goHome = true;
        } else if (e.trail.length >= e.maxTrail) {
          goHome = true;
        }
      }
    }

    if (!goHome) {
      // 2) Hunt: cut nearby enemy trails
      const prey = e.aggr > .3
        ? findPrey(
            e,
            e.amb ? 4 + ((e.aggr * 5) | 0) : 10 + ((e.aggr * 14) | 0)
          )
        : null;

      if (
        prey &&
        e.trail.length < e.maxTrail - 4 &&
        (inside || home.dist <= 6 + ((e.aggr * 8) | 0))
      ) {
        goal = prey;
        e.plan = null;
      }

      // 3) Grab nearby power-ups
      if (!goal) {
        let pb = null;
        let pd = e.amb ? 6 : 10;

        for (const p of pu) {
          if (p.type === 1 && e.shield > 0) continue;

          const d = Math.abs(p.x - e.x) + Math.abs(p.y - e.y);

          if (d < pd) {
            pd = d;
            pb = p;
          }
        }

        if (pb && (inside || home.dist + pd <= 14)) {
          goal = pb;
        }
      }

      // 4) Expand: follow the loop plan
      if (!goal) {
        if (!e.plan) {
          if (inside) {
            e.plan = makePlan(e);
          } else {
            goHome = true;
          }
        }

        if (e.plan) {
          if (++e.plan.age > 450) {
            e.plan = null;
            if (!inside) goHome = true;
          } else {
            while (
              e.plan.wp.length &&
              e.plan.wp[0].x === e.x &&
              e.plan.wp[0].y === e.y
            ) {
              e.plan.wp.shift();
            }

            if (e.plan.wp.length) {
              goal = e.plan.wp[0];
              e.maxTrail = e.plan.maxTrail;
            } else {
              e.plan = null;
              if (!inside) goHome = true;
            }
          }
        }
      }

      if (!goal && !goHome) {
        e.plan = makePlan(e);

        goal = e.plan.wp[0] || {
          x: Math.max(1, Math.min(N - 2, e.x + e.dx * 5)),
          y: Math.max(1, Math.min(N - 2, e.y + e.dy * 5))
        };

        e.maxTrail = e.plan.maxTrail;
      }
    }

    let dir = null;

    if (goHome && home.dir >= 0) {
      dir = D[home.dir];
    }

    if (!dir) {
      dir = pickDir(e, goal || e.home);
    }

    if (dir) {
      e.dx = dir[0];
      e.dy = dir[1];
    }
  }

  function hit(v, k) {
    if (v.shield > 0) {
      v.shield = 0;
      pop(v.x, v.y, 'SHIELD BROKEN', '#00f0ff');
      return false;
    }

    die(v, k);
    return true;
  }

  function cut(v, k, killer) {
    if (v.shield > 0) {
      v.shield = 0;
      pop(v.x, v.y, 'SHIELD BROKEN', '#00f0ff');
      return;
    }

    const ci = v.trail[k];

    for (let j = 0; j <= k; j++) {
      st(v.trail[j], 0);
    }

    v.trail = v.trail.slice(k + 1);

    if (!v.fuse) {
      v.fuse = killer;
    }

    v.fuseAcc = 0;

    pop(ci % N, ci / N | 0, 'CUT!', '#ff2e88');
  }

  function die(v, k) {
    v.alive = false;
    v.fuse = null;
    clear(v);

    if (k && k !== v) {
      k.kills++;
      k.boost = 3;
      say(k.name + ' eliminated ' + v.name);
      pop(k.x, k.y, '+KILL', '#ff2e88');
    } else {
      say(v.name + ' crashed');
    }

    if (v.ws) {
      send(v.ws, {
        t: 'dead',
        by: k && k !== v ? k.name : null,
        area: v.area,
        kills: v.kills
      });
    } else {
      v.respawn = 3;
    }
  }

  function capture(e) {
    e.fuse = null;

    for (const i of e.trail) {
      so(i, e.id);
      st(i, 0);
    }

    e.trail = [];

    const seen = new Uint8Array(N * N);
    const stack = [];

    const push = i => {
      if (!seen[i] && own[i] !== e.id) {
        seen[i] = 1;
        stack.push(i);
      }
    };

    for (let k = 0; k < N; k++) {
      push(k);
      push((N - 1) * N + k);
      push(k * N);
      push(k * N + N - 1);
    }

    while (stack.length) {
      const i = stack.pop();
      const x = i % N;
      const y = i / N | 0;

      if (x > 0) push(i - 1);
      if (x < N - 1) push(i + 1);
      if (y > 0) push(i - N);
      if (y < N - 1) push(i + N);
    }

    let gained = 0;
    const victims = new Set();

    for (let i = 0; i < N * N; i++) {
      if (!seen[i] && own[i] !== e.id) {
        so(i, e.id);
        gained++;

        if (trl[i] && trl[i] !== e.id) {
          victims.add(trl[i]);
        }
      }
    }

    if (gained) {
      pop(
        e.x,
        e.y,
        '+' + (gained / (N * N) * 100).toFixed(1) + '%',
        '#7cff4d'
      );
    }

    for (const id of victims) {
      const v = ents[id - 1];
      if (!v.alive) continue;

      let k = -1;

      for (let j = 0; j < v.trail.length; j++) {
        if (own[v.trail[j]] === e.id) {
          k = j;
        }
      }

      if (k >= 0) {
        cut(v, k, e);
      }
    }
  }

    function wave(z) {
    const o = ents[z.o - 1];

    for (
      let y = Math.max(0, Math.floor(z.y - z.r));
      y <= Math.min(N - 1, Math.ceil(z.y + z.r));
      y++
    ) {
      for (
        let x = Math.max(0, Math.floor(z.x - z.r));
        x <= Math.min(N - 1, Math.ceil(z.x + z.r));
        x++
      ) {
        const d2 =
          (x - z.x) * (x - z.x) +
          (y - z.y) * (y - z.y);

        if (
          d2 > z.r * z.r ||
          (z.r0 > 0 && d2 <= z.r0 * z.r0)
        ) {
          continue;
        }

        const i = ix(x, y);
        const t = trl[i];

        if (t && t !== z.o) {
          const v = ents[t - 1];
          const k = v.trail.indexOf(i);

          if (k >= 0) {
            cut(v, k, o);
          }
        }

        if (own[i] !== z.o && !trl[i]) {
          so(i, z.o);
        }
      }
    }
  }

  // how many tiles inside the tower's radius are not its owner's colour
  function needsReclaim(t) {
    let n = 0;

    for (let y = Math.max(0, t.y - t.r); y <= Math.min(N - 1, t.y + t.r); y++) {
      for (let x = Math.max(0, t.x - t.r); x <= Math.min(N - 1, t.x + t.r); x++) {
        if ((x - t.x) * (x - t.x) + (y - t.y) * (y - t.y) > t.r * t.r) continue;
        if (own[ix(x, y)] !== t.o && ++n >= 3) return true;
      }
    }

    return false;
  }

  function towerCheck() {
    for (const t of towers) {
      if (t.o && !ents[t.o - 1].alive) {
        t.o = 0;
      }

      let o = -1;
      let ok = true;

      for (let dy = -1; dy <= 1 && ok; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (!dx && !dy) continue;

          const v = own[ix(t.x + dx, t.y + dy)];

          if (!v) {
            ok = false;
            break;
          }

          if (o < 0) {
            o = v;
          } else if (v !== o) {
            ok = false;
            break;
          }
        }
      }

      if (ok && o > 0 && o !== t.o) {
        const e = ents[o - 1];

        if (!e.alive) continue;

        t.o = o;
        t.wv = { r: 0, o };

        pop(t.x, t.y, 'TOWER CLAIMED', '#fff');
        say(e.name + ' claimed a tower');
      }
    }
  }

  function step(e) {
    if (e.bot) {
      ai(e);
    } else if (e.q !== null) {
      const d = D[e.q];

      if (!(d[0] === -e.dx && d[1] === -e.dy)) {
        e.dx = d[0];
        e.dy = d[1];
      }

      e.q = null;
    }

    let nx = e.x + e.dx;
    let ny = e.y + e.dy;

    if (nx < 0 || ny < 0 || nx >= N || ny >= N) {
      const c = [
        [-e.dy, e.dx],
        [e.dy, -e.dx]
      ].filter(d => {
        const x = e.x + d[0];
        const y = e.y + d[1];

        return x >= 0 && y >= 0 && x < N && y < N;
      });

      const free = c.filter(
        d => !blocked(e, d[0], d[1])
      );

      const pick = free.length ? free : c;
      const d = pick[Math.random() * pick.length | 0];

      e.dx = d[0];
      e.dy = d[1];

      nx = e.x + e.dx;
      ny = e.y + e.dy;
    }

    const ci = ix(e.x, e.y);

    if (own[ci] !== e.id && !trl[ci]) {
      st(ci, e.id);
      e.trail.push(ci);
    }

    const i = ix(nx, ny);
    const tv = trl[i];

    if (tv) {
      const v = ents[tv - 1];
      const k = v.trail.indexOf(i);

      if (k >= 0) {
        cut(v, k, e);
      }

      if (!e.alive) return;
    }

    e.x = nx;
    e.y = ny;

    if (own[i] === e.id && e.trail.length) {
      capture(e);
    }

    for (let k = pu.length - 1; k >= 0; k--) {
      const p = pu[k];

      if (p.x === nx && p.y === ny) {
        if (p.type === 0) {
          e.boost = 6;
          pop(nx, ny, 'SPEED', '#ffd400');
        } else {
          e.shield = 1;
          pop(nx, ny, 'SHIELD', '#00f0ff');
        }

        pu.splice(k, 1);
      }
    }
  }

  function update(dt) {
    for (const e of ents) {
      if (!e.alive) {
        if (e.bot && (e.respawn -= dt) <= 0) {
          spawn(e);
        }
        continue;
      }

      if (e.boost > 0) {
        e.boost -= dt;
      }

      if (e.fuse) {
        e.fuseAcc += dt;

        while (e.fuseAcc >= .05 && e.fuse) {
          e.fuseAcc -= .05;

          if (e.trail.length) {
            st(e.trail.shift(), 0);
          } else {
            const k = e.fuse;
            e.fuse = null;
            die(e, k);
          }
        }

        if (!e.alive) continue;
      }

      if (e.stopped) {
        e.acc = 0;
        continue;
      }

      e.acc += dt * (e.boost > 0 ? 1.6 : 1) * (e.bot ? (e.amb ? 1 : .9) : 1);

      while (e.acc >= STEP && e.alive) {
        e.acc -= STEP;
        step(e);
      }
    }

    puT += dt;

    if (puT > 2.2) {
      puT = 0;

      if (pu.length < 10) {
        const x = Math.random() * N | 0;
        const y = Math.random() * N | 0;

        if (!trl[ix(x, y)]) {
          pu.push({
            x,
            y,
            type: Math.random() < .55 ? 0 : 1
          });
        }
      }
    }

    towerCheck();

    // owned towers reclaim land inside their radius
    for (const t of towers) {
      if (!t.o || t.wv || !ents[t.o - 1].alive || !needsReclaim(t)) {
        t.cd = 0;
        continue;
      }

      t.cd = (t.cd || 0) + dt;

      if (t.cd >= TOWER_PULSE) {
        t.cd = 0;
        t.wv = { r: 0, o: t.o };
        pop(t.x, t.y, 'RECLAIM', COLORS[t.o - 1]);
      }
    }

    for (const t of towers) {
      const w = t.wv;
      if (!w) continue;

      if (!ents[w.o - 1].alive || t.o !== w.o) {
        t.wv = null;
        continue;
      }

      const r1 = Math.min(t.r, w.r + dt * 14);

      wave({
        x: t.x,
        y: t.y,
        r: r1,
        r0: w.r,
        o: w.o
      });

      w.r = r1;

      if (r1 >= t.r) {
        t.wv = null;
      }
    }

    arT += dt;

    if (arT > .25) {
      arT = 0;

      const c = new Array(SLOTS + 1).fill(0);

      for (let i = 0; i < N * N; i++) {
        if (own[i]) c[own[i]]++;
      }

      for (const e of ents) {
        e.area = c[e.id] / (N * N) * 100;

        if (e.alive && e.area === 0 && !e.trail.length) {
          die(e, null);
        }
      }
    }
  }

  function broadcast() {
    const d = [];

    for (const i of dirty) {
      d.push(i, own[i], trl[i]);
    }

    dirty.clear();

    const msg = JSON.stringify({
      t: 's',

      e: ents.map(e => ({
        i: e.id,
        x: e.x,
        y: e.y,
        dx: e.dx,
        dy: e.dy,
        a: e.alive ? 1 : 0,
        b: e.boost > 0 ? 1 : 0,
        s: e.shield,
        f: e.fuse ? 1 : 0,
        k: e.kills,
        r: Math.round(e.area * 10),
        n: e.name,
        h: e.ws ? 1 : 0,
        z: e.stopped ? 1 : 0
      })),

      d,
      pu,

      tw: towers.map(t => ({
        x: t.x,
        y: t.y,
        r: t.r,
        o: t.o,
        w: t.wv ? t.wv.r : -1,
        wo: t.wv ? t.wv.o : 0,
        c: t.o && t.cd ? Math.min(1, t.cd / TOWER_PULSE) : 0
      })),

      ev
    });

    ev = [];

    for (const e of ents) {
      if (e.ws && e.ws.readyState === 1) {
        e.ws.send(msg);
      }
    }
  }

  const humans = () => ents.filter(e => e.ws).length;

  function loop() {
    const now = Date.now();
    const dt = Math.min(.1, (now - last) / 1000);
    last = now;

    update(dt);
    broadcast();
  }

  function start() {
    clearTimeout(emptyTimer);

    if (!timer) {
      last = Date.now();
      timer = setInterval(loop, TICK);
    }
  }

  function stop() {
    clearInterval(timer);
    timer = null;

    emptyTimer = setTimeout(() => {
      if (!humans()) onEmpty(code);
    }, 600000);
  }

    return {
    code,
    pub: false,

    open: () => ents.some(e => e.bot),

    join(ws, name, sid) {
      sid = typeof sid === 'string' && /^[\w-]{8,40}$/.test(sid) ? sid : '';

      let e = null;

      // 1) Same player coming back (reload / dropped connection)
      if (sid) {
        e = ents.find(x => x.sid === sid && (x.bot || x.ws));

        if (e && e.ws && e.ws !== ws) {
          const old = e.ws;
          old.ent = null;
          old.game = null;
          send(old, { t: 'kicked' });
          try { old.close(); } catch (err) {}
          e.ws = null;
        }
      }

      const reclaimed = !!e;

      // 2) Someone new: take over a bot
      if (!e) {
        const now = Date.now();

        e =
          ents.find(x => x.bot && !x.alive && !(x.hold > now)) ||
          ents.find(x => x.bot && !(x.hold > now)) ||
          ents.find(x => x.bot && !x.alive) ||
          ents.find(x => x.bot);
      }

      if (!e) return false;

      if (!reclaimed && e.alive) {
        clear(e);
      }

      e.bot = false;
      e.ws = ws;
      e.sid = sid;
      e.hold = 0;
      e.q = null;
      e.name = clean(name);

      if (!reclaimed) {
        e.kills = 0;
        e.area = 0;
        spawn(e);
      } else if (!e.alive) {
        e.kills = 0;
        spawn(e);
      }

      ws.ent = e;
      ws.game = this;

      send(ws, {
        t: 'init',
        id: e.id,
        room: code,
        own: Buffer.from(
          own.buffer,
          own.byteOffset,
          own.length
        ).toString('base64'),
        trl: Buffer.from(
          trl.buffer,
          trl.byteOffset,
          trl.length
        ).toString('base64')
      });

      start();
      return true;
    },

    play(e, name) {
      if (!e.alive) {
        e.name = clean(name);
        e.kills = 0;
        spawn(e);
      }

      send(e.ws, {
        t: 'init',
        id: e.id,
        room: code,
        own: Buffer.from(
          own.buffer,
          own.byteOffset,
          own.length
        ).toString('base64'),
        trl: Buffer.from(
          trl.buffer,
          trl.byteOffset,
          trl.length
        ).toString('base64')
      });
    },

    dir(e, d) {
      if (!e.alive || !(d >= 0 && d < 4)) return;

      d = d | 0;
      const nd = D[d];

      // stopped: go any way except back onto your own trail
      if (e.stopped) {
        const x = e.x + nd[0];
        const y = e.y + nd[1];

        if (x >= 0 && y >= 0 && x < N && y < N && trl[ix(x, y)] === e.id) {
          return;
        }

        e.dx = nd[0];
        e.dy = nd[1];
        e.q = null;
        e.stopped = false;
        e.acc = STEP;
        return;
      }

      // Opposite direction stops the player
      const hd = e.q !== null ? D[e.q] : [e.dx, e.dy];

      if (nd[0] === -hd[0] && nd[1] === -hd[1]) {
        if (e.q !== null) {
          e.dx = hd[0];
          e.dy = hd[1];
          e.q = null;
        }

        e.stopped = true;
        return;
      }

      e.q = d;
    },

    // stop / go toggle
    stop(e) {
      if (!e.alive) return;

      if (e.stopped) {
        e.stopped = false;
        e.acc = STEP;
        return;
      }

      if (e.q !== null) {
        e.dx = D[e.q][0];
        e.dy = D[e.q][1];
        e.q = null;
      }

      e.stopped = true;
    },

    leave(ws) {
      const e = ws.ent;
      if (!e) return;

      e.ws = null;
      e.bot = true;
      e.hold = Date.now() + 60000;

      // Give the returning bot a fresh identity
      e.name = botName(e);

      // Fresh bot brain for the takeover
      e.plan = null;
      e.hadTrail = false;
      e.stopped = false;

      if (!e.alive) {
        e.respawn = 3;
      }

      ws.ent = null;

      if (!humans()) {
        stop();
      }
    }
  };
}

// ====== ROOMS ======
const rooms = new Map();
let pc = 0;

const drop = c => rooms.delete(c);

function pick(code, rejoin) {
  if (code && /^[A-Za-z0-9_-]{1,16}$/.test(code)) {
    let g = rooms.get(code);

    if (!g) {
      if (rejoin) return pick('');

      g = Game(code, drop);
      rooms.set(code, g);
    }

    if (g.open()) return g;

    return rejoin ? pick('') : null;
  }

  for (const g of rooms.values()) {
    if (g.pub && g.open()) return g;
  }

  const g = Game('p' + (++pc), drop);
  g.pub = true;
  rooms.set(g.code, g);

  return g;
}

// ====== HTTP AND WEBSOCKET SERVER ======
const server = http.createServer((req, res) => {
  res.writeHead(200);
  res.end('TileSnake.io is Online (Check Cloudflare)');
});

const wss = new WebSocketServer({
  server,
  maxPayload: 512
});

wss.on('connection', ws => {
  if (ws._socket) ws._socket.setNoDelay(true);

  ws.on('message', raw => {
    let m;

    try {
      m = JSON.parse(raw);
    } catch {
      return;
    }

    if (m.t === 'join') {
      if (ws.game && ws.ent) {
        ws.game.play(ws.ent, m.name);
        return;
      }

      const g = pick(m.room, m.rejoin === true);

      if (!g || !g.join(ws, m.name, m.sid)) {
        send(ws, { t: 'full' });
      }

    } else if (m.t === 'dir' && ws.game && ws.ent) {
      ws.game.dir(ws.ent, m.d);
    } else if (m.t === 'stop' && ws.game && ws.ent) {
      ws.game.stop(ws.ent);
    }
  });

  ws.on('close', () => {
    if (ws.game) {
      ws.game.leave(ws);
    }
  });

  ws.on('error', () => {});
});

const PORT = process.env.PORT || 8080;

server.listen(PORT, () => {
  console.log('TileSnake.io server on :' + PORT);
});
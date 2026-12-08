/* La película: todo depende de p (0..1), el progreso del scroll. */
(() => {
  const cv = document.getElementById('scene');
  const g = cv.getContext('2d');
  const bar = document.querySelector('#progress i');
  const story = document.getElementById('story');
  const beats = [...document.querySelectorAll('.beat')];
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const { rnd } = Art;

  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const ramp = (p, a, b) => { const t = clamp((p - a) / (b - a)); return t * t * (3 - 2 * t); };
  const window_ = (p, a, b, c, d) => ramp(p, a, b) * (1 - ramp(p, c, d));

  // Interpola fotogramas clave [p, v1, v2, ...]
  function key(frames, p) {
    let i = 0;
    while (i < frames.length - 2 && p > frames[i + 1][0]) i++;
    const a = frames[i], b = frames[i + 1], t = clamp((p - a[0]) / (b[0] - a[0]));
    return a.slice(1).map((v, k) => lerp(v, b[k + 1], t));
  }

  //            p    cielo arriba      cielo abajo
  const SKY = [
    [0.00, 244, 241, 234,  244, 241, 234],
    [0.20, 232, 232, 230,  246, 242, 232],
    [0.34, 233, 190, 105,  250, 238, 205],
    [0.45, 176,  72,  38,  240, 178,  96],
    [0.57,  50,  38,  48,  150,  86,  70],
    [0.66,  12,  14,  20,   52,  56,  68],
    [0.78,  16,  20,  28,   92,  96, 104],
    [0.90,   6,  12,  18,   14,  30,  40],
    [1.00,   2,   3,   5,    6,  10,  14],
  ];
  //            p    luz de nube       sombra de nube    cobertura
  const CLOUD = [
    [0.00, 255, 253, 248,  190, 186, 178,  .46],
    [0.20, 255, 253, 248,  182, 178, 174,  .50],
    [0.34, 255, 240, 200,  196, 138,  86,  .50],
    [0.45, 255, 190, 118,  104,  44,  38,  .56],
    [0.57, 168, 108,  96,   24,  16,  28,  .68],
    [0.66, 112, 118, 142,    5,   7,  13,  .72],
    [0.80, 134, 140, 156,   10,  14,  22,  .68],
    [0.90,  20,  40,  50,    4,  10,  16,  .00],
    [1.00,   6,  10,  14,    2,   3,   5,  .00],
  ];
  const ALT = [[0, 0], [.22, 2.2], [.38, 3.6], [.45, 3.8], [.55, 2.6], [.68, -3], [.8, -9], [1, -12]];

  let W = 0, H = 0, S = 1;
  function resize() {
    const dpr = Math.min(devicePixelRatio || 1, 1.75);
    W = cv.clientWidth; H = cv.clientHeight;
    cv.width = W * dpr; cv.height = H * dpr;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    S = Math.min(W / 640, H / 720);
  }
  addEventListener('resize', resize);
  resize();

  const many = (n, make) => Array.from({ length: n }, make);
  const streaks = many(110, () => ({ x: rnd(), y: rnd(), l: .05 + rnd() * .2, v: .6 + rnd() }));
  const motes = many(90, () => ({ x: rnd(), y: rnd(), r: .6 + rnd() * 2.6, v: .3 + rnd() }));
  const loose = [];   // plumas sueltas
  const drops = [];   // gotas de cera
  const spray = [];   // salpicadura
  const embers = [];  // chispas
  const smoke = [];
  const bubbles = [];
  const nearRain = many(34, () => ({ x: rnd(), y: rnd(), l: .18 + rnd() * .22, v: 2 + rnd() * 1.4 }));
  const layer = document.createElement('canvas');   // la figura aparte, para sumergirla
  const lg = layer.getContext('2d');
  let impact = -9, impactX = 0;

  /* u es el avance del scroll. El relato (w) se detiene en cada pausa para mostrar
     un plano; p es la "película" de la caída, que además se detiene durante el
     rescate (r), y en el fondo del mar cede el paso a los actos d. */
  const HOLD = .69, HOLD_LEN = .16, DEEP = 1.09, LAST = 1.49;
  //             nombre   punto del relato, cuánto scroll dura (en orden)
  const PAUSES = [
    ['hands', .773, .14], ['laugh', .862, .17],
    ['abyss', 1.2, .32], ['rider', 1.21, .2],
  ];
  const END = PAUSES.reduce((sum, [, , len]) => sum + len, LAST);
  const k = {};                       // avance de cada pausa, 0..1
  const start = {};                   // en qué punto del scroll empieza cada una
  let offset = 0;
  for (const [name, at, len] of PAUSES) { start[name] = [at + offset, len]; offset += len; }
  // punto del relato → punto del scroll
  const toScroll = w => PAUSES.reduce((u, [, at, len]) => w > at ? u + len : u, w);
  function story_(u) {
    let past = 0, w = null;
    for (const [name, at, len] of PAUSES) {
      const from = start[name][0];
      k[name] = clamp((u - from) / len);
      if (w === null && u >= from && u < from + len) w = at;
      if (u >= from + len) past += len;
    }
    return w === null ? u - past : w;
  }
  let u = 0, p = 0, r = 0, d = 0, s = 0;
  let last = performance.now(), time = 0, clock = 0, bolt = null;
  const target = () => clamp(scrollY / Math.max(1, document.documentElement.scrollHeight - innerHeight)) * END;

  function drawSky(alt) {
    const k = key(SKY, p), c = key(CLOUD, p);
    const storm = window_(p, .54, .66, .8, .86);
    const flash = bolt ? [bolt.pts[Math.min(3, bolt.pts.length - 1)][0] / W, .22, clamp(bolt.life / .3) * storm * .9] : [0, 0, 0];
    const sky = Sky.render({
      width: W, height: H,
      top: k.slice(0, 3), bottom: k.slice(3, 6),
      light: c.slice(0, 3), shade: c.slice(3, 6), cover: c[6],
      time: calm ? 0 : time, alt, flash,
      // el horizonte se tuerce mientras él gira
      roll: calm ? 0 : Math.sin(time * .5) * .09 * storm,
    });
    if (sky) { g.drawImage(sky, 0, 0, W, H); return; }
    const grad = g.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, `rgb(${k.slice(0, 3).map(Math.round)})`);
    grad.addColorStop(1, `rgb(${k.slice(3, 6).map(Math.round)})`);
    g.fillStyle = grad; g.fillRect(0, 0, W, H);
  }

  function drawSun() {
    const a = window_(p, .12, .24, .52, .64);
    if (!a) return;
    const near = ramp(p, .12, .46);
    const x = W * .5, y = lerp(-H * .04, H * .31, near) - ramp(p, .47, .64) * H * .9;
    const rad = Math.min(W, H) * lerp(.07, .31, near);
    const img = Sky.sun({ width: W, height: H, x: x / W, y: y / H, r: rad / H, time: calm ? 0 : time });
    g.save();
    g.globalAlpha = a;
    if (img) g.drawImage(img, 0, 0, W, H);
    g.restore();
  }

  // destellos de lente, delante de la figura
  function drawFlare() {
    const a = window_(p, .2, .34, .46, .52);
    if (!a || r) return;
    const near = ramp(p, .12, .46);
    const x = W * .5, y = lerp(-H * .04, H * .31, near);
    const cx = W * .5 + Math.sin(time * .3) * W * .05, cy = H * .62;
    g.save();
    g.globalCompositeOperation = 'lighter';
    for (const [k, size, alpha] of [[.45, .05, .22], [.9, .11, .12], [1.35, .035, .3], [1.8, .17, .09]]) {
      const rad = Math.min(W, H) * size;
      g.globalAlpha = a * alpha;
      g.drawImage(Art.fire, lerp(x, cx, k) - rad, lerp(y, cy, k) - rad, rad * 2, rad * 2);
    }
    // haces que pasan por delante de él
    g.globalAlpha = a;
    const sweep = calm ? 0 : time * .06;
    for (let i = 0; i < 7; i++) {
      const ang = Math.PI * (.22 + i * .095) + Math.sin(sweep * 3 + i * 2.1) * .05;
      const len = Math.hypot(W, H), half = .014 + (i % 3) * .008;
      const beam = g.createRadialGradient(x, y, 0, x, y, len * .8);
      beam.addColorStop(0, 'rgba(255,225,150,.2)'); beam.addColorStop(1, 'rgba(255,190,100,0)');
      g.fillStyle = beam;
      g.beginPath(); g.moveTo(x, y);
      g.lineTo(x + Math.cos(ang - half) * len, y + Math.sin(ang - half) * len);
      g.lineTo(x + Math.cos(ang + half) * len, y + Math.sin(ang + half) * len);
      g.fill();
    }
    // el calor lo baña todo
    g.globalAlpha = a * (.1 + Math.sin(time * 3) * .02);
    const rad = Math.max(W, H) * .8;
    g.drawImage(Art.fire, x - rad, y - rad, rad * 2, rad * 2);
    g.restore();
  }

  function drawStorm(dt) {
    const a = window_(p, .52, .64, .8, .86);
    if (!a) return;
    g.save();
    g.lineWidth = 1;
    g.strokeStyle = `rgba(220,226,238,${.38 * a})`;
    g.beginPath();
    for (const s of streaks) {
      s.y -= dt * s.v * (calm ? .2 : 1.5);
      if (s.y < -s.l) { s.y = 1; s.x = rnd(); }
      const x = s.x * W, y = s.y * H;
      g.moveTo(x, y); g.lineTo(x - s.l * H * .08, y + s.l * H);
    }
    g.stroke();
    // gotas cercanas: gruesas, rápidas y desenfocadas
    g.strokeStyle = `rgba(205,216,238,${.13 * a})`;
    g.lineWidth = 3.5;
    g.beginPath();
    for (const s of nearRain) {
      s.y -= dt * s.v * (calm ? .2 : 1);
      if (s.y < -s.l) { s.y = 1.1; s.x = rnd(); }
      g.moveTo(s.x * W, s.y * H); g.lineTo(s.x * W - s.l * H * .08, (s.y + s.l) * H);
    }
    g.stroke();

    if (!calm && !bolt && rnd() < dt * .8 * a) {
      let x = W * (rnd() < .5 ? rnd() * .3 : .7 + rnd() * .3), y = 0;
      const pts = [[x, y]];
      while (y < H * .75) { x += (rnd() - .5) * 90; y += 25 + rnd() * 55; pts.push([x, y]); }
      bolt = { pts, life: .3 };
    }
    if (bolt) {
      bolt.life -= dt;
      const f = clamp(bolt.life / .3) * a;
      g.fillStyle = `rgba(214,224,255,${f * .14})`; g.fillRect(0, 0, W, H);
      g.strokeStyle = `rgba(250,250,255,${f})`; g.lineWidth = 2.2; g.shadowColor = '#bcd0ff'; g.shadowBlur = 18;
      g.beginPath(); bolt.pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke();
      if (bolt.life <= 0) bolt = null;
    }
    g.restore();
  }

  // Posición, tamaño y giro de la pose de caída (el giro del ascenso va aparte).
  function hero() {
    const [x, y, rot, scale] = key([
      [0.00, .50, .67, -.90, 0.70],
      [0.20, .50, .54, -.90, 0.86],
      [0.40, .50, .52, -.90, 0.98],
      [0.50, .50, .50, -.90, 1.00],
      [0.57, .50, .47, -.45, 1.22],
      [0.63, .51, .50, -.05, 1.18],
      [0.76, .48, .50,  .16, 1.02],
      [0.82, .50, .54,  .02, 0.90],
      [0.87, .50, .56, -.06, 0.76],
      [0.93, .50, .68,  .28, 0.58],
      [1.00, .50, .90,  .55, 0.36],
    ], p);
    const shake = calm ? 0 : window_(p, .55, .64, .76, .82) * 7;
    const held = window_(r, 0, .3, .8, 1);
    const slip = window_(r, .6, .76, .82, 1);
    return {
      x: x * W + Math.sin(time * .9) * 10 * S + Math.sin(time * 31) * shake,
      y: lerp(y, .75, held) * H + slip * H * .17 + Math.sin(time * 1.4) * 9 * S + Math.cos(time * 27) * shake,
      rot: rot + Math.sin(time * .7) * .05,
      s: scale * S * (1 - held * .18),
      size: scale * Math.min(H * .82, W * 1.3) * (1 - held * .18),   // alto de la figura en píxeles
    };
  }

  // tiñe un cuadro con un degradado vertical, respetando su silueta
  const grades = {};
  function grade(name, img, stops, mode = 'source-atop') {
    const c = grades[name] || (grades[name] = document.createElement('canvas'));
    if (c.width !== img.width || c.height !== img.height) { c.width = img.width; c.height = img.height; }
    const k = c.getContext('2d');
    k.globalCompositeOperation = 'copy';
    k.drawImage(img, 0, 0);
    k.globalCompositeOperation = mode;
    const fill = k.createLinearGradient(0, 0, 0, c.height);
    stops.forEach(([at, color]) => fill.addColorStop(at, color));
    k.fillStyle = fill;
    k.fillRect(0, 0, c.width, c.height);
    return c;
  }

  function drawHero(g, h) {
    const fall = window_(p, .52, .63, .77, .83);
    const change = ramp(p, .527, .543);          // ocurre dentro de la nube, no se ve
    const alpha = 1 - ramp(p, .935, .985);
    const melt = ramp(p, .41, .78) * .8;

    const place = (art, x, y, rot, k, a) => {
      const [img, rw, rh] = art;
      const w = rw * h.size * k, ht = rh * h.size * k;
      g.save();
      g.translate(x, y); g.rotate(rot);
      g.globalAlpha = a;
      g.drawImage(img, -w / 2, -ht / 2, w, ht);
      g.restore();
    };

    if (change < 1) {
      const beat = calm ? 0 : Math.sin(time * 1.9);
      const fold = calm ? 0 : .045 * (1 + Math.sin(time * 1.9 + 1.4));
      const art = Hero.frame('ascenso', {
        time,
        angle: [0, 0, calm ? 0 : Math.sin(time * 1.2) * .04],
        squash: [0, 0, 0],
        turn: beat * .17,
        lag: calm ? 0 : Math.sin(time * 1.9 - 1.2) * .08,
        fold,
        wind: 0,
        melt,
      });
      const [lean] = key([[0, 0], [.2, -.07], [.4, .05], [.48, .2], [.545, .85]], p);
      // sube con cada golpe de alas
      const sunlit = ramp(p, .16, .38);
      if (art && sunlit) art[0] = grade('ascenso', art[0], [[0, `rgba(255,196,80,${.5 * sunlit})`], [.45, `rgba(255,150,70,${.16 * sunlit})`], [1, `rgba(150,70,60,${.3 * sunlit})`]]);
      if (art) place(art, h.x, h.y - beat * 8 * S, lean + Math.sin(time * .7) * .03, 1, alpha * (1 - change));
    }

    if (change > 0) {
      const beat = calm ? 0 : Math.sin(time * lerp(1.7, 4.2, fall)) * lerp(.075, .045, fall);
      const art = Hero.frame('caida', {
        time, angle: [beat, -beat * .8, 0], squash: [0, 0, 0], wind: calm ? 0 : fall, melt,
      });
      if (!art) return;
      // estela: copias que quedan arriba mientras él se desploma
      for (let i = calm ? 0 : 3; i >= 0; i--) {
        if (i && !fall) continue;
        place(art, h.x + i * 7 * fall, h.y - i * h.size * .085 * fall, h.rot, 1 - i * .025,
          alpha * change * (i ? fall * (.2 - i * .045) : 1));
      }
    }
  }

  // Atraviesa un banco de nubes: sube desde abajo mientras él cae, lo cubre por
  // completo, y al salir ya está en picada. Todo atado al scroll.
  function drawCloudBank() {
    if (p < .42 || p > .65) return;
    const img = Sky.bank({ width: W, height: H, offset: (.535 - p) * 21, time: calm ? 0 : time });
    if (img) g.drawImage(img, 0, 0, W, H);
  }

  // puntos de las alas que arden, relativos a la figura en caída (en alturas)
  const BURN = [[-.25, -.43], [-.2, -.33], [-.13, -.22], [-.22, -.28], [.3, -.14], [.24, -.08], [.2, -.2]];
  function burnPoint(h) {
    const [x, y] = BURN[rnd() * BURN.length | 0];
    const c = Math.cos(h.rot), s = Math.sin(h.rot);
    const jx = x + (rnd() - .5) * .09, jy = y + (rnd() - .5) * .09;
    return [h.x + (jx * c - jy * s) * h.size, h.y + (jx * s + jy * c) * h.size];
  }

  // resplandor y humo, detrás de la figura
  function drawBlaze(h, dt) {
    const a = window_(p, .545, .62, .765, .82);
    if (a) {
      const flick = calm ? 1 : .85 + Math.sin(time * 13) * .08 + Math.sin(time * 29) * .07;
      g.save();
      g.globalCompositeOperation = 'lighter';
      g.globalAlpha = .5 * a * flick;
      const r = h.size * .8;
      g.drawImage(Art.fire, h.x - r, h.y - h.size * .22 - r, r * 2, r * 2);
      g.restore();
    }
    if (!calm && smoke.length < 90 && rnd() < a * 38 * dt) {
      const [x, y] = burnPoint(h);
      smoke.push({ x, y, vx: (rnd() - .5) * 50, vy: -(220 + rnd() * 240), r: h.size * (.05 + rnd() * .05), life: 1, fade: .7 + rnd() * .5 });
    }
    for (let i = smoke.length - 1; i >= 0; i--) {
      const m = smoke[i];
      m.life -= dt * m.fade;
      if (m.life <= 0) { smoke.splice(i, 1); continue; }
      m.x += m.vx * dt; m.y += m.vy * dt; m.r += h.size * .2 * dt;
      g.globalAlpha = .6 * m.life * (1 - ramp(p, .76, .82));
      g.drawImage(Art.smoke, m.x - m.r, m.y - m.r, m.r * 2, m.r * 2);
    }
    g.globalAlpha = 1;
  }

  // chispas, por delante
  function drawEmbers(h, dt) {
    const a = window_(p, .46, .6, .765, .81);
    let born = calm ? 0 : a * 150 * dt;
    while (embers.length < 260 && born > rnd()) {
      born--;
      const [x, y] = burnPoint(h);
      embers.push({ x, y, vx: (rnd() - .5) * 190, vy: -(160 + rnd() * 460), life: 1, fade: .7 + rnd(), w: .8 + rnd() * 2.2, ph: rnd() * 7 });
    }
    if (!embers.length) return;
    g.save();
    g.globalCompositeOperation = 'lighter';
    g.lineCap = 'round';
    for (let i = embers.length - 1; i >= 0; i--) {
      const e = embers[i];
      e.life -= dt * e.fade;
      if (e.life <= 0 || p > .82) { embers.splice(i, 1); continue; }
      e.vx += Math.sin(time * 5 + e.ph) * 260 * dt;
      e.x += e.vx * dt; e.y += e.vy * dt;
      g.strokeStyle = `rgba(255,${90 + e.life * 140 | 0},${20 + e.life * 70 | 0},${e.life})`;
      g.lineWidth = e.w;
      g.beginPath(); g.moveTo(e.x, e.y); g.lineTo(e.x - e.vx * .028, e.y - e.vy * .028); g.stroke();
    }
    g.restore();
  }

  // El ángel baja a buscarlo: un rayo de luz abre la tormenta, se acerca en cámara
  // lenta, casi lo toca, y lo pierde.
  function touchPoint(h) {
    return [h.x - h.size * .01, h.y - h.size * .1];
  }
  const down_ = [];   // plumas que el ángel pierde al intentarlo

  function drawHeaven(h) {
    const a = window_(r, 0, .2, .72, .95);
    if (!a) return;
    const [hx, hy] = touchPoint(h);
    // el resto se oscurece para que la luz mande
    g.fillStyle = `rgba(12,10,20,${.4 * a})`;
    g.fillRect(-W, -H, W * 3, H * 3);
    g.save();
    g.globalCompositeOperation = 'lighter';
    const top = -H * .3, from = hx + W * .2;
    for (let i = 0; i < 5; i++) {
      const wide = Math.min(W, H) * (.05 + i * .055);
      const beam = g.createLinearGradient(0, top, 0, hy + H * .15);
      beam.addColorStop(0, `rgba(240,236,228,${.13 * a})`); beam.addColorStop(1, 'rgba(230,214,190,0)');
      g.fillStyle = beam;
      const sway = Math.sin(time * .9 + i) * 12;
      g.beginPath();
      g.moveTo(from - wide * .25, top); g.lineTo(from + wide * .25, top);
      g.lineTo(hx + wide + sway, hy + H * .2); g.lineTo(hx - wide + sway, hy + H * .2);
      g.fill();
    }
    g.restore();
  }

  function drawAngel(h, dt) {
    if (r <= 0 || r >= 1) { down_.length = 0; return; }
    const lost = ramp(r, .62, 1);
    const beat = calm ? 0 : Math.sin(time * 3.4);
    const art = Hero.frame('angel', { time, angle: [beat * .24, beat * .16, 0], squash: [0, 0, 0], wind: calm ? 0 : .6, melt: 0 });
    if (!art) return;
    const [raw, rw, rh] = art;
    const size = Math.min(H * .56, W * .95);
    const reach = ramp(r, 0, .44);
    const [handX, handY] = touchPoint(h);
    const gap = (1 - reach) * H * .45 + H * .012 + Math.sin(time * 2.4) * 3;
    const alpha = ramp(r, 0, .12) * (1 - ramp(r, .84, 1));
    const k = 1 - lost * .35;
    const turn = (1 - reach) * -.35 + lost * .16;
    // se coloca de modo que la punta de los dedos quede donde se busca
    const ox = -size * .027 * k, oy = -size * .47 * k;
    const x = handX + (1 - reach) * W * .24 + ox * Math.cos(turn) - oy * Math.sin(turn);
    const y = handY - gap - lost * H * .55 + ox * Math.sin(turn) + oy * Math.cos(turn);

    // color de la escena: sombra de tormenta arriba, fuego desde abajo
    const lit = grade('angel', raw, [
      [0, 'rgb(222,223,228)'], [.6, 'rgb(250,250,250)'], [1, 'rgb(255,248,240)'],
    ], 'multiply');
    const img = grade('angelCut', raw, [[0, '#000'], [1, '#000']], 'copy');
    const ic = img.getContext('2d');
    ic.globalCompositeOperation = 'copy'; ic.drawImage(lit, 0, 0);
    ic.globalCompositeOperation = 'destination-in'; ic.drawImage(raw, 0, 0);

    g.save();
    g.globalCompositeOperation = 'lighter';
    g.globalAlpha = alpha * .16;
    g.drawImage(Art.foam, x - size * .75, y - size * .75, size * 1.5, size * 1.5);
    g.restore();

    g.save();
    g.translate(x, y); g.rotate(turn);
    g.globalAlpha = alpha;
    g.shadowColor = 'rgba(255,244,228,.6)'; g.shadowBlur = 20;
    g.drawImage(img, -rw * size * k / 2, -rh * size * k / 2, rw * size * k, rh * size * k);
    g.restore();

    // el instante en que casi se tocan
    const spark = window_(r, .43, .53, .61, .68);
    if (spark) {
      const sy = handY - gap / 2, sr = size * (.09 + Math.sin(time * 9) * .01);
      g.save();
      g.globalCompositeOperation = 'lighter';
      g.globalAlpha = spark;
      g.drawImage(Art.foam, handX - sr, sy - sr, sr * 2, sr * 2);
      g.drawImage(Art.fire, handX - sr * 2.4, sy - sr * 2.4, sr * 4.8, sr * 4.8);
      g.drawImage(Art.foam, handX - sr * 4.5, sy - sr * .12, sr * 9, sr * .24);   // destello horizontal
      g.restore();
    }

    // al soltarse, el ángel deja plumas
    if (!calm && r > .56 && r < .85 && down_.length < 40 && rnd() < 22 * dt) {
      down_.push({ x: x + (rnd() - .6) * size * .5, y: y - rnd() * size * .15, vx: (rnd() - .5) * 90, vy: 20 + rnd() * 90, a: rnd() * 7, spin: (rnd() - .5) * 2.4, len: size * (.05 + rnd() * .09) });
    }
    g.globalAlpha = alpha;
    for (const f of down_) {
      f.x += (f.vx + Math.sin(time * 2 + f.a) * 30) * dt; f.y += f.vy * dt; f.a += f.spin * dt;
      Art.drawFeather(g, Art.feathers.white, f.x, f.y, f.a, f.len);
    }
    g.globalAlpha = 1;
  }

  // franjas de cine durante el rescate
  function drawBars() {
    const a = window_(r, .04, .22, .82, .98);
    if (!a) return;
    g.fillStyle = '#050308';
    g.fillRect(0, 0, W, H * .065 * a);
    g.fillRect(0, H * (1 - .065 * a), W, H * .065 * a + 1);
  }

  // líneas de vértigo que convergen hacia la figura
  function drawVertigo(h) {
    const a = window_(p, .54, .62, .76, .81);
    if (!a) return;
    const far = Math.hypot(W, H);
    const tick = calm ? 0 : Math.floor(time * 14);
    g.strokeStyle = `rgba(244,241,234,${.22 * a})`;
    g.lineWidth = 1;
    g.beginPath();
    for (let i = 0; i < 90; i++) {
      const n = Math.abs(Math.sin(i * 91.7 + tick * 12.9)) ;
      const ang = (i / 90) * Math.PI * 2;
      const from = h.size * (.62 + n * .45);
      g.moveTo(h.x + Math.cos(ang) * from, h.y + Math.sin(ang) * from);
      g.lineTo(h.x + Math.cos(ang) * far, h.y + Math.sin(ang) * far);
    }
    g.stroke();
  }

  function shed(h, dt) {
    // plumas que se arrancan y suben (él cae más rápido que ellas)
    const rate = window_(p, .41, .46, .74, .8) * (r > 0 && r < 1 ? 3 : 9) + (p < .04 ? .6 : 0);
    if (loose.length < 150 && rnd() < rate * dt) {
      const side = rnd() < .5 ? -1 : 1;
      loose.push({
        x: h.x + side * (50 + rnd() * 190) * h.s, y: h.y - (20 + rnd() * 120) * h.s,
        vx: side * (20 + rnd() * 90), vy: -(30 + rnd() * 140) * (p > .55 ? 2.4 : 1),
        a: rnd() * 7, spin: (rnd() - .5) * 3, len: (24 + rnd() * 60) * S,
        kind: rnd() < .6 ? 'white' : 'grey', ph: rnd() * 7,
      });
    }
    for (let i = loose.length - 1; i >= 0; i--) {
      const f = loose[i];
      f.x += (f.vx + Math.sin(time * 2 + f.ph) * 45) * dt;
      f.y += f.vy * dt; f.a += f.spin * dt;
      Art.drawFeather(g, Art.feathers[f.kind], f.x, f.y, f.a, f.len, f.len * .34);
      if (f.y < -90 || f.x < -90 || f.x > W + 90 || p < .03 && f.y < H * .2) loose.splice(i, 1);
    }

    // cera derretida
    if (rnd() < window_(p, .36, .43, .5, .54) * 12 * dt) {
      drops.push({ x: h.x + (rnd() - .5) * 190 * h.s, y: h.y - rnd() * 80 * h.s, v: 20 + rnd() * 60, r: 2 + rnd() * 4, life: 1.6 });
    }
    for (let i = drops.length - 1; i >= 0; i--) {
      const d = drops[i];
      d.v += 260 * dt; d.y += d.v * dt; d.life -= dt;
      if (d.life <= 0) { drops.splice(i, 1); continue; }
      g.globalAlpha = clamp(d.life);
      g.fillStyle = '#e9ab2f'; g.strokeStyle = '#6e4708'; g.lineWidth = 1;
      g.beginPath(); g.arc(d.x, d.y, d.r, 0, Math.PI); g.lineTo(d.x, d.y - d.r * 3.4); g.closePath(); g.fill(); g.stroke();
      g.globalAlpha = 1;
    }
  }

  const surface = () => lerp(H * 1.18, -H * .2, ramp(p, .76, .9));

  function waveY(x, base, i) {
    const amp = (12 + i * 2) * (1 + (1 - ramp(p, .82, .9)));
    return base + Math.sin(x * .012 + time * 1.6 + i) * amp + Math.sin(x * .031 - time * 2.1 + i * 2) * amp * .4;
  }

  function drawSea(h, dt) {
    if (p < .73) return;
    const top = surface();
    g.beginPath(); g.moveTo(0, H);
    for (let x = 0; x <= W + 12; x += 12) g.lineTo(x, waveY(x, top, 0));
    g.lineTo(W, H); g.closePath();
    const water = g.createLinearGradient(0, top, 0, top + H);
    water.addColorStop(0, 'rgba(38,66,78,.74)'); water.addColorStop(.5, 'rgba(8,20,29,.85)'); water.addColorStop(1, 'rgba(2,5,9,.96)');
    g.fillStyle = water; g.fill();

    // líneas de grabado sobre la superficie
    const fade = 1 - ramp(p, .9, .96);
    for (let i = 0; i < 16; i++) {
      const base = top + i * i * 2.3;
      if (base < -30 || base > H + 30) continue;
      g.strokeStyle = `rgba(226,236,236,${(.75 - i * .042) * fade})`;
      g.lineWidth = i ? 1 : 2.4;
      g.setLineDash(i ? [30 + i * 6, 12 + i * 3] : []);
      g.lineDashOffset = time * 20 * (i % 2 ? 1 : -1);
      g.beginPath();
      for (let x = 0; x <= W + 12; x += 12) {
        const y = waveY(x, base, i);
        x ? g.lineTo(x, y) : g.moveTo(x, y);
      }
      g.stroke();
    }
    g.setLineDash([]);

    // haces de luz y burbujas bajo el agua
    const deep = ramp(p, .84, .9);
    if (deep) {
      g.save();
      g.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 6; i++) {
        const x = W * (i + .3) / 6 + Math.sin(time * .4 + i * 2) * 40;
        const ray = g.createLinearGradient(0, 0, 0, H * .8);
        ray.addColorStop(0, `rgba(120,180,190,${.1 * deep * (1 - ramp(p, .92, 1))})`); ray.addColorStop(1, 'rgba(120,180,190,0)');
        g.fillStyle = ray;
        g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 50, 0); g.lineTo(x - 60, H * .8); g.lineTo(x - 180, H * .8); g.fill();
      }
      g.restore();
      g.strokeStyle = `rgba(205,232,236,${.55 * deep * (1 - .8 * ramp(p, .935, .98))})`; g.lineWidth = 1;
      for (const m of motes) {
        m.y -= dt * m.v * .09;
        if (m.y < 0) { m.y = 1; m.x = rnd(); }
        g.beginPath(); g.arc(m.x * W + Math.sin(time * 2 + m.v * 9) * 7, m.y * H, m.r * 1.4, 0, 7); g.stroke();
      }
    }

  }

  // La entrada al agua: sobre la superficie se ve nítido; debajo, ondula, se tiñe
  // del color de la profundidad y se pierde en lo oscuro.
  function drawSinking(h, dt) {
    const k = cv.width / W;
    if (layer.width !== cv.width || layer.height !== cv.height) { layer.width = cv.width; layer.height = cv.height; }
    lg.setTransform(1, 0, 0, 1, 0, 0);
    lg.clearRect(0, 0, layer.width, layer.height);
    lg.setTransform(k, 0, 0, k, 0, 0);
    drawHero(lg, h);

    const top = surface();
    const wave = (from) => {
      g.beginPath(); g.moveTo(0, from);
      for (let x = 0; x <= W + 12; x += 12) g.lineTo(x, waveY(x, top, 0));
      g.lineTo(W, from); g.closePath();
    };
    g.save(); wave(-H); g.clip(); g.drawImage(layer, 0, 0, W, H); g.restore();

    drawSea(h, dt);

    const depth = ramp(p, .83, .975);
    lg.setTransform(1, 0, 0, 1, 0, 0);
    lg.globalCompositeOperation = 'source-atop';
    lg.fillStyle = `rgba(9,34,48,${.28 + depth * .66})`;
    lg.fillRect(0, 0, layer.width, layer.height);
    lg.globalCompositeOperation = 'source-over';

    g.save(); wave(H * 2); g.clip();
    const step = 5;
    for (let y = Math.max(0, top - 40); y < H; y += step) {
      const bend = calm ? 0 : (Math.sin(y * .034 + time * 2.6) + Math.sin(y * .083 - time * 3.7) * .5) * (4 + depth * 9);
      g.drawImage(layer, 0, y * k, layer.width, step * k, bend, y, W, step + .6);
    }
    g.restore();
  }

  function drawWaterFx(h, dt) {
    if (p < .74) { impact = -9; spray.length = 0; bubbles.length = 0; return; }
    const top = surface();
    const under = h.y + h.size * .25 > top;

    if (under && impact < 0) {
      impact = time; impactX = h.x;
      for (let i = 0; i < (calm ? 30 : 320); i++) {
        const crown = i % 3 === 0;
        spray.push({
          x: h.x + (rnd() - .5) * h.size * (crown ? .6 : .22), y: top,
          vx: (rnd() - .5) * (crown ? 760 : 240), vy: -(crown ? 150 + rnd() * 430 : 260 + rnd() * 760),
          r: .8 + rnd() * rnd() * 5,
        });
      }
      for (let i = 0; i < (calm ? 20 : 150); i++) {
        bubbles.push({ x: h.x + (rnd() - .5) * h.size * .5, y: top + rnd() * h.size * .5, r: 1 + rnd() * rnd() * 7, v: 40 + rnd() * 150, ph: rnd() * 7 });
      }
    }
    if (!under) impact = -9;

    // destello blanco y ondas del golpe
    const age = time - impact;
    if (impact >= 0 && age < 2.2) {
      const t = age / 2.2;
      g.save();
      g.globalAlpha = Math.max(0, 1 - age * 2.2) * .85;
      const r = h.size * (.35 + age);
      g.drawImage(Art.foam, impactX - r, top - r * .55, r * 2, r * 1.1);
      g.strokeStyle = '#dcebee';
      for (let i = 0; i < 3; i++) {
        const grow = Math.max(0, t - i * .12);
        if (!grow) continue;
        g.globalAlpha = (1 - t) * .8;
        g.lineWidth = 2.5 - i * .6;
        g.beginPath(); g.ellipse(impactX, top, grow * h.size * 1.5, grow * h.size * .22, 0, 0, Math.PI * 2); g.stroke();
      }
      g.restore();
    }

    g.strokeStyle = 'rgba(238,246,244,.9)';
    g.lineCap = 'round';
    for (let i = spray.length - 1; i >= 0; i--) {
      const s = spray[i];
      s.vy += 1100 * dt; s.x += s.vx * dt; s.y += s.vy * dt;
      if (s.vy > 0 && s.y > top) { spray.splice(i, 1); continue; }
      g.lineWidth = s.r;
      g.beginPath(); g.moveTo(s.x, s.y); g.lineTo(s.x - s.vx * .018, s.y - s.vy * .018); g.stroke();
    }

    // él sigue soltando aire mientras se hunde
    if (under && rnd() < (1 - ramp(p, .93, .97)) * 34 * dt) {
      bubbles.push({ x: h.x + (rnd() - .5) * h.size * .2, y: h.y + rnd() * h.size * .18, r: 1 + rnd() * 4, v: 50 + rnd() * 90, ph: rnd() * 7 });
    }
    g.lineWidth = 1;
    g.globalAlpha = 1 - ramp(p, .935, .975);
    for (let i = bubbles.length - 1; i >= 0; i--) {
      const b = bubbles[i];
      b.y -= b.v * dt;
      if (b.y < Math.max(top, -10)) { bubbles.splice(i, 1); continue; }
      const x = b.x + Math.sin(time * 3 + b.ph) * 8;
      g.strokeStyle = 'rgba(200,232,238,.6)';
      g.beginPath(); g.arc(x, b.y, b.r, 0, 7); g.stroke();
      g.fillStyle = 'rgba(235,250,252,.7)';
      g.beginPath(); g.arc(x - b.r * .35, b.y - b.r * .35, b.r * .25, 0, 7); g.fill();
    }
    g.globalAlpha = 1;
  }

  function drawFinish() {
    const vig = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * .35, W / 2, H / 2, Math.max(W, H) * .75);
    vig.addColorStop(0, 'rgba(0,0,0,0)'); // el borde oscuro se retira cuando la página vuelve a ser blanca
    vig.addColorStop(1, `rgba(0,0,0,${(.14 + ramp(p, .5, .7) * .4) * (1 - ramp(d, .3, .31) * .75)})`);
    g.fillStyle = vig; g.fillRect(0, 0, W, H);
    const ox = calm ? 0 : (time * 530) % 256 | 0, oy = calm ? 0 : (time * 370) % 256 | 0;
    g.fillStyle = g.createPattern(Art.grain, 'repeat');
    g.save(); g.translate(-ox, -oy); g.fillRect(0, 0, W + 256, H + 256); g.restore();
  }

  function updateText() {
    // texto claro cuando el fondo se oscurece
    story.classList.toggle('night', u > .57);
    story.style.color = u > .57 ? '#f4f1ea' : '#14110f';
    story.style.textShadow = u > .57 ? '0 1px 12px rgba(0,0,0,.8)' : '0 0 14px rgba(246,242,232,.9)';
    for (const el of beats) {
      // los textos se miden en el relato, o dentro de una pausa (data-pause, 0..1)
      const own = start[el.dataset.pause];
      const place = v => own ? own[0] + v * own[1] : toScroll(v);
      const from = place(+el.dataset.from), to = place(+el.dataset.to);
      const a = window_(u, from - .02, from + .012, to - .012, to + .02);
      el.style.opacity = a;
      el.style.setProperty('--a', a);   // las líneas del capítulo entran una tras otra
      el.style.visibility = a > .01 ? 'visible' : 'hidden';
      el.style.transform = `translateY(${(1 - a) * (u < from + .02 ? 30 : -30)}px)`;
      // las palabras del oráculo aparecen una a una, al ritmo del scroll
      const words = el.querySelectorAll('.word');
      words.forEach((word, i) => {
        const step = +el.dataset.step || .007;
        const t = calm ? 1 : ramp(u, from + i * step, from + i * step + .022);
        word.style.opacity = t;
        word.style.filter = t < 1 ? `blur(${(1 - t) * 9}px)` : 'none';
        word.style.transform = `translateY(${(1 - t) * 18}px)`;
      });
    }
    bar.style.transform = `scaleY(${u / END})`;
  }

  function frame(now) {
    const real = Math.min(.05, (now - last) / 1000);
    last = now;
    const dt = real * (1 - .82 * window_(r, .3, .48, .62, .72));
    time += dt;
    clock += real;   // las pausas no van en cámara lenta
    u += (target() - u) * (1 - Math.exp(-real * 5));
    const w = story_(u);
    p = w < HOLD ? w : w < HOLD + HOLD_LEN ? HOLD : Math.min(.93, w - HOLD_LEN);
    r = clamp((w - HOLD) / HOLD_LEN);
    d = clamp((w - DEEP) / .4);
    s = k.rider;

    const [alt] = key(ALT, p);
    const h = hero();
    // la cámara se acerca a las manos
    const zoom = calm ? 1 : 1 + .17 * window_(r, .28, .52, .62, .8);
    const [fx, fy] = touchPoint(h);
    g.save();
    g.translate(fx, fy); g.scale(zoom, zoom); g.translate(-fx, -fy);
    drawSky(alt);
    drawSun();
    drawStorm(dt);
    drawVertigo(h);
    drawHeaven(h);
    drawBlaze(h, dt);
    const wet = p >= .74;
    if (!wet) drawHero(g, h);
    drawEmbers(h, dt);
    drawAngel(h, dt);
    g.restore();
    drawBars();
    drawFlare();
    shed(h, dt);
    drawCloudBank();
    if (wet) drawSinking(h, dt);
    drawWaterFx(h, dt);
    Deep.draw(g, { width: W, height: H, d, k: k.abyss, time, calm });
    Moments.drawHands(g, { width: W, height: H, k: k.hands, time: clock, calm });
    if (k.hands > 0 && k.hands < 1) drawBars();
    Moments.drawLaugh(g, { width: W, height: H, k: k.laugh, time: clock, calm });
    Acts.draw(g, { width: W, height: H, s, time: clock, calm });
    drawFinish();
    updateText();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  document.getElementById('again').addEventListener('click', () => scrollTo({ top: 0, behavior: calm ? 'auto' : 'smooth' }));
})();

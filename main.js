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
  const clouds = many(26, (_, i) => ({ x: rnd(), y: rnd(), z: .15 + (i / 26) * 1.15, v: i % 3 }));
  const streaks = many(110, () => ({ x: rnd(), y: rnd(), l: .05 + rnd() * .2, v: .6 + rnd() }));
  const motes = many(90, () => ({ x: rnd(), y: rnd(), r: .6 + rnd() * 2.6, v: .3 + rnd() }));
  const loose = [];   // plumas sueltas
  const drops = [];   // gotas de cera
  const spray = [];   // salpicadura

  let p = 0, last = performance.now(), time = 0, bolt = null, wasUnder = false;
  const target = () => clamp(scrollY / Math.max(1, document.documentElement.scrollHeight - innerHeight));

  function drawSky() {
    const k = key(SKY, p);
    const grad = g.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, `rgb(${k[0] | 0},${k[1] | 0},${k[2] | 0})`);
    grad.addColorStop(1, `rgb(${k[3] | 0},${k[4] | 0},${k[5] | 0})`);
    g.fillStyle = grad; g.fillRect(0, 0, W, H);
  }

  function drawSun() {
    const a = window_(p, .12, .24, .52, .64);
    if (!a) return;
    const near = ramp(p, .12, .44);
    const x = W * .5, y = lerp(-H * .05, H * .34, near) - ramp(p, .46, .64) * H * .9;
    const r = Math.min(W, H) * lerp(.06, .3, near);
    g.save(); g.globalAlpha = a; g.translate(x, y);
    const halo = g.createRadialGradient(0, 0, r * .5, 0, 0, r * 4);
    halo.addColorStop(0, 'rgba(255,214,120,.85)'); halo.addColorStop(1, 'rgba(255,190,90,0)');
    g.fillStyle = halo; g.fillRect(-r * 4, -r * 4, r * 8, r * 8);
    g.rotate(time * .035 + p * 2);
    g.strokeStyle = '#9a6a1c';
    for (let i = 0; i < 144; i++) {
      const ang = (i / 144) * Math.PI * 2, long = i % 2 ? 1.75 : i % 4 ? 2.6 : 3.8;
      const pulse = 1 + Math.sin(time * 2 + i) * .04;
      g.lineWidth = i % 4 ? .7 : 1.4;
      g.beginPath();
      g.moveTo(Math.cos(ang) * r * 1.14, Math.sin(ang) * r * 1.14);
      g.lineTo(Math.cos(ang) * r * long * pulse, Math.sin(ang) * r * long * pulse);
      g.stroke();
    }
    g.fillStyle = '#f6c65a'; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill();
    g.lineWidth = .9;
    for (let i = 1; i < 12; i++) { g.beginPath(); g.arc(-r * .02 * i, -r * .02 * i, r * (i / 12), -.3, 2.2); g.stroke(); }
    g.lineWidth = 2; g.beginPath(); g.arc(0, 0, r, 0, 7); g.stroke();
    g.restore();
  }

  // Nubes en parallax. front = capa que pasa delante de la figura.
  function drawClouds(alt, front) {
    const storm = ramp(p, .52, .64);
    const gone = 1 - ramp(p, .82, .87);
    const heat = 1 - window_(p, .28, .36, .46, .54) * .6;
    for (const c of clouds) {
      if ((c.z > 1) !== front) continue;
      const w = (180 + c.z * 520) * Math.max(.7, W / 1300);
      const range = H + w;
      const y = ((((c.y * range + alt * H * c.z * .55) % range) + range) % range) - w * .5;
      const x = (((c.x + time * .004 * c.z) % 1) * (W + w)) - w;
      // las nubes delanteras se mantienen a los lados para no tapar la figura
      const fx = front ? (c.x < .5 ? c.x * .5 * W - w * .72 : W - w * .28 - (1 - c.x) * .5 * W) : x;
      const base = (front ? .85 : .25 + c.z * .65) * gone * heat;
      for (const [set, a] of [[Art.clouds.light, 1 - storm], [Art.clouds.storm, storm]]) {
        if (a * base < .01) continue;
        g.globalAlpha = a * base;
        g.drawImage(set[c.v], fx, y, w, w * .5);
      }
    }
    g.globalAlpha = 1;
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

    if (!calm && !bolt && rnd() < dt * .5 * a) {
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
      [0.85, .50, .54, -.08, 0.85],
      [0.94, .50, .80,  .45, 0.50],
      [1.00, .50, 1.15, .60, 0.35],
    ], p);
    const shake = calm ? 0 : window_(p, .55, .64, .76, .82) * 7;
    return {
      x: x * W + Math.sin(time * .9) * 10 * S + Math.sin(time * 31) * shake,
      y: y * H + Math.sin(time * 1.4) * 9 * S + Math.cos(time * 27) * shake,
      rot: rot + Math.sin(time * .7) * .05,
      s: scale * S,
      size: scale * Math.min(H * .82, W * 1.3),   // alto de la figura en píxeles
    };
  }

  // copia de la figura teñida de luz dorada
  const tint = document.createElement('canvas');
  const tg = tint.getContext('2d');
  function lit(img) {
    tint.width = img.width >> 1; tint.height = img.height >> 1;
    tg.drawImage(img, 0, 0, tint.width, tint.height);
    tg.globalCompositeOperation = 'source-in';
    tg.fillStyle = '#fff0c4';
    tg.fillRect(0, 0, tint.width, tint.height);
    return tint;
  }

  function drawHero(h) {
    const fall = window_(p, .52, .63, .79, .86);
    // de una pose a otra: primero se vuelve luz, ahí se funden las siluetas, y emerge la otra
    const change = ramp(p, .49, .58);
    const glow = window_(p, .43, .52, .55, .65);
    const alpha = 1 - ramp(p, .9, .98);
    const melt = ramp(p, .41, .78) * .8;

    const place = (art, x, y, rot, k, a) => {
      const [img, rw, rh] = art;
      const w = rw * h.size * k, ht = rh * h.size * k;
      g.save();
      g.translate(x, y); g.rotate(rot);
      g.globalAlpha = a;
      g.drawImage(img, -w / 2, -ht / 2, w, ht);
      if (glow > .01) {
        g.globalAlpha = a * glow;
        g.shadowColor = '#ffd778'; g.shadowBlur = 40 * glow;
        g.drawImage(lit(img), -w / 2, -ht / 2, w, ht);
      }
      g.restore();
    };

    if (change < 1) {
      const beat = calm ? 0 : Math.sin(time * 1.9);
      const fold = calm ? 0 : .045 * (1 + Math.sin(time * 1.9 + 1.4));
      const art = Hero.frame('ascenso', {
        time,
        angle: [beat * .13, -beat * .13, calm ? 0 : Math.sin(time * 1.2) * .04],
        squash: [fold, fold, 0],
        wind: 0,
        melt,
      });
      const [lean] = key([[0, 0], [.2, -.07], [.4, .05], [.48, .25], [.59, 1.15]], p);
      // sube con cada golpe de alas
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

  // destello del sol que esconde el cambio de pose
  function drawFlash(h) {
    const a = window_(p, .43, .52, .55, .66) * (calm ? .4 : .7);
    if (!a) return;
    const r = h.size * 1.1;
    const light = g.createRadialGradient(h.x, h.y, 0, h.x, h.y, r);
    light.addColorStop(0, `rgba(255,250,232,${a})`);
    light.addColorStop(.45, `rgba(255,214,120,${a * .85})`);
    light.addColorStop(1, 'rgba(255,180,80,0)');
    g.fillStyle = light;
    g.fillRect(0, 0, W, H);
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
    const rate = window_(p, .41, .46, .74, .8) * 26 + (p < .04 ? .6 : 0);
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
      Art.drawFeather(g, Art.feathers[f.kind], f.x, f.y, f.a, f.len, f.len * .26);
      if (f.y < -90 || f.x < -90 || f.x > W + 90 || p < .03 && f.y < H * .2) loose.splice(i, 1);
    }

    // cera derretida
    if (rnd() < window_(p, .36, .43, .54, .6) * 34 * dt) {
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
    if (p < .73) { wasUnder = false; return; }
    const top = surface();
    const under = h.y > top;
    if (under && !wasUnder) {
      for (let i = 0; i < (calm ? 20 : 130); i++) {
        spray.push({ x: h.x + (rnd() - .5) * 150, y: top, vx: (rnd() - .5) * 420, vy: -rnd() * 620, r: 1 + rnd() * 4 });
      }
    }
    wasUnder = under;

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
      g.strokeStyle = `rgba(205,232,236,${.55 * deep})`; g.lineWidth = 1;
      for (const m of motes) {
        m.y -= dt * m.v * .09;
        if (m.y < 0) { m.y = 1; m.x = rnd(); }
        g.beginPath(); g.arc(m.x * W + Math.sin(time * 2 + m.v * 9) * 7, m.y * H, m.r * 1.4, 0, 7); g.stroke();
      }
    }

    g.fillStyle = '#eef3f1';
    for (let i = spray.length - 1; i >= 0; i--) {
      const s = spray[i];
      s.vy += 900 * dt; s.x += s.vx * dt; s.y += s.vy * dt;
      if (s.vy > 0 && s.y > top) { spray.splice(i, 1); continue; }
      g.beginPath(); g.arc(s.x, s.y, s.r, 0, 7); g.fill();
    }

    // lo único que queda: una pluma
    const end = ramp(p, .93, .99);
    if (end) {
      g.globalAlpha = end;
      const len = 150 * Math.max(.7, S);
      Art.drawFeather(g, Art.feathers.white, W / 2 - len / 2 + Math.sin(time * .5) * 24, H * .66 + Math.sin(time * .8) * 12, Math.sin(time * .6) * .3, len);
      g.globalAlpha = 1;
    }
  }

  function drawFinish() {
    const vig = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * .35, W / 2, H / 2, Math.max(W, H) * .75);
    vig.addColorStop(0, 'rgba(0,0,0,0)'); vig.addColorStop(1, `rgba(0,0,0,${.14 + ramp(p, .5, .7) * .4})`);
    g.fillStyle = vig; g.fillRect(0, 0, W, H);
    const ox = calm ? 0 : (time * 530) % 256 | 0, oy = calm ? 0 : (time * 370) % 256 | 0;
    g.fillStyle = g.createPattern(Art.grain, 'repeat');
    g.save(); g.translate(-ox, -oy); g.fillRect(0, 0, W + 256, H + 256); g.restore();
  }

  function updateText() {
    // texto claro cuando el fondo se oscurece
    story.style.color = p > .5 ? '#f4f1ea' : '#14110f';
    story.style.textShadow = p > .5 ? '0 1px 12px rgba(0,0,0,.8)' : '0 0 14px rgba(246,242,232,.9)';
    for (const el of beats) {
      const from = +el.dataset.from, to = +el.dataset.to;
      const a = window_(p, from - .02, from + .012, to - .012, to + .02);
      el.style.opacity = a;
      el.style.visibility = a > .01 ? 'visible' : 'hidden';
      el.style.transform = `translateY(${(1 - a) * (p < from + .02 ? 30 : -30)}px)`;
    }
    bar.style.transform = `scaleY(${p})`;
  }

  function frame(now) {
    const dt = Math.min(.05, (now - last) / 1000);
    last = now; time += dt;
    p += (target() - p) * (1 - Math.exp(-dt * 5));

    const [alt] = key(ALT, p);
    const h = hero();
    drawSky();
    drawSun();
    drawClouds(alt, false);
    drawStorm(dt);
    drawVertigo(h);
    drawHero(h);
    drawFlash(h);
    shed(h, dt);
    drawClouds(alt, true);
    drawSea(h, dt);
    drawFinish();
    updateText();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  document.getElementById('again').addEventListener('click', () => scrollTo({ top: 0, behavior: calm ? 'auto' : 'smooth' }));
})();

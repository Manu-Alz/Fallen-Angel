/* Planos de pintura: destellos antes del rescate, la orilla, la espuma y la mirada.
   Cada uno depende de su propio avance k (0..1). */
const Shots = (() => {
  const clamp = v => Math.min(1, Math.max(0, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const ramp = (v, a, b) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
  let seed = 71;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const sheet = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

  const load = src => { const img = new Image(); img.onload = () => { img.ready = true; }; img.src = src; return img; };
  const art = {
    sword: load('assets/espada.webp'), fight: load('assets/lucha.png'), hands: load('assets/manos-cielo.webp'),
    shore: load('assets/acantilado.webp'), foam: load('assets/espuma.webp'), eyes: load('assets/mirada.png'),
  };

  const specks = Array.from({ length: 150 }, () => ({ x: rnd(), y: rnd(), r: .5 + rnd() * 1.9, v: .3 + rnd(), ph: rnd() * 7 }));

  function glow(g, x, y, r, rgb, a) {
    const grad = g.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, `rgba(${rgb},${a})`); grad.addColorStop(1, `rgba(${rgb},0)`);
    g.fillStyle = grad; g.fillRect(x - r, y - r, r * 2, r * 2);
  }

  // partículas: dx, dy son la deriva por segundo, en pantallas
  function drift(g, W, H, time, dx, dy, color, alpha, streak = 0) {
    g.save();
    g.globalAlpha = alpha;
    g.fillStyle = g.strokeStyle = color;
    for (const s of specks) {
      const x = (((s.x + time * dx * s.v) % 1) + 1) % 1 * W;
      const y = (((s.y + time * dy * s.v) % 1) + 1) % 1 * H + Math.sin(time * 1.3 + s.ph) * 9;
      if (streak) {
        g.lineWidth = s.r * .6;
        g.beginPath(); g.moveTo(x, y); g.lineTo(x - dx * streak * W * s.v, y - dy * streak * H * s.v); g.stroke();
      } else { g.beginPath(); g.arc(x, y, s.r, 0, 7); g.fill(); }
    }
    g.restore();
  }

  // los mismos colores muy desenfocados, para llenar la pantalla detrás del cuadro
  const hazes = new Map(), softs = new Map();
  function backdrop(g, img, W, H, shade) {
    let h = hazes.get(img);
    if (!h) { h = sheet(96, 120); const c = h.getContext('2d'); c.filter = 'blur(5px)'; c.drawImage(img, -8, -8, 112, 136); hazes.set(img, h); }
    const s = Math.max(W / 96, H / 120) * 1.12;
    g.drawImage(h, (W - 96 * s) / 2, (H - 120 * s) / 2, 96 * s, 120 * s);
    g.fillStyle = `rgba(8,6,6,${shade})`; g.fillRect(0, 0, W, H);
  }
  // el cuadro con los costados difuminados
  function feather(img) {
    let c = softs.get(img);
    if (c) return c;
    c = sheet(img.width, img.height);
    const k = c.getContext('2d');
    k.drawImage(img, 0, 0);
    k.globalCompositeOperation = 'destination-in';
    const side = k.createLinearGradient(0, 0, img.width, 0);
    side.addColorStop(0, 'rgba(0,0,0,0)'); side.addColorStop(.12, '#000'); side.addColorStop(.88, '#000'); side.addColorStop(1, 'rgba(0,0,0,0)');
    k.fillStyle = side; k.fillRect(0, 0, img.width, img.height);
    softs.set(img, c);
    return c;
  }

  // coloca img de modo que el punto (fx, fy), de 0 a 1, quede en (x, y) a esa escala
  function place(g, img, source, fx, fy, scale, x, y) {
    const w = img.width * scale, h = img.height * scale;
    const left = x - fx * w, top = y - fy * h;
    g.drawImage(source, left, top, w, h);
    return (px, py) => [left + px * w, top + py * h];
  }
  // llena la pantalla sin dejar huecos
  function cover(g, img, W, H, fx, fy, zoom) {
    const scale = Math.max(W / img.width, H / img.height) * zoom;
    const w = img.width * scale, h = img.height * scale;
    const left = Math.min(0, Math.max(W - w, W / 2 - fx * w)), top = Math.min(0, Math.max(H - h, H / 2 - fy * h));
    g.drawImage(img, left, top, w, h);
    return { at: (px, py) => [left + px * w, top + py * h], left, top, w, h };
  }

  function floor(g, W, H, alpha = .82) {
    const grad = g.createLinearGradient(0, H * .58, 0, H);
    grad.addColorStop(0, 'rgba(6,5,6,0)'); grad.addColorStop(1, `rgba(6,5,6,${alpha})`);
    g.fillStyle = grad; g.fillRect(0, H * .58, W, H * .42);
  }

  /* ---------- tres destellos mientras cae: soberbia, lucha, caída ---------- */
  const CUTS = [
    { img: 'sword', fy: [.5, .36], zoom: [1.35, 1.04] },
    { img: 'fight', fy: [.3, .46], zoom: [1.3, 1], paper: true },
    { img: 'hands', fy: [.62, .42], zoom: [1.05, 1.3] },
  ];
  function flash(g, W, H, k, time, calm) {
    const n = Math.min(2, Math.floor(k * 3)), t = k * 3 - n;
    const cut = CUTS[n], img = art[cut.img];
    if (!img.ready) return;
    if (cut.paper) { g.fillStyle = '#d9d0bd'; g.fillRect(0, 0, W, H); glow(g, W / 2, H * .4, Math.max(W, H) * .6, '255,250,235', .9); }
    else backdrop(g, img, W, H, .45);

    const zoom = calm ? 1 : lerp(cut.zoom[0], cut.zoom[1], 1 - Math.pow(1 - t, 3));
    const fit = Math.min(H / img.height * (cut.paper ? .94 : 1.04), W / img.width * (W > H ? 1 : 1.25));
    const fy = calm ? .5 : lerp(cut.fy[0], cut.fy[1], t);
    const jolt = calm ? 0 : (1 - ramp(t, 0, .35)) * 14;
    const x = W / 2 + Math.sin(time * 47) * jolt, y = H * .5 + Math.cos(time * 39) * jolt;
    g.save();
    if (cut.paper) g.globalCompositeOperation = 'multiply';
    const source = cut.paper ? img : feather(img);
    place(g, img, source, .5, fy, fit * zoom, x, y);
    // imagen fantasma que se desprende, como un recuerdo
    if (!calm) {
      g.globalAlpha = (1 - ramp(t, 0, .6)) * .4;
      place(g, img, source, .5, fy, fit * zoom * (1.06 + t * .1), x + jolt * 2, y);
    }
    g.restore();
    drift(g, W, H, time, -.03, -.45, cut.paper ? '#3a2c22' : '#f4e8d4', .35, .06);

    // fogonazo en cada corte
    const burst = calm ? 0 : 1 - ramp(t, 0, .2);
    if (burst) { g.fillStyle = `rgba(255,246,228,${burst})`; g.fillRect(0, 0, W, H); }
  }

  /* ---------- la orilla: alguien todavía le tiende la mano ---------- */
  function shore(g, W, H, k, time, calm) {
    const img = art.shore;
    if (!img.ready) return;
    backdrop(g, img, W, H, .35);
    const t = calm ? 1 : ramp(k, 0, .85);
    const unit = Math.max(H / img.height, Math.min(W / img.width, H / img.height * 1.4));
    const scale = unit * lerp(2.05, 1.04, t);
    const at = place(g, img, feather(img), lerp(.74, .5, t), lerp(.37, .5, t), scale, W / 2, H / 2);
    // el temporal: rocío que sube de las rompientes y un resplandor en el horizonte
    const [hx, hy] = at(.8, .575);
    g.save(); g.globalCompositeOperation = 'lighter';
    glow(g, hx, hy, 260 * scale, '255,214,170', .16 + (calm ? 0 : Math.sin(time * 1.1) * .05));
    g.restore();
    drift(g, W, H, time, -.16, -.035, '#eef4f2', .55, .09);
    const [sx, sy] = at(.72, .86);
    if (!calm) {
      for (let i = 0; i < 90; i++) {
        const s = specks[i], life = (time * s.v * .8 + s.x) % 1;
        g.globalAlpha = (1 - life) * .8;
        g.fillStyle = '#fff';
        g.beginPath(); g.arc(sx + (s.y - .5) * 420 * scale - life * 60, sy - Math.sin(life * Math.PI) * s.r * 62 * scale, s.r, 0, 7); g.fill();
      }
      g.globalAlpha = 1;
    }
    floor(g, W, H);
  }

  /* ---------- la espuma: el mar lo recibe ---------- */
  function foam(g, W, H, k, time, calm) {
    const img = art.foam;
    if (!img.ready) return;
    const t = calm ? 1 : ramp(k, 0, 1);
    const view = cover(g, img, W, H, lerp(.35, .6, t), lerp(.78, .52, t), lerp(1.3, 1.04, t));
    // el agua ondula arriba y abajo; el rostro queda quieto
    if (!calm) {
      for (const [from, to] of [[0, .22], [.74, 1]]) {
        for (let y = from; y < to; y += .008) {
          const edge = from ? ramp(y, from, from + .1) : 1 - ramp(y, to - .1, to);
          const bend = Math.sin(y * 62 + time * 1.9) * 7 * edge;
          g.drawImage(img, 0, y * img.height, img.width, img.height * .009, view.left + bend, view.top + y * view.h, view.w, view.h * .009 + .6);
        }
      }
    }
    g.save(); g.globalCompositeOperation = 'lighter';
    glow(g, W * (.2 + .6 * t), H * .1, Math.max(W, H) * .55, '170,220,225', .18);
    g.restore();
    drift(g, W, H, time, .012, -.04, '#ffffff', .6);
    floor(g, W, H, .7);
  }

  /* ---------- la mirada: abre los ojos ---------- */
  function eyes(g, W, H, k, time, calm) {
    const img = art.eyes;
    g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
    if (!img.ready) return;
    const open = calm ? 1 : ramp(k, .08, .42);
    const t = calm ? .5 : ramp(k, .05, 1);
    const view = cover(g, img, W, H, .565, .6, lerp(1.02, 1.28, t));
    // sombra que se retira y deja los ojos para el final
    g.fillStyle = `rgba(0,0,0,${.65 * (1 - open)})`; g.fillRect(0, 0, W, H);
    const rage = ramp(k, .45, .75) * (calm ? 1 : .85 + Math.sin(time * 4) * .15);
    g.save(); g.globalCompositeOperation = 'lighter';
    for (const [px, py] of [[.478, .592], [.708, .628]]) {
      const [x, y] = view.at(px, py);
      glow(g, x, y, view.w * .06, '255,60,30', .32 * rage);
      glow(g, x, y, view.w * .014, '215,235,255', .45 * rage);
    }
    g.restore();
    drift(g, W, H, time, .01, -.07, '#ff7a3c', .55 * rage);
    // los párpados: dos franjas negras que se separan desde la mirada
    const [, line] = view.at(.5, .61);
    const gapUp = lerp(2, line + H * .1, open), gapDown = lerp(2, H - line + H * .1, open);
    for (const [from, to] of [[line - gapUp, line - gapUp - H], [line + gapDown, line + gapDown + H]]) {
      const lid = g.createLinearGradient(0, from, 0, from + Math.sign(to - from) * H * .14);
      lid.addColorStop(0, 'rgba(0,0,0,0)'); lid.addColorStop(1, '#000');
      g.fillStyle = lid; g.fillRect(0, Math.min(from, to), W, Math.abs(to - from));
    }
    floor(g, W, H, .75);
  }

  const SCENES = { flash, shore, foam, eyes };

  function draw(g, name, { width: W, height: H, k, time, calm }) {
    if (k <= 0 || k >= 1) return;
    const hard = name === 'flash';   // los destellos entran y salen de golpe
    g.save();
    g.globalAlpha = hard ? ramp(k, 0, .02) * (1 - ramp(k, .95, 1)) : ramp(k, 0, .13) * (1 - ramp(k, .87, 1));
    SCENES[name](g, W, H, k, time, calm);
    g.restore();
  }

  return { draw, names: Object.keys(SCENES) };
})();

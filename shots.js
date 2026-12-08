/* Destellos de pintura antes del rescate. Dependen de su avance k (0..1). */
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

  const SCENES = { flash };

  function draw(g, name, { width: W, height: H, k, time, calm }) {
    if (k <= 0 || k >= 1) return;
    g.save();
    g.globalAlpha = ramp(k, 0, .02) * (1 - ramp(k, .95, 1));   // entran y salen de golpe
    SCENES[name](g, W, H, k, time, calm);
    g.restore();
  }

  return { draw, names: Object.keys(SCENES) };
})();

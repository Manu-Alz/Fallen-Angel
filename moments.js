/* Dos pausas dentro de la caída: las manos que casi se tocan y la risa al caer.
   Cada una depende de su propio avance (0..1). */
const Moments = (() => {
  const clamp = v => Math.min(1, Math.max(0, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const ramp = (v, a, b) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
  let seed = 57;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const sheet = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

  const load = src => { const img = new Image(); img.onload = () => { img.ready = true; }; img.src = src; return img; };
  const hands = load('assets/manos.webp');
  const flight = load('assets/vuelo.webp');

  const dust = Array.from({ length: 120 }, () => ({ x: rnd(), y: rnd(), r: .5 + rnd() * 1.7, v: .2 + rnd(), ph: rnd() * 7 }));
  const plumes = Array.from({ length: 14 }, () => ({ x: rnd(), y: rnd(), v: .03 + rnd() * .05, a: rnd() * 7, spin: (rnd() - .5) * 1.4, len: .02 + rnd() * .05 }));

  function glow(g, x, y, r, rgb, a) {
    const grad = g.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, `rgba(${rgb},${a})`); grad.addColorStop(1, `rgba(${rgb},0)`);
    g.fillStyle = grad; g.fillRect(x - r, y - r, r * 2, r * 2);
  }

  function motes(g, W, H, time, speed, alpha) {
    g.save();
    g.globalCompositeOperation = 'lighter';
    g.fillStyle = '#ffd58c';
    for (const m of dust) {
      const y = (((m.y - time * m.v * speed) % 1) + 1) % 1;
      g.globalAlpha = alpha * (.3 + .7 * Math.abs(Math.sin(time * m.v * 2 + m.ph)));
      g.beginPath(); g.arc(m.x * W + Math.sin(time * .6 + m.ph) * 18, y * H, m.r, 0, 7); g.fill();
    }
    g.restore();
  }

  /* ---------- las manos: se recortan una vez, en coordenadas del lienzo 676x1200 ---------- */
  // contornos trazados sobre una ampliación (escala .743, origen en cada [x0, 500])
  const trace = (x0, pts) => pts.map(([x, y]) => [x0 + x * .743, 500 + y * .743]);
  const LEFT = trace(0, [[-6, 112], [30, 100], [60, 85], [110, 69], [140, 51], [165, 44], [200, 47], [240, 56], [280, 57], [322, 61], [335, 79], [362, 89], [387, 99], [408, 124], [431, 151], [420, 158], [400, 147], [382, 132], [387, 150], [395, 175], [400, 192], [381, 194], [369, 172], [364, 164], [372, 190], [380, 194], [364, 195], [350, 167], [343, 145], [334, 152], [333, 161], [343, 175], [340, 189], [322, 190], [314, 200], [300, 198], [298, 180], [308, 170], [290, 160], [260, 147], [240, 151], [218, 137], [190, 124], [166, 132], [142, 162], [102, 193], [62, 218], [22, 243], [-6, 260]]);
  const RIGHT = trace(320, [[11, 135], [24, 124], [60, 113], [95, 106], [113, 110], [133, 96], [165, 90], [200, 83], [240, 73], [265, 66], [300, 64], [340, 55], [380, 42], [420, 29], [446, 24], [486, 20], [486, 164], [444, 162], [400, 160], [350, 157], [300, 154], [272, 157], [258, 172], [237, 188], [216, 198], [197, 194], [196, 216], [188, 242], [174, 248], [163, 232], [166, 205], [168, 194], [159, 192], [153, 202], [148, 227], [142, 255], [128, 259], [126, 235], [123, 255], [108, 258], [101, 228], [103, 197], [93, 192], [90, 177], [108, 163], [122, 154], [116, 144], [95, 140], [60, 142], [30, 149], [13, 146]]);

  let cut = null;
  function prepare() {
    const path = (c, pts) => { c.beginPath(); pts.forEach(([x, y], i) => c[i ? 'lineTo' : 'moveTo'](x, y)); c.closePath(); };
    const piece = pts => {
      const out = sheet(676, 1200), c = out.getContext('2d');
      c.filter = 'blur(.7px)'; c.fillStyle = '#000'; path(c, pts); c.fill(); c.filter = 'none';
      c.globalCompositeOperation = 'source-in';
      c.drawImage(hands, 0, 0, 676, 1200);
      return out;
    };
    // el cielo sin manos: el hueco se rellena con las nubes cálidas de más abajo
    const patch = sheet(676, 1200), p = patch.getContext('2d');
    p.filter = 'blur(7px)'; p.fillStyle = p.strokeStyle = '#000'; p.lineWidth = 16; p.lineJoin = 'round';
    for (const pts of [LEFT, RIGHT]) { path(p, pts); p.fill(); p.stroke(); }
    p.filter = 'none';
    p.globalCompositeOperation = 'source-in';
    p.drawImage(hands, 0, -185, 676, 1200);
    const sky = sheet(676, 1200), s = sky.getContext('2d');
    s.drawImage(hands, 0, 0, 676, 1200);
    s.drawImage(patch, 0, 0);
    cut = { sky, left: piece(LEFT), right: piece(RIGHT) };
  }

  function drawHands(g, { width: W, height: H, k, time, calm }) {
    if (k <= 0 || k >= 1 || !hands.ready) return;
    if (!cut) prepare();
    const wide = W / 676;                     // los brazos siempre llegan a los bordes
    const push = calm ? 1 : 1 + ramp(k, .1, .85) * .07;
    const meet = [318, 603];                  // el hueco entre los dos índices
    const at = (img, dx, dy, scale) => g.drawImage(img, W / 2 - meet[0] * scale + dx, H * .47 - meet[1] * scale + dy, 676 * scale, 1200 * scale);

    g.save();
    g.globalAlpha = ramp(k, 0, .09) * (1 - ramp(k, .91, 1));
    g.fillStyle = '#6b4a2a'; g.fillRect(0, 0, W, H);
    const sky = Math.max(wide, H / 1000) * 1.06 * push;
    at(cut.sky, calm ? 0 : Math.sin(time * .17) * 8, 0, sky);

    // se buscan, quedan a un suspiro, y él cae
    const apart = calm ? 0 : 1 - ramp(k, .04, .6);
    const fall = calm ? 0 : ramp(k, .72, 1);
    const shiver = calm ? 0 : Math.sin(time * 9) * 1.1 * ramp(k, .5, .62) * (1 - fall);
    const s = wide * push;
    at(cut.left, -apart * W * .16 - fall * W * .07 + shiver, apart * H * .05 + fall * fall * H * .3, s);
    at(cut.right, apart * W * .16 + fall * W * .03 - shiver, -apart * H * .05 - fall * H * .04, s);

    const near = ramp(k, .5, .66) * (1 - ramp(k, .72, .8));
    if (near) {
      const x = W / 2, y = H * .47, r = Math.min(W, H) * (.07 + (calm ? 0 : Math.sin(time * 7) * .006));
      g.globalCompositeOperation = 'lighter';
      glow(g, x, y, r * 2.6, '255,214,140', .55 * near);
      glow(g, x, y, r * .55, '255,250,230', .9 * near);
      g.globalCompositeOperation = 'source-over';
    }
    motes(g, W, H, time, .012, .45 * ramp(k, 0, .2));
    g.restore();

    // fogonazo al entrar y al salir: el corte queda limpio
    const flash = ramp(k, 0, .05) * (1 - ramp(k, .05, .17)) + ramp(k, .84, .95) * (1 - ramp(k, .95, 1));
    if (flash) { g.save(); g.globalCompositeOperation = 'lighter'; glow(g, W / 2, H * .47, Math.hypot(W, H) * .65, '255,226,170', .9 * flash); g.restore(); }
  }

  /* ---------- la risa: la pintura de la caída dentro de la columna de luz ---------- */
  let soft = null, haze = null;
  function drawLaugh(g, { width: W, height: H, k, time, calm }) {
    if (k <= 0 || k >= 1 || !flight.ready) return;
    if (!soft) {
      const fw = 736, fh = 1308;
      soft = sheet(fw, fh);
      const c = soft.getContext('2d');
      c.drawImage(flight, 0, 0, fw, fh);
      c.globalCompositeOperation = 'destination-in';
      const side = c.createLinearGradient(0, 0, fw, 0);
      side.addColorStop(0, 'rgba(0,0,0,0)'); side.addColorStop(.22, '#000'); side.addColorStop(.78, '#000'); side.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = side; c.fillRect(0, 0, fw, fh);
      haze = sheet(37, 65);
      haze.getContext('2d').drawImage(flight, 0, 0, 37, 65);
    }
    g.save();
    g.globalAlpha = ramp(k, 0, .12) * (1 - ramp(k, .88, 1));
    g.fillStyle = '#1c1206'; g.fillRect(0, 0, W, H);
    const cover = Math.max(W / 37, H / 65) * 1.1;
    g.drawImage(haze, (W - 37 * cover) / 2, (H - 65 * cover) / 2, 37 * cover, 65 * cover);

    // la cámara baja desde la luz hasta él
    const t = calm ? 1 : ramp(k, .02, .75);
    const scale = Math.max(H / 1000, Math.min(W / 736, H / 760)) * lerp(1.18, 1, t);
    const fy = lerp(430, 640, t);
    const x = W / 2 - 368 * scale, y = H * .45 - fy * scale + (calm ? 0 : Math.sin(time * .8) * 5);
    g.drawImage(soft, x, y, 736 * scale, 1308 * scale);

    // la luz respira, y un anillo de oro la rodea
    const lx = x + 345 * scale, ly = y + 195 * scale;
    const beat = calm ? 1 : .85 + Math.sin(time * 1.7) * .15;
    g.globalCompositeOperation = 'lighter';
    glow(g, lx, ly, 260 * scale, '255,214,130', .38 * beat);
    for (let i = 0; i < 9; i++) {
      const spread = (i - 4) * 52 * scale + Math.sin(time * .5 + i * 1.9) * 18;
      const beam = g.createLinearGradient(0, ly, 0, ly + 1000 * scale);
      beam.addColorStop(0, `rgba(255,208,120,${.075 * beat})`); beam.addColorStop(1, 'rgba(255,180,80,0)');
      g.fillStyle = beam;
      g.beginPath(); g.moveTo(lx - 5, ly); g.lineTo(lx + 5, ly);
      g.lineTo(lx + spread + 34 * scale, ly + 1000 * scale); g.lineTo(lx + spread - 34 * scale, ly + 1000 * scale);
      g.fill();
    }
    g.strokeStyle = `rgba(232,172,70,${.65 * ramp(k, .2, .6)})`; g.lineWidth = 1.4;
    g.beginPath(); g.arc(lx, ly + 70 * scale, 230 * scale, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * ramp(k, .15, .65)); g.stroke();
    g.globalCompositeOperation = 'source-over';

    // plumas que suben mientras él cae
    if (!calm) {
      for (const f of plumes) {
        const py = (((f.y - time * f.v) % 1) + 1) % 1;
        Art.drawFeather(g, Art.feathers.grey, f.x * W, py * H, f.a + time * f.spin, f.len * H);
      }
    }
    motes(g, W, H, time, .05, .7);

    const floor = g.createLinearGradient(0, H * .55, 0, H);
    floor.addColorStop(0, 'rgba(14,8,2,0)'); floor.addColorStop(1, 'rgba(14,8,2,.88)');
    g.fillStyle = floor; g.fillRect(0, H * .55, W, H * .45);
    g.restore();
  }

  // los recortes de las manos, para usarlas en el monumento
  const pieces = () => { if (!cut && hands.ready) prepare(); return cut; };

  return { drawHands, drawLaugh, pieces };
})();

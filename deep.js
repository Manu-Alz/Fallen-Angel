/* Lo que pasa después de la caída: el fondo del mar, el reflejo y el monumento.
   draw() depende de d (0..1), el avance desde que el mar se lo traga;
   mirror() depende de k (0..1), la pausa en la que toca su reflejo. */
const Deep = (() => {
  const clamp = v => Math.min(1, Math.max(0, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const ramp = (v, a, b) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
  let seed = 91;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const sheet = (w, h) => {
    const c = document.createElement('canvas');
    c.width = Math.max(2, Math.round(w)); c.height = Math.max(2, Math.round(h));
    return [c, c.getContext('2d')];
  };

  const motes = Array.from({ length: 130 }, () => ({ x: rnd(), y: rnd(), r: .5 + rnd() * 1.8, v: .2 + rnd(), ph: rnd() * 7 }));

  function glow(g, x, y, r, rgb, a) {
    const grad = g.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, `rgba(${rgb},${a})`); grad.addColorStop(1, `rgba(${rgb},0)`);
    g.fillStyle = grad; g.fillRect(x - r, y - r, r * 2, r * 2);
  }

  // una figura de Hero teñida de un color; cada nombre tiene su lienzo
  const dyes = {};
  function dye(name, art, color) {
    const [img] = art;
    const [c, f] = dyes[name] || (dyes[name] = sheet(2, 2));
    if (c.width !== img.width || c.height !== img.height) { c.width = img.width; c.height = img.height; }
    f.globalCompositeOperation = 'copy';
    f.drawImage(img, 0, 0);
    f.globalCompositeOperation = 'source-atop';
    f.fillStyle = color;
    f.fillRect(0, 0, c.width, c.height);
    return c;
  }
  const put = (g, img, art, x, y, size, rot = 0) => {
    g.save(); g.translate(x, y); g.rotate(rot);
    g.drawImage(img, -art[1] * size / 2, -art[2] * size / 2, art[1] * size, art[2] * size);
    g.restore();
  };

  const diver = (time, melt) => Hero.frame('caida', { time, angle: [Math.sin(time * .8) * .05, -Math.sin(time * .8) * .04, 0], squash: [0, 0, 0], wind: .25, melt });

  function water(g, W, H, time) {
    const grad = g.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, '#0c2f3d'); grad.addColorStop(.55, '#061a24'); grad.addColorStop(1, '#010609');
    g.fillStyle = grad; g.fillRect(0, 0, W, H);
    g.save(); g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 9; i++) {
      const x = W * (i / 8) + Math.sin(time * .35 + i * 1.7) * 60;
      const ray = g.createLinearGradient(0, 0, 0, H * .95);
      ray.addColorStop(0, `rgba(90,200,200,${.08 + .04 * Math.sin(time + i)})`); ray.addColorStop(1, 'rgba(90,200,200,0)');
      g.fillStyle = ray;
      g.beginPath(); g.moveTo(x, -10); g.lineTo(x + 40, -10); g.lineTo(x - 40, H); g.lineTo(x - 190, H); g.fill();
    }
    g.restore();
  }

  function bubbles(g, W, H, time, alpha) {
    g.save(); g.globalAlpha = alpha;
    g.strokeStyle = 'rgba(190,232,235,.45)'; g.lineWidth = 1;
    for (const m of motes) {
      const y = (((m.y - time * m.v * .03) % 1) + 1) % 1;
      g.beginPath(); g.arc(m.x * W + Math.sin(time + m.v * 9) * 6, y * H, m.r, 0, 7); g.stroke();
    }
    g.restore();
  }

  /* ---------- el reflejo: baja la mano y otra mano sube a buscarla ---------- */
  let scene = null;
  const shards = [];
  function breakUp() {
    // triángulos que cubren la pantalla (en 0..1), para romper el espejo
    const cols = 7, rows = 6;
    const pts = [];
    for (let y = 0; y <= rows; y++) for (let x = 0; x <= cols; x++) {
      const edge = x === 0 || y === 0 || x === cols || y === rows;
      pts.push([x / cols + (edge ? 0 : (rnd() - .5) * .1), y / rows + (edge ? 0 : (rnd() - .5) * .11)]);
    }
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
      const a = pts[y * (cols + 1) + x], b = pts[y * (cols + 1) + x + 1], c = pts[(y + 1) * (cols + 1) + x], d = pts[(y + 1) * (cols + 1) + x + 1];
      for (const tri of [[a, b, c], [b, d, c]]) {
        const mid = [(tri[0][0] + tri[1][0] + tri[2][0]) / 3, (tri[0][1] + tri[1][1] + tri[2][1]) / 3];
        shards.push({ tri, mid, late: Math.hypot(mid[0] - .5, mid[1] - .5) * .45, spin: (rnd() - .5) * 2.6, push: .5 + rnd() });
      }
    }
  }

  function reflection(g, W, H, k, time, calm) {
    water(g, W, H, time);
    const line = H * .52;
    const size = Math.min(H * .66, W * 1.15);
    const meet = calm ? 1 : ramp(k, .04, .48);
    const turned = ramp(k, .5, .72);                    // el oro lo recorre
    const gap = (1 - meet) * H * .17 + 2 + (calm ? 0 : Math.sin(time * 1.6) * 2 * (1 - turned));
    // la punta de los dedos está en (.052, .49) del alto de la figura
    const x = W / 2 - size * .052, y = line - gap - size * .49;

    const art = diver(time, .12);
    if (!art) return;
    const above = dye('above', art, `rgba(${lerp(20, 255, turned) | 0},${lerp(60, 196, turned) | 0},${lerp(76, 100, turned) | 0},.42)`);

    // el otro, del lado de abajo: de mármol y oro, ondulando
    const [img, g2] = dyes.below || (dyes.below = sheet(2, 2));
    if (img.width !== Math.round(W) || img.height !== Math.round(H)) { img.width = Math.round(W); img.height = Math.round(H); }
    g2.clearRect(0, 0, W, H);
    g2.save(); g2.translate(0, line * 2); g2.scale(1, -1);
    put(g2, dye('gold', art, 'rgba(255,198,104,.58)'), art, x, y, size);
    g2.restore();
    g.save();
    g.globalAlpha = .55 + .45 * Math.max(meet * .6, turned);
    for (let row = Math.round(line); row < H; row += 4) {
      const depth = (row - line) / (H - line);
      const bend = calm ? 0 : Math.sin(row * .06 - time * 2.4) * (1.5 + depth * 13) * (1 - turned * .6);
      g.drawImage(img, 0, row, img.width, 4, bend, row, W, 4.6);
    }
    g.restore();

    g.save();
    if (turned) { g.shadowColor = `rgba(255,200,110,${turned})`; g.shadowBlur = 34; }
    put(g, above, art, x, y, size);
    g.restore();

    // la superficie del espejo
    g.save();
    g.globalCompositeOperation = 'lighter';
    const touch = ramp(k, .45, .52);
    const skin = g.createLinearGradient(0, 0, W, 0);
    skin.addColorStop(0, 'rgba(120,220,220,0)'); skin.addColorStop(.5, `rgba(${touch ? '255,224,160' : '150,225,225'},${.35 + .5 * touch})`); skin.addColorStop(1, 'rgba(120,220,220,0)');
    g.fillStyle = skin; g.fillRect(0, line - 1, W, 2);
    if (touch) {
      const burst = ramp(k, .47, .8);
      for (let i = 0; i < 4; i++) {
        const ring = clamp(burst * 1.5 - i * .17);
        if (!ring) continue;
        g.strokeStyle = `rgba(255,214,140,${(1 - ring) * .9})`; g.lineWidth = 2.4 - i * .4;
        g.beginPath(); g.ellipse(W / 2, line, ring * W * .6, ring * H * .1, 0, 0, 7); g.stroke();
      }
      const r = size * (.12 + burst * .5);
      glow(g, W / 2, line, r * 2, '255,196,100', .6 * touch);
      glow(g, W / 2, line, r * .35, '255,248,225', touch);
      g.globalAlpha = touch * (1 - ramp(k, .72, .85) * .5);
      g.drawImage(Art.foam, W / 2 - r * 5, line - r * .08, r * 10, r * .16);
    }
    g.restore();
    bubbles(g, W, H, time, 1 - turned * .6);
  }

  function mirror(g, { width: W, height: H, k, time, calm }) {
    if (k <= 0 || k >= 1) return;
    const crack = calm ? 0 : ramp(k, .76, 1);
    g.save();
    g.globalAlpha = ramp(k, 0, .08);
    if (!crack) {
      reflection(g, W, H, k, time, calm);
      if (calm) { g.fillStyle = `rgba(4,3,3,${ramp(k, .9, 1)})`; g.fillRect(0, 0, W, H); }
      g.restore();
      return;
    }
    if (!shards.length) breakUp();
    if (!scene) scene = sheet(W, H);
    const [c, s] = scene;
    if (c.width !== Math.round(W) || c.height !== Math.round(H)) { c.width = Math.round(W); c.height = Math.round(H); }
    reflection(s, W, H, k, time, calm);

    // el espejo estalla: detrás solo quedan la noche y las chispas
    g.fillStyle = '#040303'; g.fillRect(0, 0, W, H);
    g.save(); g.globalCompositeOperation = 'lighter';
    glow(g, W / 2, H * .52, Math.max(W, H) * .5 * (1 - crack * .5), '255,170,70', .7 * (1 - crack));
    g.fillStyle = '#ffca78';
    g.globalAlpha = 1 - crack;
    for (const m of motes) {
      const dist = crack * m.v * Math.max(W, H) * .55;
      g.beginPath(); g.arc(W / 2 + Math.cos(m.ph) * dist, H * .52 + Math.sin(m.ph) * dist, m.r * 1.5, 0, 7); g.fill();
    }
    g.restore();
    for (const piece of shards) {
      const t = clamp((crack - piece.late * .5) / (1 - piece.late * .5));
      const e = t * t;
      const mx = piece.mid[0] * W, my = piece.mid[1] * H;
      g.save();
      g.globalAlpha = 1 - ramp(t, .6, 1);
      g.translate(mx + (mx - W / 2) * e * 1.7 * piece.push, my + (my - H * .52) * e * 1.7 * piece.push + e * H * .2);
      g.rotate(piece.spin * e);
      g.scale(1 + e * .35, (1 + e * .35) * (1 - Math.abs(Math.sin(t * piece.spin * 2)) * .4));
      g.translate(-mx, -my);
      g.beginPath();
      piece.tri.forEach(([px, py], i) => g[i ? 'lineTo' : 'moveTo'](px * W, py * H));
      g.closePath();
      g.strokeStyle = `rgba(255,232,190,${Math.min(1, crack * 5) * (1 - t)})`; g.lineWidth = 1.4; g.stroke();
      g.clip();
      g.drawImage(c, 0, 0, W, H);
      g.restore();
    }
    g.restore();
  }

  /* ---------- el monumento: la piedra se acuerda de cómo volar ---------- */
  function pedestal(g, W, H, top, width, fade) {
    const x = W / 2;
    const block = (y, w, h) => {
      const grad = g.createLinearGradient(x - w / 2, 0, x + w / 2, 0);
      grad.addColorStop(0, '#1b1210'); grad.addColorStop(.3, '#6d5244'); grad.addColorStop(.52, '#4a362d'); grad.addColorStop(1, '#120c0b');
      g.fillStyle = grad; g.fillRect(x - w / 2, y, w, h);
      g.fillStyle = 'rgba(255,206,140,.55)'; g.fillRect(x - w / 2, y, w, 2);
    };
    block(top, width * 1.14, width * .07);
    block(top + width * .07, width, H);
    block(top + width * .52, width * 1.2, width * .08);
    block(top + width * .6, width * 1.4, H);

    // la inscripción, tallada
    g.save();
    g.globalAlpha = fade;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    const carve = (text, y, size) => {
      g.font = `700 ${size}px Cinzel, Georgia, serif`;
      g.fillStyle = 'rgba(10,6,4,.9)'; g.fillText(text, x - 1, y - 1.5, width * .9);
      g.fillStyle = '#d9a957'; g.fillText(text, x, y, width * .9);
    };
    carve('I C A R V S', top + width * .21, width * .13);
    carve('CECIDIT · VT · VOLARET', top + width * .37, width * .056);
    g.restore();
  }

  function monument(g, W, H, d, time, calm) {
    const rise = calm ? 0 : ramp(d, .8, .98);        // despega
    const wake = ramp(d, .72, .86);                  // la piedra se agrieta
    const tilt = calm ? 1 : ramp(d, .31, .58);       // la cámara sube desde la inscripción
    const sky = Sky.render({
      width: W, height: H,
      top: [20, 14, 26], bottom: [lerp(140, 232, wake), lerp(70, 140, wake), 48],
      light: [255, lerp(190, 222, wake), 140], shade: [34, 18, 28],
      cover: lerp(.66, .46, wake), time, alt: time * .02 + tilt * 1.4 + rise * 3, roll: 0, flash: [0, 0, 0],
    });
    if (sky) g.drawImage(sky, 0, 0, W, H);
    else { g.fillStyle = '#4a2418'; g.fillRect(0, 0, W, H); }

    const size = Math.min(H * .62, W * 1.05);
    const top = H * .76;                              // donde apoya los pies
    const width = Math.min(W * .72, H * .56);
    const lift = rise * H * .3;

    g.save();
    // al principio la cámara está baja y cerca de la piedra
    const zoom = lerp(1.35, 1, tilt);
    g.translate(W / 2, H * .5); g.scale(zoom, zoom); g.translate(-W / 2, -H * .5 - (1 - tilt) * H * .24);

    const cy = top - size * .47 - lift;
    const k = 1 - rise * .22;
    g.save();
    g.globalCompositeOperation = 'lighter';
    const heart = size * (.55 + wake * .45);
    glow(g, W / 2, cy - size * .08, heart * 1.3, '255,170,80', .32 + wake * .3);
    glow(g, W / 2, cy - size * .08, heart * .45, '255,236,190', .3 + wake * .45);
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2 + (calm ? 0 : time * .05), len = Math.hypot(W, H);
      const half = .022 + (i % 3) * .016;
      const ray = g.createRadialGradient(W / 2, cy, 0, W / 2, cy, len * .6);
      ray.addColorStop(0, `rgba(255,208,130,${.1 + wake * .15})`); ray.addColorStop(1, 'rgba(255,180,90,0)');
      g.fillStyle = ray;
      g.beginPath(); g.moveTo(W / 2, cy);
      g.lineTo(W / 2 + Math.cos(a - half) * len, cy + Math.sin(a - half) * len);
      g.lineTo(W / 2 + Math.cos(a + half) * len, cy + Math.sin(a + half) * len);
      g.fill();
    }
    g.restore();

    g.save();
    g.globalAlpha *= 1 - ramp(d, .8, .88);        // la piedra queda atrás
    pedestal(g, W, H, top, width, g.globalAlpha);
    g.restore();

    // él: piedra primero, carne y oro cuando despierta
    const beat = calm ? 0 : Math.sin(time * 2.1) * wake;
    const art = Hero.frame('ascenso', {
      time, angle: [0, 0, 0], squash: [0, 0, 0],
      turn: beat * .2, lag: calm ? 0 : Math.sin(time * 2.1 - 1.2) * .09 * wake, fold: .05 * wake * (1 + beat), wind: 0, melt: 0,
    });
    if (art) {
      const stone = 1 - wake;
      const skin = dye('statue', art, `rgba(${lerp(255, 96, stone) | 0},${lerp(208, 70, stone) | 0},${lerp(130, 60, stone) | 0},${lerp(.2, .46, stone)})`);
      g.save();
      g.shadowColor = `rgba(255,196,100,${.7 + wake * .3})`; g.shadowBlur = 16 + wake * 34;
      put(g, skin, art, W / 2, cy, size * k);
      g.restore();
    }
    // esquirlas de la piedra que se desprende
    if (wake && !calm) {
      g.fillStyle = '#7a5d4c';
      for (let i = 0; i < 60; i++) {
        const m = motes[i], t = clamp((d - .73 - m.x * .1) / .2);
        if (!t || t === 1) continue;
        const px = W / 2 + (m.x - .5) * size * .6 + (m.x - .5) * t * size * .7;
        const py = top - m.y * size * .8 - lift * .3 + t * t * H * .7;
        g.save(); g.translate(px, py); g.rotate(m.ph + t * 7 * m.v);
        g.beginPath(); g.moveTo(-m.r * 3, -m.r); g.lineTo(m.r * 3, -m.r * 2); g.lineTo(m.r, m.r * 3); g.fill();
        g.restore();
      }
    }
    g.restore();

    reaching(g, W, H, ramp(d, .5, .68) * (1 - ramp(d, .9, 1) * .45), time, rise, calm);

    // plumas y polvo de oro que lo siguen
    if (rise && !calm) {
      for (let i = 0; i < 22; i++) {
        const m = motes[i + 60], t = (time * .12 * m.v + m.y) % 1;
        g.globalAlpha = rise * (1 - t);
        Art.drawFeather(g, Art.feathers.white, W / 2 + (m.x - .5) * W * .5 + Math.sin(time + m.ph) * 20, H * (.35 + t * .7), m.ph + time * (m.v - .6), 18 + m.r * 18);
      }
      g.globalAlpha = 1;
    }
    g.save(); g.globalCompositeOperation = 'lighter'; g.fillStyle = '#ffca78';
    for (const m of motes) {
      const y = (((m.y - time * m.v * .03) % 1) + 1) % 1;
      g.globalAlpha = .25 + .5 * Math.abs(Math.sin(time * m.v + m.ph));
      g.beginPath(); g.arc(m.x * W + Math.sin(time * .5 + m.ph) * 16, y * H, m.r, 0, 7); g.fill();
    }
    g.restore();

    // sombra abajo para la última frase
    const floor = g.createLinearGradient(0, H * .6, 0, H);
    floor.addColorStop(0, 'rgba(8,4,4,0)'); floor.addColorStop(1, `rgba(8,4,4,${.55 + .4 * ramp(d, .82, .9)})`);
    g.fillStyle = floor; g.fillRect(0, H * .6, W, H * .4);
  }

  // las manos de la pintura, ahora en sombra, tendidas hacia él desde abajo
  const shadows = {};
  function reaching(g, W, H, a, time, rise, calm) {
    const pieces = Moments.pieces();
    if (!a || !pieces) return;
    for (const side of ['left', 'right']) {
      if (shadows[side]) continue;
      const [c, s] = sheet(676, 1200);
      s.drawImage(pieces[side], 0, 0);
      s.globalCompositeOperation = 'source-atop';
      s.fillStyle = 'rgba(12,5,5,.9)'; s.fillRect(0, 0, 676, 1200);
      shadows[side] = c;
    }
    const list = [   // [lado, x, escala, inclinación, retraso]
      ['left', .07, .9, .3, .2], ['right', .93, 1, -.3, 0], ['right', .22, .7, -.05, .5],
      ['left', .79, .72, .08, .35], ['left', .33, .5, .22, .7], ['right', .68, .52, -.2, .6],
    ];
    for (const [side, px, big, lean, late] of list) {
      const t = ramp(a, late * .5, .5 + late * .5);
      if (!t) continue;
      const scale = Math.min(H, W * 1.1) * .0012 * big;
      const tip = side === 'left' ? [316, 612] : [330, 604];
      const sway = calm ? 0 : Math.sin(time * 1.1 + late * 9);
      g.save();
      g.translate(W * px + sway * 6, H - 300 * scale * t + (1 - t) * H * .25 - rise * 14 * big);
      g.rotate((side === 'left' ? -Math.PI / 2 : Math.PI / 2) + lean + sway * .025);
      g.shadowColor = 'rgba(255,170,80,.75)'; g.shadowBlur = 12;
      g.drawImage(shadows[side], -tip[0] * scale, -tip[1] * scale, 676 * scale, 1200 * scale);
      g.restore();
    }
  }

  /* ---------- montaje ---------- */
  function draw(g, { width: W, height: H, d, time, calm }) {
    if (d <= 0) return;
    g.save();
    if (d < .3005) {
      // sigue hundiéndose; el reflejo lo espera más abajo
      g.globalAlpha = ramp(d, 0, .1);
      water(g, W, H, time);
      const art = diver(time, .2);
      if (art) put(g, dye('sink', art, 'rgba(12,52,66,.42)'), art, W / 2 + Math.sin(time * .5) * 12, lerp(H * .3, H * .46, d / .3), Math.min(H, W * 1.5) * .46, Math.sin(time * .4) * .08 + (1 - d / .3) * .5);
      bubbles(g, W, H, time, 1);
    } else {
      g.fillStyle = '#040303'; g.fillRect(0, 0, W, H);
      g.globalAlpha = ramp(d, .3, .37);
      monument(g, W, H, d, time, calm);
    }
    g.restore();
  }

  return { draw, mirror };
})();

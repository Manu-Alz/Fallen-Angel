/* Los actos del fondo: Atlántida, Poseidón, el abismo que se invierte y Roma.
   Todo depende de d (0..1), el avance desde que el mar se lo traga. */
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

  /* ---------- arquitectura (se dibuja una vez por tamaño de pantalla) ---------- */

  // columna estriada con capitel; broken la deja trunca
  function column(g, x, base, w, h, body, line, broken) {
    const top = base - h;
    const grad = g.createLinearGradient(x - w / 2, 0, x + w / 2, 0);
    grad.addColorStop(0, body[0]); grad.addColorStop(.38, body[1]); grad.addColorStop(1, body[2]);
    g.fillStyle = grad;
    g.beginPath();
    g.moveTo(x - w * .52, base); g.lineTo(x - w * .44, top);
    if (broken) { for (let i = 1; i < 6; i++) g.lineTo(x - w * .44 + (w * .88 * i) / 6, top + (rnd() - .3) * w); }
    g.lineTo(x + w * .44, top); g.lineTo(x + w * .52, base);
    g.fill();
    g.strokeStyle = line; g.lineWidth = Math.max(.6, w * .025);
    for (let i = -3; i <= 3; i++) {
      g.beginPath(); g.moveTo(x + i * w * .13, base); g.lineTo(x + i * w * .11, top + w * .35); g.stroke();
    }
    g.fillStyle = grad;
    g.fillRect(x - w * .68, base - w * .18, w * 1.36, w * .26);
    if (broken) return;
    g.fillRect(x - w * .6, top - w * .12, w * 1.2, w * .22);
    g.fillRect(x - w * .74, top - w * .34, w * 1.48, w * .22);
    for (const side of [-1, 1]) { g.beginPath(); g.arc(x + side * w * .55, top - w * .02, w * .17, 0, 7); g.stroke(); }
  }

  function temple(g, x, base, width, colH, body, line, ruined) {
    const n = 6, cw = width / (n * 2.1);
    for (let i = 0; i < 3; i++) {
      g.fillStyle = body[i === 1 ? 1 : 0];
      g.fillRect(x - width / 2 - cw * (3 - i), base + i * cw * .35, width + cw * (6 - 2 * i), cw * .4);
    }
    for (let i = 0; i < n; i++) {
      const cx = x - width / 2 + (width * i) / (n - 1);
      const broken = ruined && (i === 4 || i === 5);
      column(g, cx, base, cw, broken ? colH * (.3 + rnd() * .35) : colH, body, line, broken);
    }
    const top = base - colH - cw * .34, right = ruined ? x + width * .2 : x + width / 2 + cw;
    g.fillStyle = body[1];
    g.fillRect(x - width / 2 - cw, top - cw * .8, right - (x - width / 2 - cw), cw * .8);
    g.beginPath();
    g.moveTo(x - width / 2 - cw * 1.3, top - cw * .8);
    g.lineTo(x, top - cw * .8 - width * .17);
    g.lineTo(right, top - cw * .8 - (ruined ? width * .11 : 0));
    g.lineTo(right, top - cw * .8);
    g.fill();
    g.strokeStyle = line; g.stroke();
  }

  function dome(g, x, base, r, body, line) {
    g.fillStyle = body[0];
    g.fillRect(x - r * 1.1, base - r * .7, r * 2.2, r * .7);
    const grad = g.createLinearGradient(x - r, 0, x + r, 0);
    grad.addColorStop(0, body[0]); grad.addColorStop(.35, body[1]); grad.addColorStop(1, body[2]);
    g.fillStyle = grad;
    g.beginPath(); g.arc(x, base - r * .7, r, Math.PI, 0); g.fill();
    g.strokeStyle = line;
    for (let i = -3; i <= 3; i++) {
      g.beginPath(); g.ellipse(x, base - r * .7, Math.abs(i) * r / 3.4 + .1, r, 0, Math.PI, 0); g.stroke();
    }
  }

  let W = 0, H = 0, atlantis = [], rome = [];

  function build(w, h) {
    W = w; H = h; seed = 91;
    const tall = H * 1.5;

    // Atlántida: tres planos, de lejos (azul tenue) a cerca (casi negro)
    atlantis = [
      { z: .45, body: ['#12333f', '#1c4a56', '#0e2a35'], line: 'rgba(110,190,190,.25)' },
      { z: .72, body: ['#0d252f', '#1a3d47', '#08181f'], line: 'rgba(120,200,196,.3)' },
      { z: 1.0, body: ['#050f14', '#0f252c', '#02080b'], line: 'rgba(130,210,200,.28)' },
    ].map((l, i) => {
      const [c, g] = sheet(W, tall);
      const base = tall * (.62 + i * .12), u = Math.min(W, H * 1.2);
      if (i === 0) {
        for (let k = 0; k < 9; k++) dome(g, W * (k + rnd()) / 9, base, u * (.035 + rnd() * .05), l.body, l.line);
        for (let k = 0; k < 14; k++) column(g, W * rnd(), base, u * .016, u * (.12 + rnd() * .2), l.body, l.line, rnd() < .3);
        temple(g, W * .5, base, u * .46, u * .22, l.body, l.line, false);
      } else if (i === 1) {
        temple(g, W * .14, base, u * .34, u * .22, l.body, l.line, true);
        temple(g, W * .88, base, u * .4, u * .26, l.body, l.line, false);
        dome(g, W * .42, base + u * .03, u * .07, l.body, l.line);
      } else {
        for (const [px, hh, b] of [[.04, .52, false], [.15, .3, true], [.9, .6, false], [.99, .34, true]]) {
          column(g, W * px, base, u * .075, u * hh, l.body, l.line, b);
        }
      }
      g.fillStyle = l.body[2];
      g.beginPath(); g.moveTo(0, tall);
      for (let x = 0; x <= W + 30; x += 30) g.lineTo(x, base + u * .03 + Math.sin(x * .01 + i * 2) * u * .02 + rnd() * 6);
      g.lineTo(W, tall); g.fill();
      // luces vivas en la ciudad
      if (i < 2) for (let k = 0; k < 70; k++) {
        g.fillStyle = `rgba(130,255,225,${.15 + rnd() * .5})`;
        g.fillRect(rnd() * W, base - rnd() * u * .1, 1.5 + rnd() * 2, 2 + rnd() * 4);
      }
      return { img: c, z: l.z };
    });

    // Roma: acueducto lejano, Coliseo, foro con cipreses
    const u = Math.min(W, H);
    const make = draw => { const [c, g] = sheet(W, H); draw(g); return c; };
    const far = make(g => {
      const base = H * .66, span = u * .075;
      g.fillStyle = '#c49a7e';
      for (let x = -span; x < W + span; x += span) {
        g.beginPath();
        g.rect(x, base - u * .13, span + 1, u * .2);
        g.moveTo(x + span * .86, base + u * .07);
        g.lineTo(x + span * .86, base - u * .06);
        g.arc(x + span * .5, base - u * .06, span * .36, 0, Math.PI, true);
        g.lineTo(x + span * .14, base + u * .07);
        g.fill('evenodd');
      }
      g.fillRect(0, base + u * .06, W, H);
    });
    const mid = make(g => {
      const base = H * .74, cw = Math.min(W * .6, u * .78), x0 = W * .06 - cw * .1;
      for (let floor = 0; floor < 4; floor++) {
        const fh = u * .075, y = base - fh * (floor + 1), arches = 13;
        const right = floor === 3 ? cw * .55 : floor === 2 ? cw * .8 : cw;
        g.fillStyle = floor % 2 ? '#8f5f48' : '#99674d';
        g.fillRect(x0, y, right, fh + 1);
        g.fillStyle = '#4d2c26';
        for (let i = 0; i < arches; i++) {
          const ax = x0 + (cw / arches) * (i + .5), r = (cw / arches) * .3;
          if (ax + r > x0 + right) break;
          g.beginPath(); g.moveTo(ax - r, y + fh * .86); g.lineTo(ax - r, y + fh * .42);
          g.arc(ax, y + fh * .42, r, Math.PI, 0); g.lineTo(ax + r, y + fh * .86); g.fill();
        }
        g.fillStyle = '#c08d6c'; g.fillRect(x0 - 3, y - 3, right + 6, 5);
      }
      temple(g, W * .84, base - u * .02, u * .3, u * .19, ['#b98a6d', '#e0b795', '#8c5f4b'], 'rgba(90,50,35,.5)', false);
      g.fillStyle = '#8a5b45'; g.fillRect(0, base, W, H);
    });
    const near = make(g => {
      const base = H * .84;
      for (const [px, s] of [[.03, 1], [.1, .72], [.93, .9], [.99, .66], [.72, .45], [.27, .4]]) {
        const h = u * .42 * s;
        g.fillStyle = '#2c2420';
        g.beginPath(); g.moveTo(W * px, base - h);
        g.bezierCurveTo(W * px + h * .17, base - h * .55, W * px + h * .13, base, W * px, base);
        g.bezierCurveTo(W * px - h * .13, base, W * px - h * .17, base - h * .55, W * px, base - h);
        g.fill();
      }
      const grad = g.createLinearGradient(0, base - 10, 0, H);
      grad.addColorStop(0, '#5a3d31'); grad.addColorStop(1, '#1d1310');
      g.fillStyle = grad; g.fillRect(0, base - 4, W, H);
      g.strokeStyle = 'rgba(255,214,170,.18)';
      for (let i = 0; i < 12; i++) { const y = base + i * i * 1.4; g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
      for (let i = -14; i <= 14; i++) { g.beginPath(); g.moveTo(W / 2 + i * u * .05, base); g.lineTo(W / 2 + i * u * .24, H); g.stroke(); }
    });
    rome = [{ img: far, z: .3 }, { img: mid, z: .6 }, { img: near, z: 1 }];
  }

  const fish = Array.from({ length: 90 }, () => ({ x: rnd(), y: rnd(), v: .02 + rnd() * .05, s: 3 + rnd() * 8, school: rnd() < .5 ? 0 : 1 }));
  const motes = Array.from({ length: 110 }, () => ({ x: rnd(), y: rnd(), r: .5 + rnd() * 1.8, v: .2 + rnd() }));
  const spurts = Array.from({ length: 260 }, () => ({ t: rnd(), a: rnd(), j: rnd() }));
  let figure = null;   // lienzo para teñir a Ícaro

  // Ícaro (pose dada) teñido de un color, en el contexto indicado
  function tinted(g, art, x, y, size, rot, color, alpha) {
    const [img, rw, rh] = art;
    if (!figure) figure = sheet(2, 2);
    const [c, f] = figure;
    c.width = img.width; c.height = img.height;
    f.drawImage(img, 0, 0);
    f.globalCompositeOperation = 'source-atop';
    f.fillStyle = color;
    f.fillRect(0, 0, c.width, c.height);
    g.save();
    g.translate(x, y); g.rotate(rot); g.globalAlpha = alpha;
    g.drawImage(c, -rw * size / 2, -rh * size / 2, rw * size, rh * size);
    g.restore();
  }

  const sinking = time => Hero.frame('caida', { time, angle: [Math.sin(time) * .05, -Math.sin(time) * .04, 0], squash: [0, 0, 0], wind: 0, melt: .8 });

  /* ---------- el fondo del mar ---------- */
  function abyss(g, d, time) {
    const grad = g.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, '#0b2c3a'); grad.addColorStop(.55, '#07202b'); grad.addColorStop(1, '#01070b');
    g.fillStyle = grad; g.fillRect(-W, -H, W * 3, H * 3);

    // luz que se filtra desde arriba
    g.save(); g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 9; i++) {
      const x = W * (i / 8) + Math.sin(time * .35 + i * 1.7) * 60;
      const ray = g.createLinearGradient(0, 0, 0, H * .95);
      ray.addColorStop(0, `rgba(90,200,200,${.085 + .04 * Math.sin(time + i)})`); ray.addColorStop(1, 'rgba(90,200,200,0)');
      g.fillStyle = ray;
      g.beginPath(); g.moveTo(x, -10); g.lineTo(x + 40, -10); g.lineTo(x - 40, H); g.lineTo(x - 190, H); g.fill();
    }
    g.restore();

    // la ciudad sube hacia la cámara a medida que bajamos
    const down = ramp(d, 0, .4), loom = ramp(d, .34, .5);
    atlantis.forEach(({ img, z }) => g.drawImage(img, 0, lerp(H * 1.0 * z + H * .12, -H * .3, down), W, H * 1.5));

    // cardúmenes
    for (const f of fish) {
      const dir = f.school ? -1 : 1;
      const x = ((((f.x + time * f.v * dir) % 1) + 1) % 1) * (W + 60) - 30;
      const y = H * (.18 + f.school * .3 + f.y * .22) + Math.sin(time * 2 + f.x * 20) * 8;
      g.fillStyle = `rgba(150,215,220,${.2 + f.s * .035})`;
      g.beginPath();
      g.ellipse(x, y, f.s, f.s * .32, 0, 0, 7);
      g.moveTo(x - dir * f.s * .8, y);
      g.lineTo(x - dir * f.s * 1.7, y - f.s * .45); g.lineTo(x - dir * f.s * 1.7, y + f.s * .45);
      g.fill();
    }

    if (loom) poseidon(g, d, time, loom);

    // Ícaro se hunde entre las ruinas; al final cae hacia la luz del abismo
    const art = sinking(time);
    if (art) {
      const size = Math.min(H, W * 1.5) * lerp(.4, .26, ramp(d, .3, .55)) * (1 - ramp(d, .57, .66) * .75);
      const y = lerp(lerp(H * .3, H * .58, ramp(d, 0, .55)), H * .5, ramp(d, .56, .64));
      // frente a Poseidón se aparta a un lado, y vuelve al centro para caer en la luz
      const aside = ramp(d, .36, .46) * (1 - ramp(d, .55, .63));
      tinted(g, art, lerp(W / 2, W * .76, aside) + Math.sin(time * .5) * 14, lerp(y, H * .3, aside), size, .3 + Math.sin(time * .4) * .12 + ramp(d, .55, .66) * 3, 'rgba(12,52,66,.42)', 1);
    }

    g.strokeStyle = 'rgba(190,232,235,.4)'; g.lineWidth = 1;
    for (const m of motes) {
      const y = (((m.y - time * m.v * .025) % 1) + 1) % 1;
      g.beginPath(); g.arc(m.x * W + Math.sin(time + m.v * 9) * 6, y * H, m.r, 0, 7); g.stroke();
    }
  }

  // el grabado de Poseidón, teñido de mar y con la base perdida en la oscuridad
  let king = null;
  const engraving = new Image();
  engraving.onload = () => {
    const [c, k] = sheet(engraving.width, engraving.height);
    k.drawImage(engraving, 0, 0);
    k.globalCompositeOperation = 'source-atop';
    const tint = k.createLinearGradient(0, 0, 0, c.height);
    tint.addColorStop(0, 'rgba(112,220,205,.34)'); tint.addColorStop(.6, 'rgba(26,104,116,.55)'); tint.addColorStop(1, 'rgba(5,30,42,.9)');
    k.fillStyle = tint; k.fillRect(0, 0, c.width, c.height);
    k.globalCompositeOperation = 'destination-out';
    const fade = k.createLinearGradient(0, c.height * .72, 0, c.height);
    fade.addColorStop(0, 'rgba(0,0,0,0)'); fade.addColorStop(1, '#000');
    k.fillStyle = fade; k.fillRect(0, c.height * .72, c.width, c.height * .28);
    king = c;
  };
  engraving.src = 'assets/poseidon.png';

  // Poseidón se alza desde el fondo en su carro
  function poseidon(g, d, time, a) {
    const u = Math.min(W, H);
    const dark = g.createRadialGradient(W / 2, H * .4, 0, W / 2, H * .4, u);
    dark.addColorStop(0, `rgba(0,10,16,${.82 * a})`); dark.addColorStop(1, `rgba(0,10,16,${.3 * a})`);
    g.fillStyle = dark; g.fillRect(0, 0, W, H);
    if (!king) return;

    const rise = ramp(d, .34, .47);
    const w = Math.min(W * .96, H * .78 * king.width / king.height), h = w * king.height / king.width;
    const x = (W - w) / 2 - w * .03 + Math.sin(time * .45) * 6;
    const y = lerp(H * 1.05, H * .09, rise) + Math.sin(time * .8) * 7;

    g.save();
    g.globalAlpha = a;
    g.shadowColor = 'rgba(80,230,210,.75)'; g.shadowBlur = 38;
    g.drawImage(king, x, y, w, h);

    // la mirada y las puntas del tridente se encienden
    g.shadowBlur = 0;
    g.globalCompositeOperation = 'lighter';
    const open = ramp(d, .43, .48) * a;
    const light = (px, py, r, color) => {
      const cx = x + w * px / king.width, cy = y + h * py / king.height, rad = w * r;
      const glow = g.createRadialGradient(cx, cy, 0, cx, cy, rad);
      glow.addColorStop(0, `rgba(${color},1)`); glow.addColorStop(1, `rgba(${color},0)`);
      g.fillStyle = glow; g.fillRect(cx - rad, cy - rad, rad * 2, rad * 2);
    };
    g.globalAlpha = open * (.85 + Math.sin(time * 3) * .15);
    light(178, 127, .022, '150,255,235');
    light(204, 127, .022, '150,255,235');
    g.globalAlpha = open * (.75 + Math.sin(time * 5) * .25);
    light(45, 38, .13, '255,205,110');
    g.restore();
  }

  /* ---------- Roma ---------- */
  function romeScene(g, d, time) {
    const sky = Sky.render({
      width: W, height: H,
      top: [88, 112, 164], bottom: [255, 196, 128], light: [255, 238, 208], shade: [176, 106, 110],
      cover: .46, time, alt: time * .012, roll: 0, flash: [0, 0, 0],
    });
    if (sky) g.drawImage(sky, -2, -2, W + 4, H + 4);
    else { g.fillStyle = '#e8b184'; g.fillRect(0, 0, W, H); }

    const sx = W * .66, sy = H * .55, r = Math.min(W, H) * .5;
    const glow = g.createRadialGradient(sx, sy, 0, sx, sy, r);
    glow.addColorStop(0, 'rgba(255,248,215,1)'); glow.addColorStop(.12, 'rgba(255,220,150,.85)'); glow.addColorStop(1, 'rgba(255,180,100,0)');
    g.fillStyle = glow; g.fillRect(0, 0, W, H);

    const pan = ramp(d, .72, .96);
    rome.forEach(({ img, z }) => g.drawImage(img, 0, (1 - pan) * H * .16 * z, W, H));

    fountain(g, d, time, (1 - pan) * H * .16);

    // palomas
    g.strokeStyle = 'rgba(60,36,32,.75)'; g.lineWidth = 1.6;
    for (let i = 0; i < 9; i++) {
      const x = ((time * .035 + i * .037 + (i % 3) * .02) % 1.3) * W - W * .1;
      const y = H * (.3 + (i % 4) * .025) - Math.sin(time * .6 + i) * 14;
      const w = 7 + (i % 3) * 2, flap = Math.sin(time * 9 + i) * w * .6;
      g.beginPath(); g.moveTo(x - w, y - flap); g.quadraticCurveTo(x, y + 3, x + w, y - flap); g.stroke();
    }
  }

  // fuente con la estatua: es él, convertido en mármol
  function fountain(g, d, time, drop) {
    const u = Math.min(W, H * .9), x = W / 2, y = H * .87 + drop;
    const size = Math.min(H * .5, W * 1.05);
    const stone = (cy, w, h) => {
      const grad = g.createLinearGradient(x - w / 2, 0, x + w / 2, 0);
      grad.addColorStop(0, '#a98a76'); grad.addColorStop(.35, '#f1dfc8'); grad.addColorStop(1, '#8d6c5b');
      g.fillStyle = grad;
      g.fillRect(x - w / 2, cy, w, h);
      g.fillStyle = 'rgba(255,240,218,.8)'; g.fillRect(x - w / 2 - 4, cy - 3, w + 8, 5);
    };
    stone(y - u * .12, u * .16, u * .12);          // pedestal

    // al final, las alas de piedra vuelven a moverse
    const alive = ramp(d, .93, .98);
    const beat = Math.sin(time * 1.9) * alive;
    const art = Hero.frame('ascenso', { time, angle: [0, 0, 0], squash: [0, 0, 0], turn: beat * .15, lag: beat * .05, fold: 0, wind: 0, melt: 0 });
    if (art) tinted(g, art, x, y - u * .12 - size * .48 - alive * 14, size, 0, `rgba(240,196,150,${.32 - alive * .18})`, 1);

    // chorros
    g.save();
    g.strokeStyle = 'rgba(236,248,255,.75)'; g.lineWidth = 1.7; g.lineCap = 'round';
    g.beginPath();
    for (const s of spurts) {
      const t = (s.t + time * .65) % 1, side = s.a < .5 ? -1 : 1, reach = u * (.13 + (s.a % .5) * .34);
      const at = k => [x + side * (u * .07 + reach * k) + (s.j - .5) * 9, y - u * .075 - Math.sin(k * Math.PI) * u * .17 + k * u * .1];
      g.moveTo(...at(t)); g.lineTo(...at(Math.min(1, t + .03)));
    }
    g.stroke();
    g.restore();

    // pileta
    const water = g.createLinearGradient(0, y - u * .02, 0, y + u * .03);
    water.addColorStop(0, '#7fb0b8'); water.addColorStop(1, '#3c6b78');
    g.fillStyle = water;
    g.beginPath(); g.ellipse(x, y, u * .36, u * .045, 0, 0, 7); g.fill();
    g.strokeStyle = '#f1dfc8'; g.lineWidth = u * .016; g.stroke();
    g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 1;
    for (let i = 0; i < 3; i++) {
      const k = (time * .4 + i / 3) % 1;
      g.globalAlpha = 1 - k;
      g.beginPath(); g.ellipse(x, y, u * .08 + k * u * .26, u * .01 + k * u * .031, 0, 0, 7); g.stroke();
    }
    g.globalAlpha = 1;
    stone(y + u * .02, u * .66, u * .05);
  }

  /* ---------- montaje, con el giro que convierte el abismo en cielo ---------- */
  function draw(g, { width, height, d, time, calm }) {
    if (d <= 0) return;
    if (width !== W || height !== H) build(width, height);
    const turn = ramp(d, .62, .74);
    const reach = Math.hypot(W, H) / Math.min(W, H);
    const spin = (angle, scene) => {
      g.save();
      g.translate(W / 2, H / 2);
      if (!calm) {
        g.rotate(angle);
        const k = 1 + Math.abs(Math.sin(angle)) * (reach - 1);   // sin esquinas vacías
        g.scale(k, k);
      }
      g.translate(-W / 2, -H / 2);
      scene(g, d, time);
      g.restore();
    };

    g.save();
    g.globalAlpha = ramp(d, 0, .07);
    if (turn < .5) spin(turn * Math.PI, abyss);
    else spin((turn - 1) * Math.PI, romeScene);
    g.restore();

    // la luz del fondo: crece, lo inunda todo en mitad del giro y se retira
    const light = ramp(d, .54, .68) * (1 - ramp(d, .68, .8));
    if (light > 0) {
      const r = lerp(Math.min(W, H) * .08, Math.hypot(W, H), ramp(d, .6, .68));
      const grad = g.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, r);
      grad.addColorStop(0, `rgba(255,252,235,${light})`);
      grad.addColorStop(.45, `rgba(255,222,160,${light * .92})`);
      grad.addColorStop(1, 'rgba(255,190,110,0)');
      g.fillStyle = grad; g.fillRect(0, 0, W, H);
    }
  }

  return { draw };
})();

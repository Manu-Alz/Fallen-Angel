/* Arte generado por código: plumas, nubes, grano de papel y la figura provisional de Ícaro.
   Si existen imágenes en assets/, reemplazan a la figura provisional (ver PROMPTS.md). */
const Art = (() => {
  const INK = '#191512';
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  function canvas(w, h) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    return [c, c.getContext('2d')];
  }

  // Pluma horizontal: base en (0, mitad), punta a la derecha.
  function feather(tone, dark) {
    const [c, g] = canvas(256, 64);
    const shape = new Path2D();
    shape.moveTo(4, 32);
    shape.bezierCurveTo(60, 6, 190, 4, 252, 30);
    shape.bezierCurveTo(200, 56, 80, 56, 4, 32);
    const fill = g.createLinearGradient(0, 0, 256, 0);
    fill.addColorStop(0, dark); fill.addColorStop(.75, tone); fill.addColorStop(1, dark);
    g.fillStyle = fill; g.fill(shape);
    g.save(); g.clip(shape);
    g.strokeStyle = INK; g.lineWidth = .8;
    for (let x = -20; x < 260; x += 5) {
      g.globalAlpha = .18 + rnd() * .35;
      g.beginPath(); g.moveTo(x, 32); g.quadraticCurveTo(x + 18, 20, x + 34 + rnd() * 8, 2); g.stroke();
      g.beginPath(); g.moveTo(x, 32); g.quadraticCurveTo(x + 18, 44, x + 34 + rnd() * 8, 62); g.stroke();
    }
    g.restore();
    g.globalAlpha = .85; g.strokeStyle = INK; g.lineWidth = 1.6; g.stroke(shape);
    g.beginPath(); g.moveTo(4, 32); g.quadraticCurveTo(120, 28, 240, 30); g.stroke();
    return c;
  }

  // Nube con sombreado de grabado.
  function cloud(fill, line) {
    const [c, g] = canvas(640, 320);
    const puffs = [];
    for (let i = 0; i < 16; i++) {
      const x = 110 + rnd() * 420;
      const r = 34 + rnd() * 60 * (1 - Math.abs(x - 320) / 360);
      puffs.push([x, 220 - r * .55 - rnd() * 20, r]);
    }
    for (const [x, y, r] of puffs) {
      g.beginPath(); g.arc(x, y, r, 0, 7);
      g.fillStyle = fill; g.fill();
      g.strokeStyle = line; g.lineWidth = 1.2; g.globalAlpha = .55;
      g.beginPath(); g.arc(x, y, r, Math.PI * 1.05, Math.PI * 1.85); g.stroke();
      // trazos curvos en la parte baja de cada volumen
      for (let k = 1; k < 7; k++) {
        g.globalAlpha = .06 + k * .045;
        g.beginPath(); g.arc(x, y - r * .5, r * (.7 + k * .13), Math.PI * .3, Math.PI * .7); g.stroke();
      }
      g.globalAlpha = 1;
    }
    // base que se deshace
    g.globalCompositeOperation = 'destination-out';
    const fade = g.createLinearGradient(0, 180, 0, 285);
    fade.addColorStop(0, 'rgba(0,0,0,0)'); fade.addColorStop(1, '#000');
    g.fillStyle = fade; g.fillRect(0, 180, 640, 140);
    return c;
  }

  function grain() {
    const [c, g] = canvas(256, 256);
    const img = g.createImageData(256, 256);
    for (let i = 0; i < img.data.length; i += 4) {
      const v = rnd() * 255;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
      img.data[i + 3] = 22;
    }
    g.putImageData(img, 0, 0);
    return c;
  }

  const feathers = {
    white: feather('#f1ede4', '#a9a298'),
    grey: feather('#cbc5ba', '#6c655d'),
    dark: feather('#8b847a', '#35302b'),
  };
  const clouds = {
    light: [0, 1, 2].map(() => cloud('#fbf9f4', '#4a423a')),
    storm: [0, 1, 2].map(() => cloud('#2b2d33', '#a9adb8')),
  };

  function drawFeather(g, sprite, x, y, angle, len, wid = len * .24) {
    g.save();
    g.translate(x, y); g.rotate(angle);
    g.drawImage(sprite, 0, -wid / 2, len, wid);
    g.restore();
  }

  /* Un ala. loss (0..1) arranca plumas, las primarias primero. */
  function wing(g, side, flap, loss) {
    g.save();
    g.translate(side * 18, -62);
    g.scale(side, 1);
    g.rotate(flap);
    const elbow = [80, -55], wrist = [150, -125];
    let n = 0;
    const keep = () => { n = (n + 37) % 101; return n / 101 >= loss; };
    const along = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

    for (let i = 0; i < 12; i++) {            // primarias
      const t = i / 11, [x, y] = along(wrist, [172, -150], 1 - t);
      if (keep() || (loss < .97 && i % 5 === 0)) drawFeather(g, feathers.grey, x, y, -1.35 + t * 1.55, 190 - t * 35, 34);
    }
    for (let i = 0; i < 18; i++) {            // secundarias
      const t = i / 17, [x, y] = t < .5 ? along(wrist, elbow, t * 2) : along(elbow, [0, 0], t * 2 - 1);
      if (keep()) drawFeather(g, i % 3 ? feathers.grey : feathers.dark, x, y, .3 + t * 1.25, 165 - t * 55, 34);
    }
    for (const [row, len, sprite] of [[0, 92, feathers.white], [1, 54, feathers.white]]) {
      for (let i = 0; i < 22; i++) {          // coberteras
        const t = i / 21, [x, y] = t < .5 ? along(wrist, elbow, t * 2) : along(elbow, [0, 0], t * 2 - 1);
        if (loss < .75 || keep()) drawFeather(g, sprite, x, y - row * 4, .15 + t * 1.2 - row * .15, len - t * 22, 24 - row * 4);
      }
    }
    g.strokeStyle = INK; g.lineCap = 'round'; g.lineJoin = 'round';
    g.lineWidth = 15; g.beginPath(); g.moveTo(0, 0); g.lineTo(...elbow); g.lineTo(...wrist); g.lineTo(172, -150); g.stroke();
    g.strokeStyle = '#d8d2c6'; g.lineWidth = 11; g.stroke();
    g.restore();
  }

  // Segmento de miembro: forma afinada con volumen y trazos.
  function limb(g, x1, y1, x2, y2, w1, w2) {
    const a = Math.atan2(y2 - y1, x2 - x1), len = Math.hypot(x2 - x1, y2 - y1);
    g.save(); g.translate(x1, y1); g.rotate(a);
    const p = new Path2D();
    p.moveTo(0, -w1 / 2);
    p.bezierCurveTo(len * .35, -w1 * .72, len * .75, -w2 * .45, len, -w2 / 2);
    p.arc(len, 0, w2 / 2, -Math.PI / 2, Math.PI / 2);
    p.bezierCurveTo(len * .7, w2 * .6, len * .3, w1 * .7, 0, w1 / 2);
    p.arc(0, 0, w1 / 2, Math.PI / 2, -Math.PI / 2);
    const fill = g.createLinearGradient(0, -w1 / 2, 0, w1 / 2);
    fill.addColorStop(0, '#f0ebe1'); fill.addColorStop(.55, '#cfc8bb'); fill.addColorStop(1, '#6f675e');
    g.fillStyle = fill; g.fill(p);
    g.strokeStyle = INK; g.lineWidth = 1.8; g.stroke(p);
    g.clip(p); g.lineWidth = .7; g.globalAlpha = .45;
    for (let x = 0; x < len; x += 4.5) {
      g.beginPath(); g.moveTo(x, w1 * .7); g.quadraticCurveTo(x + 7, w1 * .25, x + 3, w1 * .05); g.stroke();
    }
    g.restore();
  }

  // Cadena de dos segmentos con ángulos absolutos (radianes).
  function chain(g, x, y, a1, l1, a2, l2, w) {
    const mx = x + Math.cos(a1) * l1, my = y + Math.sin(a1) * l1;
    const ex = mx + Math.cos(a2) * l2, ey = my + Math.sin(a2) * l2;
    limb(g, x, y, mx, my, w, w * .65);
    limb(g, mx, my, ex, ey, w * .7, w * .36);
    limb(g, ex, ey, ex + Math.cos(a2) * 17, ey + Math.sin(a2) * 17, w * .42, w * .2);
  }

  /* Figura provisional. fall: 0 = ascendiendo, 1 = cayendo. */
  function icarus(g, time, fall, loss) {
    const mix = (a, b) => a + (b - a) * fall;
    const sway = Math.sin(time * 2.2) * (.04 + fall * .14);
    const flap = Math.sin(time * 1.8) * (.17 - fall * .07) - fall * .22;

    wing(g, -1, flap + fall * .35, loss);
    wing(g, 1, flap - fall * .12, Math.min(1, loss * 1.08));

    chain(g, -17, 42, mix(1.68, 2.35) + sway, 82, mix(1.62, 1.35) - sway, 80, 36);
    chain(g, 17, 42, mix(1.38, .55) - sway, 82, mix(1.75, 1.5) + sway, 80, 36);

    limb(g, 0, -46, 0, 36, 72, 48);           // torso
    g.strokeStyle = INK; g.lineWidth = 1.1; g.globalAlpha = .6;
    g.beginPath();
    g.moveTo(-27, -42); g.quadraticCurveTo(-12, -24, -1, -39); g.quadraticCurveTo(12, -24, 27, -42);
    g.moveTo(0, -36); g.lineTo(0, 26);
    for (const y of [-12, 3, 18]) { g.moveTo(-14, y); g.quadraticCurveTo(0, y + 5, 14, y); }
    g.stroke(); g.globalAlpha = 1;

    chain(g, -29, -50, mix(-1.9, -2.55) - sway, 62, mix(-1.72, -2.1) + sway, 60, 27);
    chain(g, 29, -50, mix(.9, -.45) + sway, 62, mix(1.15, -1.15) - sway, 60, 27);

    // paño
    g.fillStyle = '#ece7dc'; g.strokeStyle = INK; g.lineWidth = 1.6;
    g.beginPath(); g.moveTo(-29, 27); g.quadraticCurveTo(0, 42, 29, 27);
    g.quadraticCurveTo(27, 50, 8, 66);
    g.quadraticCurveTo(mix(14, 55), mix(92, 30) + Math.sin(time * 5) * 8, mix(0, 72), mix(104, 10));
    g.quadraticCurveTo(-8, 62, -29, 27);
    g.fill(); g.stroke();

    // cabeza y rizos
    limb(g, 0, -62, 3, -86, 26, 34);
    g.fillStyle = INK;
    for (let i = 0; i < 24; i++) {
      const a = Math.PI * .85 + (i / 23) * Math.PI * 1.35, r = 17 + (i % 3) * 3;
      const x = 3 + Math.cos(a) * r, y = -90 + Math.sin(a) * r + Math.sin(time * 6 + i) * fall * 2.5;
      g.beginPath(); g.arc(x, y, 7.5, 0, 7); g.fill();
      g.strokeStyle = '#8d857a'; g.lineWidth = .9;
      g.beginPath(); g.arc(x, y, 4, i, i + 3.6); g.stroke();
    }
  }

  /* Quita el fondo blanco conectado a los bordes, sin tocar los blancos interiores. */
  function removeBackground(img) {
    const k = Math.min(1, 1600 / Math.max(img.width, img.height));
    const [c, g] = canvas(Math.round(img.width * k), Math.round(img.height * k));
    g.drawImage(img, 0, 0, c.width, c.height);
    const data = g.getImageData(0, 0, c.width, c.height), d = data.data, W = c.width, H = c.height;
    const seen = new Uint8Array(W * H), stack = [];
    const visit = i => {
      if (!seen[i] && (d[i * 4 + 3] < 10 || Math.min(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]) > 232)) {
        seen[i] = 1; stack.push(i);
      }
    };
    for (let x = 0; x < W; x++) { visit(x); visit((H - 1) * W + x); }
    for (let y = 0; y < H; y++) { visit(y * W); visit(y * W + W - 1); }
    while (stack.length) {
      const i = stack.pop(), x = i % W;
      d[i * 4 + 3] = 0;
      if (x > 0) visit(i - 1);
      if (x < W - 1) visit(i + 1);
      if (i >= W) visit(i - W);
      if (i < W * (H - 1)) visit(i + W);
    }
    g.putImageData(data, 0, 0);
    return c;
  }

  return { feathers, clouds, grain: grain(), drawFeather, icarus, removeBackground, rnd };
})();

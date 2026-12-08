/* Arte generado por código: plumas, nubes y grano de papel. */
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

  // Volumen de nube denso: centro opaco, borde suave y trazos de grabado.
  function puff() {
    const [c, g] = canvas(256, 256);
    const body = g.createRadialGradient(128, 128, 0, 128, 128, 128);
    body.addColorStop(0, '#f3e9d6'); body.addColorStop(.62, '#f3e9d6'); body.addColorStop(1, 'rgba(243,233,214,0)');
    g.fillStyle = body; g.fillRect(0, 0, 256, 256);
    g.globalCompositeOperation = 'source-atop';
    const shade = g.createLinearGradient(0, 60, 0, 240);
    shade.addColorStop(0, 'rgba(255,253,246,.7)'); shade.addColorStop(.5, 'rgba(255,253,246,0)'); shade.addColorStop(1, 'rgba(150,112,76,.38)');
    g.fillStyle = shade; g.fillRect(0, 0, 256, 256);
    g.strokeStyle = '#6a5644'; g.lineWidth = 1;
    for (let k = 0; k < 7; k++) {
      g.globalAlpha = .05 + k * .025;
      g.beginPath(); g.arc(128, 70, 62 + k * 11, Math.PI * .28, Math.PI * .72); g.stroke();
    }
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

  return { feathers, clouds, grain: grain(), puff: puff(), drawFeather, removeBackground, rnd };
})();

/* Arte generado por código: plumas, humo, resplandores y grano de papel. */
const Art = (() => {
  const INK = '#191512';
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  function canvas(w, h) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    return [c, c.getContext('2d')];
  }

  // Pluma horizontal: cañón en (0, mitad), punta a la derecha. Barbas sueltas,
  // vexilo asimétrico y un par de cortes: sin contorno cerrado, para que no parezca hoja.
  function feather(tone, dark) {
    const [c, g] = canvas(320, 120);
    const spine = t => [8 + t * 296, 66 - Math.sin(t * Math.PI) * 10 - t * t * 8];
    for (const side of [-1, 1]) {
      const width = side < 0 ? 30 : 44;
      for (let i = 0; i < 150; i++) {
        const t = .13 + (i / 150) * .85;
        if (Math.abs(t - (side < 0 ? .62 : .44)) < .012) continue;   // cortes
        const [x, y] = spine(t);
        const w = width * Math.pow(Math.sin(Math.min(1, (t - .1) / .9) * Math.PI), .6) * (.88 + rnd() * .2);
        const ex = x + 20 + w * .7, ey = y + side * w;
        g.strokeStyle = rnd() < .5 ? tone : dark;
        g.globalAlpha = .45 + rnd() * .5;
        g.lineWidth = 1.1 + rnd() * 1.4;
        g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 14, y + side * w * .75, ex, ey); g.stroke();
      }
      // plumón en la base
      for (let i = 0; i < 40; i++) {
        const [x, y] = spine(.08 + rnd() * .14);
        g.strokeStyle = tone; g.globalAlpha = .18 + rnd() * .25; g.lineWidth = .8;
        g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x - 4 + rnd() * 20, y + side * rnd() * 26, x + rnd() * 30 - 6, y + side * (8 + rnd() * 34)); g.stroke();
      }
    }
    g.globalAlpha = 1; g.lineCap = 'round';
    g.strokeStyle = '#fffaf0';
    for (let i = 0; i < 24; i++) {
      g.lineWidth = 4.2 - i * .15;
      g.beginPath(); g.moveTo(...spine(i / 24)); g.lineTo(...spine((i + 1) / 24)); g.stroke();
    }
    return c;
  }

  const feathers = {
    white: feather('#f6f1e7', '#bdb4a6'),
    grey: feather('#d8d0c2', '#8b8278'),
    dark: feather('#a39a8d', '#4c453e'),
  };

  function drawFeather(g, sprite, x, y, angle, len, wid = len * .36) {
    g.save();
    g.translate(x, y); g.rotate(angle);
    g.drawImage(sprite, 0, -wid / 2, len, wid);
    g.restore();
  }

  // mancha suave, para humo y resplandores
  function soft(r, g_, b) {
    const [c, g] = canvas(128, 128);
    const fill = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    fill.addColorStop(0, `rgba(${r},${g_},${b},1)`);
    fill.addColorStop(.45, `rgba(${r},${g_},${b},.45)`);
    fill.addColorStop(1, `rgba(${r},${g_},${b},0)`);
    g.fillStyle = fill; g.fillRect(0, 0, 128, 128);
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

  return { feathers, smoke: soft(18, 14, 18), fire: soft(255, 128, 36), grain: grain(), foam: soft(235, 246, 248), drawFeather, removeBackground, rnd };
})();

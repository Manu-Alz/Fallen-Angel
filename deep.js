/* Lo que pasa después de la caída: el fondo del mar y el regreso al vuelo.
   Depende de d (0..1), el avance desde que el mar se lo traga. */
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

  /* ---------- el final: la misma página en blanco del principio, y él vuelve a subir ---------- */
  function again(g, W, H, d, time, calm) {
    const t = calm ? 1 : ramp(d, .32, .8);
    const sky = Sky.render({
      width: W, height: H,
      top: [244, 241, 234], bottom: [244, 241, 234], light: [255, 253, 248], shade: [190, 186, 178],
      cover: .46, time: calm ? 0 : time, alt: time * .03 + t * 3, roll: 0, flash: [0, 0, 0],
    });
    if (sky) g.drawImage(sky, 0, 0, W, H);
    else { g.fillStyle = '#f4f1ea'; g.fillRect(0, 0, W, H); }

    // un sol de oro lo espera, y un anillo se cierra a su alrededor
    const cx = W / 2, cy = H * .31, reach = Math.min(H * .34, W * .46);
    g.save();
    glow(g, cx, cy, reach * 2.4, '236,188,92', .42 * t);
    glow(g, cx, cy, reach * .8, '255,250,232', .95 * t);
    g.translate(cx, cy);
    g.rotate(calm ? 0 : time * .03);
    for (let i = 0; i < 48; i++) {
      g.rotate(Math.PI / 24);
      g.fillStyle = `rgba(190,140,48,${(i % 2 ? .08 : .14) * t})`;
      g.beginPath(); g.moveTo(reach * 1.08, -1); g.lineTo(reach * (i % 2 ? 1.5 : 2.1), 0); g.lineTo(reach * 1.08, 1); g.fill();
    }
    g.restore();
    g.strokeStyle = 'rgba(184,134,43,.8)'; g.lineWidth = 1.4;
    for (const [r, from] of [[1, .4], [1.08, .52]]) {
      g.beginPath(); g.arc(cx, cy, reach * r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * ramp(d, from, from + .4)); g.stroke();
    }

    const beat = calm ? 0 : Math.sin(time * 1.9);
    const art = Hero.frame('ascenso', {
      time, angle: [0, 0, calm ? 0 : Math.sin(time * 1.2) * .04], squash: [0, 0, 0],
      turn: beat * .17, lag: calm ? 0 : Math.sin(time * 1.9 - 1.2) * .08,
      fold: calm ? 0 : .045 * (1 + Math.sin(time * 1.9 + 1.4)), wind: 0, melt: 0,
    });
    const size = Math.min(H * .56, W * 1.1);
    if (art) put(g, art[0], art, W / 2, lerp(H * 1.3, H * .34, t) - beat * 8, size, Math.sin(time * .7) * .03);

    // las plumas que perdió vuelven a pasar a su lado
    if (!calm) {
      for (let i = 0; i < 14; i++) {
        const m = motes[i], y = (m.y + time * .05 * m.v) % 1;
        Art.drawFeather(g, Art.feathers[i % 3 ? 'white' : 'grey'], m.x * W + Math.sin(time + m.ph) * 24, y * H * 1.2 - H * .1, m.ph + time * (m.v - .7), 20 + m.r * 24);
      }
    }
  }

  /* ---------- montaje ---------- */
  function draw(g, { width: W, height: H, d, time, calm }) {
    if (d <= 0) return;
    g.save();
    if (d < .3005) {
      // sigue hundiéndose en lo oscuro
      g.globalAlpha = ramp(d, 0, .1);
      water(g, W, H, time);
      const art = diver(time, .2);
      if (art) put(g, dye('sink', art, 'rgba(12,52,66,.42)'), art, W / 2 + Math.sin(time * .5) * 12, lerp(H * .3, H * .46, d / .3), Math.min(H, W * 1.5) * .46, Math.sin(time * .4) * .08 + (1 - d / .3) * .5);
      bubbles(g, W, H, time, 1);
    } else {
      again(g, W, H, d, time, calm);
    }
    g.restore();
  }

  return { draw };
})();

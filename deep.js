/* Lo que pasa después de la caída: el fondo del mar y el regreso al vuelo.
   Depende de d (0..1), el avance desde que el mar se lo traga, y de k (0..1),
   la pausa en el fondo. */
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

  /* ---------- el fondo: el sol que amaba, visto desde abajo, apagándose ---------- */
  const SEA = `
    precision mediump float;
    uniform vec2 res;
    uniform float t, deep;
    float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float noise(vec2 p){
      vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
      return mix(mix(hash(i), hash(i + vec2(1,0)), f.x), mix(hash(i + vec2(0,1)), hash(i + vec2(1,1)), f.x), f.y);
    }
    float fbm(vec2 p){ float v = 0., a = .5; for (int i = 0; i < 5; i++) { v += a * noise(p); p = p * 2.03 + 7.1; a *= .5; } return v; }
    void main(){
      vec2 uv = vec2(gl_FragCoord.x, res.y - gl_FragCoord.y) / res.y;
      float w = res.x / res.y;
      vec2 sun = vec2(w * .5, mix(.06, -.2, deep));
      vec2 q = uv - sun;
      float dist = length(q * vec2(1., .9));
      float ang = atan(q.x, q.y);
      // manchas de pincel, como en una pintura al óleo
      float paint = fbm(uv * 3.2 + vec2(fbm(uv * 2. - t * .05), t * .04));
      vec3 col = mix(vec3(.03, .15, .17), vec3(.002, .012, .022), smoothstep(0., 1.05, uv.y + deep * .35));
      col *= .55 + paint * .95;
      // columna de luz y haces que se mecen
      float rays = noise(vec2(ang * 9. + t * .22, t * .07)) * noise(vec2(ang * 23. - t * .31, 3.));
      rays = pow(rays, 1.4) * smoothstep(1.35, .05, dist) * smoothstep(1.3, .15, abs(ang));
      float shaft = exp(-pow(q.x / (.07 + q.y * .26), 2.)) * smoothstep(1.25, 0., q.y) * (.65 + paint * .7);
      float fade = 1. - deep * .62;
      col += vec3(.55, .78, .62) * rays * 1.5 * fade;
      col += vec3(1., .74, .36) * shaft * .5 * fade;
      // la superficie: una red de luz que tiembla alrededor del sol
      vec2 s = vec2(q.x / (q.y + .34), 1. / (q.y + .34));
      vec2 warp = vec2(fbm(s * 2.4 + t * .21), fbm(s * 2.4 - t * .17 + 4.));
      float web = pow(1. - abs(noise(s * 5.5 + warp * 3.2) * 2. - 1.), 7.);
      float skin = smoothstep(.55, 0., uv.y + deep * .25) * smoothstep(1.1, .1, dist);
      col += vec3(1., .9, .62) * web * skin * 1.15 * fade;
      col += vec3(1., .82, .46) * exp(-dist * dist * 22.) * 1.35 * fade;
      col += vec3(1., .62, .24) * exp(-dist * 3.4) * .36 * fade;
      // paredes de oscuridad a los lados
      float side = abs(uv.x - w * .5) / (w * .5);
      col *= 1. - smoothstep(.25, 1.25, side + (fbm(uv * 4.5 + 11.) - .5) * .9) * .8;
      col *= 1. - smoothstep(.55, 1.1, uv.y) * .75;
      gl_FragColor = vec4(col + (hash(uv * 913.) - .5) * .025, 1.);
    }`;
  let sea = null;
  function ocean(W, H, time, deep) {
    if (!sea) {
      const c = document.createElement('canvas');
      const gl = c.getContext('webgl', { preserveDrawingBuffer: true });
      sea = { c, gl: null };
      if (gl && gl.createProgram) {
        const shader = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
        const prog = gl.createProgram();
        gl.attachShader(prog, shader(gl.VERTEX_SHADER, 'attribute vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }'));
        gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, SEA));
        gl.linkProgram(prog);
        if (gl.getProgramParameter(prog, gl.LINK_STATUS)) {
          gl.useProgram(prog);
          gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
          gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
          const loc = gl.getAttribLocation(prog, 'p');
          gl.enableVertexAttribArray(loc);
          gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
          sea = { c, gl, res: gl.getUniformLocation(prog, 'res'), t: gl.getUniformLocation(prog, 't'), deep: gl.getUniformLocation(prog, 'deep') };
        } else console.warn(gl.getProgramInfoLog(prog));
      }
    }
    if (!sea.gl) return null;
    const { c, gl } = sea;
    const w = Math.round(W * .6), h = Math.round(H * .6);
    if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    gl.viewport(0, 0, w, h);
    gl.uniform2f(sea.res, w, h);
    gl.uniform1f(sea.t, time % 600);
    gl.uniform1f(sea.deep, deep);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    return c;
  }

  // t: 0 al hundirse, 1 cuando la luz ya casi se fue
  function abyss(g, W, H, t, time, calm) {
    const bg = ocean(W, H, calm ? 0 : time, t);
    if (bg) g.drawImage(bg, 0, 0, W, H);
    else { g.fillStyle = '#04141a'; g.fillRect(0, 0, W, H); }

    const sunY = H * lerp(.06, -.2, t);
    // el anillo de oro, como en la caída
    g.strokeStyle = `rgba(232,176,76,${.75 * (1 - t * .6)})`; g.lineWidth = 1.4;
    g.beginPath(); g.arc(W / 2, sunY + H * .08, Math.min(H * .34, W * .46), -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * ramp(t, .05, .6)); g.stroke();

    // él, boca arriba, con la mano todavía tendida hacia la luz
    const art = diver(time, .34);
    if (art) {
      const size = Math.min(H * .78, W * 1.35) * lerp(1.12, .72, t);
      const x = W / 2 + (calm ? 0 : Math.sin(time * .45) * 12);
      const y = H * lerp(.5, .66, t) + (calm ? 0 : Math.sin(time * .7) * 7);
      const rot = Math.PI - .12 + (calm ? 0 : Math.sin(time * .33) * .06) - t * .18;
      const body = dye('sink', art, `rgba(6,18,22,${lerp(.34, .66, t)})`);
      g.save();
      g.shadowColor = `rgba(255,192,96,${.95 * (1 - t * .6)})`; g.shadowBlur = 38;
      put(g, body, art, x, y, size, rot);
      g.restore();

      // el aire que se le escapa
      if (!calm) {
        g.lineWidth = 1.2;
        for (let i = 0; i < 70; i++) {
          const m = motes[i], life = (time * .14 * (.5 + m.v) + m.y) % 1;
          const bx = x + (m.x - .5) * size * .16 + Math.sin(life * 14 + m.ph) * (6 + life * 22);
          const by = y - size * .12 - life * H * .75;
          const r = m.r * (1.2 + life * 3.2);
          g.strokeStyle = `rgba(255,232,190,${(1 - life) * .75})`;
          g.beginPath(); g.arc(bx, by, r, 0, 7); g.stroke();
          g.fillStyle = `rgba(255,248,225,${(1 - life) * .8})`;
          g.beginPath(); g.arc(bx - r * .35, by - r * .35, r * .22, 0, 7); g.fill();
        }
      }
    }

    // sus plumas suben mientras él baja
    if (!calm) {
      for (let i = 0; i < 24; i++) {
        const m = motes[i + 70], y = (((m.y - time * .035 * (.4 + m.v)) % 1) + 1) % 1;
        const near = i % 6 === 0;
        g.globalAlpha = near ? .85 : .6;
        Art.drawFeather(g, Art.feathers[i % 3 ? 'grey' : 'white'], m.x * W + Math.sin(time * .8 + m.ph) * 30, y * H * 1.2 - H * .1, m.ph + Math.sin(time * .5 + m.ph) * .8, near ? 90 + m.r * 20 : 18 + m.r * 16);
      }
      g.globalAlpha = 1;
    }
    // polvo en suspensión
    g.save(); g.globalCompositeOperation = 'lighter'; g.fillStyle = '#ffd58c';
    for (const m of motes) {
      const y = (((m.y - time * m.v * .012) % 1) + 1) % 1;
      g.globalAlpha = (.15 + .45 * Math.abs(Math.sin(time * m.v + m.ph))) * (1 - y * .6);
      g.beginPath(); g.arc(m.x * W + Math.sin(time * .4 + m.ph) * 18, y * H, m.r, 0, 7); g.fill();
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
  function draw(g, { width: W, height: H, d, k, time, calm }) {
    if (d <= 0) return;
    g.save();
    if (d < .3005) {
      // el hundimiento entero: su tramo del relato más la pausa
      g.globalAlpha = ramp(d, 0, .08);
      abyss(g, W, H, clamp(d + k * .7), time, calm);
    } else {
      again(g, W, H, d, time, calm);
    }
    g.restore();
  }

  return { draw };
})();

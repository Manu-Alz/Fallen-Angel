/* El interludio entre el abismo y la nueva Roma: el dios caído y el jinete.
   Todo depende de s (0..1). Entra y sale envuelto en la misma luz dorada. */
const Acts = (() => {
  const clamp = v => Math.min(1, Math.max(0, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const ramp = (v, a, b) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
  let seed = 33;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  const load = src => { const img = new Image(); img.onload = () => { img.ready = true; }; img.src = src; return img; };
  const bust = load('assets/busto.webp?v=21');
  const rider = load('assets/alejandro.webp');

  const dust = Array.from({ length: 130 }, () => ({ x: rnd(), y: rnd(), r: .5 + rnd() * 1.8, v: .2 + rnd(), ph: rnd() * 7 }));
  const falls = Array.from({ length: 16 }, () => ({ x: rnd(), t: rnd(), v: .12 + rnd() * .2, l: .05 + rnd() * .12 }));
  const shards = Array.from({ length: 46 }, () => ({
    // nacen en la grieta del rostro (coordenadas de la imagen, 0..1)
    x: .08 + rnd() * .55, y: .12 + rnd() * .3, r: .006 + rnd() * rnd() * .035,
    vx: -.05 - rnd() * .22, vy: -.04 - rnd() * .2, spin: (rnd() - .5) * 5, t: rnd() * .5,
    pts: Array.from({ length: 5 }, (_, i) => [i * 1.256 + rnd() * .6, .5 + rnd() * .7]),
  }));

  function motes(g, W, H, time, color, up, alpha) {
    g.save();
    g.globalCompositeOperation = 'lighter';
    g.fillStyle = color;
    for (const m of dust) {
      const y = (((m.y - time * m.v * up) % 1) + 1) % 1;
      g.globalAlpha = alpha * (.35 + .65 * Math.abs(Math.sin(time * m.v * 2 + m.ph)));
      g.beginPath(); g.arc(m.x * W + Math.sin(time * .6 + m.ph) * 22, y * H, m.r, 0, 7); g.fill();
    }
    g.restore();
  }

  function glow(g, x, y, r, rgb, a) {
    const grad = g.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, `rgba(${rgb},${a})`); grad.addColorStop(1, `rgba(${rgb},0)`);
    g.fillStyle = grad; g.fillRect(x - r, y - r, r * 2, r * 2);
  }

  /* ---------- el dios de mármol que guarda un templo en la cabeza ---------- */
  function god(g, W, H, k, time, calm) {
    g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
    if (!bust.ready) return;
    const wide = W > H;
    const push = calm ? 1 : lerp(1, 1.14, k);
    const ih = (wide ? H * 1.04 : Math.min(H * .86, W * 1.4)) * push;
    const iw = ih * bust.width / bust.height;
    const x = (wide ? W * .66 : W * .5) - iw / 2;
    const y = (wide ? H * .52 : H * .56) - ih / 2 - (calm ? 0 : (k - .5) * H * .03);

    // dioses que caen, muy al fondo
    g.save();
    g.lineCap = 'round';
    for (const f of falls) {
      const t = (f.t + time * f.v) % 1, fx = f.x * W, fy = t * H * 1.3 - H * .15;
      const trail = g.createLinearGradient(0, fy - f.l * H, 0, fy);
      trail.addColorStop(0, 'rgba(255,170,90,0)'); trail.addColorStop(1, `rgba(255,214,160,${.5 * ramp(k, 0, .3)})`);
      g.strokeStyle = trail; g.lineWidth = 1.4;
      g.beginPath(); g.moveTo(fx - f.l * H * .1, fy - f.l * H); g.lineTo(fx, fy); g.stroke();
    }
    g.restore();

    g.save();
    g.globalCompositeOperation = 'lighter';   // el negro de la foto deja ver lo de atrás
    g.drawImage(bust, x, y, iw, ih);
    // las antorchas del templo respiran
    const flick = calm ? 1 : .8 + Math.sin(time * 7) * .12 + Math.sin(time * 17) * .08;
    glow(g, x + iw * .3, y + ih * .62, ih * .24, '255,150,60', .22 * flick * ramp(k, .15, .5));
    glow(g, x + iw * .74, y + ih * .36, ih * .4, '90,130,255', .1);
    g.restore();
    // se funden los bordes de la foto con la noche
    for (const [from, to] of [[x, x + iw * .2], [x + iw, x + iw * .9]]) {
      const fade = g.createLinearGradient(from, 0, to, 0);
      fade.addColorStop(0, '#000'); fade.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = fade; g.fillRect(Math.min(from, to) - 1, 0, Math.abs(to - from) + 1, H);
    }

    // trozos del rostro que se desprenden y flotan
    if (!calm) {
      for (const s of shards) {
        const age = clamp((k - s.t * .8) / .55);
        if (!age) continue;
        const sx = bust.width * s.x, sy = bust.height * s.y, sr = bust.width * s.r;
        g.save();
        g.translate(x + iw * (s.x + s.vx * age) + Math.sin(time + s.spin) * 5, y + ih * (s.y + s.vy * age) + Math.cos(time * .8 + s.spin) * 5);
        g.rotate(s.spin * age + time * s.spin * .05);
        const d = iw * s.r;
        g.beginPath();
        s.pts.forEach(([a, m], i) => g[i ? 'lineTo' : 'moveTo'](Math.cos(a) * d * m, Math.sin(a) * d * m));
        g.closePath(); g.clip();
        g.globalAlpha = 1 - ramp(age, .65, 1);
        g.drawImage(bust, sx - sr * 1.4, sy - sr * 1.4, sr * 2.8, sr * 2.8, -d * 1.4, -d * 1.4, d * 2.8, d * 2.8);
        g.restore();
      }
    }

    // la luz lo descubre de derecha a izquierda
    const open = ramp(k, 0, .42);
    if (open < 1) {
      const edge = lerp(x + iw * 1.05, x - iw * .5, open);
      const dark = g.createLinearGradient(edge, 0, edge + iw * .45, 0);
      dark.addColorStop(0, 'rgba(0,0,0,.97)'); dark.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = dark; g.fillRect(0, 0, Math.max(0, edge + iw * .45), H);
    }
    motes(g, W, H, time, '#ffd9a0', .018, .5);
  }

  /* ---------- el jinete: la pintura cobra vida en un shader ---------- */
  const VERT = 'attribute vec2 p; varying vec2 uv; void main(){ uv = vec2(p.x, -p.y) * .5 + .5; gl_Position = vec4(p, 0., 1.); }';
  const FRAG = `
    precision mediump float;
    varying vec2 uv;
    uniform sampler2D art;
    uniform float t;
    float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float noise(vec2 p){
      vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
      return mix(mix(hash(i), hash(i + vec2(1,0)), f.x), mix(hash(i + vec2(0,1)), hash(i + vec2(1,1)), f.x), f.y);
    }
    float spot(vec2 c, vec2 r){ return 1. - smoothstep(.5, 1., length((uv - c) / r)); }
    void main(){
      vec3 base = texture2D(art, uv).rgb;
      // la capa: tela roja que ondea, más cuanto más lejos del hombro
      float red = smoothstep(.07, .2, base.r - base.g);
      float cape = spot(vec2(.75, .69), vec2(.24, .23)) * smoothstep(.56, .9, uv.x);
      float wave = sin(uv.x * 34. - uv.y * 14. - t * 4.2) + .5 * sin(uv.x * 61. + uv.y * 22. - t * 6.5);
      vec2 at = uv + vec2(.006, .013) * wave * cape;
      // el cielo hierve; la estatua se queda quieta
      float statue = max(max(spot(vec2(.46, .66), vec2(.24, .25)), spot(vec2(.52, .86), vec2(.3, .24))), spot(vec2(.47, .45), vec2(.07, .11)));
      float sky = (1. - statue) * (1. - cape);
      vec2 q = uv * 4.5;
      at += sky * .016 * vec2(noise(q + vec2(t * .22, -t * .1)) - .5, noise(q + vec2(5.2 - t * .15, t * .18)) - .5);
      // la crin y la cola
      float hair = max(spot(vec2(.43, .53), vec2(.07, .06)), spot(vec2(.76, .93), vec2(.06, .13)));
      at.x += .004 * hair * sin(uv.y * 90. - t * 5.);
      vec3 c = texture2D(art, at).rgb;
      c *= 1. + .09 * cape * red * wave;
      // relámpagos mudos dentro de las nubes encendidas
      float lit = smoothstep(.35, .8, c.r) * sky * smoothstep(.45, .8, uv.x);
      c += lit * vec3(.22, .1, .04) * (.5 + .5 * sin(t * 1.7 + noise(uv * 6. + t * .3) * 6.));
      // destello que recorre la espada
      vec2 a = vec2(.45, .462), b = vec2(.488, .368), ab = b - a;
      float along = clamp(dot(uv - a, ab) / dot(ab, ab), 0., 1.);
      float near = exp(-pow(length((uv - a - ab * along) * vec2(1., 1.25)) * 150., 2.));
      float run = fract(t * .28) * 1.8 - .3;
      c += near * exp(-pow((along - run) * 7., 2.)) * vec3(1.1, .95, .65);
      gl_FragColor = vec4(c, 1.);
    }`;

  let glc = null, gl = null, uTime = null;
  function alive(time) {
    if (!rider.ready) return null;
    if (!glc) {
      glc = document.createElement('canvas');
      glc.width = 960; glc.height = 1200;
      gl = glc.getContext('webgl', { preserveDrawingBuffer: true });
      if (!gl || !gl.createProgram) { gl = null; return rider; }
      const shader = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
      const prog = gl.createProgram();
      gl.attachShader(prog, shader(gl.VERTEX_SHADER, VERT));
      gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, FRAG));
      gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { console.warn(gl.getProgramInfoLog(prog)); gl = null; return rider; }
      gl.useProgram(prog);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      const loc = gl.getAttribLocation(prog, 'p');
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
      for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, rider);
      uTime = gl.getUniformLocation(prog, 't');
    }
    if (!gl) return rider;
    gl.viewport(0, 0, glc.width, glc.height);
    gl.uniform1f(uTime, time % 600);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    return glc;
  }

  // lienzo con los bordes laterales y superior difuminados
  let soft = null;
  function feathered(img) {
    if (!soft) { soft = document.createElement('canvas'); soft.width = 960; soft.height = 1200; }
    const c = soft.getContext('2d');
    c.globalCompositeOperation = 'copy';
    c.drawImage(img, 0, 0, 960, 1200);
    c.globalCompositeOperation = 'destination-in';
    const side = c.createLinearGradient(0, 0, 960, 0);
    side.addColorStop(0, 'rgba(0,0,0,0)'); side.addColorStop(.16, '#000'); side.addColorStop(.88, '#000'); side.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = side; c.fillRect(0, 0, 960, 1200);
    return soft;
  }

  let haze = null;   // la misma pintura, desenfocada, para llenar los costados
  function emperor(g, W, H, k, time, calm) {
    g.fillStyle = '#141718'; g.fillRect(0, 0, W, H);
    const art = alive(calm ? 0 : time);
    if (!art) return;
    if (!haze) {
      haze = document.createElement('canvas'); haze.width = 48; haze.height = 60;
      haze.getContext('2d').drawImage(rider, 0, 0, 48, 60);
    }
    const cover = Math.max(W / 48, H / 60) * 1.15;
    g.drawImage(haze, (W - 48 * cover) / 2, (H - 60 * cover) / 2, 48 * cover, 60 * cover);

    // la cámara parte de los cascos y sube hasta la espada
    const rise = calm ? 1 : ramp(k, 0, .8);
    const unit = Math.min(H / 960, W / 700);              // píxeles por píxel de la pintura
    const scale = unit * lerp(1.65, 1, rise);
    const fx = lerp(540, 640, rise), fy = lerp(1170, 985, rise);
    const cx = W > H ? W * .6 : W * .5;
    g.drawImage(feathered(art), cx - fx * scale, H * .5 - fy * scale, 1200 * scale, 1500 * scale);

    // resplandor en la punta de la espada
    const tip = [cx + (585 - fx) * scale, H * .5 + (553 - fy) * scale];
    const spark = ramp(k, .68, .82) * (calm ? 1 : .8 + Math.sin(time * 5) * .2);
    g.save();
    g.globalCompositeOperation = 'lighter';
    if (spark) {
      const r = 120 * scale;
      glow(g, tip[0], tip[1], r, '255,220,150', .75 * spark);
      g.globalAlpha = spark;
      g.drawImage(Art.foam, tip[0] - r * 2.2, tip[1] - r * .05, r * 4.4, r * .1);
      g.drawImage(Art.foam, tip[0] - r * .04, tip[1] - r * 1.4, r * .08, r * 2.8);
    }
    g.restore();
    motes(g, W, H, time, '#ff9a4d', .06, .8);

    // sombra a la izquierda, donde va el texto
    const shade = g.createLinearGradient(0, 0, W * .55, 0);
    shade.addColorStop(0, 'rgba(8,10,12,.72)'); shade.addColorStop(1, 'rgba(8,10,12,0)');
    g.fillStyle = shade; g.fillRect(0, 0, W, H);
  }

  function draw(g, { width: W, height: H, s, time, calm }) {
    if (s <= 0 || s >= 1) return;
    g.save();
    g.globalAlpha = ramp(s, 0, .07) * (1 - ramp(s, .93, 1));
    const cross = ramp(s, .46, .56);
    if (cross < 1) god(g, W, H, clamp(s / .52), time, calm);
    if (cross > 0) {
      g.globalAlpha *= cross;
      emperor(g, W, H, clamp((s - .48) / .48), time, calm);
    }
    g.restore();
    // el paso de uno a otro es un fogonazo
    const flash = ramp(s, .45, .51) * (1 - ramp(s, .51, .6));
    if (flash) { g.save(); g.globalCompositeOperation = 'lighter'; glow(g, W * .6, H * .5, Math.hypot(W, H) * .7, '255,170,100', .8 * flash); g.restore(); }
  }

  return { draw };
})();

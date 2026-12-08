/* Ícaro: el dibujo se monta sobre una malla WebGL para que las alas batan
   y la cera se las vaya comiendo desde las puntas. */
const Hero = (() => {
  // recorte del dibujo original (deja fuera los bordes del papel)
  const CROP = { x: 115, y: 118, w: 1005, h: 1542 };
  const PAD = .12;                 // margen para que las alas no se corten al batir
  const COLS = 48, ROWS = 72;

  const out = document.createElement('canvas');
  let gl = null, flat = null, uniforms = null, ready = false;

  const VERT = `
    attribute vec2 uv;
    uniform float flapL, flapR, time, wind, aspect;
    varying vec2 vUv;
    varying float vWing;

    // peso de un ala: crece del hombro a la punta y se apaga lejos de su eje
    float wing(vec2 p, vec2 root, vec2 tip) {
      vec2 axis = tip - root;
      float t = clamp(dot(p - root, axis) / dot(axis, axis), 0.0, 1.2);
      float d = length(p - root - axis * t);
      return smoothstep(0.05, 0.75, t) * (1.0 - smoothstep(0.2, 0.46, d));
    }
    vec2 turn(vec2 p, vec2 c, float a) {
      float s = sin(a), k = cos(a);
      vec2 q = p - c;
      return c + vec2(k * q.x - s * q.y, s * q.x + k * q.y);
    }
    void main() {
      vec2 A = vec2(aspect, 1.0);
      vec2 p = uv * A;
      vec2 rootL = vec2(.45, .66) * A, tipL = vec2(.08, .02) * A;
      vec2 rootR = vec2(.63, .76) * A, tipR = vec2(.98, .38) * A;
      float l = wing(p, rootL, tipL), r = wing(p, rootR, tipR);
      vec2 q = turn(p, rootL, flapL * l);
      q = turn(q, rootR, flapR * r);
      // viento: las puntas tiemblan
      q.x += sin(time * 9.0 + uv.y * 22.0) * .006 * wind * (l + r);
      q.y += cos(time * 11.0 + uv.x * 25.0) * .006 * wind * (l + r);
      vUv = uv;
      vWing = max(l, r);
      vec2 n = (q / A - .5) / (1.0 + ${PAD * 2});
      gl_Position = vec4(n.x * 2.0, -n.y * 2.0, 0.0, 1.0);
    }`;

  const FRAG = `
    precision mediump float;
    uniform sampler2D art;
    uniform float melt;
    varying vec2 vUv;
    varying float vWing;

    float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
    float noise(vec2 p) {
      vec2 i = floor(p), f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x),
                 mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
    }
    void main() {
      vec4 c = texture2D(art, vUv);
      float n = noise(vUv * vec2(26.0, 40.0)) * .7 + noise(vUv * 90.0) * .3;
      float edge = n - (melt * vWing * 1.15 - .08);
      if (edge < 0.0) discard;
      float glow = (1.0 - smoothstep(0.0, 0.09, edge)) * step(0.01, melt) * step(0.05, vWing);
      c.rgb = mix(c.rgb, vec3(.98, .66, .16) * c.a, glow);
      gl_FragColor = c;
    }`;

  function setup(art) {
    const k = Math.min(1, 1500 / art.height);
    out.width = Math.round(art.width * k * (1 + PAD * 2));
    out.height = Math.round(art.height * k * (1 + PAD * 2));
    gl = out.getContext('webgl', { premultipliedAlpha: true });
    if (!gl) return;

    const program = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, src);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      console.warn('Ícaro sin animación de malla:', gl.getProgramInfoLog(program));
      gl = null;
      return;
    }
    gl.useProgram(program);

    const verts = [], index = [];
    for (let y = 0; y <= ROWS; y++) for (let x = 0; x <= COLS; x++) verts.push(x / COLS, y / ROWS);
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
      const i = y * (COLS + 1) + x, j = i + COLS + 1;
      index.push(i, i + 1, j, i + 1, j + 1, j);
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(verts), gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(index), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(program, 'uv');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, art);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

    uniforms = {};
    for (const n of ['flapL', 'flapR', 'time', 'wind', 'melt', 'aspect']) uniforms[n] = gl.getUniformLocation(program, n);
    gl.uniform1f(uniforms.aspect, art.width / art.height);
    gl.viewport(0, 0, out.width, out.height);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  }

  const img = new Image();
  img.onload = () => {
    const crop = document.createElement('canvas');
    crop.width = CROP.w; crop.height = CROP.h;
    crop.getContext('2d').drawImage(img, CROP.x, CROP.y, CROP.w, CROP.h, 0, 0, CROP.w, CROP.h);
    flat = Art.removeBackground(crop);
    setup(flat);
    ready = true;
  };
  img.src = 'assets/icaro.webp';

  /* Actualiza el cuadro y devuelve [imagen, ancho, alto] relativos a la altura de la figura. */
  function frame({ time, flap, wind, melt }) {
    if (!ready) return null;
    if (!gl) return [flat, flat.width / flat.height, 1];
    gl.uniform1f(uniforms.flapL, flap);
    gl.uniform1f(uniforms.flapR, -flap * .8);
    gl.uniform1f(uniforms.time, time);
    gl.uniform1f(uniforms.wind, wind);
    gl.uniform1f(uniforms.melt, melt);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawElements(gl.TRIANGLES, COLS * ROWS * 6, gl.UNSIGNED_SHORT, 0);
    const grow = 1 + PAD * 2;
    return [out, (flat.width / flat.height) * grow, grow];
  }

  return { frame };
})();

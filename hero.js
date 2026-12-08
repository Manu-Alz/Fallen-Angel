/* Ícaro: cada dibujo se monta sobre una malla WebGL con "huesos" propios para que
   alas y piernas se muevan, y la cera se coma las alas desde las puntas. */
const Hero = (() => {
  const PAD = .12;                 // margen para que las alas no se corten al moverse
  const COLS = 48, ROWS = 72;

  /* Coordenadas de cada hueso relativas al recorte (0..1); radios en alturas del recorte.
     radius: dónde se apaga el movimiento. pin: zona que no se mueve (brazos, torso). */
  const NONE = { root: [0, 0], tip: [0, 1], radius: [0, .001], wing: 0 };
  const FREE = [[0, 0], [0, 1], [-2, -1]];
  const RIGS = {
    ascenso: {
      src: 'assets/icaro-ascenso-cut.png',
      crop: [0, 0, 326, 678],
      cut: true,                   // el PNG ya viene sin fondo
      bones: [
        { root: [.638, .468], tip: [.822, .032], radius: [.07, .15], wing: 1 },
        { root: [.454, .622], tip: [.071, .925], radius: [.09, .17], wing: 1 },
        { root: [.583, .696], tip: [.623, .984], radius: [.09, .14], wing: 0 },
      ],
      pins: [
        [[.583, .453], [.644, .254], [.025, .06]],
        [[.439, .571], [.193, .726], [.02, .045]],
        [[.531, .445], [.592, .696], [.06, .1]],
      ],
    },
    caida: {
      src: 'assets/icaro.webp',
      crop: [115, 118, 1005, 1542],
      bones: [
        { root: [.45, .66], tip: [.08, .02], radius: [.2, .46], wing: 1 },
        { root: [.63, .76], tip: [.98, .38], radius: [.2, .46], wing: 1 },
        NONE,
      ],
      pins: [FREE, FREE, FREE],
    },
  };

  const VERT = `
    attribute vec2 uv;
    uniform vec2 root[3], tip[3], radius[3], pinA[3], pinB[3], pinR[3];
    uniform float angle[3], squash[3], isWing[3];
    uniform float time, wind, aspect;
    varying vec2 vUv;
    varying float vWing;

    float dist(vec2 p, vec2 a, vec2 b, out float t) {
      vec2 axis = b - a;
      t = clamp(dot(p - a, axis) / dot(axis, axis), 0.0, 1.2);
      return length(p - a - axis * t);
    }
    void main() {
      vec2 A = vec2(aspect, 1.0);
      vec2 p = uv * A, q = p;
      float keep = 1.0, t;
      for (int i = 0; i < 3; i++) {
        float d = dist(p, pinA[i] * A, pinB[i] * A, t);
        keep *= smoothstep(pinR[i].x, pinR[i].y, d);
      }
      float wings = 0.0;
      for (int i = 0; i < 3; i++) {
        vec2 c = root[i] * A;
        float d = dist(p, c, tip[i] * A, t);
        float w = smoothstep(0.05, 0.75, t) * (1.0 - smoothstep(radius[i].x, radius[i].y, d));
        wings = max(wings, w * isWing[i]);
        w *= mix(1.0, keep, isWing[i]);
        float s = sin(angle[i] * w), k = cos(angle[i] * w);
        vec2 v = (q - c) * (1.0 - squash[i] * w);
        q = c + vec2(k * v.x - s * v.y, s * v.x + k * v.y);
      }
      // viento: las puntas tiemblan
      q.x += sin(time * 9.0 + uv.y * 22.0) * .006 * wind * wings;
      q.y += cos(time * 11.0 + uv.x * 25.0) * .006 * wind * wings;
      vUv = uv;
      vWing = wings * keep;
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

  function setup(rig, art) {
    const out = rig.out = document.createElement('canvas');
    const k = Math.min(1, 1500 / art.height);
    out.width = Math.round(art.width * k * (1 + PAD * 2));
    out.height = Math.round(art.height * k * (1 + PAD * 2));
    const gl = out.getContext('webgl', { premultipliedAlpha: true });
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

    const u = n => gl.getUniformLocation(program, n);
    const flat2 = list => new Float32Array(list.flat());
    gl.uniform2fv(u('root'), flat2(rig.bones.map(b => b.root)));
    gl.uniform2fv(u('tip'), flat2(rig.bones.map(b => b.tip)));
    gl.uniform2fv(u('radius'), flat2(rig.bones.map(b => b.radius)));
    gl.uniform1fv(u('isWing'), new Float32Array(rig.bones.map(b => b.wing)));
    ['pinA', 'pinB', 'pinR'].forEach((n, i) => gl.uniform2fv(u(n), flat2(rig.pins.map(pin => pin[i]))));
    gl.uniform1f(u('aspect'), art.width / art.height);
    rig.uniforms = {};
    for (const n of ['angle', 'squash', 'time', 'wind', 'melt']) rig.uniforms[n] = u(n);
    gl.viewport(0, 0, out.width, out.height);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    rig.gl = gl;
  }

  for (const rig of Object.values(RIGS)) {
    const img = new Image();
    img.onload = () => {
      const [x, y, w, h] = rig.crop;
      const crop = document.createElement('canvas');
      crop.width = w; crop.height = h;
      crop.getContext('2d').drawImage(img, x, y, w, h, 0, 0, w, h);
      rig.flat = rig.cut ? crop : Art.removeBackground(crop);
      setup(rig, rig.flat);
    };
    img.src = rig.src;
  }

  /* Actualiza una pose y devuelve [imagen, ancho, alto] relativos a la altura de la figura. */
  function frame(name, { time, angle, squash, wind, melt }) {
    const rig = RIGS[name];
    if (!rig.flat) return null;
    const ratio = rig.flat.width / rig.flat.height;
    const { gl, uniforms } = rig;
    if (!gl) return [rig.flat, ratio, 1];
    gl.uniform1fv(uniforms.angle, new Float32Array(angle));
    gl.uniform1fv(uniforms.squash, new Float32Array(squash));
    gl.uniform1f(uniforms.time, time);
    gl.uniform1f(uniforms.wind, wind);
    gl.uniform1f(uniforms.melt, melt);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawElements(gl.TRIANGLES, COLS * ROWS * 6, gl.UNSIGNED_SHORT, 0);
    const grow = 1 + PAD * 2;
    return [rig.out, ratio * grow, grow];
  }

  return { frame };
})();

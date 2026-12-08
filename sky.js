/* Cielo volumétrico: nubes de ruido iluminadas, en un shader. Se calcula a media
   resolución (las nubes son suaves) y se estira sobre el lienzo principal. */
const Sky = (() => {
  const out = document.createElement('canvas');
  const gl = out.getContext('webgl', { alpha: true, premultipliedAlpha: true });
  const none = { render: () => null, bank: () => null, sun: () => null };
  if (!gl) return none;

  const VERT = `
    attribute vec2 pos;
    void main() { gl_Position = vec4(pos, 0.0, 1.0); }`;

  const FRAG = `
    precision mediump float;
    uniform vec2 res;
    uniform vec3 top, bottom, light, shade, flash;
    uniform float time, alt, cover, roll, front, offset;
    uniform vec3 star;

    float hash(vec2 p) {
      p = fract(p * vec2(.1031, .1030));
      p += dot(p, p.yx + 33.33);
      return fract((p.x + p.y) * p.x);
    }
    float noise(vec2 p) {
      vec2 i = floor(p), f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x),
                 mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
    }
    float fbm(vec2 p) {
      float v = 0.0, a = .5;
      for (int i = 0; i < 5; i++) {
        v += a * noise(p);
        p = mat2(1.6, 1.2, -1.2, 1.6) * p;
        a *= .5;
      }
      return v;
    }

    // una capa de nubes: devuelve color y densidad
    vec4 layer(vec2 p, float amount) {
      vec2 warp = vec2(fbm(p + time * .025), fbm(p + 5.2 - time * .018));
      float n = fbm(p + warp * 1.4);
      float above = fbm(p + warp * 1.4 + vec2(.06, -.2));
      float edge = 1.0 - amount;
      float d = smoothstep(edge - .12, edge + .3, n);
      float lit = clamp((n - above) * 3.2 + .55, 0.0, 1.0);
      return vec4(mix(shade, light, lit), d);
    }

    // el sol: superficie que hierve, corona de llamaradas y haces
    vec4 sunDisc(vec2 uv) {
      vec2 q = (uv - star.xy) * vec2(res.x / res.y, 1.0);
      float r = length(q) / star.z;
      vec2 dir = q / max(length(q), 1e-4);
      float flame = fbm(dir * 3.2 + vec2(r * 1.6 - time * .22, time * .07));
      float fine = fbm(dir * 11.0 + vec2(time * .09, r * 3.0 - time * .45));
      float corona = exp(-(r - 1.0) * (3.4 - flame * 2.6)) * step(.97, r);
      float rays = pow(fbm(dir * 7.0 + time * .035), 3.0) * 3.2 * exp(-(r - 1.0) * .55) * step(1.0, r);
      float halo = exp(-max(r - 1.0, 0.0) * 1.25);

      vec3 col = mix(vec3(.96, .45, .12), vec3(1.0, .8, .36), halo);
      float a = clamp(halo * .55 + rays * .5 + corona * (.55 + fine), 0.0, 1.0);
      col = mix(col, vec3(1.0, .9, .6), clamp(corona * fine * 1.6, 0.0, 1.0));

      // disco: granulación, manchas más oscuras y borde incandescente
      float disc = 1.0 - smoothstep(.97, 1.02, r);
      vec2 s = q / star.z;
      float boil = fbm(s * 4.5 + vec2(fbm(s * 3.0 + time * .12), fbm(s * 3.0 - time * .1)) * 1.8);
      float grain = fbm(s * 17.0 + time * .25);
      vec3 face = mix(vec3(1.0, .62, .13), vec3(1.0, .87, .4), smoothstep(.22, .82, boil));
      face = mix(face, vec3(1.0, .97, .8), smoothstep(.55, .8, grain) * .6 + (1.0 - smoothstep(0.0, .95, r)) * .85);
      face += vec3(.25, .12, 0.0) * smoothstep(.75, 1.0, r);
      col = mix(col, face, disc);
      a = max(a, disc);
      return vec4(col * a, a);
    }

    // el banco que él atraviesa: una masa densa con relieve, delante de todo
    vec4 bankCloud(vec2 uv) {
      vec2 p = vec2((uv.x - .5) * res.x / res.y, uv.y - offset) * 3.1;
      vec2 warp = vec2(fbm(p + time * .08), fbm(p + 4.7 - time * .06));
      float n = fbm(p + warp * 1.3);
      float above = fbm(p + warp * 1.3 + vec2(-.1, -.24));
      float lit = clamp((n - above) * 4.2 + .52, 0.0, 1.0);
      vec3 c = mix(vec3(.47, .27, .29), vec3(1.0, .94, .82), lit);
      c = mix(c, vec3(.93, .68, .46), smoothstep(.35, .75, warp.y) * .45);
      float reach = abs(uv.y - .5 - offset) + (n - .5) * 1.1;
      float a = 1.0 - smoothstep(.86, 1.28, reach);
      return vec4(c * a, a);
    }

    void main() {
      vec2 uv = gl_FragCoord.xy / res;
      uv.y = 1.0 - uv.y;
      if (front > 1.5) { gl_FragColor = sunDisc(uv); return; }
      if (front > 0.5) { gl_FragColor = bankCloud(uv); return; }
      vec2 q = (uv - .5) * vec2(res.x / res.y, 1.0);
      q = mat2(cos(roll), sin(roll), -sin(roll), cos(roll)) * q;

      vec3 col = mix(top, bottom, smoothstep(0.0, 1.0, uv.y));
      // lejos: bancos pequeños y lentos; cerca: masas grandes y veloces
      vec4 far = layer(q * vec2(2.4, 3.4) + vec2(3.1, -alt * 1.1), cover);
      col = mix(col, mix(far.rgb, col, .35), far.a * step(.001, cover));
      vec4 near = layer(q * vec2(1.2, 1.7) + vec2(9.7, -alt * 1.9), cover * .86);
      // el centro queda más despejado para que se lea la figura
      float clear = mix(.45, 1.0, smoothstep(.12, .6, length(q * vec2(1.0, .7))));
      col = mix(col, near.rgb, near.a * clear * step(.001, cover));

      // relámpago: enciende las nubes desde adentro
      float dist = length((uv - flash.xy) * vec2(res.x / res.y, 1.0));
      col += vec3(.62, .7, 1.0) * flash.z * exp(-dist * 2.6) * (.25 + far.a + near.a);

      gl_FragColor = vec4(col + (hash(gl_FragCoord.xy) - .5) / 128.0, 1.0);
    }`;

  const program = gl.createProgram();
  for (const [type, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, src);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    console.warn('Cielo sin shader:', gl.getProgramInfoLog(program));
    return none;
  }
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(program, 'pos');
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const u = {};
  for (const n of ['res', 'top', 'bottom', 'light', 'shade', 'flash', 'time', 'alt', 'cover', 'roll', 'front', 'offset', 'star']) u[n] = gl.getUniformLocation(program, n);

  const rgb = c => c.map(v => v / 255);

  function size(width, height) {
    const k = Math.min(.6, 900 / Math.max(width, height));
    const w = Math.max(2, Math.round(width * k)), h = Math.max(2, Math.round(height * k));
    if (out.width !== w || out.height !== h) { out.width = w; out.height = h; gl.viewport(0, 0, w, h); }
    gl.uniform2f(u.res, w, h);
  }

  // offset en alturas de pantalla: positivo = todavía abajo
  function bank({ width, height, offset, time }) {
    size(width, height);
    gl.uniform1f(u.front, 1);
    gl.uniform1f(u.offset, offset);
    gl.uniform1f(u.time, time);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    return out;
  }

  // x, y en fracciones de pantalla; r en alturas
  function sun({ width, height, x, y, r, time }) {
    size(width, height);
    gl.uniform1f(u.front, 2);
    gl.uniform3f(u.star, x, y, r);
    gl.uniform1f(u.time, time);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    return out;
  }

  function render({ width, height, top, bottom, light, shade, cover, time, alt, roll, flash }) {
    size(width, height);
    gl.uniform1f(u.front, 0);
    gl.uniform3fv(u.top, rgb(top));
    gl.uniform3fv(u.bottom, rgb(bottom));
    gl.uniform3fv(u.light, rgb(light));
    gl.uniform3fv(u.shade, rgb(shade));
    gl.uniform3fv(u.flash, flash);
    gl.uniform1f(u.time, time);
    gl.uniform1f(u.alt, alt);
    gl.uniform1f(u.cover, cover);
    gl.uniform1f(u.roll, roll);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    return out;
  }

  return { render, bank, sun };
})();

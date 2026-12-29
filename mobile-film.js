/* ==========================================================================
   MOBILE FILM v3 — Vanilla WebGL2 Fluid Portal & Sobel Etch Driver.
   Replaces the cheap CSS circle wipe with a real-time GLSL ES 3.00 pipeline
   modeled on Shopify Editions Winter '26 while honoring The New Me's palette:
     - Cover-fitted aspect UV mapping in GLSL (landscape & portrait safe)
     - Domain-warped 4-octave Simplex FBM + center eruption field
     - 3x3 Sobel luminance contour pass rendered as ivory ink etch on Scene A
       right ahead of the eroding frontier (active only mid-transition)
     - UV swirl displacement melting outgoing -> incoming textures
     - Warm golden-ivory threshold glow + fragment-sharp sparkle motes
     - Bottom-to-center masked headline travel via GSAP ScrollTrigger
     - CSS position: sticky stage (zero ScrollTrigger pin: true jitter)
     - Instant poster visible at 0ms + automatic DOM crossfade fallback on
       context loss / non-WebGL2 browsers + complete reduced-motion static path
   ========================================================================== */
(function () {
  'use strict';

  var MOBILE_MQ = '(max-width: 768px)';
  var REDUCED_MQ = '(prefers-reduced-motion: reduce)';
  var MOBILE_SESSION_SEED = 12.0 + Math.random() * 85.4;

  function clamp01(v) {
    return v < 0 ? 0 : v > 1 ? 1 : v;
  }

  function smoothstep(a, b, x) {
    var t = clamp01((x - a) / (b - a));
    return t * t * (3 - 2 * t);
  }

  var VERTEX_SRC =
    '#version 300 es\n' +
    'in vec2 a_pos;\n' +
    'out vec2 v_uv;\n' +
    'void main() {\n' +
    '  v_uv = a_pos * 0.5 + 0.5;\n' +
    '  gl_Position = vec4(a_pos, 0.0, 1.0);\n' +
    '}\n';

  var FRAGMENT_SRC =
    '#version 300 es\n' +
    'precision highp float;\n' +
    '\n' +
    'in vec2 v_uv;\n' +
    'out vec4 outColor;\n' +
    '\n' +
    'uniform sampler2D uTexA;\n' +
    'uniform sampler2D uTexB;\n' +
    'uniform vec2 uRes;\n' +
    'uniform vec2 uTexSizeA;\n' +
    'uniform vec2 uTexSizeB;\n' +
    'uniform float uMix;\n' +
    'uniform float uSeed;\n' +
    'uniform float uZoomA;\n' +
    'uniform float uZoomB;\n' +
    'uniform vec2 uPanA;\n' +
    'uniform vec2 uPanB;\n' +
    'uniform float uTime;\n' +
    '\n' +
    'vec2 coverUV(vec2 uv, float cAsp, float tAsp, float zoom, vec2 pan) {\n' +
    '  vec2 c = uv - 0.5;\n' +
    '  if (cAsp > tAsp) {\n' +
    '    c.y *= tAsp / cAsp;\n' +
    '  } else {\n' +
    '    c.x *= cAsp / tAsp;\n' +
    '  }\n' +
    '  return clamp(c / zoom + 0.5 + pan, vec2(0.002), vec2(0.998));\n' +
    '}\n' +
    '\n' +
    'float hash21(vec2 p) {\n' +
    '  p = fract(p * vec2(123.34, 456.21));\n' +
    '  p += dot(p, p + 45.32);\n' +
    '  return fract(p.x * p.y);\n' +
    '}\n' +
    '\n' +
    'float vnoise(vec2 p) {\n' +
    '  vec2 i = floor(p);\n' +
    '  vec2 f = fract(p);\n' +
    '  vec2 u = f * f * (3.0 - 2.0 * f);\n' +
    '  float a = hash21(i);\n' +
    '  float b = hash21(i + vec2(1.0, 0.0));\n' +
    '  float c = hash21(i + vec2(0.0, 1.0));\n' +
    '  float d = hash21(i + vec2(1.0, 1.0));\n' +
    '  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);\n' +
    '}\n' +
    '\n' +
    'float fbm(vec2 p) {\n' +
    '  float s = 0.0;\n' +
    '  float a = 0.5;\n' +
    '  mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);\n' +
    '  for (int i = 0; i < 4; i++) {\n' +
    '    s += a * vnoise(p);\n' +
    '    p = rot * p * 2.03 + vec2(1.7, 9.2);\n' +
    '    a *= 0.5;\n' +
    '  }\n' +
    '  return s;\n' +
    '}\n' +
    '\n' +
    'float luma(vec3 c) {\n' +
    '  return dot(c, vec3(0.299, 0.587, 0.114));\n' +
    '}\n' +
    '\n' +
    'float sobelEdge(sampler2D tex, vec2 uv, vec2 px) {\n' +
    '  float tl = luma(texture(tex, uv + vec2(-px.x,  px.y)).rgb);\n' +
    '  float l  = luma(texture(tex, uv + vec2(-px.x,  0.0)).rgb);\n' +
    '  float bl = luma(texture(tex, uv + vec2(-px.x, -px.y)).rgb);\n' +
    '  float t  = luma(texture(tex, uv + vec2( 0.0,   px.y)).rgb);\n' +
    '  float b  = luma(texture(tex, uv + vec2( 0.0,  -px.y)).rgb);\n' +
    '  float tr = luma(texture(tex, uv + vec2( px.x,  px.y)).rgb);\n' +
    '  float r  = luma(texture(tex, uv + vec2( px.x,  0.0)).rgb);\n' +
    '  float br = luma(texture(tex, uv + vec2( px.x, -px.y)).rgb);\n' +
    '  float gx = tr + 2.0 * r + br - (tl + 2.0 * l + bl);\n' +
    '  float gy = bl + 2.0 * b + br - (tl + 2.0 * t + tr);\n' +
    '  return length(vec2(gx, gy));\n' +
    '}\n' +
    '\n' +
    'float sparkleMotes(vec2 p, float density, float scale, float seed) {\n' +
    '  vec2 g = p * scale;\n' +
    '  vec2 id = floor(g);\n' +
    '  vec2 gv = fract(g) - 0.5;\n' +
    '  float rnd = hash21(id + seed);\n' +
    '  if (rnd < density) return 0.0;\n' +
    '  vec2 off = vec2(hash21(id * 1.7 + 3.1), hash21(id * 2.3 + 7.9)) - 0.5;\n' +
    '  vec2 dxy = gv - off * 0.52;\n' +
    '  float d = length(dxy);\n' +
    '  float twinkle = 0.35 + 0.65 * sin(rnd * 42.0 + uTime * 3.4 + uMix * 14.0);\n' +
    '  float dotCore = smoothstep(0.14, 0.0, d);\n' +
    '  float crossStar = (rnd > 0.965) ? max(exp(-abs(dxy.x) * 30.0) * exp(-abs(dxy.y) * 7.0), exp(-abs(dxy.y) * 30.0) * exp(-abs(dxy.x) * 7.0)) * 1.8 : 0.0;\n' +
    '  return (dotCore + crossStar) * twinkle;\n' +
    '}\n' +
    '\n' +
    'void main() {\n' +
    '  float cAsp = uRes.x / max(1.0, uRes.y);\n' +
    '  float tAspA = uTexSizeA.x / max(1.0, uTexSizeA.y);\n' +
    '  vec2 uvA = coverUV(v_uv, cAsp, tAspA, uZoomA, uPanA);\n' +
    '\n' +
    '  // Fast path during chapter reading holds (saves mobile GPU cycles)\n' +
    '  if (uMix <= 0.002) {\n' +
    '    outColor = texture(uTexA, uvA);\n' +
    '    return;\n' +
    '  }\n' +
    '  float tAspB = uTexSizeB.x / max(1.0, uTexSizeB.y);\n' +
    '  vec2 uvB = coverUV(v_uv, cAsp, tAspB, uZoomB, uPanB);\n' +
    '  if (uMix >= 0.998) {\n' +
    '    outColor = texture(uTexB, uvB);\n' +
    '    return;\n' +
    '  }\n' +
    '\n' +
    '  vec2 p = (v_uv - 0.5) * vec2(cAsp, 1.0);\n' +
    '  float sA = hash21(vec2(uSeed, 1.7));\n' +
    '  float sB = hash21(vec2(uSeed, 5.3));\n' +
    '  float sC = hash21(vec2(uSeed, 9.1));\n' +
    '  vec2 origin = vec2((sA - 0.5) * 0.44 * cAsp, (sB - 0.5) * 0.48);\n' +
    '  vec2 pOrg = p - origin;\n' +
    '  float rotA = sC * 6.28318;\n' +
    '  mat2 seedRot = mat2(cos(rotA), -sin(rotA), sin(rotA), cos(rotA));\n' +
    '  vec2 pRot = seedRot * pOrg * vec2(0.85 + 0.55 * sA, 1.15 - 0.35 * sB);\n' +
    '  float rOrg = length(pRot);\n' +
    '\n' +
    '  // Smooth Cartesian domain-warped FBM (zero polar atan pinch)\n' +
    '  vec2 q = vec2(\n' +
    '    fbm(pRot * 4.4 + vec2(uSeed * 2.1, uTime * 0.16 + uMix * 0.42)),\n' +
    '    fbm(pRot * 4.8 + vec2(5.2 + uSeed * 1.7, 1.3 - uTime * 0.14 - uMix * 0.36))\n' +
    '  );\n' +
    '  vec2 w = vec2(\n' +
    '    fbm(pRot * 7.8 + 1.45 * q + vec2(1.7 + sA * 4.0, 9.2)),\n' +
    '    fbm(pRot * 8.4 + 1.45 * q + vec2(8.3, 2.8 + sB * 4.0))\n' +
    '  );\n' +
    '  float fineNoise = fbm(pRot * 9.5 + 1.3 * w);\n' +
    '\n' +
    '  float transBell = sin(uMix * 3.14159265);\n' +
    '  float breathe = sin(uTime * 1.25 + uSeed) * 0.016 * transBell;\n' +
    '  float field = clamp(rOrg * 0.30 + fineNoise * 0.76 - 0.08, 0.0, 1.0);\n' +
    '  float thresh = mix(-0.08, 1.08, uMix) + breathe;\n' +
    '  float d = field - thresh;\n' +
    '\n' +
    '  float nearBand = exp(-d * d * 85.0);\n' +
    '  vec2 flow = (q - 0.5) * 0.054 * nearBand;\n' +
    '  vec2 dirOut = (pOrg / max(0.18, length(pOrg))) * 0.020 * nearBand;\n' +
    '  vec2 warpedA = clamp(uvA + flow + dirOut, vec2(0.002), vec2(0.998));\n' +
    '  vec2 warpedB = clamp(uvB - flow * 0.65, vec2(0.002), vec2(0.998));\n' +
    '\n' +
    '  vec3 colA = texture(uTexA, warpedA).rgb;\n' +
    '  vec3 colB = texture(uTexB, warpedB).rgb;\n' +
    '\n' +
    '  float etchZone = (1.0 - smoothstep(0.0, 0.16, max(d, 0.0))) * step(0.0, d) * transBell;\n' +
    '  if (etchZone > 0.01) {\n' +
    '    vec2 pxA = 1.2 / max(uTexSizeA, vec2(64.0));\n' +
    '    float edge = sobelEdge(uTexA, warpedA, pxA);\n' +
    '    float lum = luma(colA);\n' +
    '    vec3 darkParchment = vec3(0.045, 0.065, 0.05) + lum * vec3(0.11, 0.13, 0.11);\n' +
    '    float stipple = 0.72 + 0.28 * vnoise(p * 130.0);\n' +
    '    vec3 ivoryInk = vec3(0.98, 0.94, 0.84) * smoothstep(0.08, 0.44, edge) * stipple * 1.55;\n' +
    '    colA = mix(colA, darkParchment + ivoryInk, etchZone * 0.90);\n' +
    '  }\n' +
    '\n' +
    '  float revealMask = 1.0 - smoothstep(-0.009, 0.009, d);\n' +
    '  vec3 baseCol = mix(colA, colB, revealMask);\n' +
    '\n' +
    '  float ridge = smoothstep(0.055, 0.0, abs(d));\n' +
    '  float whiteHot = pow(ridge, 2.5) * 3.1 * transBell;\n' +
    '  float corona = smoothstep(0.17, 0.0, abs(d)) * 0.52 * transBell;\n' +
    '  float motes = (sparkleMotes(p + flow * 1.4, 0.84, 62.0, uSeed)\n' +
    '              + sparkleMotes(p - flow * 1.1, 0.89, 118.0, uSeed + 17.3) * 0.85) * smoothstep(0.20, 0.0, abs(d)) * transBell;\n' +
    '\n' +
    '  outColor = vec4(clamp(baseCol + vec3(1.00, 0.99, 0.95) * whiteHot + vec3(1.00, 0.86, 0.50) * corona + vec3(1.00, 0.98, 0.92) * motes * 1.55, 0.0, 1.0), 1.0);\n' +
    '}\n';

  function compileProgram(gl, vsSrc, fsSrc) {
    function makeShader(type, src) {
      var sh = gl.createShader(type);
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
        gl.deleteShader(sh);
        return null;
      }
      return sh;
    }
    var vs = makeShader(gl.VERTEX_SHADER, vsSrc);
    var fs = makeShader(gl.FRAGMENT_SHADER, fsSrc);
    if (!vs || !fs) return null;

    var prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      gl.deleteProgram(prog);
      return null;
    }
    return prog;
  }

  /**
   * Builds the WebGL2 renderer bound to the DOM's loaded <img> textures.
   * Returns null if WebGL2 or shader compilation fails so DOM crossfade runs.
   */
  function createGlRenderer(track, canvas, imgEls) {
    var gl = canvas.getContext('webgl2', {
      alpha: false,
      antialias: false,
      depth: false,
      stencil: false,
      powerPreference: 'high-performance'
    });
    if (!gl) return null;

    var prog = compileProgram(gl, VERTEX_SRC, FRAGMENT_SRC);
    if (!prog) return null;

    var vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    var vbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([
      -1, -1, 1, -1, -1, 1,
      -1, 1, 1, -1, 1, 1
    ]), gl.STATIC_DRAW);
    var locPos = gl.getAttribLocation(prog, 'a_pos');
    gl.enableVertexAttribArray(locPos);
    gl.vertexAttribPointer(locPos, 2, gl.FLOAT, false, 0, 0);

    var uLoc = {
      texA: gl.getUniformLocation(prog, 'uTexA'),
      texB: gl.getUniformLocation(prog, 'uTexB'),
      res: gl.getUniformLocation(prog, 'uRes'),
      sizeA: gl.getUniformLocation(prog, 'uTexSizeA'),
      sizeB: gl.getUniformLocation(prog, 'uTexSizeB'),
      mix: gl.getUniformLocation(prog, 'uMix'),
      seed: gl.getUniformLocation(prog, 'uSeed'),
      zoomA: gl.getUniformLocation(prog, 'uZoomA'),
      zoomB: gl.getUniformLocation(prog, 'uZoomB'),
      panA: gl.getUniformLocation(prog, 'uPanA'),
      panB: gl.getUniformLocation(prog, 'uPanB'),
      time: gl.getUniformLocation(prog, 'uTime')
    };

    var textures = new Array(imgEls.length);
    var sizes = imgEls.map(function () { return [1, 1]; });
    var uploadedCount = 0;

    function createPlaceholderTex() {
      var t = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([5, 8, 7, 255]));
      return t;
    }

    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    for (var i = 0; i < imgEls.length; i++) {
      textures[i] = createPlaceholderTex();
    }

    var dirty = true;
    var onFrameNeeded = function () {};

    function uploadImg(idx, img) {
      if (!img.naturalWidth || !img.naturalHeight || gl.isContextLost()) return;
      gl.bindTexture(gl.TEXTURE_2D, textures[idx]);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
      sizes[idx] = [img.naturalWidth, img.naturalHeight];
      uploadedCount++;
      if (idx === 0) track.classList.add('is-gl-ready');
      dirty = true;
      onFrameNeeded();
    }

    imgEls.forEach(function (img, idx) {
      if (img.complete && img.naturalWidth > 0) {
        uploadImg(idx, img);
      } else {
        img.addEventListener('load', function () { uploadImg(idx, img); });
        img.addEventListener('error', function () {
          // Any missing/broken image keeps safe DOM fallback layer visible
          if (idx === 0) track.classList.add('is-gl-error');
        });
      }
    });

    function resize() {
      var rect = canvas.getBoundingClientRect();
      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      var w = Math.max(1, Math.round(rect.width * dpr));
      var h = Math.max(1, Math.round(rect.height * dpr));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
        gl.viewport(0, 0, w, h);
        dirty = true;
      }
    }

    function draw(state) {
      if (!dirty || gl.isContextLost()) return;
      dirty = false;
      resize();
      gl.useProgram(prog);
      gl.bindVertexArray(vao);

      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, textures[state.idxA]);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, textures[state.idxB]);

      gl.uniform1i(uLoc.texA, 0);
      gl.uniform1i(uLoc.texB, 1);
      gl.uniform2f(uLoc.res, canvas.width, canvas.height);
      gl.uniform2fv(uLoc.sizeA, sizes[state.idxA]);
      gl.uniform2fv(uLoc.sizeB, sizes[state.idxB]);
      gl.uniform1f(uLoc.mix, state.mix);
      gl.uniform1f(uLoc.seed, (state.seed || 1.0) + MOBILE_SESSION_SEED);
      gl.uniform1f(uLoc.zoomA, state.zoomA);
      gl.uniform1f(uLoc.zoomB, state.zoomB);
      gl.uniform2fv(uLoc.panA, state.panA);
      gl.uniform2fv(uLoc.panB, state.panB);
      gl.uniform1f(uLoc.time, performance.now() * 0.001);

      gl.drawArrays(gl.TRIANGLES, 0, 6);
    }

    canvas.addEventListener('webglcontextlost', function (e) {
      e.preventDefault();
      track.classList.remove('is-gl-ready');
      track.classList.add('is-gl-error');
    });

    resize();
    return {
      isReady: function () { return uploadedCount > 0; },
      resize: resize,
      invalidate: function () { dirty = true; },
      draw: draw,
      setNotify: function (fn) { onFrameNeeded = fn; },
      destroy: function () {
        textures.forEach(function (t) { gl.deleteTexture(t); });
        gl.deleteBuffer(vbo);
        gl.deleteVertexArray(vao);
        gl.deleteProgram(prog);
      }
    };
  }

  function computePairState(p, count, seg, transHalf) {
    var idxA = 0;
    var idxB = 0;
    var mix = 0;
    var seamIdx = 1;
    for (var k = 1; k < count; k++) {
      var t0 = k * seg - transHalf;
      var t1 = k * seg + transHalf;
      if (p < t0) {
        idxA = k - 1;
        idxB = k - 1;
        break;
      }
      if (p <= t1) {
        idxA = k - 1;
        idxB = k;
        mix = (p - t0) / (t1 - t0);
        seamIdx = k;
        break;
      }
      if (k === count - 1) {
        idxA = count - 1;
        idxB = count - 1;
      }
    }
    var holdA = clamp01((p - idxA * seg) / seg);
    var holdB = clamp01((p - idxB * seg) / seg);
    return {
      idxA: idxA,
      idxB: idxB,
      mix: mix,
      seed: 1.37 + seamIdx * 3.11,
      zoomA: 1.03 + holdA * 0.12 + mix * 0.08,
      zoomB: 1.16 - mix * 0.13 + holdB * 0.06,
      panA: [0, (holdA - 0.5) * -0.075],
      panB: [0, (holdB - 0.5) * -0.075]
    };
  }

  function applyDomFallback(bgLayers, imgEls, p, count, seg, transHalf) {
    for (var i = 0; i < count; i++) {
      var enter = i === 0 ? 1 : smoothstep(i * seg - transHalf, i * seg + transHalf * 0.85, p);
      var exit = i === count - 1 ? 0 : smoothstep((i + 1) * seg - transHalf, (i + 1) * seg + transHalf, p);
      bgLayers[i].style.opacity = (enter * (1 - exit)).toFixed(3);
      if (imgEls[i]) {
        var holdP = clamp01((p - i * seg) / seg);
        imgEls[i].style.transform = 'scale(' + (1.06 + holdP * 0.05).toFixed(4) + ')';
      }
    }
  }

  function applyTypographyTravel(beatMeta, p, count, seg, transHalf) {
    for (var m = 0; m < count; m++) {
      var meta = beatMeta[m];
      // Non-overlapping clean editorial handoff across the open portal seam:
      // outgoing fades smoothly before seam center; incoming rises after seam center.
      var inStart = m === 0 ? -0.1 : m * seg + transHalf * 0.05;
      var inEnd = m === 0 ? 0.0 : m * seg + transHalf * 0.95;
      var outStart = m === count - 1 ? 2 : (m + 1) * seg - transHalf * 0.95;
      var outEnd = m === count - 1 ? 2 : (m + 1) * seg - transHalf * 0.05;

      var enterT = m === 0 ? 1 : smoothstep(inStart, inEnd, p);
      var exitT = m === count - 1 ? 0 : smoothstep(outStart, outEnd, p);
      var holdP = clamp01((p - m * seg) / seg);
      var breatheY = (0.5 - holdP) * 16;
      var vis = enterT * (1 - exitT);

      var travelY = (1 - enterT) * 22 - exitT * 18 + breatheY;
      if (meta.headline) {
        var hScale = 0.975 + enterT * 0.025 - exitT * 0.015;
        meta.headline.style.opacity = vis.toFixed(3);
        meta.headline.style.transform =
          'translate3d(0, ' + travelY.toFixed(1) + 'px, 0) scale(' + hScale.toFixed(4) + ')';
      }

      for (var s = 0; s < meta.support.length; s++) {
        var el = meta.support[s];
        var delay = Math.min(0.24, s * 0.055);
        var sEnter = m === 0 ? 1 : smoothstep(0.18 + delay, 0.98, enterT);
        var sVis = sEnter * (1 - exitT);
        var isKicker = el.classList.contains('mstage-kicker');
        var offsetSign = isKicker ? -1 : 1;
        var extraPx = offsetSign * (1 - sEnter) * 10 + travelY;
        el.style.opacity = sVis.toFixed(3);
        el.style.transform = 'translate3d(0, ' + extraPx.toFixed(1) + 'px, 0)';
      }

      var isVisibleBeat = vis > 0.02;
      meta.block.classList.toggle('is-active', isVisibleBeat);
      if (isVisibleBeat) meta.block.removeAttribute('inert');
      else meta.block.setAttribute('inert', '');
    }
  }

  function initStage(track) {
    if (!track || track.dataset.mstageInit === '1') return;
    track.dataset.mstageInit = '1';

    var bgLayers = Array.prototype.slice.call(track.querySelectorAll('.mstage-bg-layer'));
    var imgEls = bgLayers.map(function (l) { return l.querySelector('.mstage-media'); });
    var copyBlocks = Array.prototype.slice.call(track.querySelectorAll('.mstage-copy'));
    var glCanvas = track.querySelector('.mstage-gl');
    var reticleEl = track.querySelector('.mstage-reticle');
    var reticleRing = track.querySelector('.mstage-reticle-ring');
    var reticleDiag = track.querySelector('.mstage-reticle-diag');
    var progressFill = track.querySelector('.mstage-progress-fill');
    var cueEl = track.querySelector('.mstage-cue');
    var indexItems = Array.prototype.slice.call(track.querySelectorAll('.mstage-index-item'));

    var count = bgLayers.length;
    if (!count || count !== copyBlocks.length) return;

    var beatMeta = copyBlocks.map(function (block) {
      return {
        block: block,
        headline: block.querySelector('.mstage-title, .mstage-title-hero'),
        support: Array.prototype.slice.call(
          block.querySelectorAll('.mstage-kicker, .mstage-sub, .mstage-text, .mstage-author, .mstage-cta')
        )
      };
    });

    var glStage = glCanvas ? createGlRenderer(track, glCanvas, imgEls) : null;
    if (!glStage) track.classList.add('is-gl-error');

    // Timeline slice constants: wider portal transform window so Sobel etch + swirl linger smoothly
    var seg = 1 / count;
    var transHalf = seg * 0.45;

    var curState = computePairState(0, count, seg, transHalf);
    var activeIndex = -1;
    var inView = true;
    var drawQueued = false;

    var idleLoopActive = false;

    function requestDraw() {
      if (!glStage || !inView || drawQueued) return;
      drawQueued = true;
      requestAnimationFrame(function () {
        drawQueued = false;
        glStage.draw(curState);
        if (curState.mix > 0.01 && curState.mix < 0.99 && !idleLoopActive) {
          idleLoopActive = true;
          var tickIdle = function () {
            if (!inView || curState.mix <= 0.01 || curState.mix >= 0.99) {
              idleLoopActive = false;
              return;
            }
            glStage.invalidate();
            glStage.draw(curState);
            requestAnimationFrame(tickIdle);
          };
          requestAnimationFrame(tickIdle);
        }
      });
    }

    if (glStage) {
      glStage.setNotify(requestDraw);
    }

    if ('IntersectionObserver' in window) {
      var visObs = new IntersectionObserver(function (entries) {
        inView = entries[0] ? entries[0].isIntersecting : true;
        if (inView && glStage) {
          glStage.invalidate();
          requestDraw();
        }
      }, { rootMargin: '120px 0px' });
      visObs.observe(track);
    }

    var lastVPW = window.innerWidth;
    window.addEventListener('resize', function () {
      if (Math.abs(window.innerWidth - lastVPW) < 2) return;
      lastVPW = window.innerWidth;
      if (glStage) {
        glStage.resize();
        requestDraw();
      }
    }, { passive: true });

    function applyState(p) {
      p = clamp01(p);

      if (progressFill) progressFill.style.transform = 'scaleX(' + p.toFixed(4) + ')';
      if (cueEl) {
        var cueOp = 1 - smoothstep(0.01, 0.08, p);
        cueEl.style.opacity = cueOp.toFixed(3);
        cueEl.style.transform = 'translateY(' + ((1 - cueOp) * 10).toFixed(1) + 'px)';
      }

      curState = computePairState(p, count, seg, transHalf);

      var bell = curState.mix > 0 ? Math.sin(curState.mix * Math.PI) : 0;
      if (reticleEl) {
        var retY = (0.5 - p) * 28;
        var retRot = (p - 0.5) * 8;
        var retScale = 1 + bell * 0.035;
        reticleEl.style.transform =
          'translate3d(0, ' + retY.toFixed(1) + 'px, 0) scale(' + retScale.toFixed(4) + ') rotate(' + retRot.toFixed(2) + 'deg)';
      }
      if (reticleRing) reticleRing.style.opacity = (0.35 + bell * 0.65).toFixed(3);
      if (reticleDiag) reticleDiag.style.opacity = (0.18 + bell * 0.72).toFixed(3);

      if (glStage && !track.classList.contains('is-gl-error')) {
        glStage.invalidate();
        requestDraw();
      }
      if (track.classList.contains('is-gl-error') || !track.classList.contains('is-gl-ready')) {
        applyDomFallback(bgLayers, imgEls, p, count, seg, transHalf);
      }

      var curIdx = p > 0.999 ? count - 1 : Math.min(count - 1, Math.floor(p * count));
      if (curIdx !== activeIndex) {
        activeIndex = curIdx;
        for (var j = 0; j < count; j++) {
          if (indexItems[j]) indexItems[j].classList.toggle('is-active', j === curIdx);
        }
      }

      applyTypographyTravel(beatMeta, p, count, seg, transHalf);
    }

    // Paint beat 0 immediately
    applyState(0);

    var gsap = window.gsap;
    var ScrollTrigger = window.ScrollTrigger;
    if (gsap && ScrollTrigger) {
      gsap.registerPlugin(ScrollTrigger);
      ScrollTrigger.config({ ignoreMobileResize: true });

      var proxy = { p: 0 };
      var stTween = gsap.to(proxy, {
        p: 1,
        ease: 'none',
        scrollTrigger: {
          trigger: track,
          start: 'top 65px',
          end: 'bottom bottom',
          scrub: 0.65,
          invalidateOnRefresh: true,
          onUpdate: function (self) {
            applyState(self.progress);
          }
        }
      });

      window.addEventListener('pagehide', function () {
        if (stTween && stTween.scrollTrigger) stTween.scrollTrigger.kill();
        if (glStage) glStage.destroy();
      });
    } else {
      var ticking = false;
      function onScroll() {
        if (ticking) return;
        ticking = true;
        requestAnimationFrame(function () {
          ticking = false;
          var rect = track.getBoundingClientRect();
          var total = Math.max(1, track.offsetHeight - window.innerHeight + 65);
          applyState((-rect.top + 65) / total);
        });
      }
      window.addEventListener('scroll', onScroll, { passive: true });
      onScroll();
    }
  }

  function boot() {
    if (!window.matchMedia(MOBILE_MQ).matches) return;
    if (window.matchMedia(REDUCED_MQ).matches) {
      // Static reduced-motion path: unlock every chapter CTA/link cleanly
      Array.prototype.forEach.call(document.querySelectorAll('.mstage-copy[inert]'), function (el) {
        el.removeAttribute('inert');
      });
      return;
    }

    Array.prototype.forEach.call(document.querySelectorAll('.mstage-track'), initStage);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();

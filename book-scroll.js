/* ==========================================================================
   BOOK SCROLL v8 — Desktop Sticky WebGL2 Keyframe + Fluid Portal Engine
   Switches desktop #book-page-film from Lenis + ScrollTrigger pin:true to the
   same buttery-smooth architecture as mobile-film.js:
     - Pure CSS position: sticky stage (zero pin jitter, zero Lenis lag)
     - 4 crisp 16:9 keyframes (045, 093, 163, 305) — instant load & 60–120fps
     - Domain-warped 4-octave FBM Fluid Portal + 3x3 Sobel ivory-ink etch +
       golden sparkle motes at every scene transition
     - Subtle Ken Burns zoom + desktop pointer parallax + .bp-reticle depth
     - Automatic 2D crossfade fallback & full prefers-reduced-motion support
   ========================================================================== */

(function () {
  'use strict';

  var SECTION_SEL = '#book-page-film';
  var VIEWPORT_SEL = '#book-page-viewport';
  var CANVAS_SEL = '#book-page-canvas';

  var KEYFRAMES = [
    { id: 'hero', src: 'DATA/Author Images/Studio Portrait of Character  Image1 , Image2 , Image3 wearing a black T shirt seated at a polished.webp' },
    { id: '045', src: 'frames/book-page/frame_045.webp' },
    { id: '093', src: 'frames/book-page/frame_093.webp' },
    { id: '163', src: 'frames/book-page/frame_163.webp' },
    { id: '305', src: 'frames/book-page/frame_305.webp' }
  ];

  // Progress timeline (0..1 across unified 430vh sticky runway):
  //   0.00..0.03 -> Hold Author Portrait (Hero slide intact)
  //   0.03..0.22 -> Bottom-Up Fluid Portal (Author Portrait -> 045, uDirMode=1)
  //   0.22..0.40 -> Hold 045 (Chapter a: It begins with one page.)
  //   0.40..0.54 -> WebGL2 Portal 1 (045 -> 093 -> 163)
  //   0.54..0.72 -> Hold 163 (Chapter b: The Renewal Practice.)
  //   0.72..0.86 -> WebGL2 Portal 2 (163 -> 305)
  //   0.86..1.00 -> Hold 305 (Chapter finale: The New Me 2.0)
  var PHASES = [
    { id: 'a', start: 0.21, end: 0.41, hasPara: true, paraWin: [0.23, 0.39] },
    { id: 'b', start: 0.52, end: 0.73, hasPara: true, paraWin: [0.55, 0.71] },
    { id: 'finale', start: 0.85, end: 1.00, hasPara: false, paraWin: null }
  ];

  function isReducedMotion() {
    return window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  function clamp01(v) {
    return v < 0 ? 0 : v > 1 ? 1 : v;
  }

  function duplicateMarquee() {
    var tracks = document.querySelectorAll('.reviews-marquee-track');
    Array.prototype.forEach.call(tracks, function (track) {
      if (track.dataset.cloned === '1') return;
      track.dataset.cloned = '1';
      var cards = Array.prototype.slice.call(track.children);
      cards.forEach(function (card) {
        var clone = card.cloneNode(true);
        clone.setAttribute('aria-hidden', 'true');
        track.appendChild(clone);
      });
    });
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
    'in vec2 v_uv;\n' +
    'out vec4 outColor;\n' +
    'uniform sampler2D uTexA;\n' +
    'uniform sampler2D uTexB;\n' +
    'uniform vec2 uRes;\n' +
    'uniform vec2 uTexSize;\n' +
    'uniform float uMix;\n' +
    'uniform float uSeed;\n' +
    'uniform float uZoom;\n' +
    'uniform vec2 uPan;\n' +
    'uniform float uDirMode;\n' +
    'uniform float uExposure;\n' +
    'uniform float uSolidMode;\n' +
    'uniform vec3 uSolidColor;\n' +
    'uniform float uTime;\n' +
    'vec2 coverUV(vec2 uv, float cAsp, float tAsp, float zoom, vec2 pan) {\n' +
    '  vec2 c = uv - 0.5;\n' +
    '  if (cAsp > tAsp) { c.y *= tAsp / cAsp; } else { c.x *= cAsp / tAsp; }\n' +
    '  return clamp(c / zoom + 0.5 + pan, vec2(0.002), vec2(0.998));\n' +
    '}\n' +
    'float hash21(vec2 p) {\n' +
    '  p = fract(p * vec2(123.34, 456.21));\n' +
    '  p += dot(p, p + 45.32);\n' +
    '  return fract(p.x * p.y);\n' +
    '}\n' +
    'float vnoise(vec2 p) {\n' +
    '  vec2 i = floor(p); vec2 f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);\n' +
    '  return mix(mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),\n' +
    '             mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x), u.y);\n' +
    '}\n' +
    'float fbm(vec2 p) {\n' +
    '  float s = 0.0; float a = 0.5;\n' +
    '  mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);\n' +
    '  for (int i = 0; i < 4; i++) { s += a * vnoise(p); p = rot * p * 2.03 + vec2(1.7, 9.2); a *= 0.5; }\n' +
    '  return s;\n' +
    '}\n' +
    'float luma(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }\n' +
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
    'float sparkleMotes(vec2 p, float density, float scale, float seed) {\n' +
    '  vec2 g = p * scale; vec2 id = floor(g); vec2 gv = fract(g) - 0.5;\n' +
    '  float rnd = hash21(id + seed); if (rnd < density) return 0.0;\n' +
    '  vec2 off = vec2(hash21(id * 1.7 + 3.1), hash21(id * 2.3 + 7.9)) - 0.5;\n' +
    '  vec2 dxy = gv - off * 0.52;\n' +
    '  float d = length(dxy);\n' +
    '  float twinkle = 0.35 + 0.65 * sin(rnd * 42.0 + uTime * 3.4 + uMix * 14.0);\n' +
    '  float dotCore = smoothstep(0.14, 0.0, d);\n' +
    '  float crossStar = (rnd > 0.965) ? max(exp(-abs(dxy.x) * 30.0) * exp(-abs(dxy.y) * 7.0), exp(-abs(dxy.y) * 30.0) * exp(-abs(dxy.x) * 7.0)) * 1.8 : 0.0;\n' +
    '  return (dotCore + crossStar) * twinkle;\n' +
    '}\n' +
    'void main() {\n' +
    '  float cAsp = uRes.x / max(1.0, uRes.y);\n' +
    '  float tAsp = uTexSize.x / max(1.0, uTexSize.y);\n' +
    '  vec2 uv = coverUV(v_uv, cAsp, tAsp, uZoom, uPan);\n' +
    '  if (uMix <= 0.002) { outColor = vec4(texture(uTexA, uv).rgb * uExposure, 1.0); return; }\n' +
    '  if (uMix >= 0.998) { outColor = vec4(uSolidMode > 0.5 ? uSolidColor : texture(uTexB, uv).rgb * uExposure, 1.0); return; }\n' +
    '  vec2 p = (v_uv - 0.5) * vec2(cAsp, 1.0);\n' +
    '  float sA = hash21(vec2(uSeed, 1.7));\n' +
    '  float sB = hash21(vec2(uSeed, 5.3));\n' +
    '  float sC = hash21(vec2(uSeed, 9.1));\n' +
    '  vec2 origin = vec2((sA - 0.5) * 0.52 * cAsp, (sB - 0.5) * 0.44);\n' +
    '  vec2 pOrg = p - origin;\n' +
    '  float rotA = sC * 6.28318;\n' +
    '  mat2 seedRot = mat2(cos(rotA), -sin(rotA), sin(rotA), cos(rotA));\n' +
    '  vec2 pRot = seedRot * pOrg * vec2(0.85 + 0.55 * sA, 1.15 - 0.35 * sB);\n' +
    '  float rOrg = length(pRot);\n' +
    '  vec2 q = vec2(fbm(pRot * 4.4 + vec2(uSeed * 2.1, uTime * 0.16 + uMix * 0.42)), fbm(pRot * 4.8 + vec2(5.2 + uSeed * 1.7, 1.3 - uTime * 0.14 - uMix * 0.36)));\n' +
    '  vec2 w = vec2(fbm(pRot * 7.8 + 1.45 * q + vec2(1.7 + sA * 4.0, 9.2)), fbm(pRot * 8.4 + 1.45 * q + vec2(8.3, 2.8 + sB * 4.0)));\n' +
    '  float fineNoise = fbm(pRot * 9.5 + 1.3 * w);\n' +
    '  float transBell = sin(uMix * 3.14159265);\n' +
    '  float breathe = sin(uTime * 1.25 + uSeed) * 0.016 * transBell;\n' +
    '  float field = uDirMode > 0.5\n' +
    '    ? clamp(v_uv.y * 0.80 + (fineNoise - 0.42) * 0.34, 0.0, 1.0)\n' +
    '    : clamp(rOrg * 0.30 + fineNoise * 0.76 - 0.08, 0.0, 1.0);\n' +
    '  float thresh = mix(-0.08, 1.08, uMix) + breathe;\n' +
    '  float d = field - thresh;\n' +
    '  float nearBand = exp(-d * d * 85.0);\n' +
    '  vec2 flow = (q - 0.5) * 0.054 * nearBand;\n' +
    '  vec2 dirOut = (pOrg / max(0.18, length(pOrg))) * 0.020 * nearBand;\n' +
    '  vec2 warpedA = clamp(uv + flow + dirOut, vec2(0.002), vec2(0.998));\n' +
    '  vec2 warpedB = clamp(uv - flow * 0.65, vec2(0.002), vec2(0.998));\n' +
    '  vec3 colA = texture(uTexA, warpedA).rgb * uExposure;\n' +
    '  vec3 colB = uSolidMode > 0.5 ? uSolidColor : texture(uTexB, warpedB).rgb * uExposure;\n' +
    '  float etchZone = (1.0 - smoothstep(0.0, 0.16, max(d, 0.0))) * step(0.0, d) * transBell;\n' +
    '  if (etchZone > 0.01) {\n' +
    '    vec2 px = 1.2 / max(uTexSize, vec2(64.0));\n' +
    '    float edge = sobelEdge(uTexA, warpedA, px);\n' +
    '    float lum = luma(colA);\n' +
    '    vec3 darkParchment = vec3(0.045, 0.065, 0.05) + lum * vec3(0.11, 0.13, 0.11);\n' +
    '    float stipple = 0.72 + 0.28 * vnoise(p * 130.0);\n' +
    '    vec3 ivoryInk = vec3(0.98, 0.94, 0.84) * smoothstep(0.08, 0.44, edge) * stipple * 1.55;\n' +
    '    colA = mix(colA, darkParchment + ivoryInk, etchZone * 0.90);\n' +
    '  }\n' +
    '  float revealMask = 1.0 - smoothstep(-0.009, 0.009, d);\n' +
    '  vec3 baseCol = mix(colA, colB, revealMask);\n' +
    '  float ridge = smoothstep(0.055, 0.0, abs(d));\n' +
    '  float whiteHot = pow(ridge, 2.5) * 3.1 * transBell;\n' +
    '  float corona = smoothstep(0.17, 0.0, abs(d)) * 0.52 * transBell;\n' +
    '  float motes = (sparkleMotes(p + flow * 1.4, 0.84, 62.0, uSeed) + sparkleMotes(p - flow * 1.1, 0.89, 118.0, uSeed + 17.3) * 0.85) * smoothstep(0.20, 0.0, abs(d)) * transBell;\n' +
    '  vec3 finalCol = baseCol + vec3(1.00, 0.99, 0.95) * whiteHot + vec3(1.00, 0.86, 0.50) * corona + vec3(1.00, 0.98, 0.92) * motes * 1.55;\n' +
    '  outColor = vec4(clamp(finalCol, 0.0, 1.0), 1.0);\n' +
    '}\n';

  var SESSION_SEED = 10 + Math.random() * 87.3;

  function createPortalRenderer(canvas) {
    var gl = canvas.getContext('webgl2', {
      alpha: false,
      antialias: false,
      depth: false,
      stencil: false,
      powerPreference: 'high-performance'
    });
    if (!gl) return null;

    function compile(type, src) {
      var sh = gl.createShader(type);
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
        gl.deleteShader(sh);
        return null;
      }
      return sh;
    }

    var vs = compile(gl.VERTEX_SHADER, VERTEX_SRC);
    var fs = compile(gl.FRAGMENT_SHADER, FRAGMENT_SRC);
    if (!vs || !fs) return null;

    var prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;

    gl.useProgram(prog);
    var buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    var loc = gl.getAttribLocation(prog, 'a_pos');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

    var u = {
      texA: gl.getUniformLocation(prog, 'uTexA'),
      texB: gl.getUniformLocation(prog, 'uTexB'),
      res: gl.getUniformLocation(prog, 'uRes'),
      texSize: gl.getUniformLocation(prog, 'uTexSize'),
      mix: gl.getUniformLocation(prog, 'uMix'),
      seed: gl.getUniformLocation(prog, 'uSeed'),
      zoom: gl.getUniformLocation(prog, 'uZoom'),
      pan: gl.getUniformLocation(prog, 'uPan'),
      dirMode: gl.getUniformLocation(prog, 'uDirMode'),
      exposure: gl.getUniformLocation(prog, 'uExposure'),
      solidMode: gl.getUniformLocation(prog, 'uSolidMode'),
      solidColor: gl.getUniformLocation(prog, 'uSolidColor'),
      time: gl.getUniformLocation(prog, 'uTime')
    };

    var texCache = new WeakMap();
    var lost = false;
    canvas.addEventListener('webglcontextlost', function (e) { e.preventDefault(); lost = true; }, false);
    canvas.addEventListener('webglcontextrestored', function () { lost = false; }, false);

    function getTexture(img, unit) {
      var tex = texCache.get(img);
      if (!tex) {
        tex = gl.createTexture();
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 1);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
        texCache.set(img, tex);
      } else {
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.bindTexture(gl.TEXTURE_2D, tex);
      }
      return tex;
    }

    return {
      isLost: function () { return lost || gl.isContextLost(); },
      draw: function (imgA, imgB, mix, seed, zoom, panX, panY, dirMode, exposure, solidMode) {
        if (lost || !imgA || !imgA.complete || !imgA.naturalWidth) return;
        var safeB = (imgB && imgB.complete && imgB.naturalWidth) ? imgB : imgA;
        gl.viewport(0, 0, canvas.width, canvas.height);
        gl.useProgram(prog);
        getTexture(imgA, 0);
        getTexture(safeB, 1);
        gl.uniform1i(u.texA, 0);
        gl.uniform1i(u.texB, 1);
        gl.uniform2f(u.res, canvas.width, canvas.height);
        gl.uniform2f(u.texSize, imgA.naturalWidth || 1920, imgA.naturalHeight || 1080);
        gl.uniform1f(u.mix, mix);
        gl.uniform1f(u.seed, (seed || 1.0) + SESSION_SEED);
        gl.uniform1f(u.zoom, zoom);
        gl.uniform2f(u.pan, panX, panY);
        gl.uniform1f(u.dirMode, dirMode || 0);
        gl.uniform1f(u.exposure, exposure !== undefined ? exposure : 1.0);
        gl.uniform1f(u.solidMode, solidMode || 0);
        gl.uniform3f(u.solidColor, 0.976, 0.973, 0.957);
        gl.uniform1f(u.time, performance.now() * 0.001);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
    };
  }

  class BookScrollAnimation {
    constructor() {
      this.section = document.querySelector(SECTION_SEL);
      this.viewport = document.querySelector(VIEWPORT_SEL);
      this.canvas = document.querySelector(CANVAS_SEL);
      if (!this.section || !this.viewport || !this.canvas) return;

      this.reticleEl = this.viewport.querySelector('.bp-reticle');
      this.reticleRing = this.viewport.querySelector('.bp-reticle-ring');
      this.reticleDiag = this.viewport.querySelector('.bp-reticle-diag');
      this.heroOverlay = this.viewport.querySelector('.hero-stage-overlay');
      this.heroSig = this.viewport.querySelector('.hero-signature-desktop');
      this.heroCopy = this.viewport.querySelector('.hero-content-right');

      this.images = {};
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.progress = 0;
      this.ptrX = 0;
      this.ptrY = 0;
      this.curPtrX = 0;
      this.curPtrY = 0;
      this.ptrLoopActive = false;
      this.paraTweens = [];
      this.splitReady = false;
      this.scrollTicking = false;

      window.bookAnim = this;

      this.glRenderer = createPortalRenderer(this.canvas);
      this.ctx2d = this.glRenderer ? null : this.canvas.getContext('2d', { alpha: false });

      this.blocks = Array.prototype.slice.call(
        this.section.querySelectorAll('.book-page-chapter')
      ).map(function (el) {
        var id = el.dataset.chapter;
        var phase = null;
        for (var i = 0; i < PHASES.length; i++) {
          if (PHASES[i].id === id) { phase = PHASES[i]; break; }
        }
        return { el: el, id: id, phase: phase, active: false };
      });

      this.bindSkipLink();
      this.preloadKeyframes();
      this.resizeCanvas();
      this.initPointerParallax();
      this.initStickyScroll();
      this.initTypography();

      window.addEventListener('resize', () => {
        this.resizeCanvas();
        this.updateFromScroll();
      }, { passive: true });
    }

    bindSkipLink() {
      var skip = this.section.querySelector('.skip-film-link');
      if (!skip) return;
      skip.addEventListener('click', (e) => {
        e.preventDefault();
        var target = document.querySelector(skip.getAttribute('href'));
        if (target) {
          window.scrollTo({ top: target.getBoundingClientRect().top + window.scrollY, behavior: 'auto' });
        }
      });
    }

    preloadKeyframes() {
      KEYFRAMES.forEach((kf, idx) => {
        var img = new Image();
        img.src = kf.src;
        img.onload = () => {
          this.images[kf.id] = img;
          if (idx === 0) {
            this.dismissPoster();
          }
          this.renderProgress(this.progress);
        };
      });
    }

    dismissPoster() {
      var poster = this.section.querySelector('.book-film-poster');
      if (poster && !poster.classList.contains('is-hidden')) {
        poster.classList.add('is-hidden');
      }
    }

    resizeCanvas() {
      if (!this.canvas || !this.viewport) return;
      var rect = this.viewport.getBoundingClientRect();
      var w = Math.max(1, rect.width);
      var h = Math.max(1, rect.height);
      this.canvas.width = Math.max(1, Math.round(w * this.dpr));
      this.canvas.height = Math.max(1, Math.round(h * this.dpr));
      this.canvas.style.width = w + 'px';
      this.canvas.style.height = h + 'px';
      this.renderProgress(this.progress);
    }

    initPointerParallax() {
      var canHover = window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches;
      if (!canHover) return;

      var tickPtr = () => {
        this.curPtrX += (this.ptrX - this.curPtrX) * 0.085;
        this.curPtrY += (this.ptrY - this.curPtrY) * 0.085;
        this.renderProgress(this.progress);
        if (this.ptrLoopActive || Math.abs(this.ptrX - this.curPtrX) > 0.002 || Math.abs(this.ptrY - this.curPtrY) > 0.002) {
          requestAnimationFrame(tickPtr);
        }
      };

      this.viewport.addEventListener('pointermove', (e) => {
        var r = this.viewport.getBoundingClientRect();
        this.ptrX = Math.max(-1, Math.min(1, ((e.clientX - r.left) / Math.max(1, r.width) - 0.5) * 2));
        this.ptrY = Math.max(-1, Math.min(1, ((e.clientY - r.top) / Math.max(1, r.height) - 0.5) * 2));
        if (!this.ptrLoopActive) {
          this.ptrLoopActive = true;
          requestAnimationFrame(tickPtr);
        }
      }, { passive: true });

      this.viewport.addEventListener('pointerleave', () => {
        this.ptrLoopActive = false;
        this.ptrX = 0;
        this.ptrY = 0;
        requestAnimationFrame(tickPtr);
      }, { passive: true });
    }

    initStickyScroll() {
      var onScroll = () => {
        if (this.scrollTicking) return;
        this.scrollTicking = true;
        requestAnimationFrame(() => {
          this.scrollTicking = false;
          this.updateFromScroll();
        });
      };
      window.addEventListener('scroll', onScroll, { passive: true });
      this.updateFromScroll();
    }

    updateFromScroll() {
      var rect = this.section.getBoundingClientRect();
      var header = document.querySelector('.header');
      var topOffset = header ? header.offsetHeight : 56;
      var travel = Math.max(1, this.section.offsetHeight - this.viewport.offsetHeight);
      var p = clamp01((topOffset - rect.top) / travel);
      this.progress = p;
      this.renderProgress(p);
    }

    computeSceneState(p) {
      // Hero hold (0.00..0.03): Author portrait intact
      if (p < 0.03) {
        return { a: 'hero', b: '045', mix: 0, seed: 1.1, zoom: 1.0, dirMode: 1 };
      }
      // Hero -> Book bottom-up directional wipe (0.03..0.22)
      if (p < 0.22) {
        var mh = (p - 0.03) / 0.19;
        return { a: 'hero', b: '045', mix: mh, seed: 1.6, zoom: 1.0 + mh * 0.04, dirMode: 1 };
      }
      // Scene 0 (0.22..0.40): Keyframe 045
      if (p < 0.40) {
        var t0 = (p - 0.22) / 0.18;
        return { a: '045', b: '093', mix: 0, seed: 1.4, zoom: 1.02 + t0 * 0.04, dirMode: 0 };
      }
      // Portal 1A (0.40..0.47): 045 -> 093
      if (p < 0.47) {
        var m1 = (p - 0.40) / 0.07;
        return { a: '045', b: '093', mix: m1, seed: 2.1, zoom: 1.06 + Math.sin(m1 * Math.PI) * 0.03, dirMode: 0 };
      }
      // Portal 1B (0.47..0.54): 093 -> 163
      if (p < 0.54) {
        var m2 = (p - 0.47) / 0.07;
        return { a: '093', b: '163', mix: m2, seed: 4.3, zoom: 1.06 + Math.sin(m2 * Math.PI) * 0.03, dirMode: 0 };
      }
      // Scene 1 (0.54..0.72): Keyframe 163
      if (p < 0.72) {
        var t1 = (p - 0.54) / 0.18;
        return { a: '163', b: '305', mix: 0, seed: 4.3, zoom: 1.03 + t1 * 0.05, dirMode: 0 };
      }
      // Portal 2 (0.70..0.83): 163 -> 305
      if (p < 0.83) {
        var m3 = (p - 0.70) / 0.13;
        return { a: '163', b: '305', mix: m3, seed: 7.59, zoom: 1.08 - m3 * 0.05 + Math.sin(m3 * Math.PI) * 0.03, dirMode: 0, solidMode: 0 };
      }
      // Scene 2 hold (0.83..0.91): Keyframe 305
      if (p < 0.91) {
        var t2 = (p - 0.83) / 0.08;
        return { a: '305', b: '305', mix: 0, seed: 7.59, zoom: 1.03 + t2 * 0.03, dirMode: 1, solidMode: 1 };
      }
      // Exit bottom-up wipe (0.91..1.00): 305 -> #f9f8f4 quote section
      var me = (p - 0.91) / 0.09;
      return { a: '305', b: '305', mix: me, seed: 9.1, zoom: 1.06, dirMode: 1, solidMode: 1 };
    }

    renderProgress(p) {
      var st = this.computeSceneState(p);
      var imgA = this.images[st.a] || this.images['hero'] || this.images['045'];
      var imgB = this.images[st.b] || imgA;

      var panX = this.curPtrX * -0.012;
      var panY = this.curPtrY * 0.008 + (p - 0.5) * -0.010;
      var exposure = p < 0.03 ? 1.0 : 1.0 - clamp01((p - 0.03) / 0.17) * 0.28;

      if (imgA && imgA.complete && imgA.naturalWidth) {
        if (this.glRenderer && !this.glRenderer.isLost()) {
          this.glRenderer.draw(imgA, imgB, st.mix, st.seed, st.zoom, panX, panY, st.dirMode, exposure, st.solidMode);
          if (st.mix > 0.01 && st.mix < 0.99 && !this.idleLoopActive) {
            this.idleLoopActive = true;
            var tickIdle = () => {
              var cur = this.computeSceneState(this.progress);
              if (cur.mix <= 0.01 || cur.mix >= 0.99 || this.glRenderer.isLost()) {
                this.idleLoopActive = false;
                return;
              }
              this.renderProgress(this.progress);
              requestAnimationFrame(tickIdle);
            };
            requestAnimationFrame(tickIdle);
          }
        } else if (this.ctx2d) {
          this.canvas.style.filter = exposure < 0.99 ? 'brightness(' + exposure.toFixed(3) + ')' : 'none';
          this.draw2dFallback(imgA, imgB, st.mix);
        }
      }

      var finaleEl = this.section.querySelector('.bp-finale');
      if (finaleEl) {
        finaleEl.style.opacity = '';
        finaleEl.classList.toggle('on-cream', p >= 0.935);
      }

      if (this.heroOverlay) {
        var heroFade = 1 - clamp01((p - 0.02) / 0.10);
        var lift = clamp01(p / 0.12) * -24;
        if (this.heroSig) {
          this.heroSig.style.opacity = heroFade.toFixed(3);
          this.heroSig.style.transform =
            'translate3d(' + (this.curPtrX * 14).toFixed(1) + 'px, calc(-50% + ' + (this.curPtrY * 8 + lift).toFixed(1) + 'px), 0) rotate(-3deg)';
        }
        if (this.heroCopy) {
          this.heroCopy.style.opacity = heroFade.toFixed(3);
          this.heroCopy.style.transform = 'translate3d(0, calc(-50% + ' + lift.toFixed(1) + 'px), 0)';
          this.heroCopy.style.pointerEvents = heroFade < 0.15 ? 'none' : 'auto';
        }
      }

      if (this.reticleEl) {
        var bell = st.mix > 0 ? Math.sin(st.mix * Math.PI) : 0;
        var rx = (this.curPtrX * 16).toFixed(1);
        var ry = ((0.5 - p) * 26 + this.curPtrY * 11).toFixed(1);
        var rScale = (1 + bell * 0.035).toFixed(4);
        var rRot = ((p - 0.5) * 6).toFixed(2);
        this.reticleEl.style.opacity = '';
        this.reticleEl.style.transform =
          'translate3d(' + rx + 'px, ' + ry + 'px, 0) scale(' + rScale + ') rotate(' + rRot + 'deg)';
        if (this.reticleRing) this.reticleRing.style.opacity = (0.35 + bell * 0.65).toFixed(3);
        if (this.reticleDiag) this.reticleDiag.style.opacity = (0.18 + bell * 0.72).toFixed(3);
      }

      this.updateChoreography(p);
    }

    draw2dFallback(imgA, imgB, mix) {
      var cw = this.canvas.width;
      var ch = this.canvas.height;
      var scale = Math.max(cw / (imgA.naturalWidth || 1920), ch / (imgA.naturalHeight || 1080));
      var rw = (imgA.naturalWidth || 1920) * scale;
      var rh = (imgA.naturalHeight || 1080) * scale;
      var ox = (cw - rw) / 2;
      var oy = (ch - rh) / 2;
      this.ctx2d.globalAlpha = 1;
      this.ctx2d.drawImage(imgA, ox, oy, rw, rh);
      if (mix > 0.01 && imgB && imgB.complete && imgB.naturalWidth) {
        this.ctx2d.globalAlpha = mix;
        this.ctx2d.drawImage(imgB, ox, oy, rw, rh);
        this.ctx2d.globalAlpha = 1;
      }
    }

    updateChoreography(p) {
      for (var i = 0; i < this.blocks.length; i++) {
        var b = this.blocks[i];
        var ph = b.phase;
        if (!ph) continue;
        var active = p >= ph.start && p <= ph.end;
        if (active !== b.active) {
          b.active = active;
          b.el.classList.toggle('is-active', active);
        }
      }

      if (this.splitReady && window.gsap) {
        for (var j = 0; j < this.paraTweens.length; j++) {
          var pt = this.paraTweens[j];
          var inWin = p >= pt.win[0] && p <= pt.win[1];
          var state = inWin ? 'in' : 'hidden';
          if (state !== pt.state) {
            pt.state = state;
            if (state === 'in') {
              window.gsap.set(pt.words, { visibility: 'visible' });
              window.gsap.fromTo(pt.words,
                { opacity: 0, y: 10 },
                {
                  opacity: 1,
                  y: 0,
                  stagger: 0.025,
                  duration: 0.55,
                  ease: 'power2.out',
                  overwrite: true,
                  onComplete: () => window.gsap.set(pt.words, { clearProps: 'transform' })
                }
              );
            } else {
              window.gsap.to(pt.words, {
                autoAlpha: 0,
                duration: 0.24,
                ease: 'power2.in',
                overwrite: true,
                onComplete: () => window.gsap.set(pt.words, { visibility: 'hidden' })
              });
            }
          }
        }
      }
    }

    initTypography() {
      var ensureFonts = () => {
        if (!(document.fonts && document.fonts.load)) return Promise.resolve();
        var wants = [
          '400 16px "Plus Jakarta Sans"',
          '500 16px "Plus Jakarta Sans"',
          '400 32px "Instrument Serif"',
          'italic 400 24px "Instrument Serif"'
        ];
        return Promise.all(wants.map(function (f) { return document.fonts.load(f, 'Ag'); }))
          .then(function () { return document.fonts.ready; })
          .catch(function () {});
      };

      var doSplit = () => {
        this.buildLineReveals();
        this.updateChoreography(this.progress);
      };

      if (document.fonts && document.fonts.ready) ensureFonts().then(doSplit);
      else doSplit();

      setTimeout(() => {
        if (this.splitReady) return;
        this.section.querySelectorAll('.book-page-chapter .bp-page p').forEach(function (pEl) {
          pEl.style.opacity = '1';
          pEl.style.visibility = 'visible';
        });
        document.documentElement.classList.remove('js-splitting');
      }, 3000);
    }

    splitIntoLines(el) {
      var raw = (el.textContent || '').trim().replace(/\s+/g, ' ');
      if (!raw) return { lines: [] };
      var words = raw.split(' ');
      el.innerHTML = words.map(function (w) { return '<span class="bp-w">' + w + '</span>'; }).join(' ');
      var spans = Array.prototype.slice.call(el.querySelectorAll('.bp-w'));
      var lines = [];
      var cur = [];
      var top = null;
      spans.forEach(function (sp) {
        var t = sp.offsetTop;
        if (top === null || Math.abs(t - top) < 5) {
          cur.push(sp.textContent);
          if (top === null) top = t;
        } else {
          lines.push(cur.join(' '));
          cur = [sp.textContent];
          top = t;
        }
      });
      if (cur.length) lines.push(cur.join(' '));
      return { lines: lines };
    }

    applyLines(el, lines) {
      el.innerHTML = lines.map(function (l) {
        return '<span class="bp-line"><span class="bp-line-inner">' + l + '</span></span>';
      }).join('');
      return Array.prototype.slice.call(el.querySelectorAll('.bp-line-inner'));
    }

    mistWords(el) {
      var lead = el.querySelector('span.bp-lead');
      var leadText = lead ? (lead.textContent || '').trim() : '';
      var leadWords = leadText ? leadText.split(/\s+/).length : 0;
      var raw = (el.textContent || '').trim().replace(/\s+/g, ' ');
      if (!raw) return [];
      var words = raw.split(' ');
      var html = '';
      words.forEach(function (w, i) {
        var cls = i < leadWords ? 'bp-w bp-lead-w' : 'bp-w';
        html += '<span class="' + cls + '">' + w + '</span> ';
      });
      el.innerHTML = html.trim();
      return Array.prototype.slice.call(el.querySelectorAll('.bp-w'));
    }

    buildLineReveals() {
      this.blocks.forEach((b) => {
        var tEl = b.el.querySelector('.bp-title, .bp-finale-title');
        if (tEl) {
          var built = this.splitIntoLines(tEl);
          var inners = this.applyLines(tEl, built.lines);
          inners.forEach(function (inner, i) {
            inner.style.transitionDelay = (0.08 + i * 0.09).toFixed(2) + 's';
          });
        }
      });

      this.paraTweens = [];
      this.blocks.forEach((b) => {
        if (!b.phase || !b.phase.hasPara) return;
        var paraEls = Array.prototype.slice.call(b.el.querySelectorAll('.bp-page p'));
        paraEls.forEach((pEl) => {
          pEl.style.opacity = '1';
          var words = this.mistWords(pEl);
          if (window.gsap) {
            window.gsap.set(words, { autoAlpha: 0, visibility: 'hidden' });
          }
          this.paraTweens.push({ el: pEl, words: words, win: b.phase.paraWin, state: 'hidden' });
        });
      });
      this.splitReady = true;
      document.documentElement.classList.remove('js-splitting');
    }
  }

  function onReady() {
    duplicateMarquee();
    if (isReducedMotion()) {
      var section = document.querySelector(SECTION_SEL);
      if (section) section.classList.add('reduced-motion');
      return;
    }
    if (window.matchMedia('(max-width: 768px)').matches) return;
    if (document.querySelector(SECTION_SEL)) {
      new BookScrollAnimation();
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', onReady);
  else onReady();
})();

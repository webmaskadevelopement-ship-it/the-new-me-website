/**
 * THE NEW ME — VOLUMETRIC WEBGL2 LIQUID HEART LOADER
 * Renders a 3D normal-mapped volumetric emerald liquid fill clipped strictly
 * to the exact alpha silhouette of DATA/The New Me Heart Logo.webp over a
 * clean #FFFFFF stage (zero background filler shaders, zero drop-shadows).
 * Includes automatic 2D canvas fallback & prefers-reduced-motion fast exit.
 */

(function () {
  'use strict';

  if (window.__tnmFluidLoaderInit) return;

  var VS_SRC =
    '#version 300 es\n' +
    'in vec2 a_pos;\n' +
    'out vec2 v_uv;\n' +
    'void main() {\n' +
    '  v_uv = a_pos * 0.5 + 0.5;\n' +
    '  gl_Position = vec4(a_pos, 0.0, 1.0);\n' +
    '}\n';

  var FS_SRC =
    '#version 300 es\n' +
    'precision highp float;\n' +
    'in vec2 v_uv;\n' +
    'out vec4 outColor;\n' +
    'uniform sampler2D uLogoTex;\n' +
    'uniform vec2 uRes;\n' +
    'uniform vec2 uLogoSize;\n' +
    'uniform float uFill;\n' +
    'uniform float uTime;\n' +
    '\n' +
    'float waveHeight(vec2 p, float t) {\n' +
    '  float w1 = sin(p.x * 11.0 + t * 2.8) * cos(p.y * 8.0 - t * 2.1);\n' +
    '  float w2 = sin((p.x + p.y) * 17.0 - t * 3.4) * 0.55;\n' +
    '  float w3 = cos((p.x * 1.4 - p.y) * 24.0 + t * 4.1) * 0.28;\n' +
    '  return (w1 + w2 + w3) * 0.018;\n' +
    '}\n' +
    '\n' +
    'void main() {\n' +
    '  float cAsp = uRes.x / max(1.0, uRes.y);\n' +
    '  float lAsp = uLogoSize.x / max(1.0, uLogoSize.y);\n' +
    '  // Centered heart emblem (~140x120 CSS px proportions)\n' +
    '  float targetW = min(0.38, 160.0 / max(1.0, uRes.x) * (uRes.x > 768.0 ? 1.8 : 1.0));\n' +
    '  float targetH = targetW * (cAsp / lAsp);\n' +
    '  vec2 centered = (v_uv - 0.5) / vec2(max(0.05, targetW), max(0.05, targetH)) + 0.5;\n' +
    '\n' +
    '  if (centered.x < 0.0 || centered.x > 1.0 || centered.y < 0.0 || centered.y > 1.0) {\n' +
    '    discard;\n' +
    '  }\n' +
    '\n' +
    '  vec4 logoSample = texture(uLogoTex, centered);\n' +
    '  float mask = logoSample.a;\n' +
    '  if (mask < 0.05) discard;\n' +
    '\n' +
    '  // Dynamic surface tension meniscus across the heart width\n' +
    '  float edgeCurve = pow(abs(centered.x - 0.5) * 2.0, 2.0) * 0.025;\n' +
    '  float slosh = sin(centered.x * 9.0 + uTime * 3.1) * 0.026 + cos(centered.x * 16.0 - uTime * 2.3) * 0.012;\n' +
    '  float fillLine = mix(-0.04, 1.06, uFill) + slosh * (1.0 - uFill * 0.7) + edgeCurve;\n' +
    '\n' +
    '  if (centered.y > fillLine) {\n' +
    '    // Unfilled upper cutout: clean botanical heart silhouette\n' +
    '    outColor = vec4(logoSample.rgb, mask * 0.22);\n' +
    '    return;\n' +
    '  }\n' +
    '\n' +
    '  // Analytical 3D normal from continuous ripple heightfield\n' +
    '  float eps = 0.012;\n' +
    '  float h0 = waveHeight(centered, uTime);\n' +
    '  float hx = waveHeight(centered + vec2(eps, 0.0), uTime);\n' +
    '  float hy = waveHeight(centered + vec2(0.0, eps), uTime);\n' +
    '  vec3 normal = normalize(vec3((h0 - hx) * 18.0, (h0 - hy) * 18.0, 0.26));\n' +
    '\n' +
    '  // Optical refraction bending the heart texture inside the liquid\n' +
    '  vec2 refrUV = clamp(centered + normal.xy * 0.032, vec2(0.01), vec2(0.99));\n' +
    '  vec3 refrLogo = texture(uLogoTex, refrUV).rgb;\n' +
    '\n' +
    '  // Beer-Lambert depth absorption: luminous jade at crest -> deep chlorophyll below\n' +
    '  float depth = clamp((fillLine - centered.y) * 1.65, 0.0, 1.0);\n' +
    '  vec3 shallowJade = vec3(0.36, 0.76, 0.48);\n' +
    '  vec3 deepEmerald = vec3(0.08, 0.23, 0.11);\n' +
    '  vec3 liquidBody = mix(shallowJade, deepEmerald, depth);\n' +
    '  vec3 volCol = mix(refrLogo * 0.92, liquidBody, 0.48 + depth * 0.34);\n' +
    '\n' +
    '  // Blinn-Phong specular highlight + Fresnel crest meniscus\n' +
    '  vec3 lightDir = normalize(vec3(0.35, 0.85, 0.65));\n' +
    '  vec3 viewDir = vec3(0.0, 0.0, 1.0);\n' +
    '  vec3 halfVec = normalize(lightDir + viewDir);\n' +
    '  float spec = pow(max(dot(normal, halfVec), 0.0), 42.0);\n' +
    '  float fresnel = pow(1.0 - max(dot(normal, viewDir), 0.0), 2.4);\n' +
    '  float crest = smoothstep(0.032, 0.0, abs(fillLine - centered.y));\n' +
    '\n' +
    '  vec3 finalCol = volCol + vec3(0.88, 0.98, 0.91) * (spec * 0.55 + fresnel * 0.24 + crest * 0.65);\n' +
    '  outColor = vec4(clamp(finalCol, 0.0, 1.0), mask);\n' +
    '}\n';

  function createGlHeartLoader(canvas, logoSrc) {
    var gl = canvas.getContext('webgl2', { alpha: true, antialias: true, depth: false, stencil: false });
    if (!gl) return null;

    function compile(type, src) {
      var sh = gl.createShader(type);
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) { gl.deleteShader(sh); return null; }
      return sh;
    }
    var vs = compile(gl.VERTEX_SHADER, VS_SRC);
    var fs = compile(gl.FRAGMENT_SHADER, FS_SRC);
    if (!vs || !fs) return null;

    var prog = gl.createProgram();
    gl.attachShader(prog, vs); gl.attachShader(prog, fs); gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;

    gl.useProgram(prog);
    var buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    var loc = gl.getAttribLocation(prog, 'a_pos');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

    var u = {
      logoTex: gl.getUniformLocation(prog, 'uLogoTex'),
      res: gl.getUniformLocation(prog, 'uRes'),
      logoSize: gl.getUniformLocation(prog, 'uLogoSize'),
      fill: gl.getUniformLocation(prog, 'uFill'),
      time: gl.getUniformLocation(prog, 'uTime')
    };

    var tex = gl.createTexture();
    var logoW = 140, logoH = 120, ready = false;
    var img = new Image();
    img.src = logoSrc;
    img.onload = function () {
      if (gl.isContextLost()) return;
      logoW = img.naturalWidth || 140;
      logoH = img.naturalHeight || 120;
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 1);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
      ready = true;
    };

    return {
      draw: function (fill, timeSec) {
        if (!ready || gl.isContextLost()) return;
        gl.viewport(0, 0, canvas.width, canvas.height);
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
        gl.useProgram(prog);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.uniform1i(u.logoTex, 0);
        gl.uniform2f(u.res, canvas.width, canvas.height);
        gl.uniform2f(u.logoSize, logoW, logoH);
        gl.uniform1f(u.fill, fill);
        gl.uniform1f(u.time, timeSec);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
    };
  }

  class ReactBitsFluidLoader {
    constructor(canvas, revealedLayer, options) {
      this.canvas = canvas;
      this.revealedLayer = revealedLayer;
      this.onComplete = (options && options.onComplete) || function () {};
      this.progress = 0;
      this.isRunning = true;
      this.rafId = null;

      var logoEl = document.querySelector('#proteinLoader .loader-brand-logo');
      var logoSrc = logoEl ? logoEl.getAttribute('src') : 'DATA/The New Me Heart Logo.webp';
      this.glHeart = createGlHeartLoader(canvas, logoSrc);
      this.ctx2d = this.glHeart ? null : canvas.getContext('2d');

      this.resize();
      this.resizeHandler = () => this.resize();
      window.addEventListener('resize', this.resizeHandler, { passive: true });
      this.animate = this.animate.bind(this);
      this.rafId = requestAnimationFrame(this.animate);
    }

    resize() {
      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.width = this.canvas.clientWidth || window.innerWidth;
      this.height = this.canvas.clientHeight || window.innerHeight;
      this.canvas.width = Math.max(1, Math.round(this.width * dpr));
      this.canvas.height = Math.max(1, Math.round(this.height * dpr));
    }

    animate() {
      if (!this.isRunning) return;
      if (this.glHeart) {
        this.glHeart.draw(this.progress, performance.now() * 0.001);
      } else if (this.ctx2d) {
        this.ctx2d.clearRect(0, 0, this.canvas.width, this.canvas.height);
        var h = this.canvas.height;
        var y = h - this.progress * h;
        this.ctx2d.fillStyle = 'rgba(32, 74, 37, 0.85)';
        this.ctx2d.fillRect(0, y, this.canvas.width, h - y);
      }
      this.rafId = requestAnimationFrame(this.animate);
    }

    setProgress(val) {
      this.progress = Math.max(0, Math.min(1, val));
      if (this.revealedLayer) {
        this.revealedLayer.style.height = (this.progress * 100).toFixed(2) + '%';
      }
    }

    destroy() {
      this.isRunning = false;
      if (this.rafId) cancelAnimationFrame(this.rafId);
      window.removeEventListener('resize', this.resizeHandler);
    }
  }

  window.ReactBitsFluidLoader = ReactBitsFluidLoader;

  function initStandaloneLoader() {
    if (window.__tnmFluidLoaderInit) return;
    var loader = document.getElementById('proteinLoader');
    var canvas = document.getElementById('loaderWaveCanvas');
    var revealedLayer = document.getElementById('loaderRevealedLayer');
    if (!loader || !canvas || !revealedLayer) return;

    window.__tnmFluidLoaderInit = true;

    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      window.__tnmFluidLoaderDismissed = true;
      if (window.proteinAnim) window.proteinAnim.loaderDismissed = true;
      loader.style.display = 'none';
      return;
    }

    var fluidLoader = new ReactBitsFluidLoader(canvas, revealedLayer);
    var duration = 2.4;
    var dismissed = false;

    function dissolve() {
      if (dismissed) return;
      dismissed = true;
      window.__tnmFluidLoaderDismissed = true;
      if (window.proteinAnim) window.proteinAnim.loaderDismissed = true;
      fluidLoader.setProgress(1);

      loader.style.transition = 'opacity 0.55s ease, transform 0.55s ease';
      loader.style.opacity = '0';
      loader.style.transform = 'scale(1.02)';
      setTimeout(function () {
        fluidLoader.destroy();
        loader.style.display = 'none';
      }, 560);
    }

    var start = performance.now();
    function tick(now) {
      var p = Math.min(1, (now - start) / 1000 / duration);
      var eased = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
      fluidLoader.setProgress(eased);
      if (p < 1) requestAnimationFrame(tick);
      else dissolve();
    }
    requestAnimationFrame(tick);
  }

  if (document.getElementById('proteinLoader')) {
    initStandaloneLoader();
  } else if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initStandaloneLoader);
  } else {
    initStandaloneLoader();
  }
})();

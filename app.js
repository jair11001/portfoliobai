(function () {
  'use strict';

  var CFG = window.SITE_IMAGES || {};
  var sections = Array.prototype.slice.call(document.querySelectorAll('.stage-sec'));
  var navBtns = Array.prototype.slice.call(document.querySelectorAll('#navLinks button'));
  var shutterOverlay = document.getElementById('shutterOverlay');
  var shutterTag = document.getElementById('shutterTag');
  var dockReelLabel = document.getElementById('dockReelLabel');
  var dockStepCount = document.getElementById('dockStepCount');
  var dockDots = document.getElementById('dockDots');
  var lightMeter = document.getElementById('lightMeter');
  var meterKelvin = document.getElementById('meterKelvin');
  var meterCoord = document.getElementById('meterCoord');
  var heroCard = document.getElementById('heroParallaxCard');

  // 三个专属背景层 DOM
  var opticsCanvas = document.getElementById('opticsCanvas');
  var snowCanvas = document.getElementById('snowCanvas');
  var snowGrainCanvas = document.getElementById('snowGrainCanvas');
  var archCanvas = document.getElementById('archCanvas');

  var activeIdx = 0;
  var isTransitioning = false;
  var mobilePrismQuery = window.matchMedia('(max-width: 720px)');

  // =========================================================================
  // 公共 WebGL 编译工具
  // =========================================================================
  function safeCreateWebGL(canvas, vsSrc, fsSrc, opts) {
    try {
      var gl = canvas.getContext('webgl', opts || { alpha: false, antialias: false }) || canvas.getContext('experimental-webgl');
      if (!gl) return null;
      var vs = gl.createShader(gl.VERTEX_SHADER);
      gl.shaderSource(vs, vsSrc);
      gl.compileShader(vs);
      if (!gl.getShaderParameter(vs, gl.COMPILE_STATUS)) return null;

      var fs = gl.createShader(gl.FRAGMENT_SHADER);
      gl.shaderSource(fs, fsSrc);
      gl.compileShader(fs);
      if (!gl.getShaderParameter(fs, gl.COMPILE_STATUS)) return null;

      var prog = gl.createProgram();
      gl.attachShader(prog, vs);
      gl.attachShader(prog, fs);
      gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;

      gl.useProgram(prog);
      var buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
      var loc = gl.getAttribLocation(prog, 'aPos');
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
      return { gl: gl, prog: prog };
    } catch (err) {
      return null;
    }
  }

  var baseVS = 'attribute vec2 aPos; void main() { gl_Position = vec4(aPos, 0.0, 1.0); }';

  // =========================================================================
  // 模块 A：通用光学棱镜追光背景（首页 / 评审 / 晋师在场 / 学术及后续章节）
  // =========================================================================
  var mouse = { x: 0.5, y: 0.5, tx: 0.5, ty: 0.5, vx: 0, vy: 0 };
  var pulseEnergy = 0.45;
  var holding = false;

  window.addEventListener('pointermove', function (e) {
    if (activeIdx === 3 || activeIdx === 4) return;
    var w = Math.max(1, window.innerWidth);
    var h = Math.max(1, window.innerHeight);
    mouse.tx = e.clientX / w;
    mouse.ty = 1.0 - e.clientY / h;

    if (activeIdx === 0 && heroCard) {
      var rx = (e.clientY / h - 0.5) * -4.2;
      var ry = (e.clientX / w - 0.5) * 5.8;
      heroCard.style.transform = 'perspective(1300px) rotateX(' + rx.toFixed(2) + 'deg) rotateY(' + ry.toFixed(2) + 'deg)';
      if (meterCoord) meterCoord.textContent = mouse.tx.toFixed(2) + ' , ' + mouse.ty.toFixed(2);
      if (meterKelvin) meterKelvin.textContent = Math.round(2950 + mouse.tx * 900) + 'K';
    }
  }, { passive: true });

  window.addEventListener('pointerdown', function (e) {
    if (activeIdx === 3 || activeIdx === 4) return;
    if (e.target && e.target.closest('button, a, #lb')) return;
    holding = true;
    pulseEnergy = Math.min(1.4, pulseEnergy + 0.85);
  });
  window.addEventListener('pointerup', function () { holding = false; });

  var opticsFS = [
    'precision mediump float;',
    'uniform vec2 uRes;',
    'uniform float uTime;',
    'uniform vec2 uMouse;',
    'uniform vec2 uVel;',
    'uniform float uPulse;',
    'uniform float uDim;',
    'void main() {',
    '  vec2 res = max(uRes, vec2(1.0));',
    '  float asp = res.x / res.y;',
    '  vec2 uv = gl_FragCoord.xy / res;',
    '  vec2 p = (uv - 0.5) * vec2(asp, 1.0);',
    '  vec2 m = (uMouse - 0.5) * vec2(asp, 1.0);',
    '  float dist = length(p - m);',
    '  float speed = length(uVel);',
    '  vec3 col = vec3(0.008, 0.010, 0.016);',
    '  float core = exp(-dist * dist * (5.6 - uPulse * 2.4));',
    '  float wide = exp(-dist * dist * 1.25);',
    '  float streak = exp(-abs(p.y - m.y) * max(7.0, 32.0 - speed * 95.0)) * exp(-abs(p.x - m.x) * 1.8);',
    '  float rRing = exp(-pow((dist - 0.17 - uPulse * 0.16) / 0.026, 2.0));',
    '  float bRing = exp(-pow((dist - 0.188 - uPulse * 0.18) / 0.026, 2.0));',
    '  col += vec3(1.10, 0.64, 0.14) * wide * 0.30;',
    '  col += vec3(1.58, 1.18, 0.48) * core * (0.50 + uPulse * 0.55);',
    '  col += vec3(1.62, 1.26, 0.68) * streak * (0.28 + speed * 2.1 + uPulse * 0.52);',
    '  col += vec3(1.18, 0.36, 0.10) * rRing * (0.16 + uPulse * 0.42);',
    '  col += vec3(0.20, 0.46, 0.92) * bRing * (0.10 + uPulse * 0.24);',
    '  if (uPulse > 0.001) {',
    '    float shockR = (1.0 - uPulse) * 0.92;',
    '    col += vec3(1.65, 1.32, 0.72) * exp(-pow((dist - shockR) / 0.022, 2.0)) * uPulse;',
    '  }',
    '  col *= uDim;',
    '  vec2 q = uv * 2.0 - 1.0;',
    '  col *= clamp(1.0 - dot(q * vec2(0.72, 0.88), q * vec2(0.72, 0.88)) * 0.55, 0.16, 1.0);',
    '  col *= 1.28;',
    '  col = (col * (2.51 * col + 0.03)) / (col * (2.43 * col + 0.59) + 0.14);',
    '  gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);',
    '}'
  ].join('\n');

  var opticsWebGL = safeCreateWebGL(opticsCanvas, baseVS, opticsFS);
  var optics2d = opticsWebGL ? null : opticsCanvas.getContext('2d');
  var oLoc = null;
  if (opticsWebGL) {
    var og = opticsWebGL.gl, op = opticsWebGL.prog;
    oLoc = {
      res: og.getUniformLocation(op, 'uRes'),
      time: og.getUniformLocation(op, 'uTime'),
      mouse: og.getUniformLocation(op, 'uMouse'),
      vel: og.getUniformLocation(op, 'uVel'),
      pulse: og.getUniformLocation(op, 'uPulse'),
      dim: og.getUniformLocation(op, 'uDim')
    };
  }

  function resizeOptics() {
    var dpr = Math.min(window.devicePixelRatio || 1, 2.0);
    opticsCanvas.width = Math.max(1, Math.round(window.innerWidth * dpr));
    opticsCanvas.height = Math.max(1, Math.round(window.innerHeight * dpr));
    if (opticsWebGL) {
      opticsWebGL.gl.viewport(0, 0, opticsCanvas.width, opticsCanvas.height);
    }
  }

  // =========================================================================
  // 模块 B：《近期有雪》专属 — HDR 物理闪电劈开转场（WebGL2 + 1 秒细腻淡出）
  // =========================================================================
  var lightningOverlay = document.getElementById('lightningOverlay');
  var lightningCanvas = document.getElementById('lightningGlCanvas');
  var LightningPlayer = (function () {
    var gl2 = null;
    try {
      gl2 = lightningCanvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false });
    } catch (e) { gl2 = null; }
    if (!gl2) {
      return {
        play: function (onPeak, onStartReveal, onDone) {
          if (onPeak) onPeak();
          if (onStartReveal) onStartReveal();
          setTimeout(function () { if (onDone) onDone(); }, 1050);
        }
      };
    }

    var extFloat = gl2.getExtension('EXT_color_buffer_float');
    var extLinear = gl2.getExtension('OES_texture_float_linear');
    var texInternalFormat = extFloat ? gl2.RGBA16F : gl2.RGBA8;
    var texType = extFloat ? gl2.HALF_FLOAT : gl2.UNSIGNED_BYTE;
    var texFilter = (extFloat && !extLinear) ? gl2.NEAREST : gl2.LINEAR;

    var MAX_SEGS = 112;
    var segDataA = new Float32Array(MAX_SEGS * 4);
    var segDataB = new Float32Array(MAX_SEGS * 4);
    var segDataC = new Float32Array(MAX_SEGS * 4);
    var segCount = 0;
    var cloudEntryPt = [0.5, 0.08];
    var targetPt = [0.5, 0.5];
    var W = 1, H = 1, dpr = 1;
    var AT = 0, T0 = 0, raf = 0, over = false, TS = 0;
    var LEAD = 110, RUN = 150, GO_MS = 1080, EXIT_FADE_MS = 520;

    var quadVS = '#version 300 es\nin vec2 aPos; out vec2 vUv; void main() { vUv = aPos * 0.5 + 0.5; gl_Position = vec4(aPos, 0.0, 1.0); }';
    var mainFS = [
      '#version 300 es',
      'precision highp float;',
      'in vec2 vUv; out vec4 fragColor;',
      'uniform vec2 uRes; uniform float uDpr; uniform float uTime; uniform float uAT; uniform float uTS;',
      'uniform float uEnergy; uniform float uExitFade; uniform vec2 uCloudEntry; uniform vec2 uTarget;',
      'uniform int uSegCount;',
      'uniform vec4 uSegA[' + MAX_SEGS + '];',
      'uniform vec4 uSegB[' + MAX_SEGS + '];',
      'uniform vec4 uSegC[' + MAX_SEGS + '];',
      'float hash12(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }',
      'float noise(vec2 p) { vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash12(i), hash12(i + vec2(1.0, 0.0)), f.x), mix(hash12(i + vec2(0.0, 1.0)), hash12(i + vec2(1.0, 1.0)), f.x), f.y); }',
      'float cloudFbm(vec2 p) { float v = 0.0; float a = 0.52; mat2 rot = mat2(0.80, 0.60, -0.60, 0.80); for (int i = 0; i < 6; i++) { v += a * noise(p); p = rot * p * 2.03 + vec2(1.7, -1.2); a *= 0.5; } return v; }',
      'vec2 sdSegmentParam(vec2 p, vec2 a, vec2 b) { vec2 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-6), 0.0, 1.0); return vec2(length(pa - ba * h), h); }',
      'float hgPhase(float cosTheta, float g) { float g2 = g * g; return (1.0 - g2) / (4.0 * 3.14159265 * pow(max(1.0 + g2 - 2.0 * g * cosTheta, 0.001), 1.5)); }',
      'void main() {',
      '  float aspect = uRes.x / max(uRes.y, 1.0);',
      '  vec2 uvTop = vec2(vUv.x, 1.0 - vUv.y);',
      '  vec2 p = vec2(uvTop.x * aspect, uvTop.y);',
      '  float pxSize = 1.0 / max(uRes.y, 1.0);',
      '  float dprScale = clamp(sqrt(max(uDpr, 1.0) / 1.75), 1.0, 1.51);',
      '  vec2 cUv = p * 2.35 + vec2(uTime * 0.018, -uTime * 0.012);',
      '  float warp = cloudFbm(cUv * 1.15);',
      '  float detail = cloudFbm(cUv * 2.8 + vec2(warp * 1.45, -warp * 0.9));',
      '  float thickness = smoothstep(0.24, 0.88, warp * 0.65 + detail * 0.35);',
      '  float verticalCloudMask = mix(1.0, 0.28, smoothstep(0.05, 0.88, uvTop.y));',
      '  float cloudDensity = thickness * verticalCloudMask;',
      '  float distCloud = length(p - uCloudEntry);',
      '  float cloudInternal = exp(-distCloud * 2.85) * (0.35 + 1.35 * cloudDensity) * (1.0 - smoothstep(0.32, 0.85, detail) * 0.55);',
      '  vec2 toMid = p - uTarget; float distMid = length(toMid);',
      '  float cosT = dot(normalize(toMid + 1e-5), vec2(0.0, -1.0));',
      '  float airScatter = exp(-distMid * 2.15) * (0.45 + 0.55 * detail) * (0.7 + 0.45 * hgPhase(cosT, 0.35));',
      '  vec3 hdrArc = vec3(0.0); float r0 = uAT - uTS;',
      '  float coolT = clamp(r0 / 360.0, 0.0, 1.0);',
      '  float fadeProgress = 1.0 - uExitFade;',
      '  vec3 hotCoreCol = mix(vec3(1.0, 0.995, 1.0), vec3(0.78, 0.88, 1.0), coolT);',
      '  vec3 sheathCol = mix(vec3(0.64, 0.80, 1.0), vec3(0.45, 0.56, 0.92), clamp(coolT + fadeProgress * 0.35, 0.0, 1.0));',
      '  for (int i = 0; i < ' + MAX_SEGS + '; i++) {',
      '    if (i >= uSegCount) break;',
      '    vec4 sA = uSegA[i]; vec4 sB = uSegB[i]; vec4 sC = uSegC[i];',
      '    if (uAT < sB.z) continue;',
      '    vec2 sd = sdSegmentParam(p, sA.xy, sA.zw);',
      '    float d = sd.x; float h = sd.y;',
      '    float w = mix(sB.x, sB.y, h);',
      '    float uPos = mix(sC.y, sC.z, h);',
      '    float returnWaveTime = uTS + (1.0 - sA.w) * 32.0;',
      '    float segEnergy = uAT < returnWaveTime ? (0.34 * sC.x) : ((sB.w > 0.5 ? uEnergy : pow(max(uEnergy, 0.0), 2.65) * exp(-max(r0, 0.0) / 38.0)) * sC.x);',
      '    float microBreak = 0.84 + 0.16 * sin(uPos * 38.0 + uTime * 22.0) * cos(uPos * 19.0 - uAT * 0.025);',
      '    float spatialFade = sB.w > 0.5 ? mix(1.0, pow(max(uExitFade, 0.0), 1.35) * microBreak, smoothstep(0.0, 1.0, fadeProgress)) : pow(max(uExitFade, 0.0), 1.85);',
      '    segEnergy *= spatialFade;',
      '    if (segEnergy <= 0.0008) continue;',
      '    float tailAtten = sB.w > 0.5 ? mix(1.0, 0.60, smoothstep(0.68, 1.0, uPos)) : 1.0;',
      '    float coreSigma = max(w * (0.50 + 0.45 * min(segEnergy, 1.0)), pxSize * 0.65 * dprScale);',
      '    float core = exp(-(d * d) / (coreSigma * coreSigma)) * 34.385 * segEnergy * tailAtten;',
      '    float sheathR = w * 3.35 + 0.00072 * tailAtten;',
      '    float sheath = (1.0 / (1.0 + pow(d / sheathR, 2.2))) * 1.68 * segEnergy * tailAtten;',
      '    hdrArc += hotCoreCol * core + sheathCol * sheath;',
      '  }',
      '  float envBoost = uEnergy * mix(0.22, 1.0, uExitFade);',
      '  vec3 col = vec3(0.003, 0.004, 0.007) + vec3(0.48, 0.62, 0.89) * (cloudInternal * 2.95 + airScatter * 0.88) * envBoost + hdrArc;',
      '  vec2 vigUv = vUv * (1.0 - vUv.yx);',
      '  col *= mix(0.45, 1.0, pow(vigUv.x * vigUv.y * 16.0, 0.25));',
      '  fragColor = vec4(max(col, vec3(0.0)), 1.0);',
      '}'
    ].join('\n');

    var blurFS = [
      '#version 300 es',
      'precision highp float;',
      'in vec2 vUv; out vec4 fragColor;',
      'uniform sampler2D uTex; uniform vec2 uTexelSize; uniform float uRadius; uniform float uThreshold;',
      'void main() {',
      '  vec2 d = uTexelSize * uRadius;',
      '  vec3 c = texture(uTex, vUv).rgb * 4.0;',
      '  c += (texture(uTex, vUv + vec2(-d.x, -d.y)).rgb + texture(uTex, vUv + vec2(d.x, -d.y)).rgb + texture(uTex, vUv + vec2(-d.x, d.y)).rgb + texture(uTex, vUv + vec2(d.x, d.y)).rgb) * 2.0;',
      '  c += texture(uTex, vUv + vec2(-d.x * 2.0, 0.0)).rgb + texture(uTex, vUv + vec2(d.x * 2.0, 0.0)).rgb + texture(uTex, vUv + vec2(0.0, -d.y * 2.0)).rgb + texture(uTex, vUv + vec2(0.0, d.y * 2.0)).rgb;',
      '  c /= 16.0;',
      '  if (uThreshold > 0.0) { float br = max(c.r, max(c.g, c.b)); c *= clamp((br - uThreshold) / max(uThreshold * 0.5, 0.001), 0.0, 1.0); }',
      '  fragColor = vec4(c, 1.0);',
      '}'
    ].join('\n');

    var compFS = [
      '#version 300 es',
      'precision highp float;',
      'in vec2 vUv; out vec4 fragColor;',
      'uniform sampler2D uScene; uniform sampler2D uBloom1; uniform sampler2D uBloom2; uniform sampler2D uBloom3; uniform sampler2D uBloom4;',
      'uniform float uDpr; uniform float uTime; uniform float uEnergy; uniform float uExitFade;',
      'float hash12(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }',
      'vec3 hdrFullTone(vec3 x) { vec3 b = x * 1.18; return clamp((b * (2.51 * b + 0.03)) / (b * (2.43 * b + 0.59) + 0.14), 0.0, 1.0); }',
      'void main() {',
      '  vec2 offset = (vUv - vec2(0.5)) * 0.002 * min(uEnergy, 1.25) * uExitFade;',
      '  vec3 hdr = vec3(texture(uScene, clamp(vUv + offset, 0.0, 1.0)).r, texture(uScene, vUv).g, texture(uScene, clamp(vUv - offset * 1.2, 0.0, 1.0)).b);',
      '  vec3 bloom = texture(uBloom1, vUv).rgb * 0.38 + texture(uBloom2, vUv).rgb * 0.30 + texture(uBloom3, vUv).rgb * 0.20 + texture(uBloom4, vUv).rgb * 0.12;',
      '  hdr += bloom * vec3(0.86, 0.92, 1.0) * 1.15;',
      '  vec3 col = hdrFullTone(hdr);',
      '  float peakMask = smoothstep(0.50, 1.0, max(col.r, max(col.g, col.b)));',
      '  col = pow(clamp(col * (1.0 + peakMask * 0.15), 0.0, 1.0), vec3(1.0 / 2.15));',
      '  col *= mix(0.76, 1.0, smoothstep(0.0, 1.0, uExitFade));',
      '  float grainStep = max(1.0, floor(uDpr * 0.5 + 0.5));',
      '  float grain = hash12(floor(gl_FragCoord.xy / grainStep) + fract(uTime * 60.0) * 149.0) - 0.5;',
      '  col += grain * mix(0.024, 0.012, dot(col, vec3(0.299, 0.587, 0.114)));',
      '  fragColor = vec4(clamp(col, 0.0, 1.0), 1.0);',
      '}'
    ].join('\n');

    function compile(type, src) {
      var s = gl2.createShader(type);
      gl2.shaderSource(s, src);
      gl2.compileShader(s);
      if (!gl2.getShaderParameter(s, gl2.COMPILE_STATUS)) {
        gl2.deleteShader(s);
        return null;
      }
      return s;
    }
    function prog(vs, fs) {
      var v = compile(gl2.VERTEX_SHADER, vs);
      var f = compile(gl2.FRAGMENT_SHADER, fs);
      if (!v || !f) return null;
      var p = gl2.createProgram();
      gl2.attachShader(p, v);
      gl2.attachShader(p, f);
      gl2.linkProgram(p);
      if (!gl2.getProgramParameter(p, gl2.LINK_STATUS)) {
        gl2.deleteProgram(p);
        return null;
      }
      return p;
    }

    var mainProg = prog(quadVS, mainFS);
    var blurProg = prog(quadVS, blurFS);
    var compProg = prog(quadVS, compFS);
    if (!mainProg || !blurProg || !compProg) {
      return {
        play: function (onPeakSwitch, onStartSlowReveal, onFinish) {
          if (onPeakSwitch) onPeakSwitch();
          if (onStartSlowReveal) onStartSlowReveal();
          setTimeout(function () { if (onFinish) onFinish(); }, 1050);
        }
      };
    }

    var vbo = gl2.createBuffer();
    gl2.bindBuffer(gl2.ARRAY_BUFFER, vbo);
    gl2.bufferData(gl2.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl2.STATIC_DRAW);
    function bindQuad(p) {
      var loc = gl2.getAttribLocation(p, 'aPos');
      gl2.enableVertexAttribArray(loc);
      gl2.vertexAttribPointer(loc, 2, gl2.FLOAT, false, 0, 0);
    }

    var hdrFBO = null, hdrTex = null;
    var bloomFBOs = [], bloomTexs = [], bloomSizes = [];
    function createFBO(w, h) {
      var tex = gl2.createTexture();
      gl2.bindTexture(gl2.TEXTURE_2D, tex);
      gl2.texImage2D(gl2.TEXTURE_2D, 0, texInternalFormat, w, h, 0, gl2.RGBA, texType, null);
      gl2.texParameteri(gl2.TEXTURE_2D, gl2.TEXTURE_MIN_FILTER, texFilter);
      gl2.texParameteri(gl2.TEXTURE_2D, gl2.TEXTURE_MAG_FILTER, texFilter);
      gl2.texParameteri(gl2.TEXTURE_2D, gl2.TEXTURE_WRAP_S, gl2.CLAMP_TO_EDGE);
      gl2.texParameteri(gl2.TEXTURE_2D, gl2.TEXTURE_WRAP_T, gl2.CLAMP_TO_EDGE);
      var fbo = gl2.createFramebuffer();
      gl2.bindFramebuffer(gl2.FRAMEBUFFER, fbo);
      gl2.framebufferTexture2D(gl2.FRAMEBUFFER, gl2.COLOR_ATTACHMENT0, gl2.TEXTURE_2D, tex, 0);
      var complete = gl2.checkFramebufferStatus(gl2.FRAMEBUFFER) === gl2.FRAMEBUFFER_COMPLETE;
      gl2.bindFramebuffer(gl2.FRAMEBUFFER, null);
      if (!complete) {
        gl2.deleteFramebuffer(fbo);
        gl2.deleteTexture(tex);
        return null;
      }
      return { fbo: fbo, tex: tex };
    }

    function resize() {
      dpr = Math.min(window.devicePixelRatio || 1, 3.0);
      W = Math.max(1, window.innerWidth);
      H = Math.max(1, window.innerHeight);
      lightningCanvas.width = Math.round(W * dpr);
      lightningCanvas.height = Math.round(H * dpr);
      if (hdrTex) gl2.deleteTexture(hdrTex);
      if (hdrFBO) gl2.deleteFramebuffer(hdrFBO);
      var mb = createFBO(lightningCanvas.width, lightningCanvas.height);
      if (!mb) throw new Error('HDR framebuffer is incomplete');
      hdrFBO = mb.fbo; hdrTex = mb.tex;
      for (var i = 0; i < bloomFBOs.length; i++) {
        gl2.deleteTexture(bloomTexs[i]);
        gl2.deleteFramebuffer(bloomFBOs[i]);
      }
      bloomFBOs = []; bloomTexs = []; bloomSizes = [];
      var bw = lightningCanvas.width, bh = lightningCanvas.height;
      for (var j = 0; j < 4; j++) {
        bw = Math.max(2, bw >> 1); bh = Math.max(2, bh >> 1);
        var b = createFBO(bw, bh);
        if (!b) throw new Error('Bloom framebuffer is incomplete');
        bloomFBOs.push(b.fbo); bloomTexs.push(b.tex); bloomSizes.push([bw, bh]);
      }
    }

    function rnd(a, b) { return a + Math.random() * (b - a); }
    function gs() { return (Math.random() + Math.random() + Math.random() + Math.random() - 2) * 1.73; }
    function subdivide(a, b, rough, minSeg) {
      var pts = [a, b], active = true, iter = 0;
      while (active && iter++ < 7) {
        active = false;
        var next = [pts[0]];
        for (var i = 0; i < pts.length - 1; i++) {
          var p = pts[i], q = pts[i + 1];
          var dx = q[0] - p[0], dy = q[1] - p[1];
          var len = Math.hypot(dx, dy);
          if (len > minSeg) {
            var disp = Math.max(-2.0, Math.min(2.0, gs())) * len * rough;
            var nx = -dy / Math.max(len, 1e-6), ny = dx / Math.max(len, 1e-6);
            next.push([(p[0] + q[0]) * 0.5 + nx * disp, (p[1] + q[1]) * 0.5 + ny * disp]);
            active = true;
          }
          next.push(q);
        }
        pts = next;
      }
      return pts;
    }

    function evalMainRadius(u) {
      var topBase = 0.00142;
      var upperSwell = 1.0 + 0.16 * Math.exp(-Math.pow(u / 0.16, 2.0));
      var bodyTaper = Math.pow(Math.max(0.0, 1.0 - 0.62 * u), 0.95);
      var tailNeedle = 1.0 - 0.52 * Math.pow(Math.max(0.0, (u - 0.65) / 0.35), 1.65);
      return Math.max(0.00024, topBase * upperSwell * bodyTaper * tailNeedle);
    }

    function buildBolt() {
      var aspect = W / Math.max(H, 1);
      segCount = 0;
      var startX = (0.5 + rnd(-0.18, 0.18)) * aspect;
      var endX = (0.5 + rnd(-0.15, 0.15)) * aspect;
      cloudEntryPt = [startX, 0.09];
      targetPt = [(startX + endX) * 0.5, 0.52];

      var mainPts = subdivide([startX, -0.03], [endX, 1.06], 0.155, 0.022);
      var totalLen = 0, cumLen = [0];
      for (var i = 1; i < mainPts.length; i++) {
        totalLen += Math.hypot(mainPts[i][0] - mainPts[i - 1][0], mainPts[i][1] - mainPts[i - 1][1]);
        cumLen.push(totalLen);
      }

      function pushSeg(x1, y1, x2, y2, w0, w1, arr, isMain, inten, u0, u1) {
        if (segCount >= MAX_SEGS) return;
        var idx = segCount * 4;
        segDataA[idx] = x1; segDataA[idx + 1] = y1; segDataA[idx + 2] = x2; segDataA[idx + 3] = y2;
        segDataB[idx] = w0; segDataB[idx + 1] = w1; segDataB[idx + 2] = arr; segDataB[idx + 3] = isMain ? 1.0 : 0.0;
        segDataC[idx] = inten; segDataC[idx + 1] = u0; segDataC[idx + 2] = u1; segDataC[idx + 3] = (u0 + u1) * 0.5;
        segCount++;
      }

      for (var j = 1; j < mainPts.length; j++) {
        var u0 = cumLen[j - 1] / Math.max(totalLen, 1e-4);
        var u1 = cumLen[j] / Math.max(totalLen, 1e-4);
        pushSeg(mainPts[j - 1][0], mainPts[j - 1][1], mainPts[j][0], mainPts[j][1], evalMainRadius(u0), evalMainRadius(u1), LEAD + u1 * RUN, true, 1.0, u0, u1);
      }
      TS = LEAD + RUN;

      for (var b = 0; b < 6; b++) {
        var frac = Math.pow(Math.random(), 1.15) * 0.72 + 0.08;
        var nodeIdx = Math.min(mainPts.length - 3, Math.max(2, Math.floor(frac * mainPts.length)));
        var origin = mainPts[nodeIdx];
        var side = (b % 2 === 0 ? 1 : -1);
        var ang = Math.PI * 0.5 + side * rnd(0.28, 0.72);
        var reach = rnd(0.11, 0.23) * (1.0 - frac * 0.35);
        var bPts = subdivide(origin, [origin[0] + Math.cos(ang) * reach, origin[1] + Math.sin(ang) * reach], 0.19, 0.028);
        var parentU = cumLen[nodeIdx] / Math.max(totalLen, 1e-4);
        var bStartT = LEAD + parentU * RUN;
        var bwBase = evalMainRadius(parentU) * 0.58;
        for (var k = 1; k < bPts.length; k++) {
          var bu0 = (k - 1) / bPts.length, bu1 = k / bPts.length;
          pushSeg(bPts[k - 1][0], bPts[k - 1][1], bPts[k][0], bPts[k][1], bwBase * (1 - bu0 * 0.8), bwBase * (1 - bu1 * 0.8), bStartT + bu1 * 45.0, false, 0.72 * (1 - bu1 * 0.6), bu0, bu1);
        }
      }
    }

    function energyEnv(r) {
      if (r < 0) return 0.0;
      var p = Math.exp(-r / 58.0);
      var r1 = r >= 95.0 ? 0.62 * Math.exp(-(r - 95.0) / 46.0) : 0.0;
      var r2 = r >= 185.0 ? 0.32 * Math.exp(-(r - 185.0) / 42.0) : 0.0;
      return Math.min(1.52, (p + r1 + r2 + 0.05 * Math.exp(-r / 210.0)) * 1.15);
    }

    function exitFadeEnv(at) {
      var start = GO_MS - EXIT_FADE_MS;
      if (at <= start) return 1.0;
      var u = Math.max(0, Math.min(1, (at - start) / EXIT_FADE_MS));
      return 1.0 - u * u * u * (u * (u * 6 - 15) + 10);
    }

    function render() {
      var energy = energyEnv(AT - TS);
      var fade = exitFadeEnv(AT);

      gl2.bindFramebuffer(gl2.FRAMEBUFFER, hdrFBO);
      gl2.viewport(0, 0, lightningCanvas.width, lightningCanvas.height);
      gl2.useProgram(mainProg);
      bindQuad(mainProg);
      gl2.uniform2f(gl2.getUniformLocation(mainProg, 'uRes'), lightningCanvas.width, lightningCanvas.height);
      gl2.uniform1f(gl2.getUniformLocation(mainProg, 'uDpr'), dpr);
      gl2.uniform1f(gl2.getUniformLocation(mainProg, 'uTime'), AT * 0.001);
      gl2.uniform1f(gl2.getUniformLocation(mainProg, 'uAT'), AT);
      gl2.uniform1f(gl2.getUniformLocation(mainProg, 'uTS'), TS);
      gl2.uniform1f(gl2.getUniformLocation(mainProg, 'uEnergy'), energy);
      gl2.uniform1f(gl2.getUniformLocation(mainProg, 'uExitFade'), fade);
      gl2.uniform2f(gl2.getUniformLocation(mainProg, 'uCloudEntry'), cloudEntryPt[0], cloudEntryPt[1]);
      gl2.uniform2f(gl2.getUniformLocation(mainProg, 'uTarget'), targetPt[0], targetPt[1]);
      gl2.uniform1i(gl2.getUniformLocation(mainProg, 'uSegCount'), segCount);
      gl2.uniform4fv(gl2.getUniformLocation(mainProg, 'uSegA'), segDataA);
      gl2.uniform4fv(gl2.getUniformLocation(mainProg, 'uSegB'), segDataB);
      gl2.uniform4fv(gl2.getUniformLocation(mainProg, 'uSegC'), segDataC);
      gl2.drawArrays(gl2.TRIANGLE_STRIP, 0, 4);

      gl2.useProgram(blurProg);
      bindQuad(blurProg);
      var srcTex = hdrTex, srcW = lightningCanvas.width, srcH = lightningCanvas.height;
      for (var i = 0; i < 4; i++) {
        var bw = bloomSizes[i][0], bh = bloomSizes[i][1];
        gl2.bindFramebuffer(gl2.FRAMEBUFFER, bloomFBOs[i]);
        gl2.viewport(0, 0, bw, bh);
        gl2.activeTexture(gl2.TEXTURE0);
        gl2.bindTexture(gl2.TEXTURE_2D, srcTex);
        gl2.uniform1i(gl2.getUniformLocation(blurProg, 'uTex'), 0);
        gl2.uniform2f(gl2.getUniformLocation(blurProg, 'uTexelSize'), 1.0 / srcW, 1.0 / srcH);
        gl2.uniform1f(gl2.getUniformLocation(blurProg, 'uRadius'), i === 0 ? 1.2 : 1.85);
        gl2.uniform1f(gl2.getUniformLocation(blurProg, 'uThreshold'), i === 0 ? 0.85 : 0.0);
        gl2.drawArrays(gl2.TRIANGLE_STRIP, 0, 4);
        srcTex = bloomTexs[i]; srcW = bw; srcH = bh;
      }

      gl2.bindFramebuffer(gl2.FRAMEBUFFER, null);
      gl2.viewport(0, 0, lightningCanvas.width, lightningCanvas.height);
      gl2.useProgram(compProg);
      bindQuad(compProg);
      gl2.activeTexture(gl2.TEXTURE0);
      gl2.bindTexture(gl2.TEXTURE_2D, hdrTex);
      gl2.uniform1i(gl2.getUniformLocation(compProg, 'uScene'), 0);
      for (var k = 0; k < 4; k++) {
        gl2.activeTexture(gl2.TEXTURE1 + k);
        gl2.bindTexture(gl2.TEXTURE_2D, bloomTexs[k]);
        gl2.uniform1i(gl2.getUniformLocation(compProg, 'uBloom' + (k + 1)), 1 + k);
      }
      gl2.uniform1f(gl2.getUniformLocation(compProg, 'uDpr'), dpr);
      gl2.uniform1f(gl2.getUniformLocation(compProg, 'uTime'), AT * 0.001);
      gl2.uniform1f(gl2.getUniformLocation(compProg, 'uEnergy'), energy);
      gl2.uniform1f(gl2.getUniformLocation(compProg, 'uExitFade'), fade);
      gl2.drawArrays(gl2.TRIANGLE_STRIP, 0, 4);
    }

    function play(onPeakSwitch, onStartSlowReveal, onFinish) {
      cancelAnimationFrame(raf);
      over = false;
      T0 = 0; AT = 0;
      try {
        resize();
        buildBolt();
      } catch (err) {
        lightningOverlay.classList.remove('active', 'fading');
        if (onPeakSwitch) onPeakSwitch();
        if (onStartSlowReveal) onStartSlowReveal();
        setTimeout(function () { if (onFinish) onFinish(); }, 1050);
        return;
      }
      lightningOverlay.classList.remove('fading');
      lightningOverlay.classList.add('active');

      var switched = false;
      var fadingStarted = false;
      function tick(now) {
        if (!T0) T0 = now;
        AT = now - T0;
        render();

        if (!switched && AT >= 340) {
          switched = true;
          if (onPeakSwitch) onPeakSwitch();
        }

        if (!fadingStarted && AT >= GO_MS) {
          fadingStarted = true;
          lightningOverlay.classList.add('fading');
          if (onStartSlowReveal) onStartSlowReveal();
          setTimeout(function () {
            over = true;
            lightningOverlay.classList.remove('active', 'fading');
            if (onFinish) onFinish();
          }, 1050);
        }

        if (!over) raf = requestAnimationFrame(tick);
      }
      raf = requestAnimationFrame(tick);
    }

    return { play: play };
  })();

  // =========================================================================
  // 模块 C：《近期有雪》专属 — 纯黑深邃雪夜的多尺度旋度流场降雪背景
  // =========================================================================
  var SnowStage = (function () {
    var ctx = snowCanvas.getContext('2d', { alpha: true });
    var gctx = snowGrainCanvas.getContext('2d', { alpha: true });
    var CONFIG = { maxCount: 1060, wind: -1.34, turbulence: 1.27, dof: 1.12, initialFlakes: 24, rampDuration: 6.5, hdrGain: 1.56 };
    var width = 0, height = 0, dpr = 1;
    var flakes = [];
    var fgSprites = [], mgSprites = [], bokehSprites = [];
    var snowField = new Float32Array(256), snowBaseField = new Float32Array(256);
    var elapsed = 0, spawnCarry = 0, grainTile = null, grainTimer = 0;

    function hdrRgba(r, g, b, a, gain) {
      var ch = function (v) { return Math.min(255, Math.round(v * gain)); };
      return 'rgba(' + ch(r) + ',' + ch(g) + ',' + ch(b) + ',' + Math.max(0, Math.min(1, a)).toFixed(4) + ')';
    }

    function buildSprites() {
      fgSprites = []; mgSprites = []; bokehSprites = [];
      for (var i = 0; i < 8; i++) {
        var c = document.createElement('canvas'); c.width = 144; c.height = 144;
        var o = c.getContext('2d');
        var g = o.createRadialGradient(72, 72, 2.5, 72, 72, 62);
        g.addColorStop(0, hdrRgba(255, 255, 255, 1.0, 1.3));
        g.addColorStop(0.24, hdrRgba(242, 250, 255, 0.72, 1.26));
        g.addColorStop(0.55, hdrRgba(198, 224, 254, 0.22, 1.22));
        g.addColorStop(1, hdrRgba(186, 214, 248, 0.0, 1.0));
        o.fillStyle = g; o.beginPath(); o.arc(72, 72, 62, 0, Math.PI * 2); o.fill();
        fgSprites.push(c);
      }
      for (var j = 0; j < 8; j++) {
        var c2 = document.createElement('canvas'); c2.width = 112; c2.height = 112;
        var o2 = c2.getContext('2d');
        var g2 = o2.createRadialGradient(56, 56, 1.5, 56, 56, 41);
        g2.addColorStop(0, hdrRgba(255, 255, 255, 1.0, 1.34));
        g2.addColorStop(0.25, hdrRgba(244, 250, 255, 0.78, 1.26));
        g2.addColorStop(1, hdrRgba(190, 216, 248, 0.0, 1.0));
        o2.fillStyle = g2; o2.beginPath(); o2.arc(56, 56, 41, 0, Math.PI * 2); o2.fill();
        mgSprites.push(c2);
      }
      for (var k = 0; k < 6; k++) {
        var c3 = document.createElement('canvas'); c3.width = 132; c3.height = 132;
        var o3 = c3.getContext('2d');
        var g3 = o3.createRadialGradient(66, 66, 4, 66, 66, 58);
        g3.addColorStop(0, hdrRgba(249, 253, 255, 0.68, 1.30));
        g3.addColorStop(0.35, hdrRgba(218, 234, 255, 0.30, 1.24));
        g3.addColorStop(1, hdrRgba(172, 200, 240, 0.0, 1.0));
        o3.fillStyle = g3; o3.beginPath(); o3.arc(66, 66, 58, 0, Math.PI * 2); o3.fill();
        bokehSprites.push(c3);
      }
    }

    function buildGrain() {
      var c = document.createElement('canvas'); c.width = 128; c.height = 128;
      var o = c.getContext('2d');
      var img = o.createImageData(128, 128);
      for (var p = 0; p < img.data.length; p += 4) {
        var v = Math.random();
        var lum = v > 0.5 ? 236 : 16;
        img.data[p] = lum; img.data[p + 1] = lum + 4; img.data[p + 2] = lum + 10;
        img.data[p + 3] = Math.min(255, Math.floor(Math.abs(v - 0.5) * 44));
      }
      o.putImageData(img, 0, 0);
      grainTile = c;
    }

    function createFlake(onset, inView) {
      var depth = Math.pow(Math.random(), 0.72) * 0.88 + 0.12;
      var sizeSkew = Math.pow(Math.random(), 2.25);
      var nearBoost = depth > 0.72 ? (1.0 + ((depth - 0.72) / 0.28) * 0.42) : 1.0;
      var r = (1.02 + sizeSkew * 4.35) * (0.42 + depth * 1.04) * nearBoost * (0.86 + 0.14 * onset);
      return {
        x: Math.random() * (width + 180) - 60,
        y: inView ? Math.random() * (height * 0.85) : (-16 - Math.random() * 110),
        depth: depth,
        radius: r,
        vy: (19 + r * 10.4) * (0.44 + depth * 0.76),
        vx: CONFIG.wind * 58 * (0.45 + depth * 0.75),
        phase: Math.random() * Math.PI * 2,
        flutterFreq: 0.65 + Math.random() * 1.35,
        flutterAmp: (3.8 + Math.random() * 10.0) * (0.40 + depth * 0.75),
        fgIdx: Math.floor(Math.random() * 8),
        mgIdx: Math.floor(Math.random() * 8),
        bokehIdx: Math.floor(Math.random() * 6),
        spin: Math.random() * Math.PI * 2,
        spinSpeed: (Math.random() - 0.5) * 0.85,
        shimmerFreq: 1.5 + Math.random() * 2.8,
        shimmerPhase: Math.random() * Math.PI * 2,
        baseAlpha: (0.30 + Math.random() * 0.62) * (0.40 + depth * 0.70)
      };
    }

    function resize() {
      dpr = Math.min(window.devicePixelRatio || 1, 2.5);
      width = Math.max(1, window.innerWidth);
      height = Math.max(1, window.innerHeight);
      snowCanvas.width = Math.round(width * dpr);
      snowCanvas.height = Math.round(height * dpr);
      snowGrainCanvas.width = Math.round(width * dpr);
      snowGrainCanvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      gctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (!fgSprites.length) buildSprites();
      if (!grainTile) buildGrain();
      var cols = Math.max(128, Math.min(320, Math.floor(width / 5) + 32));
      snowField = new Float32Array(cols);
      snowBaseField = new Float32Array(cols);
      for (var c = 0; c < cols; c++) {
        var u = c / Math.max(1, cols - 1);
        var b = Math.max(4.5, 7.6 + Math.sin(u * Math.PI * 3.4 + 0.5) * 1.2 + Math.cos(u * Math.PI * 7.8 - 0.9) * 0.65);
        snowBaseField[c] = b;
        snowField[c] = b * 0.55;
      }
    }

    function reset() {
      resize();
      elapsed = 0;
      spawnCarry = 0;
      flakes = [];
      for (var i = 0; i < CONFIG.initialFlakes; i++) {
        flakes.push(createFlake(0.15, true));
      }
    }

    function update(dt) {
      elapsed += dt;
      grainTimer += dt;
      if (grainTimer >= 0.14 && grainTile) {
        grainTimer = 0;
        gctx.clearRect(0, 0, width, height);
        var pat = gctx.createPattern(grainTile, 'repeat');
        if (pat) {
          gctx.fillStyle = pat;
          gctx.fillRect(0, 0, width, height);
        }
      }

      ctx.clearRect(0, 0, width, height);
      var onset = Math.max(0, Math.min(1, elapsed / CONFIG.rampDuration));
      var eased = onset * onset * (3 - 2 * onset);
      var target = Math.min(CONFIG.maxCount, Math.round(CONFIG.initialFlakes + (CONFIG.maxCount - CONFIG.initialFlakes) * eased));

      if (flakes.length < target) {
        var needed = target - flakes.length;
        spawnCarry += (needed / Math.max(0.05, CONFIG.rampDuration - elapsed)) * dt;
        var addNow = Math.min(needed, Math.floor(spawnCarry));
        if (addNow > 0) {
          spawnCarry -= addNow;
          for (var s = 0; s < addNow; s++) flakes.push(createFlake(onset, false));
        }
      }

      var windPx = CONFIG.wind * 64;
      var cols = snowField.length;
      var scaleOnset = 0.48 + 0.52 * onset;

      for (var i = 0; i < flakes.length; i++) {
        var f = flakes[i];
        var curlX = Math.sin(f.y * 0.008 + elapsed * 0.9 + f.phase) * 28;
        var curlY = Math.cos(f.x * 0.006 - elapsed * 0.7 + f.phase) * 12;
        var flutter = Math.sin(elapsed * f.flutterFreq + f.phase) * f.flutterAmp;
        var desiredVx = windPx * (0.40 + f.depth * 0.80) + flutter * 0.42 + curlX * (0.45 + f.depth * 0.72);
        var desiredVy = f.vy + curlY * 0.45;

        f.vx += (desiredVx - f.vx) * (1.0 - Math.exp(-dt * 4.6));
        f.spin += f.spinSpeed * dt;
        f.x += f.vx * dt;
        f.y += desiredVy * dt;

        if (f.x < -76) f.x += width + 152;
        else if (f.x > width + 76) f.x -= width + 152;

        var cIdx = Math.max(0, Math.min(cols - 1, Math.floor((f.x / Math.max(1, width)) * (cols - 1))));
        var groundY = height - snowField[cIdx] * scaleOnset;
        if (f.y >= groundY - f.radius * 0.35) {
          snowField[cIdx] = Math.min(snowBaseField[cIdx] * 1.1, snowField[cIdx] + 0.045);
          flakes[i] = createFlake(onset, false);
          continue;
        }

        var defocus = Math.abs(f.depth - 0.68) * CONFIG.dof;
        var glint = 0.89 + 0.12 * Math.sin(elapsed * f.shimmerFreq + f.shimmerPhase);
        var alpha = Math.max(0.06, Math.min(0.99, f.baseAlpha * (1.0 - defocus * 0.23) * glint * 1.18));

        ctx.save();
        if (f.depth >= 0.66) {
          var ds = f.radius * (1.08 + defocus * 0.20) * 3.15;
          ctx.globalAlpha = alpha;
          ctx.translate(f.x, f.y);
          ctx.rotate(f.spin);
          ctx.drawImage(fgSprites[f.fgIdx], -ds * 0.5, -ds * 0.5, ds, ds);
          ctx.restore();
          if (f.depth > 0.84 && defocus > 0.12) {
            var hs = f.radius * (2.95 + defocus * 3.45);
            ctx.save();
            ctx.globalAlpha = Math.min(0.42, defocus * 0.25 * f.baseAlpha);
            ctx.drawImage(bokehSprites[f.bokehIdx], f.x - hs * 0.5, f.y - hs * 0.5, hs, hs);
            ctx.restore();
          }
        } else {
          var ds2 = f.radius * (1.0 + defocus * 0.24) * 2.85;
          ctx.globalAlpha = alpha;
          ctx.drawImage(mgSprites[f.mgIdx], f.x - ds2 * 0.5, f.y - ds2 * 0.5, ds2, ds2);
          ctx.restore();
        }
      }

      ctx.save();
      ctx.beginPath();
      for (var c = 0; c < cols; c++) {
        var gx = (c / (cols - 1)) * width;
        var gy = height - snowField[c] * scaleOnset;
        if (c === 0) ctx.moveTo(gx, gy);
        else ctx.lineTo(gx, gy);
      }
      ctx.lineTo(width, height);
      ctx.lineTo(0, height);
      ctx.closePath();
      var gGrad = ctx.createLinearGradient(0, height - 14, 0, height);
      gGrad.addColorStop(0, 'rgba(234, 245, 255, ' + (0.28 + 0.22 * onset).toFixed(3) + ')');
      gGrad.addColorStop(0.5, 'rgba(180, 204, 234, ' + (0.14 + 0.10 * onset).toFixed(3) + ')');
      gGrad.addColorStop(1, 'rgba(3, 6, 12, 0.12)');
      ctx.fillStyle = gGrad;
      ctx.fill();
      ctx.restore();
    }

    return { resize: resize, reset: reset, update: update };
  })();

  // =========================================================================
  // 模块 D：《守塔人·赵玉山》纪录片专属 — 古建群像·亭台楼阁塔殿全谱系暗房长卷
  // =========================================================================
  var ArchStage = (function () {
    var archFS = [
      'precision highp float;',
      'uniform vec2 uResolution;',
      'uniform float uTime;',
      'uniform float uScrollX;',
      'uniform float uDpr;',
      'float hash11(float p) { p = fract(p * 0.1031); p *= p + 33.33; p *= p + p; return fract(p); }',
      'float easeOutCubic(float x) { float c = clamp(x, 0.0, 1.0); return 1.0 - pow(1.0 - c, 3.0); }',
      'float easeInOutQuint(float x) { float c = clamp(x, 0.0, 1.0); return c < 0.5 ? 16.0 * c * c * c * c * c : 1.0 - pow(-2.0 * c + 2.0, 5.0) / 2.0; }',
      'float industrialFadeOut(float u) { float x = clamp(u, 0.0, 1.0); float inv = 1.0 - x; float inv3 = inv * inv * inv; return inv3 * inv * (1.0 + 4.0 * x + 10.0 * x * x); }',
      'float sdBox(vec2 p, vec2 center, vec2 halfSize) { vec2 q = abs(p - center) - halfSize; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0); }',
      'float sdSegment(vec2 p, vec2 a, vec2 b, float r) { vec2 pa = p - a; vec2 ba = b - a; float h = clamp(dot(pa, ba) / max(dot(ba, ba), 0.00001), 0.0, 1.0); return length(pa - ba * h) - r; }',
      'float eaveCurveY(float dx, float halfSpan, float liftCorner, float sagMid, float archMid) {',
      '  float u = clamp(dx / max(halfSpan, 0.0001), -1.0, 1.0); float au = abs(u);',
      '  float sag = (1.0 - pow(au, 2.2)) * sagMid; float crown = exp(-u * u * 18.0) * archMid;',
      '  float lift = pow(max(0.0, (au - 0.45) / 0.55), 2.05) * liftCorner; return sag - crown - lift;',
      '}',
      'float sdCurvedRoof(vec2 p, float cx, float yEaveBase, float halfSpan, float roofH, float liftCorner, float sagMid, float archMid) {',
      '  float dx = p.x - cx; if (abs(dx) > halfSpan * 1.18) return abs(dx) - halfSpan;',
      '  float yBot = yEaveBase + eaveCurveY(dx, halfSpan, liftCorner, sagMid, archMid);',
      '  float au = clamp(abs(dx) / max(halfSpan, 0.0001), 0.0, 1.0);',
      '  float yTop = yBot - mix(roofH, roofH * 0.22, pow(au, 1.3));',
      '  return max(abs(dx) - halfSpan, max(yTop - p.y, p.y - yBot));',
      '}',
      'vec2 evalArchetype(vec2 p, float cx, float groundY, float s, int archType, float r1, float r2, float r3, float r4) {',
      '  float d = 10.0; float topY = groundY - 0.10 * s;',
      '  if (archType == 0) {',
      '    float w = (0.14 + r1 * 0.03) * s; float plinthH = (0.010 + r2 * 0.004) * s; float postH = (0.064 + r3 * 0.018) * s;',
      '    float eaveY = groundY - plinthH - postH; topY = eaveY - 0.056 * s;',
      '    d = min(sdBox(p, vec2(cx, groundY - plinthH * 0.5), vec2(w * 0.68, plinthH * 0.5)),',
      '        min(sdSegment(p, vec2(cx - w * 0.34, groundY - plinthH), vec2(cx - w * 0.30, eaveY), 0.0022 * s),',
      '        min(sdSegment(p, vec2(cx + w * 0.34, groundY - plinthH), vec2(cx + w * 0.30, eaveY), 0.0022 * s),',
      '        min(sdCurvedRoof(p, cx, eaveY, w * 0.76, 0.034 * s, (0.026 + r4 * 0.007) * s, 0.005 * s, 0.004 * s),',
      '            sdSegment(p, vec2(cx, eaveY - 0.044 * s), vec2(cx, topY), 0.0012 * s)))));',
      '  } else if (archType == 1) {',
      '    float w = (0.30 + r1 * 0.05) * s; float t1 = 0.028 * s; float t2 = 0.024 * s; float hh = 0.048 * s;',
      '    float eaveY = groundY - t1 - t2 - hh; topY = eaveY - 0.028 * s;',
      '    d = min(sdBox(p, vec2(cx, groundY - t1 * 0.5), vec2(w * 0.62, t1 * 0.5)),',
      '        min(sdBox(p, vec2(cx, groundY - t1 - t2 * 0.5), vec2(w * 0.50, t2 * 0.5)),',
      '        min(sdBox(p, vec2(cx, eaveY + hh * 0.5), vec2(w * 0.30, hh * 0.5)),',
      '            sdCurvedRoof(p, cx, eaveY, w * 0.40, 0.028 * s, 0.015 * s, 0.005 * s, 0.002 * s))));',
      '  } else if (archType == 2 || archType == 3) {',
      '    float w = (0.26 + r1 * 0.05) * s; float ph = 0.018 * s; float hh = (0.072 + r3 * 0.016) * s;',
      '    float e1 = groundY - ph - hh; float e2 = e1 - 0.038 * s; topY = e2 - 0.036 * s;',
      '    d = min(sdBox(p, vec2(cx, groundY - ph * 0.5), vec2(w * 0.52, ph * 0.5)),',
      '        min(sdBox(p, vec2(cx, e1 + hh * 0.5), vec2(w * 0.34, hh * 0.5)),',
      '        min(sdBox(p, vec2(cx, e1 - 0.019 * s), vec2(w * 0.22, 0.019 * s)),',
      '        min(sdCurvedRoof(p, cx, e1, w * 0.56, 0.030 * s, (0.024 + r4 * 0.006) * s, 0.007 * s, 0.003 * s),',
      '            sdCurvedRoof(p, cx, e2, w * 0.40, 0.036 * s, 0.026 * s, 0.006 * s, 0.004 * s)))));',
      '  } else if (archType == 4) {',
      '    float w = (0.16 + r1 * 0.03) * s; float ph = 0.014 * s; float th = (0.034 + r2 * 0.006) * s; float curY = groundY - ph;',
      '    d = sdBox(p, vec2(cx, groundY - ph * 0.5), vec2(w * 0.58, ph * 0.5));',
      '    for (int lvl = 0; lvl < 5; lvl++) {',
      '      float fl = float(lvl); float sh = pow(0.82, fl);',
      '      float nextY = curY - th * (0.86 + 0.14 * sh);',
      '      d = min(d, min(sdBox(p, vec2(cx, (curY + nextY) * 0.5), vec2(w * 0.34 * sh, abs(curY - nextY) * 0.5)),',
      '                     sdCurvedRoof(p, cx, nextY, w * 0.48 * sh, 0.015 * s * sh, 0.012 * s * sh, 0.004 * s * sh, 0.002 * s)));',
      '      curY = nextY - 0.010 * s * sh;',
      '    }',
      '    topY = curY - 0.042 * s;',
      '    d = min(d, sdSegment(p, vec2(cx, curY), vec2(cx, topY), 0.0014 * s));',
      '  } else if (archType == 5) {',
      '    float w = (0.38 + r1 * 0.07) * s; float ph = 0.018 * s; float hh = (0.066 + r2 * 0.016) * s;',
      '    float e1 = groundY - ph - hh; float e2 = e1 - 0.040 * s; topY = e2 - 0.036 * s;',
      '    d = min(sdBox(p, vec2(cx, groundY - ph * 0.5), vec2(w * 0.55, ph * 0.5)),',
      '        min(sdBox(p, vec2(cx, e1 + hh * 0.5), vec2(w * 0.38, hh * 0.5)),',
      '        min(sdCurvedRoof(p, cx, e1, w * 0.57, 0.034 * s, 0.022 * s, 0.008 * s, 0.003 * s),',
      '            sdCurvedRoof(p, cx, e2, w * 0.42, 0.038 * s, 0.024 * s, 0.007 * s, 0.004 * s))));',
      '  } else {',
      '    float w = (0.32 + r1 * 0.06) * s; float ph = 0.009 * s; float ch = 0.042 * s; float eaveY = groundY - ph - ch; topY = eaveY - 0.020 * s;',
      '    d = min(sdBox(p, vec2(cx, groundY - ph * 0.5), vec2(w * 0.52, ph * 0.5)),',
      '            sdCurvedRoof(p, cx, eaveY, w * 0.52, 0.018 * s, 0.011 * s, 0.004 * s, 0.002 * s));',
      '    for (int i = 0; i < 5; i++) {',
      '      float px = cx - w * 0.42 + (float(i) / 4.0) * (w * 0.84);',
      '      d = min(d, sdBox(p, vec2(px, (groundY + eaveY) * 0.5), vec2(0.0024 * s, ch * 0.5)));',
      '    }',
      '  }',
      '  return vec2(d, topY);',
      '}',
      'vec2 evalDepthLayer(vec2 uv, float depthIdx, float aspect) {',
      '  float parallax = depthIdx == 0.0 ? 0.22 : (depthIdx == 1.0 ? 0.65 : 1.18);',
      '  float scale = depthIdx == 0.0 ? 0.72 : (depthIdx == 1.0 ? 1.02 : 1.32);',
      '  float groundY = depthIdx == 0.0 ? 0.76 : (depthIdx == 1.0 ? 0.80 : 0.86);',
      '  float worldX = uv.x * aspect + uScrollX * parallax;',
      '  float cellW = 0.42 * scale;',
      '  float baseId = floor(worldX / cellW);',
      '  float bestD = 10.0; float bestTopY = groundY; float bestSeed = 0.0;',
      '  for (int k = -1; k <= 1; k++) {',
      '    float id = baseId + float(k);',
      '    float r1 = hash11(id * 17.3 + depthIdx * 11.1 + 2.1);',
      '    float r2 = hash11(id * 31.7 + depthIdx * 19.3 + 5.9);',
      '    float r3 = hash11(id * 47.1 + depthIdx * 29.7 + 9.4);',
      '    float r4 = hash11(id * 61.9 + depthIdx * 37.9 + 1.7);',
      '    int archType = int(mod(floor(abs(id) * 3.0 + floor(r1 * 8.0) + depthIdx * 2.0), 8.0));',
      '    float cx = (id + 0.5) * cellW + (r2 - 0.5) * 0.09 * scale;',
      '    vec2 res = evalArchetype(vec2(worldX, uv.y), cx, groundY, scale, archType, r1, r2, r3, r4);',
      '    if (res.x < bestD) { bestD = res.x; bestTopY = res.y; bestSeed = r3; }',
      '  }',
      '  float aaWidth = (0.0022 * scale) / mix(1.0, max(1.0, uDpr), 0.35);',
      '  float silMask = 1.0 - smoothstep(-aaWidth * 0.75, aaWidth * 1.05, bestD);',
      '  float edgeMask = 1.0 - smoothstep(0.0, aaWidth * 1.65, abs(bestD));',
      '  float topBias = smoothstep(0.04 * scale, -0.05 * scale, uv.y - bestTopY);',
      '  float rim = edgeMask * (0.44 + 0.58 * topBias) * (0.76 + 0.26 * bestSeed);',
      '  return vec2(silMask, rim);',
      '}',
      'float goldLightStream(vec2 uv, float aspect, float idx, float t, float ext) {',
      '  if (ext <= 0.00001) return 0.0;',
      '  float phase = idx * 1.35;',
      '  float baseY = idx == 0.0 ? 0.45 : (idx == 1.0 ? 0.58 : 0.72);',
      '  float amp = idx == 0.0 ? 0.036 : (idx == 1.0 ? 0.022 : 0.012);',
      '  float xCoord = uv.x * aspect + uScrollX * (0.55 + idx * 0.16);',
      '  float wave = sin(xCoord * 4.4 - t * 0.55 + phase) * amp;',
      '  float localT = max(0.0, t - idx * 0.08);',
      '  float leadX = mix(-0.08, 1.45, easeOutCubic(min(1.0, localT / 0.85))) + localT * 0.06;',
      '  float prog = fract((uv.x + uScrollX * 0.16 + idx * 0.24) / 1.75);',
      '  float env = smoothstep(1.0, 0.80, prog) * smoothstep(0.0, 0.14, prog);',
      '  float growthMask = smoothstep(leadX + 0.10, leadX - 0.10, uv.x);',
      '  float distY = abs(uv.y - (baseY + wave));',
      '  return (exp(-pow(distY / 0.00145, 2.0)) * 1.32 + exp(-pow(distY / 0.0135, 2.0)) * 0.42) * env * growthMask * easeOutCubic(min(1.0, localT / 0.28)) * ext * 1.48;',
      '}',
      'void main() {',
      '  vec2 res = max(uResolution, vec2(1.0));',
      '  float aspect = res.x / res.y;',
      '  vec2 uv = gl_FragCoord.xy / res; uv.y = 1.0 - uv.y;',
      '  float t = uTime;',
      '  float silReveal = easeInOutQuint((t - 0.35) / 2.6);',
      '  float rimReveal = easeInOutQuint((t - 0.85) / 2.8);',
      '  float waveFrontX = mix(-0.20, 1.35, easeInOutQuint((t - 0.25) / 3.2));',
      '  float spatialMask = smoothstep(waveFrontX + 0.30, waveFrontX - 0.24, uv.x);',
      '  float fadeProgress = clamp((t - 3.6) / 2.0, 0.0, 1.0);',
      '  float streamExt = t >= 3.6 ? industrialFadeOut(fadeProgress) : 1.0;',
      '  vec3 col = vec3(0.008, 0.009, 0.013);',
      '  float softCenterGlow = exp(-pow(length((uv - vec2(0.56, 0.54)) * vec2(0.95, 1.35)), 2.0) * 1.45);',
      '  float softHorizonGlow = exp(-pow((uv.y - 0.78) * 6.5, 2.0));',
      '  col += vec3(1.05, 0.56, 0.10) * (softCenterGlow * 0.12 + softHorizonGlow * 0.09) * easeOutCubic(t / 1.2) * 1.38;',
      '  vec2 farLayer = evalDepthLayer(uv, 0.0, aspect);',
      '  col = mix(col, vec3(0.04, 0.028, 0.012), farLayer.x * 0.74 * silReveal * mix(0.18, 1.0, spatialMask));',
      '  col += vec3(1.25, 0.80, 0.22) * farLayer.y * 0.45 * rimReveal * mix(0.15, 1.0, spatialMask);',
      '  vec2 midLayer = evalDepthLayer(uv, 1.0, aspect);',
      '  col = mix(col, vec3(0.011, 0.008, 0.006), midLayer.x * 0.92 * silReveal * mix(0.15, 1.0, spatialMask));',
      '  col += vec3(1.38, 0.94, 0.28) * midLayer.y * 1.36 * rimReveal * mix(0.15, 1.0, spatialMask);',
      '  float streams = goldLightStream(uv, aspect, 0.0, t, streamExt) + goldLightStream(uv, aspect, 1.0, t, streamExt) + goldLightStream(uv, aspect, 2.0, t, streamExt);',
      '  col += vec3(1.36, 0.90, 0.24) * streams * 0.92 + vec3(1.55, 1.32, 0.88) * pow(clamp(streams, 0.0, 1.6), 2.05) * 0.56 * streamExt;',
      '  vec2 nearLayer = evalDepthLayer(uv, 2.0, aspect);',
      '  col = mix(col, vec3(0.006, 0.005, 0.004), nearLayer.x * 0.36 * silReveal * mix(0.12, 1.0, spatialMask));',
      '  col += vec3(1.22, 0.78, 0.20) * nearLayer.y * 0.28 * rimReveal * mix(0.12, 1.0, spatialMask);',
      '  vec2 q = uv * 2.0 - 1.0;',
      '  col *= clamp(1.0 - dot(q * vec2(0.72, 0.88), q * vec2(0.72, 0.88)) * 0.56, 0.14, 1.0);',
      '  col *= 1.35;',
      '  col = (col * (2.51 * col + 0.03)) / (col * (2.43 * col + 0.59) + 0.14);',
      '  gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);',
      '}'
    ].join('\n');

    var archGL = safeCreateWebGL(archCanvas, baseVS, archFS);
    var loc = null;
    var dpr = 1, elapsed = 0, scrollX = 0;

    if (archGL) {
      var g = archGL.gl, p = archGL.prog;
      loc = {
        res: g.getUniformLocation(p, 'uResolution'),
        time: g.getUniformLocation(p, 'uTime'),
        scroll: g.getUniformLocation(p, 'uScrollX'),
        dpr: g.getUniformLocation(p, 'uDpr')
      };
    }

    function resize() {
      dpr = Math.min(window.devicePixelRatio || 1, 2.5);
      archCanvas.width = Math.max(1, Math.round(window.innerWidth * dpr));
      archCanvas.height = Math.max(1, Math.round(window.innerHeight * dpr));
      if (archGL) archGL.gl.viewport(0, 0, archCanvas.width, archCanvas.height);
    }

    function reset() {
      resize();
      elapsed = 0;
      scrollX = 0;
    }

    function update(dt) {
      if (!archGL) return;
      elapsed += dt;
      scrollX += (0.06 * (0.88 + 0.12 * Math.sin(elapsed * 0.7))) * dt;
      var g = archGL.gl;
      g.useProgram(archGL.prog);
      g.uniform2f(loc.res, archCanvas.width, archCanvas.height);
      g.uniform1f(loc.time, elapsed);
      g.uniform1f(loc.scroll, scrollX);
      g.uniform1f(loc.dpr, dpr);
      g.drawArrays(g.TRIANGLE_STRIP, 0, 4);
    }

    return { resize: resize, reset: reset, update: update };
  })();

  // =========================================================================
  // 场景背景切换协调器
  // =========================================================================
  function syncSceneBackground(targetIdx) {
    var isSnowSec = (targetIdx === 3); // 03 《近期有雪》
    var isDocSec = (targetIdx === 4);  // 04 纪录片《守塔人·赵玉山》
    var isGeneralOptics = (!isSnowSec && !isDocSec);

    document.body.classList.toggle('mode-snow', isSnowSec);
    opticsCanvas.classList.toggle('active', isGeneralOptics);
    snowCanvas.classList.toggle('active', isSnowSec);
    snowGrainCanvas.classList.toggle('active', isSnowSec);
    archCanvas.classList.toggle('active', isDocSec);

    if (isSnowSec) {
      SnowStage.reset();
    } else if (isDocSec) {
      ArchStage.reset();
    } else {
      pulseEnergy = 0.85;
    }
  }

  // =========================================================================
  // 导航、章节独立切换与专用转场调度
  // =========================================================================
  sections.forEach(function (sec, idx) {
    var dot = document.createElement('button');
    dot.type = 'button';
    dot.title = sec.getAttribute('data-reel') || ('Chapter ' + idx);
    if (idx === 0) dot.classList.add('on');
    dot.addEventListener('click', function () { goToSection(idx); });
    dockDots.appendChild(dot);
  });

  var sheet = document.getElementById('sheet');
  sheet.innerHTML = navBtns.map(function (b, idx) {
    return '<button type="button" data-goto="' + idx + '"><i>' + (idx < 10 ? '0' + idx : idx) + '</i>' + b.textContent + '</button>';
  }).join('');

  var menuBtn = document.getElementById('menuBtn');
  function toggleMenu(force) {
    var open = typeof force === 'boolean' ? force : !document.body.classList.contains('menu-open');
    document.body.classList.toggle('menu-open', open);
    menuBtn.setAttribute('aria-expanded', open);
    sheet.setAttribute('aria-hidden', !open);
    menuBtn.textContent = open ? '关闭目录' : '章节目录';
  }
  menuBtn.addEventListener('click', function () { toggleMenu(); });

  function applySectionSwitch(targetIdx, holdSnowReveal) {
    var nextSec = sections[targetIdx];
    var reelText = nextSec.getAttribute('data-reel') || 'OPTICAL SHUTTER';
    sections[activeIdx].classList.remove('active', 'snow-slow-reveal', 'snow-slow-reveal-go');
    nextSec.scrollTop = 0;

    if (targetIdx === 3 && holdSnowReveal) {
      nextSec.classList.add('snow-slow-reveal', 'active');
    } else {
      nextSec.classList.remove('snow-slow-reveal', 'snow-slow-reveal-go');
      nextSec.classList.add('active');
    }

    activeIdx = targetIdx;
    loadSectionMedia(nextSec);

    navBtns.forEach(function (b, i) {
      b.classList.toggle('on', i === activeIdx);
      if (i === activeIdx) b.setAttribute('aria-current', 'page');
      else b.removeAttribute('aria-current');
    });
    var dots = dockDots.querySelectorAll('button');
    for (var d = 0; d < dots.length; d++) {
      dots[d].classList.toggle('on', d === activeIdx);
    }
    if (dockReelLabel) dockReelLabel.textContent = reelText;
    if (dockStepCount) dockStepCount.textContent = (activeIdx + 1 < 10 ? '0' + (activeIdx + 1) : (activeIdx + 1)) + ' / ' + sections.length;
    if (lightMeter) lightMeter.classList.toggle('hidden', activeIdx !== 0);

    syncSceneBackground(targetIdx);
  }

  function goToSection(targetIdx) {
    targetIdx = (targetIdx + sections.length) % sections.length;
    if (targetIdx === activeIdx || isTransitioning) return;
    isTransitioning = true;
    toggleMenu(false);

    // 安全兜底定时器，防止极端环境下锁死
    var safetyTimer = setTimeout(function () {
      isTransitioning = false;
      shutterOverlay.classList.remove('closing');
      lightningOverlay.classList.remove('active', 'fading');
    }, 2600);

    // 若目标章节为 03 《近期有雪》，先播放 HDR 物理闪电劈开转场，再执行 1 秒细腻渐显
    if (targetIdx === 3) {
      var snowSec = sections[targetIdx];
      LightningPlayer.play(
        function onPeak() {
          applySectionSwitch(targetIdx, true);
        },
        function onStartReveal() {
          requestAnimationFrame(function () {
            snowSec.classList.add('snow-slow-reveal-go');
          });
        },
        function onDone() {
          clearTimeout(safetyTimer);
          snowSec.classList.remove('snow-slow-reveal', 'snow-slow-reveal-go');
          isTransitioning = false;
        }
      );
      return;
    }

    // 其余章节使用 35mm 光学快门叠化转场
    var nextSec = sections[targetIdx];
    shutterTag.textContent = nextSec.getAttribute('data-reel') || 'OPTICAL SHUTTER';
    shutterOverlay.classList.add('closing');
    pulseEnergy = 1.35;

    setTimeout(function () {
      applySectionSwitch(targetIdx, false);
      shutterOverlay.classList.remove('closing');
      setTimeout(function () {
        clearTimeout(safetyTimer);
        isTransitioning = false;
      }, 360);
    }, 340);
  }

  document.addEventListener('click', function (e) {
    var trigger = e.target.closest('[data-goto]');
    if (trigger) {
      goToSection(Number(trigger.getAttribute('data-goto')));
    }
  });

  document.getElementById('btnPrevSec').addEventListener('click', function () { goToSection(activeIdx - 1); });
  document.getElementById('btnNextSec').addEventListener('click', function () { goToSection(activeIdx + 1); });

  window.addEventListener('resize', function () {
    resizeOptics();
    if (activeIdx === 3) SnowStage.resize();
    if (activeIdx === 4) ArchStage.resize();
  });
  resizeOptics();

  // =========================================================================
  // 图片加载与等高排版引擎
  // =========================================================================
  function cands(u) {
    var m = u.match(/^(.*)\.(jpe?g|png|webp)$/i);
    if (!m) return [u];
    var o = [u];
    ['jpeg', 'png', 'webp', 'JPG'].forEach(function (e) {
      var c = m[1] + '.' + e;
      if (o.indexOf(c) < 0) o.push(c);
    });
    return o;
  }

  function norm(v) {
    if (!v) return null;
    if (typeof v === 'string') return v.trim() ? { src: v.trim() } : null;
    return v.src ? v : null;
  }

  document.querySelectorAll('[data-group]').forEach(function (g) {
    var list = CFG[g.dataset.group];
    if (!Array.isArray(list)) return;
    var chunk = +g.dataset.chunk || 0, host = g;
    var items = list.map(norm).filter(Boolean);
    items.forEach(function (it, i) {
      if (chunk && i % chunk === 0) {
        host = document.createElement('div');
        host.className = 'orow';
        g.appendChild(host);
      }
      var f = document.createElement('figure');
      f.setAttribute('data-item', '');
      var m = document.createElement('div');
      m.className = 'media';
      m.dataset.slot = g.dataset.group + '-' + (i + 1);
      m._img = it;
      f.appendChild(m);
      if (it.caption) {
        var c = document.createElement('div');
        c.className = 'cap';
        c.textContent = it.caption;
        f.appendChild(c);
      }
      host.appendChild(f);
    });
  });

  function refreshEmptyStates() {
    document.querySelectorAll('.media[data-slot]').forEach(function (m) {
      var item = m.closest('[data-item]');
      if (!item) return;
      var ok = m.classList.contains('has-src');
      if (item.hasAttribute('data-keep')) item.classList.toggle('noimg', !ok);
      else item.classList.toggle('is-empty', !ok);
    });
    document.querySelectorAll('[data-group]').forEach(function (g) {
      var e = !g.querySelector('.has-src');
      g.classList.toggle('is-empty', e);
      var p = g.previousElementSibling;
      if (p && p.classList.contains('k2')) p.classList.toggle('is-empty', e);
    });
  }

  function loadMediaImage(m) {
    if (m._mediaLoaded) return;
    var it = m._img || norm(CFG[m.dataset.slot]);
    if (!it || !it.src) return;
    m._mediaLoaded = true;
    var item = m.closest('[data-item]');
    var img = new Image();
    img.referrerPolicy = 'no-referrer';
    img.decoding = 'async';
    img.loading = 'lazy';
    var cap = item && item.querySelector('figcaption b');
    img.alt = it.caption || (cap && cap.textContent) || m.dataset.label || '';
    img.onload = function () {
      var r = (img.naturalWidth / img.naturalHeight).toFixed(4);
      m.style.setProperty('--ar', r);
      if (item) item.style.setProperty('--ar', r);
      m.classList.add('has-image');
    };
    img.onerror = function () {
      m._n = (m._n || 0) + 1;
      if (m._n < m._c.length) {
        img.src = m._c[m._n];
        return;
      }
      m.classList.remove('has-src');
      img.remove();
      refreshEmptyStates();
    };
    m.appendChild(img);
    m._c = cands(it.src);
    img.src = m._c[0];
  }

  var mediaObserver = ('IntersectionObserver' in window)
    ? new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting) return;
          mediaObserver.unobserve(entry.target);
          loadMediaImage(entry.target);
        });
      }, { root: null, rootMargin: '640px 0px', threshold: 0.01 })
    : null;

  document.querySelectorAll('.media[data-slot]').forEach(function (m) {
    var it = m._img || norm(CFG[m.dataset.slot]);
    if (!it || !it.src) return;
    m.classList.add('has-src');
    if (mediaObserver) mediaObserver.observe(m);
    else loadMediaImage(m);
  });
  function loadSectionMedia(section) {
    if (!section) return;
    section.querySelectorAll('.media[data-slot]').forEach(function (m) {
      if (mediaObserver) mediaObserver.unobserve(m);
      loadMediaImage(m);
    });
  }
  loadSectionMedia(sections[0]);
  refreshEmptyStates();

  // =========================================================================
  // WebGL 液体银盐流体置换灯箱
  // =========================================================================
  var lb = document.getElementById('lb');
  var lbCap = document.getElementById('lbCap');
  var lbN = document.querySelector('#lb .lb-n');
  var lbGlCanvas = document.getElementById('lbGlCanvas');
  var lbFallbackImg = document.getElementById('lbFallbackImg');
  var lbViewport = document.getElementById('lbViewport');

  lbGlCanvas.width = 1280;
  lbGlCanvas.height = 760;

  var liquidFS = [
    'precision mediump float;',
    'uniform sampler2D uTexFrom;',
    'uniform sampler2D uTexTo;',
    'uniform float uProg;',
    'float hash21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }',
    'float noise(vec2 p) { vec2 i = floor(p); vec2 f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f); return mix(mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x), mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x), u.y); }',
    'void main() {',
    '  vec2 uv = gl_FragCoord.xy / vec2(1280.0, 760.0);',
    '  float p = uProg; float pulse = sin(p * 3.14159265);',
    '  if (p <= 0.0001) { gl_FragColor = texture2D(uTexFrom, uv); return; }',
    '  if (p >= 0.9999) { gl_FragColor = texture2D(uTexTo, uv); return; }',
    '  float n = noise(uv * vec2(6.5, 4.0) + 1.7) * 0.65 + noise(uv * 13.0 + 3.1) * 0.35;',
    '  vec2 disp = vec2(n - 0.5, noise(uv * 5.2 + 2.3) - 0.5) * 0.24 * pulse;',
    '  vec3 cF = texture2D(uTexFrom, clamp(uv + disp * p, 0.001, 0.999)).rgb;',
    '  vec3 cT = texture2D(uTexTo, clamp(uv - disp * (1.0 - p), 0.001, 0.999)).rgb;',
    '  float front = uv.x * 0.72 + (1.0 - uv.y) * 0.28 + (n - 0.5) * 0.36;',
    '  float th = mix(-0.24, 1.24, p);',
    '  float mask = smoothstep(th - 0.065, th + 0.065, front);',
    '  float rim = exp(-pow((front - th) / 0.032, 2.0)) * pulse;',
    '  gl_FragColor = vec4(clamp(mix(cT, cF, mask) + vec3(1.50, 0.98, 0.30) * rim * 1.2, 0.0, 1.0), 1.0);',
    '}'
  ].join('\n');

  var lbWebGL = safeCreateWebGL(lbGlCanvas, baseVS, liquidFS);
  var lbLoc = null, texFrom = null, texTo = null;

  function makeBlankTex(gl) {
    var t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([4, 5, 8, 255]));
    return t;
  }

  if (lbWebGL) {
    var lg = lbWebGL.gl, lp = lbWebGL.prog;
    lg.viewport(0, 0, 1280, 760);
    lbLoc = {
      texFrom: lg.getUniformLocation(lp, 'uTexFrom'),
      texTo: lg.getUniformLocation(lp, 'uTexTo'),
      prog: lg.getUniformLocation(lp, 'uProg')
    };
    texFrom = makeBlankTex(lg);
    texTo = makeBlankTex(lg);
  } else {
    lbGlCanvas.style.display = 'none';
    lbFallbackImg.style.display = 'block';
  }

  function uploadImageToTexture(gl, tex, imgEl) {
    var off = document.createElement('canvas');
    off.width = 1280; off.height = 760;
    var ctx = off.getContext('2d');
    ctx.fillStyle = '#040508';
    ctx.fillRect(0, 0, 1280, 760);
    var iw = imgEl.naturalWidth || 1280, ih = imgEl.naturalHeight || 760;
    var scale = Math.min(1240 / iw, 720 / ih);
    var dw = iw * scale, dh = ih * scale;
    ctx.drawImage(imgEl, (1280 - dw) * 0.5, (760 - dh) * 0.5, dw, dh);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, off);
  }

  var lbSet = [], lbPos = 0, lbProg = 0, lbAnimId = 0;
  var lbSourceRatio = 1.5;

  function fitLightboxViewport() {
    if (!mobilePrismQuery.matches) {
      lbViewport.style.removeProperty('width');
      lbViewport.style.removeProperty('height');
      return;
    }
    var availableHeight = Math.max(180, window.innerHeight - 220);
    var availableWidth = Math.max(160, window.innerWidth - 24);
    var width = Math.min(availableWidth, availableHeight * lbSourceRatio);
    var height = width / lbSourceRatio;
    lbViewport.style.width = Math.round(width) + 'px';
    lbViewport.style.height = Math.round(height) + 'px';
  }

  window.addEventListener('resize', function () {
    if (lb.classList.contains('on')) fitLightboxViewport();
  });

  function capOf(img) {
    var it = img.closest('[data-item], figure');
    var c = it && (it.querySelector('figcaption b') || it.querySelector('.cap'));
    if (c) return c.textContent;
    var m = img.closest('.media');
    return (m && m.dataset.label) || img.alt || 'ARCHIVE STILL';
  }

  function showInLightbox(nextIndex, instant) {
    if (!lbSet.length) return;
    var prevIndex = lbPos;
    lbPos = (nextIndex + lbSet.length) % lbSet.length;
    var targetImg = lbSet[lbPos];

    lbN.textContent = (lbPos + 1 < 10 ? '0' + (lbPos + 1) : (lbPos + 1)) + ' / ' + (lbSet.length < 10 ? '0' + lbSet.length : lbSet.length);
    lbCap.textContent = capOf(targetImg);
    lb.classList.toggle('single', lbSet.length < 2);
    lbFallbackImg.src = targetImg.currentSrc || targetImg.src;
    var sourceRatio = targetImg.naturalWidth && targetImg.naturalHeight ? targetImg.naturalWidth / targetImg.naturalHeight : 1.5;
    lbSourceRatio = sourceRatio;
    lbViewport.style.setProperty('--lb-ar', sourceRatio.toFixed(5));
    fitLightboxViewport();

    if (!lbWebGL) {
      lbFallbackImg.src = targetImg.src;
      return;
    }

    var lg = lbWebGL.gl;
    if (instant) {
      uploadImageToTexture(lg, texFrom, targetImg);
      uploadImageToTexture(lg, texTo, targetImg);
      lbProg = 0;
      return;
    }

    uploadImageToTexture(lg, texFrom, lbSet[prevIndex]);
    uploadImageToTexture(lg, texTo, targetImg);
    lbProg = 0;
    cancelAnimationFrame(lbAnimId);

    var startT = performance.now();
    function animStep(now) {
      var raw = Math.min(1, (now - startT) / 860);
      lbProg = 1 - Math.pow(1 - raw, 3);
      if (raw < 1) {
        lbAnimId = requestAnimationFrame(animStep);
      } else {
        uploadImageToTexture(lg, texFrom, targetImg);
        lbProg = 0;
      }
    }
    lbAnimId = requestAnimationFrame(animStep);
  }

  document.addEventListener('click', function (e) {
    var img = e.target.closest && e.target.closest('.media.has-image img');
    if (!img) return;
    var sec = img.closest('.stage-sec');
    lbSet = Array.prototype.slice.call(sec.querySelectorAll('.media.has-image img'));
    var idx = Math.max(0, lbSet.indexOf(img));
    lbPos = idx;
    showInLightbox(idx, true);
    lb.classList.add('on');
  });

  function closeLightbox() { lb.classList.remove('on'); }
  document.querySelector('#lb .lb-x').addEventListener('click', closeLightbox);
  document.querySelector('#lb .lb-p').addEventListener('click', function () { showInLightbox(lbPos - 1, false); });
  document.querySelector('#lb .lb-nx').addEventListener('click', function () { showInLightbox(lbPos + 1, false); });
  lb.addEventListener('click', function (e) { if (e.target === lb) closeLightbox(); });

  var lbDragX = 0;
  lbViewport.addEventListener('pointerdown', function (e) { lbDragX = e.clientX; });
  lbViewport.addEventListener('pointerup', function (e) {
    if (lbSet.length < 2) return;
    var dx = e.clientX - lbDragX;
    if (Math.abs(dx) > 30) showInLightbox(lbPos + (dx < 0 ? 1 : -1), false);
    else showInLightbox(lbPos + 1, false);
  });

  document.addEventListener('keydown', function (e) {
    if (lb.classList.contains('on')) {
      if (e.key === 'Escape') closeLightbox();
      else if (e.key === 'ArrowLeft') showInLightbox(lbPos - 1, false);
      else if (e.key === 'ArrowRight') showInLightbox(lbPos + 1, false);
      return;
    }
    if (e.key === 'Escape' && document.body.classList.contains('menu-open')) {
      toggleMenu(false);
    } else if (e.key === 'ArrowRight') {
      goToSection(activeIdx + 1);
    } else if (e.key === 'ArrowLeft') {
      goToSection(activeIdx - 1);
    }
  });

  // =========================================================================
  // 主渲染循环（按当前章节路由至对应专属背景管线）
  // =========================================================================
  var lastTime = performance.now();
  var elapsed = 0;
  var renderRaf = 0;

  function renderLoop(now) {
    if (document.hidden) { renderRaf = 0; return; }
    renderRaf = requestAnimationFrame(renderLoop);
    var dt = Math.min((now - lastTime) / 1000, 0.05);
    lastTime = now;
    elapsed += dt;

    try {
      if (activeIdx === 3) {
        SnowStage.update(dt);
      } else if (activeIdx === 4) {
        ArchStage.update(dt);
      } else {
        var px = mouse.x, py = mouse.y;
        mouse.x += (mouse.tx - mouse.x) * Math.min(1, dt * 10.0);
        mouse.y += (mouse.ty - mouse.y) * Math.min(1, dt * 10.0);
        mouse.vx = (mouse.x - px) / Math.max(dt, 0.001) * 0.04;
        mouse.vy = (mouse.y - py) / Math.max(dt, 0.001) * 0.04;

        if (holding) pulseEnergy = Math.min(1.4, pulseEnergy + dt * 1.4);
        else pulseEnergy *= Math.pow(0.08, dt);

        var dimFactor = (activeIdx === 0 ? 1.0 : 0.36) * (mobilePrismQuery.matches ? 0.65 : 1.0);

        if (opticsWebGL) {
          var og = opticsWebGL.gl;
          og.useProgram(opticsWebGL.prog);
          og.uniform2f(oLoc.res, opticsCanvas.width, opticsCanvas.height);
          og.uniform1f(oLoc.time, elapsed);
          og.uniform2f(oLoc.mouse, mouse.x, mouse.y);
          og.uniform2f(oLoc.vel, mouse.vx, mouse.vy);
          og.uniform1f(oLoc.pulse, pulseEnergy);
          og.uniform1f(oLoc.dim, dimFactor);
          og.drawArrays(og.TRIANGLE_STRIP, 0, 4);
        } else if (optics2d) {
          var w = opticsCanvas.width, h = opticsCanvas.height;
          var cx = mouse.x * w, cy = (1.0 - mouse.y) * h;
          optics2d.fillStyle = '#030407';
          optics2d.fillRect(0, 0, w, h);
          var r = Math.min(w, h) * (0.36 + pulseEnergy * 0.16);
          var g = optics2d.createRadialGradient(cx, cy, 4, cx, cy, r);
          g.addColorStop(0, 'rgba(255, 232, 165, ' + (0.5 * dimFactor) + ')');
          g.addColorStop(0.38, 'rgba(245, 175, 52, ' + (0.2 * dimFactor) + ')');
          g.addColorStop(1, 'rgba(0, 0, 0, 0)');
          optics2d.fillStyle = g;
          optics2d.fillRect(0, 0, w, h);
        }
      }

      if (lbWebGL && lb.classList.contains('on')) {
        var lg = lbWebGL.gl;
        lg.useProgram(lbWebGL.prog);
        lg.activeTexture(lg.TEXTURE0);
        lg.bindTexture(lg.TEXTURE_2D, texFrom);
        lg.uniform1i(lbLoc.texFrom, 0);
        lg.activeTexture(lg.TEXTURE1);
        lg.bindTexture(lg.TEXTURE_2D, texTo);
        lg.uniform1i(lbLoc.texTo, 1);
        lg.uniform1f(lbLoc.prog, lbProg);
        lg.drawArrays(lg.TRIANGLE_STRIP, 0, 4);
      }
    } catch (err) {
      // 隔离单帧渲染异常，确保主线程事件循环恒定运行
    }
  }

  document.addEventListener('visibilitychange', function () {
    if (document.hidden) {
      if (renderRaf) cancelAnimationFrame(renderRaf);
      renderRaf = 0;
      return;
    }
    lastTime = performance.now();
    if (!renderRaf) renderRaf = requestAnimationFrame(renderLoop);
  });
  if (!document.hidden) renderRaf = requestAnimationFrame(renderLoop);
})();
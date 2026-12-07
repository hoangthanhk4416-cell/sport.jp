/**
 * TEAMSPIRIT-JP v3.0 â€” Natural Daytime Football & Sponsor 2K Vertical Background Engine
 * - 100% Newly Generated Daytime Match, Stadium & Sponsor Photography (1440x3778 2K Vertical)
 * - Accurate Official Jerseys (Red 'DB DERBY MADE', Green-Yellow 'TEAMSPIRIT FOOTBALL', White Away)
 * - Authentic Pitch-Side 'TEAMSPIRIT-JP' & 'TF' Sponsor Boards & Media Backdrop
 * - Built-in 42% Readability Darkening (darkenAmount: 0.42) so foreground web content stays 100% clear
 * - Responsive Mobile & Desktop Camera Framing + Subtle Natural Daylight Breeze & Sunbeams
 */
(function (global) {
  'use strict';

  const MASTER_PANORAMA_URI = '/assets/teamspirit-panorama.webp';
  const FRAME_INTERVAL = 1000 / 30;

  const VERTEX_SHADER = `
    attribute vec2 a_pos;
    varying vec2 v_uv;
    void main() {
      v_uv = a_pos * 0.5 + 0.5;
      v_uv.y = 1.0 - v_uv.y;
      gl_Position = vec4(a_pos, 0.0, 1.0);
    }
  `;

  // Panorama dimensions: 1440 x 3778 (aspect ~ 0.381)
  const FRAGMENT_SHADER = `
    precision highp float;
    varying vec2 v_uv;
    uniform sampler2D u_tex;
    uniform float u_time;
    uniform float u_scroll;
    uniform vec2 u_mouse;
    uniform vec2 u_res;
    uniform float u_darken;

    void main() {
      float aspect = u_res.x / max(1.0, u_res.y);
      float isMobile = clamp((1.05 - aspect) * 1.45, 0.0, 1.0);

      // Window height in UV space along the 5-scene vertical panorama
      float viewH = mix(0.215, 0.195, isMobile);
      float yBase = u_scroll * (1.0 - viewH);

      // Wider horizontal framing on mobile so players & team squad fit cleanly
      float xSpan = mix(0.84, 0.96, isMobile);
      float xMargin = (1.0 - xSpan) * 0.5;

      // Gentle daytime camera breathing & mouse/touch parallax
      float autoPan = sin(u_time * 0.45) * 0.012 * isMobile;
      float panX = (u_mouse.x * 0.022 + autoPan) * (1.0 - isMobile * 0.45);
      float panY = u_mouse.y * 0.008;

      vec2 uv;
      uv.x = xMargin + v_uv.x * xSpan + panX * (0.45 + 0.55 * v_uv.y);
      uv.y = yBase + v_uv.y * viewH + panY;

      // Subtle natural wind breeze on the grass pitch areas
      float grassWave = sin(uv.x * 28.0 + u_time * 2.1) * cos(uv.y * 42.0 - u_time * 1.6) * 0.00055;
      float grassMask = smoothstep(0.35, 0.85, v_uv.y);
      uv.x += grassWave * grassMask;

      uv = clamp(uv, vec2(0.002), vec2(0.998));

      vec3 col = texture2D(u_tex, uv).rgb;

      // Subtle natural sunlight warmth at the top of the viewport
      float sunRay = pow(max(0.0, 1.0 - length((v_uv - vec2(0.55, 0.08)) * vec2(1.0, 1.6))), 2.4);
      col += vec3(0.04, 0.035, 0.02) * sunRay * (1.0 - u_scroll * 0.4);

      // Gentle vignette at screen edges
      float vig = smoothstep(1.25, 0.25, length((v_uv - 0.5) * vec2(1.05, 0.95)));
      col *= (0.92 + 0.08 * vig);

      // 30% Readability Darkening (default u_darken = 0.30) to keep website content 100% legible
      float d = clamp(u_darken, 0.0, 0.75);
      col *= (1.0 - d);
      // Slight matte contrast protection so bright whites don't glare behind text
      col = mix(col, vec3(0.04, 0.06, 0.09), d * 0.18);

      gl_FragColor = vec4(col, 1.0);
    }
  `;

  class TeamSpiritBackground {
    constructor(options = {}) {
      this.options = Object.assign(
        {
          container: document.body,
          zIndex: -1,
          scrollSensitivity: 1.0,
          darkenAmount: options.darkenAmount !== undefined ? options.darkenAmount : 0.42,
          showLogo: options.showLogo !== undefined ? options.showLogo : false,
          logoText: 'TEAMSPIRIT-JP'
        },
        options
      );

      this.time = 0;
      this.targetScroll = 0;
      this.currentScroll = 0;
      this.targetMouse = { x: 0, y: 0 };
      this.currentMouse = { x: 0, y: 0 };
      this.isReady = false;
      this.rafId = null;
      this.lastFrameTime = null;

      this._initDOM();
      this._initWebGL();
      this._initDaylightMotes();
      this._bindEvents();
      this._loadPanorama();
      this._animate = this._animate.bind(this);
      this.rafId = requestAnimationFrame(this._animate);
    }

    _initDOM() {
      const existing = document.getElementById('teamspirit-bg-root');
      if (existing) existing.remove();

      if (!document.getElementById('teamspirit-bg-subpage-fix')) {
        const styleEl = document.createElement('style');
        styleEl.id = 'teamspirit-bg-subpage-fix';
        styleEl.textContent = `
          html, body {
            background: transparent !important;
            background-color: transparent !important;
          }
          #teamspirit-bg-root {
            position: fixed !important;
            top: 0 !important;
            left: 0 !important;
            width: 100vw !important;
            height: 100vh !important;
            z-index: -1 !important;
            pointer-events: none !important;
          }
          #app, main, header:not(.full-head):not(.head), footer, .notice, .page-head,
          .article-page, .guide-page, .order-guide, .faq-page, .tracking-main, .login-page, .placeholder, .full-footer {
            position: relative;
            z-index: 2;
          }
          .full-head, .head {
            position: sticky !important;
            top: 0 !important;
            z-index: 30 !important;
          }
          .article-page, .login-page, .placeholder, .tracking-main {
            background: transparent !important;
          }
          .article-page > .article,
          main.guide-page,
          main.order-guide,
          main.faq-page,
          .login-page > .login-panel,
          .placeholder > .card {
            position: relative;
            z-index: 2;
            background: rgba(255, 255, 255, 0.96) !important;
            color: #111111 !important;
            border-radius: 18px !important;
            padding: 36px 28px !important;
            box-shadow: 0 20px 55px rgba(0, 0, 0, 0.45) !important;
            border: 1px solid rgba(255, 255, 255, 0.4) !important;
          }
          main.guide-page,
          main.order-guide,
          main.faq-page {
            margin: 36px auto 72px !important;
            width: min(1120px, calc(100% - 32px)) !important;
          }
          .article-page > .article h1, .article-page > .article h2, .article-page > .article p, .article-page > .article strong,
          main.guide-page h1, main.guide-page h2, main.guide-page p, main.guide-page strong, main.guide-page span,
          main.order-guide h1, main.order-guide h2, main.order-guide p, main.order-guide strong, main.order-guide figcaption,
          main.faq-page h1, main.faq-page h2, main.faq-page summary, main.faq-page .guide-links a, main.faq-page .quick-guide a, main.faq-page .quick-guide span {
            color: #111111 !important;
            text-shadow: none !important;
          }
          main.faq-page .faq-answer, main.faq-page .notice, main.guide-page .guide-meta, main.guide-page .guide-head p,
          main.order-guide .order-title p, main.order-guide .order-meta small, .article-page > .article .article-lead {
            color: #334155 !important;
            text-shadow: none !important;
          }
          main.faq-page .faq-contact, main.faq-page .faq-contact strong, main.faq-page .faq-contact span {
            color: #ffffff !important;
          }
          .tracking-intro h1, .tracking-intro p, .privacy-note {
            color: #ffffff !important;
            text-shadow: 0 2px 10px rgba(0, 0, 0, 0.85) !important;
          }
        `;
        document.head.appendChild(styleEl);
      }

      this.root = document.createElement('div');
      this.root.id = 'teamspirit-bg-root';
      Object.assign(this.root.style, {
        position: 'fixed',
        top: '0',
        left: '0',
        width: '100vw',
        height: '100vh',
        zIndex: '-1',
        pointerEvents: 'none',
        overflow: 'hidden',
        background: '#080d14'
      });

      this.glCanvas = document.createElement('canvas');
      this.fxCanvas = document.createElement('canvas');
      [this.glCanvas, this.fxCanvas].forEach((c) => {
        Object.assign(c.style, {
          position: 'absolute',
          top: '0',
          left: '0',
          width: '100%',
          height: '100%',
          display: 'block'
        });
        this.root.appendChild(c);
      });

      this.ctx = this.fxCanvas.getContext('2d');
      if (this.options.container === document.body) {
        document.body.prepend(this.root);
      } else {
        this.options.container.appendChild(this.root);
      }
      this._resize();
    }

    _initWebGL() {
      const gl =
        this.glCanvas.getContext('webgl', { alpha: false, antialias: true }) ||
        this.glCanvas.getContext('experimental-webgl');
      this.gl = gl;
      if (!gl) {
        this.root.classList.add('teamspirit-static-background');
        return;
      }

      const compile = (type, src) => {
        const s = gl.createShader(type);
        gl.shaderSource(s, src);
        gl.compileShader(s);
        return s;
      };

      const prog = gl.createProgram();
      gl.attachShader(prog, compile(gl.VERTEX_SHADER, VERTEX_SHADER));
      gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FRAGMENT_SHADER));
      gl.linkProgram(prog);
      gl.useProgram(prog);
      this.prog = prog;

      const buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(
        gl.ARRAY_BUFFER,
        new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
        gl.STATIC_DRAW
      );

      const aPos = gl.getAttribLocation(prog, 'a_pos');
      gl.enableVertexAttribArray(aPos);
      gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

      this.uTime = gl.getUniformLocation(prog, 'u_time');
      this.uScroll = gl.getUniformLocation(prog, 'u_scroll');
      this.uMouse = gl.getUniformLocation(prog, 'u_mouse');
      this.uRes = gl.getUniformLocation(prog, 'u_res');
      this.uDarken = gl.getUniformLocation(prog, 'u_darken');
    }

    _loadPanorama() {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        this.masterImg = img;
        const gl = this.gl;
        if (gl) {
          const tex = gl.createTexture();
          gl.bindTexture(gl.TEXTURE_2D, tex);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
          this.tex = tex;
        }
        this.isReady = true;
      };
      img.src = MASTER_PANORAMA_URI;
    }

    _initDaylightMotes() {
      // Very subtle, clean natural daylight dust motes (no distracting clutter)
      this.motes = [];
      for (let i = 0; i < 24; i++) {
        this.motes.push({
          x: Math.random(),
          y: Math.random(),
          r: 1.0 + Math.random() * 1.8,
          vx: (Math.random() - 0.5) * 0.00018,
          vy: -0.00015 - Math.random() * 0.00025,
          alpha: 0.12 + Math.random() * 0.22,
          phase: Math.random() * Math.PI * 2
        });
      }
    }

    _bindEvents() {
      this._onResize = () => this._resize();
      this._onScroll = () => {
        const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
        this.targetScroll = Math.min(1, Math.max(0, (window.scrollY / maxScroll) * this.options.scrollSensitivity));
      };
      this._onMouseMove = (e) => {
        this.targetMouse.x = (e.clientX / Math.max(1, window.innerWidth) - 0.5) * 2;
        this.targetMouse.y = (e.clientY / Math.max(1, window.innerHeight) - 0.5) * 2;
      };
      this._onTouchMove = (e) => {
        if (e.touches && e.touches.length > 0) {
          const t = e.touches[0];
          this.targetMouse.x = (t.clientX / Math.max(1, window.innerWidth) - 0.5) * 1.2;
          this.targetMouse.y = (t.clientY / Math.max(1, window.innerHeight) - 0.5) * 1.2;
        }
      };

      window.addEventListener('resize', this._onResize, { passive: true });
      window.addEventListener('scroll', this._onScroll, { passive: true });
      window.addEventListener('mousemove', this._onMouseMove, { passive: true });
      window.addEventListener('touchmove', this._onTouchMove, { passive: true });
      this._onScroll();
    }

    _resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      const w = Math.floor(window.innerWidth * dpr);
      const h = Math.floor(window.innerHeight * dpr);
      this.glCanvas.width = w;
      this.glCanvas.height = h;
      this.fxCanvas.width = w;
      this.fxCanvas.height = h;
      if (this.gl) {
        this.gl.viewport(0, 0, w, h);
      }
    }

    _drawSubtleDaylightOverlay(ctx, w, h, frameSteps) {
      ctx.clearRect(0, 0, w, h);

      const brightnessScale = Math.max(0.25, 1.0 - this.options.darkenAmount);

      // Subtle natural sunlight motes drifting in the air
      for (let i = 0; i < this.motes.length; i++) {
        const m = this.motes[i];
        m.x += (m.vx + Math.sin(this.time * 0.8 + m.phase) * 0.0001) * frameSteps;
        m.y += m.vy * frameSteps;
        if (m.y < -0.05) m.y = 1.05;
        if (m.x < -0.05) m.x = 1.05;
        if (m.x > 1.05) m.x = -0.05;

        const sx = m.x * w;
        const sy = m.y * h;
        const a = m.alpha * brightnessScale * (0.65 + 0.35 * Math.sin(this.time * 1.8 + m.phase));

        ctx.beginPath();
        ctx.fillStyle = `rgba(255, 250, 230, ${a.toFixed(3)})`;
        ctx.arc(sx, sy, m.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    _animate(now) {
      this.rafId = requestAnimationFrame(this._animate);
      if (!this.isReady || document.hidden) {
        this.lastFrameTime = null;
        return;
      }

      const elapsed = this.lastFrameTime === null ? FRAME_INTERVAL : now - this.lastFrameTime;
      if (elapsed < FRAME_INTERVAL - 1) return;
      this.lastFrameTime = now - (elapsed % FRAME_INTERVAL);

      const frameSteps = Math.min(elapsed, 50) / (1000 / 60);
      const scrollEase = 1 - Math.pow(1 - 0.075, frameSteps);
      const pointerEase = 1 - Math.pow(1 - 0.06, frameSteps);
      this.time += frameSteps * 0.016;
      this.currentScroll += (this.targetScroll - this.currentScroll) * scrollEase;
      this.currentMouse.x += (this.targetMouse.x - this.currentMouse.x) * pointerEase;
      this.currentMouse.y += (this.targetMouse.y - this.currentMouse.y) * pointerEase;

      if (this.isReady && this.gl) {
        const gl = this.gl;
        gl.useProgram(this.prog);
        gl.uniform1f(this.uTime, this.time);
        gl.uniform1f(this.uScroll, this.currentScroll);
        gl.uniform2f(this.uMouse, this.currentMouse.x, this.currentMouse.y);
        gl.uniform2f(this.uRes, this.glCanvas.width, this.glCanvas.height);
        gl.uniform1f(this.uDarken, this.options.darkenAmount);
        gl.drawArrays(gl.TRIANGLES, 0, 6);
      }

      if (this.ctx) {
        this._drawSubtleDaylightOverlay(this.ctx, this.fxCanvas.width, this.fxCanvas.height, frameSteps);
      }

    }

    setDarkenAmount(val) {
      this.options.darkenAmount = Math.max(0, Math.min(0.75, Number(val) || 0));
    }

    setVeilOpacity(val) {
      this.setDarkenAmount(val);
    }

    destroy() {
      if (this.rafId) cancelAnimationFrame(this.rafId);
      window.removeEventListener('resize', this._onResize);
      window.removeEventListener('scroll', this._onScroll);
      window.removeEventListener('mousemove', this._onMouseMove);
      window.removeEventListener('touchmove', this._onTouchMove);
      if (this.root) this.root.remove();
    }
  }

  global.TeamSpiritBackground = TeamSpiritBackground;
})(typeof window !== 'undefined' ? window : this);

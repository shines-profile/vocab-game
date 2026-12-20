/* ============================================================
 * SpaceToeic.Particles — Canvas energy bursts & starfield FX
 * ============================================================ */
(function (global) {
  'use strict';

  function ParticleEngine(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.particles = [];
    this.stars = [];
    this.raf = null;
    this.lastTime = 0;
    this.width = 430;
    this.height = 840;
    this.resize();
    this.seedStars();
  }

  ParticleEngine.prototype.resize = function () {
    var rect = this.canvas.parentElement
      ? this.canvas.parentElement.getBoundingClientRect()
      : { width: 430, height: 840 };
    var dpr = Math.min(global.devicePixelRatio || 1, 2);
    this.width = Math.max(100, rect.width);
    this.height = Math.max(100, rect.height);
    this.canvas.width = Math.floor(this.width * dpr);
    this.canvas.height = Math.floor(this.height * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };

  ParticleEngine.prototype.seedStars = function () {
    this.stars = [];
    for (var i = 0; i < 48; i++) {
      this.stars.push({
        x: Math.random() * this.width,
        y: Math.random() * (this.height * 0.78),
        r: Math.random() * 1.8 + 0.5,
        phase: Math.random() * Math.PI * 2,
        speed: Math.random() * 1.6 + 0.6,
        color: i % 5 === 0 ? '#67f3ff' : (i % 7 === 0 ? '#facc15' : '#ffffff')
      });
    }
  };

  ParticleEngine.prototype.start = function () {
    if (this.raf) return;
    var self = this;
    this.lastTime = performance.now();
    function loop(now) {
      var dt = Math.min(0.05, (now - self.lastTime) / 1000);
      self.lastTime = now;
      self.updateAndDraw(now / 1000, dt);
      self.raf = global.requestAnimationFrame(loop);
    }
    this.raf = global.requestAnimationFrame(loop);
  };

  ParticleEngine.prototype.stop = function () {
    if (this.raf) {
      global.cancelAnimationFrame(this.raf);
      this.raf = null;
    }
  };

  ParticleEngine.prototype.burstAtElement = function (el, options) {
    if (!el || !this.canvas.parentElement) return;
    var parentRect = this.canvas.parentElement.getBoundingClientRect();
    var rect = el.getBoundingClientRect();
    var x = rect.left - parentRect.left + rect.width / 2;
    var y = rect.top - parentRect.top + rect.height / 2;
    this.burst(x, y, options);
  };

  ParticleEngine.prototype.burst = function (x, y, options) {
    var opts = options || {};
    var count = opts.count || 26;
    var colors = opts.colors || ['#67f3ff', '#22d3ee', '#facc15', '#34d399', '#ffffff'];
    var speed = opts.speed || 220;
    var gravity = opts.gravity != null ? opts.gravity : 240;

    for (var i = 0; i < count; i++) {
      var angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.45;
      var mag = speed * (0.4 + Math.random() * 0.8);
      this.particles.push({
        x: x,
        y: y,
        vx: Math.cos(angle) * mag,
        vy: Math.sin(angle) * mag - (opts.lift || 40),
        size: Math.random() * 5 + 2.5,
        life: 0,
        maxLife: 0.45 + Math.random() * 0.45,
        color: colors[i % colors.length],
        gravity: gravity,
        shape: opts.shape || (i % 3 === 0 ? 'star' : 'circle'),
        rotation: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 10
      });
    }
  };

  ParticleEngine.prototype.celebrate = function () {
    var self = this;
    var colors = ['#facc15', '#67f3ff', '#34d399', '#c084fc', '#fb7185', '#ffffff'];
    [0.25, 0.5, 0.75].forEach(function (rx, idx) {
      global.setTimeout(function () {
        self.burst(self.width * rx, self.height * (0.28 + idx * 0.08), {
          count: 30,
          colors: colors,
          speed: 250,
          gravity: 210,
          lift: 95,
          shape: 'star'
        });
      }, idx * 170);
    });
  };

  function drawStar(ctx, x, y, r, rot) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.beginPath();
    for (var i = 0; i < 5; i++) {
      var a = (i * Math.PI * 2) / 5 - Math.PI / 2;
      var b = a + Math.PI / 5;
      if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      ctx.lineTo(Math.cos(b) * (r * 0.45), Math.sin(b) * (r * 0.45));
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  ParticleEngine.prototype.updateAndDraw = function (t, dt) {
    var ctx = this.ctx;
    ctx.clearRect(0, 0, this.width, this.height);

    // Subtle twinkling stars
    for (var s = 0; s < this.stars.length; s++) {
      var st = this.stars[s];
      var alpha = 0.25 + 0.65 * (0.5 + 0.5 * Math.sin(t * st.speed + st.phase));
      ctx.globalAlpha = alpha;
      ctx.fillStyle = st.color;
      ctx.beginPath();
      ctx.arc(st.x, st.y, st.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Active energy particles
    for (var i = this.particles.length - 1; i >= 0; i--) {
      var p = this.particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        this.particles.splice(i, 1);
        continue;
      }
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rotation += p.vRot * dt;

      var ratio = 1 - p.life / p.maxLife;
      ctx.globalAlpha = Math.max(0, ratio);
      ctx.fillStyle = p.color;
      ctx.shadowColor = p.color;
      ctx.shadowBlur = 10;

      if (p.shape === 'star') {
        drawStar(ctx, p.x, p.y, p.size * (0.6 + 0.5 * ratio), p.rotation);
      } else {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * ratio, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.shadowBlur = 0;
    ctx.globalAlpha = 1;
  };

  global.SpaceToeic = global.SpaceToeic || {};
  global.SpaceToeic.Particles = ParticleEngine;
})(window);

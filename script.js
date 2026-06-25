// ============================================================
//  霓虹弹力球实验室 - script.js
// ============================================================

(function() {
  // ---------- Canvas 初始化 ----------
  var canvas = document.getElementById('canvas');
  var ctx = canvas.getContext('2d');

  function resize() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
  }
  window.addEventListener('resize', resize);
  resize();

  // ---------- DOM 引用 ----------
  var ballCountEl   = document.getElementById('ball-count');
  var fpsEl         = document.getElementById('fps-counter');
  var collisionEl   = document.getElementById('collision-count');
  var mouseEl       = document.getElementById('mouse-coords');
  var btnPause      = document.getElementById('btn-pause');
  var btnReset      = document.getElementById('btn-reset');
  var btnExplode    = document.getElementById('btn-explode');

  // ---------- 霓虹配色方案 ----------
  var NEON_COLORS = [
    '#00ffff', '#ff00ff', '#00ff88', '#ff3366',
    '#ffff00', '#33ccff', '#ff6600', '#cc00ff',
    '#00ffcc', '#ff0099', '#66ff00', '#ff4488',
  ];

  // ---------- 工具函数 ----------
  function rand(min, max) { return Math.random() * (max - min) + min; }
  function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }

  // ---------- 颜色转 RGBA (不用模板字符串) ----------
  function hexToRGBA(hex, alpha) {
    var r = parseInt(hex.slice(1, 3), 16);
    var g = parseInt(hex.slice(3, 5), 16);
    var b = parseInt(hex.slice(5, 7), 16);
    return 'rgba(' + r + ', ' + g + ', ' + b + ', ' + alpha + ')';
  }

  // ---------- 小球类 ----------
  function Ball(x, y, vx, vy, radius) {
    this.x = x;
    this.y = y;
    this.vx = vx;
    this.vy = vy;
    this.radius = radius || rand(6, 14);
    this.mass = this.radius;
    this.color = pick(NEON_COLORS);
    this.trail = [];
    this.maxTrail = 12;
    this.pulsePhase = rand(0, Math.PI * 2);
  }

  Ball.prototype.update = function(dt) {
    // 记录拖尾
    this.trail.push({ x: this.x, y: this.y });
    if (this.trail.length > this.maxTrail) {
      this.trail.shift();
    }

    // 鼠标吸引力
    var dx = mouseX - this.x;
    var dy = mouseY - this.y;
    var dist = Math.sqrt(dx * dx + dy * dy) || 1;
    var force = MOUSE_ATTRACT_STRENGTH / (dist * 0.5);
    this.vx += (dx / dist) * force * dt;
    this.vy += (dy / dist) * force * dt;

    // 速度衰减
    this.vx *= 0.999;
    this.vy *= 0.999;

    // 更新位置
    this.x += this.vx * dt;
    this.y += this.vy * dt;

    // 边界反弹
    if (this.x - this.radius < 0) {
      this.x = this.radius;
      this.vx = Math.abs(this.vx);
      collisions++;
    }
    if (this.x + this.radius > canvas.width) {
      this.x = canvas.width - this.radius;
      this.vx = -Math.abs(this.vx);
      collisions++;
    }
    if (this.y - this.radius < 0) {
      this.y = this.radius;
      this.vy = Math.abs(this.vy);
      collisions++;
    }
    if (this.y + this.radius > canvas.height) {
      this.y = canvas.height - this.radius;
      this.vy = -Math.abs(this.vy);
      collisions++;
    }

    // 脉冲相位
    this.pulsePhase += dt * 0.05;
  };

  Ball.prototype.draw = function(ctx) {
    var pulse = 1 + 0.15 * Math.sin(this.pulsePhase);
    var r = this.radius * pulse;

    // 绘制拖尾
    if (this.trail.length > 1) {
      for (var i = 0; i < this.trail.length - 1; i++) {
        var alpha = (i / this.trail.length) * 0.5;
        var trailRadius = r * (i / this.trail.length) * 0.6;
        ctx.beginPath();
        ctx.arc(this.trail[i].x, this.trail[i].y, trailRadius, 0, Math.PI * 2);
        ctx.fillStyle = hexToRGBA(this.color, alpha);
        ctx.fill();
      }
    }

    // 外发光
    ctx.save();
    ctx.shadowColor = this.color;
    ctx.shadowBlur = 25 * pulse;

    // 球体渐变
    var grad = ctx.createRadialGradient(
      this.x - r * 0.3, this.y - r * 0.3, r * 0.1,
      this.x, this.y, r
    );
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.3, this.color);
    grad.addColorStop(1, hexToRGBA(this.color, 0.2));

    ctx.beginPath();
    ctx.arc(this.x, this.y, r, 0, Math.PI * 2);
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.restore();
  };

  // ---------- 小球间碰撞检测 ----------
  function resolveCollisions() {
    for (var i = 0; i < balls.length; i++) {
      for (var j = i + 1; j < balls.length; j++) {
        var a = balls[i];
        var b = balls[j];
        var dx = b.x - a.x;
        var dy = b.y - a.y;
        var distSq = dx * dx + dy * dy;
        var minDist = a.radius + b.radius;

        if (distSq < minDist * minDist && distSq > 0.001) {
          var dist = Math.sqrt(distSq);
          var nx = dx / dist;
          var ny = dy / dist;

          var dvx = a.vx - b.vx;
          var dvy = a.vy - b.vy;
          var dvDotN = dvx * nx + dvy * ny;

          if (dvDotN > 0) {
            var massSum = a.mass + b.mass;
            var impulse = (2 * dvDotN) / massSum;

            a.vx -= impulse * b.mass * nx;
            a.vy -= impulse * b.mass * ny;
            b.vx += impulse * a.mass * nx;
            b.vy += impulse * a.mass * ny;

            var overlap = minDist - dist;
            var sep = overlap / 2 + 0.5;
            a.x -= nx * sep;
            a.y -= ny * sep;
            b.x += nx * sep;
            b.y += ny * sep;

            collisions++;
          }
        }
      }
    }
  }

  // ---------- 连线绘制 ----------
  function drawConnections() {
    var CONNECT_DIST = 150;
    var connectDistSq = CONNECT_DIST * CONNECT_DIST;

    for (var i = 0; i < balls.length; i++) {
      for (var j = i + 1; j < balls.length; j++) {
        var a = balls[i];
        var b = balls[j];
        var dx = b.x - a.x;
        var dy = b.y - a.y;
        var distSq = dx * dx + dy * dy;

        if (distSq < connectDistSq) {
          var dist = Math.sqrt(distSq);
          var alpha = (1 - dist / CONNECT_DIST) * 0.6;

          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);

          var grad = ctx.createLinearGradient(a.x, a.y, b.x, b.y);
          grad.addColorStop(0, hexToRGBA(a.color, alpha));
          grad.addColorStop(1, hexToRGBA(b.color, alpha));

          ctx.strokeStyle = grad;
          ctx.lineWidth = 1.5;
          ctx.stroke();

          ctx.save();
          ctx.shadowColor = a.color;
          ctx.shadowBlur = 8;
          ctx.strokeStyle = hexToRGBA('#ffffff', alpha * 0.3);
          ctx.lineWidth = 0.5;
          ctx.stroke();
          ctx.restore();
        }
      }
    }
  }

  // ---------- 状态变量 ----------
  var balls = [];
  var collisions = 0;
  var paused = false;
  var mouseX = -9999;
  var mouseY = -9999;
  var explosionActive = false;
  var MOUSE_ATTRACT_STRENGTH = 800;

  // ---------- 生成小球 ----------
  function createBalls(count, cx, cy) {
    for (var i = 0; i < count; i++) {
      var bx = cx || rand(50, canvas.width - 50);
      var by = cy || rand(50, canvas.height - 50);
      var speed = rand(1.5, 5);
      var angle = rand(0, Math.PI * 2);
      var vx = Math.cos(angle) * speed;
      var vy = Math.sin(angle) * speed;
      balls.push(new Ball(bx, by, vx, vy));
    }
  }

  // ---------- 爆炸效果 ----------
  function triggerExplosion() {
    explosionActive = true;
    var cx = canvas.width / 2;
    var cy = canvas.height / 2;

    for (var k = 0; k < balls.length; k++) {
      var ball = balls[k];
      var edx = ball.x - cx;
      var edy = ball.y - cy;
      var edist = Math.sqrt(edx * edx + edy * edy) || 1;
      var eforce = rand(15, 35);
      ball.vx += (edx / edist) * eforce;
      ball.vy += (edy / edist) * eforce;
      ball.color = '#ffffff';
    }

    setTimeout(function() {
      for (var m = 0; m < balls.length; m++) {
        balls[m].color = pick(NEON_COLORS);
      }
      explosionActive = false;
    }, 2000);
  }

  // ---------- 初始化 ----------
  createBalls(50);

  // ---------- FPS 计算 ----------
  var lastTime = performance.now();
  var frameCount = 0;
  var fps = 60;
  var fpsUpdateTime = 0;

  // ---------- 主循环 ----------
  function animate(now) {
    requestAnimationFrame(animate);

    var rawDt = now - lastTime;
    lastTime = now;
    var dt = Math.min(rawDt / 16.667, 3);

    frameCount++;
    fpsUpdateTime += rawDt;
    if (fpsUpdateTime >= 500) {
      fps = Math.round(frameCount / (fpsUpdateTime / 1000));
      frameCount = 0;
      fpsUpdateTime = 0;
    }

    if (paused) return;

    // 清屏（带淡出拖尾效果）
    ctx.fillStyle = 'rgba(10, 10, 18, 0.25)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // 更新小球
    for (var i = 0; i < balls.length; i++) {
      balls[i].update(dt);
    }

    // 碰撞检测
    resolveCollisions();

    // 绘制连线
    drawConnections();

    // 绘制小球
    for (var j = 0; j < balls.length; j++) {
      balls[j].draw(ctx);
    }

    // 更新 UI
    ballCountEl.textContent = balls.length;
    fpsEl.textContent = fps;
    collisionEl.textContent = collisions.toLocaleString();
    mouseEl.textContent = mouseX + ', ' + mouseY;
  }

  // ---------- 事件监听 ----------
  canvas.addEventListener('mousemove', function(e) {
    mouseX = e.clientX;
    mouseY = e.clientY;
  });

  canvas.addEventListener('mouseleave', function() {
    mouseX = -9999;
    mouseY = -9999;
  });

  canvas.addEventListener('click', function(e) {
    var cx = e.clientX;
    var cy = e.clientY;
    createBalls(10, cx, cy);
  });

  btnPause.addEventListener('click', function() {
    paused = !paused;
    btnPause.textContent = paused ? '\u25B6 \u7EED\u7EE7' : '\u23F8 \u6682\u505C';
    btnPause.classList.toggle('neon-red', paused);
  });

  btnReset.addEventListener('click', function() {
    balls = [];
    collisions = 0;
    createBalls(50);
  });

  btnExplode.addEventListener('click', function() {
    triggerExplosion();
  });

  // ---------- 启动 ----------
  requestAnimationFrame(animate);
})();

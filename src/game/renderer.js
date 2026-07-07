export class Renderer {
  constructor(canvas, game) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.game = game;
    this.scale = 1;
    this.offsetX = 0;
    this.offsetY = 0;
    this.resize();
    window.addEventListener("resize", () => this.resize());
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.round(rect.width * dpr);
    this.canvas.height = Math.round(rect.height * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const world = this.game.level.bounds;
    this.scale = Math.min(rect.width / world.w, rect.height / world.h);
    this.offsetX = (rect.width - world.w * this.scale) / 2;
    this.offsetY = (rect.height - world.h * this.scale) / 2;
  }

  toWorld(event) {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left - this.offsetX) / this.scale,
      y: (event.clientY - rect.top - this.offsetY) / this.scale
    };
  }

  draw(snapshot) {
    const ctx = this.ctx;
    const rect = this.canvas.getBoundingClientRect();
    ctx.clearRect(0, 0, rect.width, rect.height);
    ctx.save();
    ctx.translate(this.offsetX, this.offsetY);
    ctx.scale(this.scale, this.scale);
    this.drawPaper(ctx);
    this.drawTerrain(ctx, snapshot.level.terrain);
    if (snapshot.showHint) this.drawHint(ctx, snapshot.level.hint);
    this.drawPath(ctx, snapshot.inkSegments, snapshot.drawPoints, snapshot.status);
    this.drawBalls(ctx, snapshot.balls, snapshot.status);
    if (snapshot.status === "success") this.drawHearts(ctx, snapshot.balls);
    ctx.restore();
  }

  drawPaper(ctx) {
    ctx.fillStyle = "#fffcf4";
    ctx.fillRect(0, 0, 960, 640);
    ctx.strokeStyle = "rgba(93, 143, 201, 0.13)";
    ctx.lineWidth = 1;
    for (let x = 40; x < 960; x += 40) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, 640);
      ctx.stroke();
    }
    for (let y = 40; y < 640; y += 40) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(960, y);
      ctx.stroke();
    }
  }

  drawTerrain(ctx, segments) {
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    for (const segment of segments) {
      ctx.strokeStyle = segment.kind === "ground" ? "#5e6f58" : "#6d6b61";
      ctx.lineWidth = segment.kind === "wall" ? 15 : 18;
      ctx.beginPath();
      ctx.moveTo(segment.x1, segment.y1);
      ctx.lineTo(segment.x2, segment.y2);
      ctx.stroke();
      ctx.strokeStyle = "rgba(255,255,255,0.28)";
      ctx.lineWidth = 3;
      ctx.stroke();
    }
  }

  drawHint(ctx, points) {
    ctx.save();
    ctx.setLineDash([12, 14]);
    ctx.strokeStyle = "rgba(93, 143, 201, 0.58)";
    ctx.lineWidth = 9;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    points.forEach((point, index) => {
      if (index === 0) ctx.moveTo(point.x, point.y);
      else ctx.lineTo(point.x, point.y);
    });
    ctx.stroke();
    ctx.restore();
  }

  drawPath(ctx, segments, points, status) {
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    if (segments.length) {
      ctx.strokeStyle = "#292a2e";
      ctx.lineWidth = 14;
      for (const segment of segments) {
        ctx.beginPath();
        ctx.moveTo(segment.x1, segment.y1);
        ctx.lineTo(segment.x2, segment.y2);
        ctx.stroke();
      }
    }

    if (points.length && status === "drawing") {
      ctx.strokeStyle = "#292a2e";
      ctx.lineWidth = 11;
      ctx.beginPath();
      points.forEach((point, index) => {
        if (index === 0) ctx.moveTo(point.x, point.y);
        else ctx.lineTo(point.x, point.y);
      });
      ctx.stroke();
    }
  }

  drawBalls(ctx, balls, status) {
    balls.forEach((ball, index) => {
      ctx.save();
      ctx.translate(ball.x, ball.y);
      ctx.shadowColor = "rgba(44,39,28,0.18)";
      ctx.shadowBlur = 10;
      ctx.shadowOffsetY = 5;
      ctx.fillStyle = ball.color;
      ctx.beginPath();
      ctx.arc(0, 0, ball.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowColor = "transparent";
      ctx.strokeStyle = "rgba(36,35,35,0.28)";
      ctx.lineWidth = 3;
      ctx.stroke();

      ctx.fillStyle = "#262323";
      const eyeY = -5;
      ctx.beginPath();
      ctx.arc(-8, eyeY, 3, 0, Math.PI * 2);
      ctx.arc(8, eyeY, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.lineCap = "round";
      ctx.beginPath();
      if (ball.happy || status === "success") ctx.arc(0, 4, 10, 0.12 * Math.PI, 0.88 * Math.PI);
      else ctx.moveTo(-8, 10), ctx.quadraticCurveTo(0, 6 + index * 2, 8, 10);
      ctx.strokeStyle = "#262323";
      ctx.stroke();
      ctx.restore();
    });
  }

  drawHearts(ctx, balls) {
    const x = (balls[0].x + balls[1].x) / 2;
    const y = Math.min(balls[0].y, balls[1].y) - 58;
    ctx.save();
    ctx.fillStyle = "#ee6f83";
    ctx.font = "34px serif";
    ctx.textAlign = "center";
    ctx.fillText("♥", x, y);
    ctx.restore();
  }
}

import { levels } from "./levels.js";
import { applyStrokeImpulse, makeBall, pathLength, pathToSegments, simplifyPath, stepWorld, distance } from "./physics.js";

export class OneLineGame {
  constructor() {
    this.levelIndex = 0;
    this.bestStars = new Array(levels.length).fill(0);
    this.listeners = new Set();
    this.loadLevel(0);
  }

  onChange(listener) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  emit() {
    for (const listener of this.listeners) listener(this.snapshot());
  }

  snapshot() {
    return {
      level: this.level,
      levelIndex: this.levelIndex,
      status: this.status,
      balls: this.balls,
      drawPoints: this.drawPoints,
      inkSegments: this.inkSegments,
      inkLeft: this.inkLeft,
      stars: this.stars,
      showHint: this.showHint,
      bestStars: this.bestStars,
      message: this.message
    };
  }

  loadLevel(index) {
    this.levelIndex = (index + levels.length) % levels.length;
    this.level = levels[this.levelIndex];
    this.balls = [makeBall(this.level.a, "#ee6f83"), makeBall(this.level.b, "#66c6a2")];
    this.status = "ready";
    this.previousStatus = "ready";
    this.drawPoints = [];
    this.inkSegments = [];
    this.inkUsed = 0;
    this.inkLeft = 100;
    this.stars = 0;
    this.showHint = false;
    this.stillTime = 0;
    this.simTime = 0;
    this.message = "按住拖动，画线；墨水只看总长度";
    this.emit();
  }

  restart() {
    this.loadLevel(this.levelIndex);
  }

  next() {
    this.loadLevel(this.levelIndex + 1);
  }

  toggleHint() {
    this.showHint = !this.showHint;
    this.message = this.showHint ? "虚线是一种可行解，不一定是最短解" : "按住拖动，画线；可分多次补线";
    this.emit();
  }

  canDraw() {
    return (this.status === "ready" || this.status === "simulating") && this.inkLeft > 0;
  }

  startDraw(point) {
    if (!this.canDraw()) {
      if (this.inkLeft <= 0 && this.status !== "success") this.message = "墨水用完了，只能重试";
      this.emit();
      return false;
    }
    this.previousStatus = this.status;
    this.status = "drawing";
    this.drawPoints = [point];
    this.message = "松手后这笔会加入场景";
    this.emit();
    return true;
  }

  addDrawPoint(point) {
    if (this.status !== "drawing") return;
    const last = this.drawPoints[this.drawPoints.length - 1];
    const currentLength = pathLength(this.drawPoints);
    const remaining = Math.max(0, this.level.budget - this.inkUsed - currentLength);
    const minPointGap = Math.min(6, Math.max(0.5, remaining));
    if (last && distance(last, point) < minPointGap) return;

    if (remaining <= 0) {
      this.updateInkPreview();
      this.message = "墨水用完了，松手看结果";
      this.emit();
      return;
    }

    let nextPoint = point;
    const segmentLength = last ? distance(last, point) : 0;
    if (last && segmentLength > remaining) {
      const ratio = remaining / segmentLength;
      nextPoint = {
        x: last.x + (point.x - last.x) * ratio,
        y: last.y + (point.y - last.y) * ratio
      };
    }

    this.drawPoints.push(nextPoint);
    this.updateInkPreview();
    this.emit();
  }

  finishDraw() {
    if (this.status !== "drawing") return;
    const availableInk = Math.max(0, this.level.budget - this.inkUsed);
    const simplifyGap = Math.min(10, Math.max(0.5, availableInk));
    const simplified = simplifyPath(this.drawPoints, simplifyGap);
    const strokeLength = pathLength(simplified);
    const minStrokeLength = Math.min(8, Math.max(0.5, availableInk));
    if (simplified.length < 2 || strokeLength < minStrokeLength) {
      this.message = this.inkSegments.length ? "这笔太短了，可以继续补线" : "线太短了，再试一次";
      this.status = this.previousStatus;
      this.drawPoints = [];
      this.updateInkPreview();
      this.emit();
      return;
    }

    const strokeSegments = pathToSegments(simplified);
    this.inkSegments.push(...strokeSegments);
    this.inkUsed = Math.min(this.level.budget, this.inkUsed + strokeLength);
    this.drawPoints = [];
    this.updateInkPreview();
    this.status = "simulating";
    this.message = this.inkLeft > 0 ? "观察结果；还可以继续补线" : "墨水用完了，观察结果";
    this.simTime = 0;
    this.stillTime = 0;
    applyStrokeImpulse(this, strokeSegments);
    this.emit();
  }

  updateInkPreview() {
    const previewUsed = this.inkUsed + (this.status === "drawing" ? pathLength(this.drawPoints) : 0);
    this.inkLeft = Math.max(0, Math.round(100 - (previewUsed / this.level.budget) * 100));
  }

  update(dt) {
    if (this.status !== "simulating") return;
    const fixed = 1 / 120;
    let remaining = Math.min(dt, 0.05);
    while (remaining > 0 && this.status === "simulating") {
      const step = Math.min(fixed, remaining);
      stepWorld(this, step);
      this.evaluate(step);
      remaining -= step;
    }
    this.emit();
  }

  evaluate(dt) {
    this.simTime += dt;
    const [a, b] = this.balls;
    const touching = distance(a, b) <= a.r + b.r + 4;

    if (touching) {
      this.succeed();
      return;
    }

    const out = this.balls.some((ball) => ball.y > this.level.bounds.h + 90);
    if (out) {
      this.fail("有角色掉出场景了");
      return;
    }

    if (this.balls.every((ball) => ball.asleep)) this.stillTime += dt;
    else this.stillTime = 0;

    if (this.simTime > 1.4 && this.stillTime >= 1.2) {
      if (this.inkLeft > 0) this.waitForMoreInk("它们停下来了，可以继续补一笔");
      else this.fail("墨水用完了，它们还没有相遇");
    }

    if (this.simTime > 7) {
      if (this.inkLeft > 0) this.waitForMoreInk("这次没相遇，可以继续补线");
      else this.fail("这次没有相遇，换一组更聪明的线");
    }
  }

  waitForMoreInk(message) {
    this.status = "ready";
    this.message = message;
    this.simTime = 0;
    this.stillTime = 0;
  }

  succeed() {
    this.status = "success";
    this.drawPoints = [];
    this.balls.forEach((ball) => {
      ball.happy = true;
      ball.vx = 0;
      ball.vy = 0;
    });
    this.stars = this.inkLeft >= 90 ? 3 : this.inkLeft >= 70 ? 2 : 1;
    this.bestStars[this.levelIndex] = Math.max(this.bestStars[this.levelIndex], this.stars);
    this.message = "碰到过就算成功";
  }

  fail(message) {
    this.status = "failed";
    this.drawPoints = [];
    this.message = message;
    this.stars = 0;
  }
}


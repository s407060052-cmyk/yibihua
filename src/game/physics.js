const GRAVITY = 1550;
const RESTITUTION = 0.34;
const FRICTION = 0.993;
const RADIUS = 25;
const INK_RADIUS = 9;
const MAX_SPEED = 1180;

export function makeBall(start, color) {
  return {
    x: start.x,
    y: start.y,
    px: start.x,
    py: start.y,
    vx: 0,
    vy: 0,
    r: RADIUS,
    color,
    happy: false,
    asleep: false
  };
}

export function distance(a, b) {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return Math.hypot(dx, dy);
}

export function pathLength(points) {
  let total = 0;
  for (let i = 1; i < points.length; i += 1) total += distance(points[i - 1], points[i]);
  return total;
}

export function simplifyPath(points, minGap = 10) {
  const result = [];
  for (const point of points) {
    if (!result.length || distance(result[result.length - 1], point) >= minGap) {
      result.push(point);
    }
  }
  const last = points[points.length - 1];
  if (last && result.length && distance(result[result.length - 1], last) > 0) {
    result.push(last);
  }
  return result;
}

export function pathToSegments(points, kind = "ink") {
  const segments = [];
  for (let i = 1; i < points.length; i += 1) {
    segments.push({ x1: points[i - 1].x, y1: points[i - 1].y, x2: points[i].x, y2: points[i].y, kind });
  }
  return segments;
}

export function applyStrokeImpulse(world, strokeSegments) {
  for (const ball of world.balls) {
    const other = world.balls[0] === ball ? world.balls[1] : world.balls[0];
    for (const segment of strokeSegments) {
      const contact = segmentContact(ball, segment, ball.r + INK_RADIUS);
      if (!contact) continue;
      const direction = guideDirection(ball, other, segment);
      const impulse = 850 * contact.influence;
      ball.vx += direction.x * impulse;
      ball.vy += direction.y * impulse * 0.45;
      ball.asleep = false;
    }
    limitSpeed(ball);
  }
}

export function stepWorld(world, dt) {
  const segments = [...world.level.terrain, ...world.inkSegments];
  for (const ball of world.balls) {
    ball.px = ball.x;
    ball.py = ball.y;
    ball.vy += GRAVITY * dt;
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;

    for (let i = 0; i < 5; i += 1) {
      for (const segment of segments) resolveBallSegment(ball, segment);
      resolveBounds(ball, world.level.bounds);
    }

    const other = world.balls[0] === ball ? world.balls[1] : world.balls[0];
    applyInkGuide(ball, other, world.inkSegments, dt);
    limitSpeed(ball);

    ball.vx *= FRICTION;
    if (Math.abs(ball.vx) < 0.6) ball.vx = 0;
    if (Math.abs(ball.vy) < 0.6) ball.vy = 0;
    ball.asleep = Math.hypot(ball.vx, ball.vy) < 12 && Math.hypot(ball.x - ball.px, ball.y - ball.py) < 0.2;
  }

  resolveBallBall(world.balls[0], world.balls[1]);
}

function applyInkGuide(ball, other, inkSegments, dt) {
  for (const segment of inkSegments) {
    const contact = segmentContact(ball, segment, ball.r + INK_RADIUS);
    if (!contact) continue;
    const direction = guideDirection(ball, other, segment);
    const strength = 2600 * contact.influence;
    ball.vx += direction.x * strength * dt;
    ball.vy += direction.y * strength * dt * 0.45;
  }
}

function guideDirection(ball, other, segment) {
  const vx = segment.x2 - segment.x1;
  const vy = segment.y2 - segment.y1;
  const len = Math.hypot(vx, vy) || 1;
  const tx = vx / len;
  const ty = vy / len;
  const sign = ((other.x - ball.x) * tx + (other.y - ball.y) * ty) >= 0 ? 1 : -1;
  return { x: tx * sign, y: ty * sign };
}

function segmentContact(ball, segment, range) {
  const ax = segment.x1;
  const ay = segment.y1;
  const bx = segment.x2;
  const by = segment.y2;
  const vx = bx - ax;
  const vy = by - ay;
  const lenSq = vx * vx + vy * vy || 1;
  const t = Math.max(0, Math.min(1, ((ball.x - ax) * vx + (ball.y - ay) * vy) / lenSq));
  const cx = ax + vx * t;
  const cy = ay + vy * t;
  const dist = Math.hypot(ball.x - cx, ball.y - cy);
  if (dist > range) return null;
  return { t, dist, influence: 1 - dist / range };
}

function resolveBounds(ball, bounds) {
  if (ball.x < ball.r) {
    ball.x = ball.r;
    ball.vx = Math.abs(ball.vx) * RESTITUTION;
  }
  if (ball.x > bounds.w - ball.r) {
    ball.x = bounds.w - ball.r;
    ball.vx = -Math.abs(ball.vx) * RESTITUTION;
  }
}

function resolveBallSegment(ball, segment) {
  const ax = segment.x1;
  const ay = segment.y1;
  const bx = segment.x2;
  const by = segment.y2;
  const vx = bx - ax;
  const vy = by - ay;
  const lenSq = vx * vx + vy * vy || 1;
  const t = Math.max(0, Math.min(1, ((ball.x - ax) * vx + (ball.y - ay) * vy) / lenSq));
  const cx = ax + vx * t;
  const cy = ay + vy * t;
  const dx = ball.x - cx;
  const dy = ball.y - cy;
  const dist = Math.hypot(dx, dy) || 0.001;
  const target = ball.r + (segment.kind === "ink" ? INK_RADIUS : 4);

  if (dist >= target) return;

  const nx = dx / dist;
  const ny = dy / dist;
  const push = target - dist;
  ball.x += nx * push;
  ball.y += ny * push;

  const vn = ball.vx * nx + ball.vy * ny;
  if (vn < 0) {
    ball.vx -= (1 + RESTITUTION) * vn * nx;
    ball.vy -= (1 + RESTITUTION) * vn * ny;
  }

  const tx = -ny;
  const ty = nx;
  const tangentSpeed = ball.vx * tx + ball.vy * ty;
  const drag = segment.kind === "ink" ? 0.012 : 0.03;
  ball.vx -= tangentSpeed * tx * drag;
  ball.vy -= tangentSpeed * ty * drag;
}

function resolveBallBall(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const dist = Math.hypot(dx, dy) || 0.001;
  const minDist = a.r + b.r;
  if (dist >= minDist) return false;

  const nx = dx / dist;
  const ny = dy / dist;
  const push = (minDist - dist) / 2;
  a.x -= nx * push;
  a.y -= ny * push;
  b.x += nx * push;
  b.y += ny * push;

  const rel = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
  if (rel < 0) {
    const impulse = -(1 + RESTITUTION) * rel * 0.5;
    a.vx -= impulse * nx;
    a.vy -= impulse * ny;
    b.vx += impulse * nx;
    b.vy += impulse * ny;
  }
  return true;
}

function limitSpeed(ball) {
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed <= MAX_SPEED) return;
  const ratio = MAX_SPEED / speed;
  ball.vx *= ratio;
  ball.vy *= ratio;
}





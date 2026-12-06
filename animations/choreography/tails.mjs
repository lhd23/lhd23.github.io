// Bounded history in world coordinates, so trails rotate with spatial orbits.
export class TailHistory {
  constructor(count, duration, capacity = 2048) {
    this.stride = count * 3;
    this.duration = duration;
    this.capacity = capacity;
    this.times = new Float64Array(capacity);
    this.points = new Float64Array(capacity * this.stride);
    this.clear();
  }

  clear() {
    this.start = 0;
    this.length = 0;
    this.time = 0;
  }

  add(positions, time) {
    // Integration samples are chronological, including across periodic resets.
    this.time = time;
    while (this.length && this.times[this.start] < time - this.duration) {
      this.start = (this.start + 1) % this.capacity;
      this.length--;
    }
    if (this.length === this.capacity) {
      this.start = (this.start + 1) % this.capacity;
      this.length--;
    }
    const index = (this.start + this.length) % this.capacity;
    this.times[index] = time;
    this.points.set(positions, index * this.stride);
    this.length++;
  }

  // Visit one body's samples from the fading tip to the current position.
  forBody(body, visit) {
    for (let sample = 0; sample < this.length; sample++) {
      const index = (this.start + sample) % this.capacity;
      const offset = index * this.stride + body * 3;
      const opacity = Math.max(0, 1 - (this.time - this.times[index]) / this.duration);
      visit(this.points[offset], this.points[offset + 1], this.points[offset + 2], opacity);
    }
  }
}

// Stroke a smoothly fading polyline. A constant-opacity stroke per fade level
// leaves antialiased seams at every level boundary. Instead, keep each section
// in one stroke and interpolate the recorded opacities with a canvas gradient.
export function strokeFadingTail(context, points, color) {
  if (points.length < 2) return;
  const hex = color.startsWith('#') ? color.slice(1) : null;
  const channels = hex
    ? (hex.length === 3 ? [...hex].map((digit) => digit + digit) : hex.match(/../g))
      .map((value) => parseInt(value, 16))
    : color.match(/[\d.]+/g).slice(0, 3).map(Number);
  const rgb = channels.join(',');
  const rgba = (opacity) => `rgba(${rgb},${Math.max(0, Math.min(1, opacity))})`;
  for (let start = 0; start < points.length - 1;) {
    const first = points[start];
    const second = points[start + 1];
    const axis = Math.abs(second.x - first.x) >= Math.abs(second.y - first.y) ? 'x' : 'y';
    const sign = Math.sign(second[axis] - first[axis]);
    let end = start + 1;
    // Split only at turns. A monotone screen coordinate gives each recorded
    // time/opacity a unique gradient stop, including tails that curl into loops.
    while (end + 1 < points.length) {
      const previous = points[end];
      const next = points[end + 1];
      if (sign * (next[axis] - previous[axis]) < .25 * Math.hypot(next.x - previous.x, next.y - previous.y)) break;
      end++;
    }
    const last = points[end];
    const gradient = axis === 'x'
      ? context.createLinearGradient(first.x, first.y, last.x, first.y)
      : context.createLinearGradient(first.x, first.y, first.x, last.y);
    const distance = last[axis] - first[axis];
    context.beginPath();
    context.moveTo(first.x, first.y);
    for (let i = start; i <= end; i++) {
      const point = points[i];
      const offset = Math.max(0, Math.min(1, (point[axis] - first[axis]) / distance));
      gradient.addColorStop(offset, rgba(point.opacity));
      if (i > start) context.lineTo(point.x, point.y);
    }
    context.strokeStyle = gradient;
    context.stroke();
    start = end;
  }
}

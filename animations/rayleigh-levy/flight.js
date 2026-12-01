(function (root) {
  "use strict";

  // A remainder alone is negative for negative coordinates in JavaScript.
  function wrap(coordinate, size) {
    return ((coordinate % size) + size) % size;
  }

  function sampleJump(alpha, minimumStep, random = Math.random) {
    // Inverse survival function: P(length > r) = (minimumStep / r)^alpha.
    // 1 - random() lies in (0, 1], so a zero random draw is safe.
    const length = minimumStep / Math.pow(1 - random(), 1 / alpha);
    const angle = 2 * Math.PI * random();
    return {
      length,
      dx: length * Math.cos(angle),
      dy: length * Math.sin(angle),
    };
  }

  class Flight {
    constructor({ width, height, alpha = 1, minimumStep = 0.12, random = Math.random }) {
      if (![width, height, alpha, minimumStep].every(Number.isFinite)
          || width <= 0 || height <= 0 || minimumStep <= 0 || alpha <= 0 || alpha >= 2) {
        throw new RangeError("Use positive finite dimensions and minimum step, and an exponent between zero and two.");
      }
      this.width = width;
      this.height = height;
      this.alpha = alpha;
      this.minimumStep = minimumStep;
      this.random = random;
      this.x = width / 2;
      this.y = height / 2;
    }

    step() {
      const jump = sampleJump(this.alpha, this.minimumStep, this.random);
      // Sample the complete jump before reducing its endpoint onto the torus.
      // A single modulo handles jumps spanning any number of box widths.
      this.x = wrap(this.x + jump.dx, this.width);
      this.y = wrap(this.y + jump.dy, this.height);
      return { x: this.x, y: this.y, length: jump.length };
    }
  }

  const model = Object.freeze({ Flight, sampleJump, wrap });
  if (typeof module !== "undefined" && module.exports) {
    module.exports = model;
  } else {
    root.RayleighLevy = model;
  }
})(globalThis);

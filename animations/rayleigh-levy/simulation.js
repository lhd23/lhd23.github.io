(function () {
  "use strict";

  const settings = Object.freeze({
    alpha: 1.03, // Power-law tail exponent.
    minimumStep: 0.33,
    domainSize: 200, // Length of the visible domain's longer side.
    jumpInterval: 1000 / 23,
    minimumJumpInterval: 1,
    maximumJumpInterval: 5000,
    speedFactor: 1.25,
    pointRadius: 2.4,
    trailDuration: 1300,
    trailWidth: 0.65,
  });

  const canvas = document.querySelector("canvas");
  const context = canvas.getContext("2d", { alpha: false });
  const history = document.createElement("canvas");
  // Store accumulated points as a transparent white mask.
  const historyContext = history.getContext("2d");
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const recentJumps = [];
  let flight;
  let currentPoint;
  let width = 0;
  let height = 0;
  let pixelRatio = 0;
  let scale = 1;
  let jumpInterval = settings.jumpInterval;
  let elapsedTime = 0;
  let elapsedSinceJump = 0;
  let previousFrameTime = null;
  let animationFrame = null;
  let darkMode = false;

  function drawPoint(target, point, color) {
    const x = point.x * scale;
    const y = point.y * scale;
    const radius = settings.pointRadius;
    const horizontal = [0];
    const vertical = [0];
    // Render periodic copies of dots intersecting an edge.
    if (x < radius) horizontal.push(width);
    if (x > width - radius) horizontal.push(-width);
    if (y < radius) vertical.push(height);
    if (y > height - radius) vertical.push(-height);
    target.fillStyle = color;
    target.beginPath();
    for (const offsetX of horizontal) {
      for (const offsetY of vertical) {
        target.moveTo(x + offsetX + radius, y + offsetY);
        target.arc(x + offsetX, y + offsetY, radius, 0, 2 * Math.PI);
      }
    }
    target.fill();
  }

  function drawTrail() {
    context.save();
    // Theme-specific blending preserves point contrast beneath trail strokes.
    context.globalCompositeOperation = darkMode ? "screen" : "multiply";
    context.strokeStyle = "#888";
    context.lineWidth = settings.trailWidth;
    for (let first = 0; first < recentJumps.length;) {
      let end = first + 1;
      // Batch segments born within 16 milliseconds into a single stroke.
      while (end < recentJumps.length
          && recentJumps[end].startedAt - recentJumps[first].startedAt < 16) end += 1;
      const born = (recentJumps[first].startedAt + recentJumps[end - 1].startedAt) / 2;
      context.globalAlpha = Math.max(0, 1 - (elapsedTime - born) / settings.trailDuration);
      context.beginPath();
      for (let i = first; i < end; i += 1) {
        const jump = recentJumps[i];
        const x = jump.from.x * scale;
        const y = jump.from.y * scale;
        let dx = (jump.to.x - jump.from.x) * scale;
        let dy = (jump.to.y - jump.from.y) * scale;
        // Choose the shortest displacement across periodic boundaries.
        dx -= Math.round(dx / width) * width;
        dy -= Math.round(dy / height) * height;
        const horizontal = [0];
        const vertical = [0];
        const halfWidth = settings.trailWidth / 2;
        if (Math.min(x, x + dx) < halfWidth) horizontal.push(width);
        if (Math.max(x, x + dx) > width - halfWidth) horizontal.push(-width);
        if (Math.min(y, y + dy) < halfWidth) vertical.push(height);
        if (Math.max(y, y + dy) > height - halfWidth) vertical.push(-height);
        for (const offsetX of horizontal) {
          for (const offsetY of vertical) {
            context.moveTo(x + offsetX, y + offsetY);
            context.lineTo(x + dx + offsetX, y + dy + offsetY);
          }
        }
      }
      context.stroke();
      first = end;
    }
    context.restore();
  }

  function render() {
    context.fillStyle = darkMode ? "#000" : "#fff";
    context.fillRect(0, 0, width, height);
    // White mask pixels become black on white, or white on black.
    context.globalCompositeOperation = "difference";
    context.drawImage(history, 0, 0, width, height);
    context.globalCompositeOperation = "source-over";
    drawTrail();
    drawPoint(context, currentPoint, "#f00");
  }

  function resize() {
    const nextWidth = Math.max(1, window.innerWidth);
    const nextHeight = Math.max(1, window.innerHeight);
    const nextPixelRatio = Math.min(window.devicePixelRatio || 1, 2);
    if (width === nextWidth && height === nextHeight && pixelRatio === nextPixelRatio) return;
    width = nextWidth;
    height = nextHeight;
    pixelRatio = nextPixelRatio;
    canvas.width = Math.round(width * pixelRatio);
    canvas.height = Math.round(height * pixelRatio);
    history.width = canvas.width;
    history.height = canvas.height;
    context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    historyContext.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    // Use a uniform world-to-screen scale.
    scale = Math.max(width, height) / settings.domainSize;
    resetFlight();
  }

  function resetFlight() {
    historyContext.clearRect(0, 0, width, height);
    flight = new RayleighLevy.Flight({
      width: width / scale,
      height: height / scale,
      alpha: settings.alpha,
      minimumStep: settings.minimumStep,
    });
    currentPoint = { x: flight.x, y: flight.y };
    recentJumps.length = 0;
    elapsedTime = 0;
    elapsedSinceJump = 0;
    previousFrameTime = null;
    render();
  }

  function animate(time) {
    animationFrame = null;
    if (document.hidden || reducedMotion.matches) return;
    const elapsed = previousFrameTime === null ? 0 : time - previousFrameTime;
    elapsedTime += elapsed;
    elapsedSinceJump += elapsed;
    previousFrameTime = time;
    let jumps = Math.floor(elapsedSinceJump / jumpInterval);
    if (jumps > 0) {
      if (elapsed > 100) {
        // Discard animation backlog after long frame delays.
        jumps = 1;
        elapsedSinceJump = 0;
      } else {
        elapsedSinceJump -= jumps * jumpInterval;
      }
    }
    for (let i = 0; i < jumps; i += 1) {
      drawPoint(historyContext, currentPoint, "#fff");
      const previousPoint = currentPoint;
      currentPoint = flight.step();
      const startedAt = elapsedTime - elapsedSinceJump - (jumps - 1 - i) * jumpInterval;
      recentJumps.push({ from: previousPoint, to: currentPoint, startedAt });
    }
    if (recentJumps.length > 0) {
      let expired = 0;
      while (expired < recentJumps.length
          && elapsedTime - recentJumps[expired].startedAt >= settings.trailDuration) expired += 1;
      if (expired > 0) recentJumps.splice(0, expired);
      render();
    }
    animationFrame = requestAnimationFrame(animate);
  }

  function syncAnimation() {
    if (animationFrame !== null) cancelAnimationFrame(animationFrame);
    animationFrame = null;
    previousFrameTime = null;
    if (!document.hidden && !reducedMotion.matches) {
      animationFrame = requestAnimationFrame(animate);
    }
  }

  function handleKeyDown(event) {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.target?.isContentEditable
        || event.target?.closest?.("input, textarea, select")) return;
    if (event.key === "d" || event.key === "D") {
      event.preventDefault();
      if (event.repeat) return;
      darkMode = !darkMode;
      document.documentElement.dataset.theme = darkMode ? "dark" : "light";
      render();
      return;
    }
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    const progress = elapsedSinceJump / jumpInterval;
    const factor = event.key === "ArrowLeft" ? settings.speedFactor : 1 / settings.speedFactor;
    jumpInterval = Math.max(settings.minimumJumpInterval,
      Math.min(settings.maximumJumpInterval, jumpInterval * factor));
    // Preserve the fractional progress through the current jump interval.
    elapsedSinceJump = progress * jumpInterval;
  }

  window.addEventListener("resize", resize);
  window.addEventListener("keydown", handleKeyDown);
  document.addEventListener("visibilitychange", syncAnimation);
  reducedMotion.addEventListener("change", syncAnimation);
  resize();
  syncAnimation();
})();

import {catalogue, orbitGroups} from './catalogue.mjs';
import {buildOrbit, createSimulation} from './physics.mjs';
import {TailHistory, strokeFadingTail} from './tails.mjs';
import {orbitIdForSlug, selectionFromUrl} from './routes.mjs';

const tau = 2 * Math.PI;
// Resolve depth fading down to individual 8-bit colour levels.
const depthLayers = 256;
const $ = (id) => document.getElementById(id);
const canvas = $('plot');
const context = canvas.getContext('2d');
const pathCanvas = document.createElement('canvas');
const pathContext = pathCanvas.getContext('2d');
const orbitList = $('orbit-list');
const countInput = $('count');
const colorInput = $('color');
const tailsInput = $('tails');
const status = $('simulation-status');
const themeRoot = document.documentElement;
const computed = new Map();
const previewJobs = new Map();
let previewWorker;
let previewWorkerFailed = false;
const browseButton = $('browse-orbits');
const browseMenu = browseButton.parentElement;
const gallery = $('orbit-gallery');
const speeds = [.25, .5, 1, 2, 4];

let speedIndex = 2;
let repeating = true;
let playing = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
let lastTime = 0;
let animation = 0;
let width = 0;
let height = 0;
let active;
let simulation;
let tails;
let positions;
let view;
let colors;
let azimuth;
let elevation;
let pointer;
let galleryCloseTimer;

function chosenCount() {
  const value = Math.round(countInput.valueAsNumber);
  const minimum = Number(countInput.min);
  const maximum = Number(countInput.max);
  return Number.isFinite(value) ? Math.max(minimum, Math.min(maximum, value)) : 3;
}

function winterPalette(count) {
  // Matplotlib's winter: RGB = (0, t, 1 - t/2), sampled across the bodies.
  // https://github.com/matplotlib/matplotlib/blob/main/lib/matplotlib/_cm.py
  return Array.from({length: count}, (_, body) => {
    const t = body / (count - 1);
    return `rgb(0, ${Math.round(255 * t)}, ${Math.round(255 * (1 - t / 2))})`;
  });
}

function orbitKey(id, count) {
  return catalogue[id].kind === 'polygon' ? `polygon-${count}` : id;
}

function cachedOrbit(id, count) {
  const key = orbitKey(id, count);
  if (!computed.has(key)) computed.set(key, buildOrbit(catalogue[id], count));
  return {...computed.get(key), key};
}

function preparePreview(id, count) {
  const key = orbitKey(id, count);
  if (computed.has(key)) return Promise.resolve(computed.get(key));
  if (previewJobs.has(key)) return previewJobs.get(key).promise;
  if (previewWorkerFailed) return Promise.reject(new Error('Preview worker unavailable'));

  if (!previewWorker) {
    try {
      previewWorker = new Worker(new URL('./orbit-previews.mjs', import.meta.url), {type: 'module'});
    } catch (error) {
      previewWorkerFailed = true;
      return Promise.reject(error);
    }
    previewWorker.addEventListener('message', ({data: {key, orbit, error}}) => {
      const job = previewJobs.get(key);
      if (!job) return;
      previewJobs.delete(key);
      if (error) {
        job.reject(new Error(error));
        return;
      }
      if (!computed.has(key)) computed.set(key, orbit);
      job.resolve(computed.get(key));
    });
    previewWorker.addEventListener('error', () => {
      previewWorkerFailed = true;
      previewWorker.terminate();
      for (const job of previewJobs.values()) job.reject(new Error('Preview worker unavailable'));
      previewJobs.clear();
    });
  }

  const job = {};
  job.promise = new Promise((resolve, reject) => Object.assign(job, {resolve, reject}));
  previewJobs.set(key, job);
  previewWorker.postMessage({id, count, key});
  return job.promise;
}

function populateOrbitList() {
  for (const [name, ids] of orbitGroups) {
    const group = document.createElement('section');
    const heading = document.createElement('h2');
    heading.textContent = name;
    group.append(heading);
    for (const id of ids) {
      const {label, count} = catalogue[id];
      const button = document.createElement('button');
      button.className = 'orbit-choice';
      button.type = 'button';
      button.dataset.orbit = id;
      button.textContent = count ? `${label} · ${count}` : label;
      group.append(button);
    }
    orbitList.append(group);
  }
}

function selectOrbit(id) {
  const definition = catalogue[id];
  const isPolygon = definition.kind === 'polygon';
  const count = isPolygon ? chosenCount() : definition.count;
  if (isPolygon) {
    // Only the current polygon needs to stay in the cache.
    if (active?.polygon) computed.delete(active.key);
  }
  const palette = winterPalette(count);
  active = {...cachedOrbit(id, count), id, polygon: isPolygon, seconds: definition.seconds ?? 18, viewScale: definition.viewScale ?? 1, palette};
  document.title = `${definition.label} · Celestial choreography`;
  orbitList.querySelector('[aria-current]')?.removeAttribute('aria-current');
  orbitList.querySelector(`[data-orbit="${id}"]`).setAttribute('aria-current', 'true');
  positions = new Float64Array(active.count * 3);
  startSimulation();
  $('polygon-controls').hidden = !isPolygon;
  canvas.classList.toggle('rotatable', active.spatial);
  canvas.setAttribute('aria-label', `${definition.label}, ${count} bodies`);
  const playbackHelp = 'Space plays or pauses. R resets the orbit. L switches between repeat and continuous motion.';
  const viewHelp = active.spatial ? ' Drag or use the arrow keys to rotate.' : ' The left and right arrows change playback speed.';
  canvas.setAttribute('aria-description', playbackHelp + viewHelp);
  resetView();
}

async function drawThumbnail(canvas, id) {
  const count = chosenCount();
  let orbit;
  try {
    orbit = await preparePreview(id, count);
  } catch {
    // Keep previews available when a browser cannot run the module worker.
    await new Promise((resolve) => setTimeout(resolve, 0));
    orbit = cachedOrbit(id, count);
  }
  if (catalogue[id].kind === 'polygon' && count !== chosenCount()) return drawThumbnail(canvas, id);
  const {curves, spatial} = orbit;
  const context = canvas.getContext('2d');
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  const paths = curves.map((curve) => {
    const points = [];
    for (let i = 0; i < curve.length; i += 12) {
      const [x, y, z] = [curve[i], curve[i + 1], curve[i + 2]];
      const px = spatial ? .9 * x + .435 * y : x;
      const py = spatial ? .847 * z + .231 * x - .479 * y : y;
      points.push([px, py]);
      minX = Math.min(minX, px);
      maxX = Math.max(maxX, px);
      minY = Math.min(minY, py);
      maxY = Math.max(maxY, py);
    }
    return points;
  });
  const {width, height} = canvas;
  const scale = Math.min((width - 20) / (maxX - minX), (height - 20) / (maxY - minY));
  const cx = width / 2 - (minX + maxX) * scale / 2;
  const cy = height / 2 + (minY + maxY) * scale / 2;
  context.clearRect(0, 0, width, height);
  context.beginPath();
  for (const points of paths) {
    const [x, y] = points[0];
    context.moveTo(cx + x * scale, cy - y * scale);
    for (const [x, y] of points.slice(1)) context.lineTo(cx + x * scale, cy - y * scale);
    context.closePath();
  }
  context.strokeStyle = colors.orbit;
  context.lineWidth = 2;
  context.lineJoin = 'round';
  context.lineCap = 'round';
  context.stroke();
  canvas.dataset.drawn = '';
}

function populateGallery() {
  const thumbnails = new IntersectionObserver((entries, observer) => {
    for (const {target, isIntersecting} of entries) {
      if (!isIntersecting) continue;
      drawThumbnail(target, target.dataset.orbit);
      observer.unobserve(target);
    }
  }, {root: gallery, rootMargin: '70px'});

  for (const [name, ids] of orbitGroups) {
    const section = document.createElement('section');
    section.className = 'orbit-group';
    const heading = document.createElement('h2');
    heading.textContent = name;
    const cards = document.createElement('div');
    cards.className = 'orbit-cards';
    for (const id of ids) {
      const {label, count} = catalogue[id];
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'orbit-card';
      button.dataset.orbit = id;
      button.setAttribute('aria-label', `${label}, ${count ?? '2–99'} bodies`);
      button.addEventListener('pointerenter', (event) => {
        if (event.pointerType === 'mouse') previewSidebarOrbit(id);
      });
      button.addEventListener('pointerleave', () => previewSidebarOrbit());
      const thumbnail = document.createElement('canvas');
      thumbnail.width = 192;
      thumbnail.height = 192;
      thumbnail.dataset.orbit = id;
      thumbnail.setAttribute('aria-hidden', 'true');
      button.append(thumbnail);
      cards.append(button);
      thumbnails.observe(thumbnail);
    }
    section.append(heading, cards);
    gallery.append(section);
  }
}

function positionGallery() {
  const margin = 14;
  const trigger = browseButton.getBoundingClientRect();
  const viewportWidth = themeRoot.clientWidth;
  gallery.style.setProperty('--gallery-width', `${canvas.parentElement.getBoundingClientRect().width + 16}px`);
  gallery.style.maxWidth = `${Math.max(0, viewportWidth - trigger.left - margin)}px`;
  gallery.style.setProperty('--gallery-space', `${Math.max(140, window.innerHeight - trigger.bottom - margin)}px`);
}

function openGallery() {
  clearTimeout(galleryCloseTimer);
  if (!gallery.inert) return;
  if (!gallery.childElementCount) populateGallery();
  for (const button of gallery.querySelectorAll('.orbit-card')) {
    button.setAttribute('aria-pressed', button.dataset.orbit === active.id);
  }
  positionGallery();
  gallery.inert = false;
  browseButton.setAttribute('aria-expanded', 'true');
  gallery.scrollTop = 0;
}

function closeGallery() {
  clearTimeout(galleryCloseTimer);
  previewSidebarOrbit();
  if (gallery.inert) return;
  if (gallery.contains(document.activeElement)) browseButton.focus({preventScroll: true});
  gallery.inert = true;
  browseButton.setAttribute('aria-expanded', 'false');
}

function previewSidebarOrbit(id) {
  orbitList.querySelector('.is-previewed')?.classList.remove('is-previewed');
  if (id) orbitList.querySelector(`[data-orbit="${id}"]`).classList.add('is-previewed');
}

function updateColors() {
  const style = getComputedStyle(themeRoot);
  colors = {
    ink: style.getPropertyValue('--ink').trim(),
    orbit: style.getPropertyValue('--orbit').trim(),
  };
  const rgb = (hex) => {
    const digits = hex.slice(1);
    const full = digits.length === 3 ? [...digits].map((digit) => digit + digit).join('') : digits;
    return [0, 2, 4].map((start) => parseInt(full.slice(start, start + 2), 16));
  };
  const background = rgb(style.getPropertyValue('--paper').trim());
  const foreground = rgb(colors.orbit);
  colors.depth = Array.from({length: depthLayers}, (_, layer) => {
    const opacity = .25 + .75 * layer / (depthLayers - 1);
    const channels = foreground.map((value, i) => Math.round(background[i] + opacity * (value - background[i])));
    return `rgb(${channels.join(', ')})`;
  });
  for (const canvas of gallery.querySelectorAll('canvas[data-drawn]')) {
    drawThumbnail(canvas, canvas.dataset.orbit);
  }
  cachePaths();
}

function resize() {
  const rect = canvas.getBoundingClientRect();
  const ratio = Math.min(window.devicePixelRatio || 1, 2.5);
  width = rect.width;
  height = rect.height;
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(height * ratio);
  context.setTransform(ratio, 0, 0, ratio, 0, 0);
  setView();
  render();
}

function resetView() {
  azimuth = -.45;
  elevation = .56;
  setView();
  render();
}

function setView() {
  if (!active || !width || !height) return;
  const padding = width < 480 ? 16 : 35;
  const availableWidth = width - 2 * padding;
  const availableHeight = height - 2 * padding;
  const centerX = width / 2;
  const centerY = height / 2;
  const layers = active.spatial ? depthLayers : active.pathCount;
  const paths = Array.from({length: layers}, () => new Path2D());
  const baseDot = Math.max(3, Math.min(5.5, Math.min(availableWidth, availableHeight) / 82));
  const dot = active.count > 24
    ? Math.max(.85, Math.min(baseDot, availableWidth / (active.count * 3)))
    : baseDot;

  let project;
  if (active.spatial) {
    const scale = Math.min(availableWidth, availableHeight) / (2 * active.radius);
    const ca = Math.cos(azimuth);
    const sa = Math.sin(azimuth);
    const ce = Math.cos(elevation);
    const se = Math.sin(elevation);
    project = (x, y, z) => {
      const forward = x * sa + y * ca;
      return {
        x: centerX + scale * (x * ca - y * sa),
        y: centerY - scale * (z * ce - forward * se),
        depth: ((z * se + forward * ce) / active.radius + 1) / 2,
      };
    };
  } else {
    const [lx, ly] = active.min;
    const [hx, hy] = active.max;
    const scale = active.viewScale * Math.min(availableWidth / (hx - lx), availableHeight / (hy - ly));
    project = (x, y) => ({
      x: centerX + (x - (lx + hx) / 2) * scale,
      y: centerY - (y - (ly + hy) / 2) * scale,
      depth: 1,
    });
  }

  for (const [body, curve] of active.curves.entries()) {
    const first = project(curve[0], curve[1], curve[2]);
    let previous = first;
    let previousLayer = -1;
    for (let i = 3; i <= curve.length; i += 3) {
      const next = i === curve.length ? first : project(curve[i], curve[i + 1], curve[i + 2]);
      // Symmetry segment endpoints can coincide to floating-point precision.
      // Skip subpixel duplicates so they cannot form tiny reversed line joins.
      if (Math.hypot(next.x - previous.x, next.y - previous.y) < .001) continue;
      const layer = active.spatial
        ? Math.max(0, Math.min(layers - 1, Math.floor((previous.depth + next.depth) * layers / 2)))
        : body;
      if (layer !== previousLayer) paths[layer].moveTo(previous.x, previous.y);
      paths[layer].lineTo(next.x, next.y);
      previousLayer = layer;
      previous = next;
    }
  }
  view = {project, paths, dot};
  cachePaths();
}

function cachePaths() {
  if (!view) return;
  if (pathCanvas.width !== canvas.width) pathCanvas.width = canvas.width;
  if (pathCanvas.height !== canvas.height) pathCanvas.height = canvas.height;
  pathContext.setTransform(context.getTransform());
  pathContext.clearRect(0, 0, width, height);
  pathContext.lineWidth = 1.15;
  pathContext.lineJoin = 'round';
  pathContext.lineCap = 'round';
  pathContext.globalAlpha = 1;
  const palette = colorInput.checked && active.pathCount > 1 ? active.palette : null;
  for (let i = 0; i < view.paths.length; i++) {
    // Blend each spatial shade with the page colour once. Opaque strokes avoid
    // darker patches where rounded ends of adjacent depth runs overlap.
    pathContext.strokeStyle = active.spatial ? colors.depth[i] : palette ? palette[i] : colors.orbit;
    pathContext.stroke(view.paths[i]);
  }
  pathContext.globalAlpha = 1;
}

function render() {
  if (!view) return;
  const {project, dot} = view;
  const palette = colorInput.checked ? active.palette : null;
  context.clearRect(0, 0, width, height);
  if ($('path').checked) {
    context.save();
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.drawImage(pathCanvas, 0, 0);
    context.restore();
  }

  if (tailsInput.checked) drawTails();
  simulation.positions(positions);
  const dots = [];
  for (let i = 0; i < positions.length; i += 3) {
    const body = project(positions[i], positions[i + 1], positions[i + 2]);
    body.color = palette?.[i / 3];
    dots.push(body);
  }
  if (active.spatial) dots.sort((a, b) => a.depth - b.depth);
  context.fillStyle = colors.ink;
  for (const {x, y, depth, color} of dots) {
    context.beginPath();
    context.globalAlpha = active.spatial ? .56 + .44 * depth : 1;
    context.arc(x, y, dot, 0, tau);
    if (color) context.fillStyle = color;
    context.fill();
  }
  context.globalAlpha = 1;
}

function drawTails() {
  const palette = colorInput.checked ? active.palette : null;
  context.lineWidth = Math.max(.8, view.dot * .34);
  // Gradient sections meet without overlapping translucent end caps.
  context.lineCap = 'butt';
  context.lineJoin = 'round';
  context.globalAlpha = 1;
  for (let body = 0; body < active.count; body++) {
    const points = [];
    tails.forBody(body, (x, y, z, opacity) => {
      const point = view.project(x, y, z);
      // Retain adaptive integration samples at tight turns, but skip duplicate
      // subpixel points that have no visible length.
      const previous = points.at(-1);
      if (previous && Math.hypot(point.x - previous.x, point.y - previous.y) < .15) return;
      const depth = active.spatial ? .56 + .44 * point.depth : 1;
      points.push({...point, opacity: .8 * opacity * depth});
    });
    strokeFadingTail(context, points, palette?.[body] ?? colors.ink);
  }
  context.globalAlpha = 1;
}

function tick(time) {
  animation = 0;
  if (!playing) return;
  if (lastTime) {
    const seconds = Math.min(time - lastTime, 64) / 1000;
    const duration = seconds * speeds[speedIndex] * active.period / active.seconds;
    simulation.advance(duration);
    if (simulation.failed) {
      setPlaying(false);
      status.textContent = 'The integration stopped at a close encounter. Press R to start again.';
      status.hidden = false;
    }
  }
  lastTime = time;
  render();
  if (playing) animation = requestAnimationFrame(tick);
}

function setPlaying(value) {
  playing = value;
  lastTime = 0;
  if (playing && !animation) animation = requestAnimationFrame(tick);
  if (!playing && animation) {
    cancelAnimationFrame(animation);
    animation = 0;
  }
}

function recordTail(sample, time) {
  tails.add(sample, time);
}

function startSimulation() {
  tails = new TailHistory(active.count, active.period / Math.max(12, active.count * 2));
  simulation = createSimulation(active, repeating, tailsInput.checked ? recordTail : undefined);
  simulation.positions(positions);
  if (tailsInput.checked) tails.add(positions, 0);
  lastTime = 0;
  status.hidden = true;
}

function reset() {
  startSimulation();
  render();
}

function setTheme(dark) {
  themeRoot.dataset.theme = dark ? 'dark' : 'light';
  try {
    localStorage.setItem('celestial-choreography-theme', themeRoot.dataset.theme);
  } catch {
    // Keep the selected theme on this page when browser storage is unavailable.
  }
  const label = dark ? 'Switch to light mode' : 'Switch to dark mode';
  $('theme').setAttribute('aria-label', label);
  $('theme').title = `${label} (D)`;
  updateColors();
  render();
}

function rotate(dx, dy) {
  azimuth = (azimuth - dx) % tau;
  elevation = (elevation + dy) % tau;
  setView();
  render();
}

orbitList.addEventListener('click', (event) => {
  const button = event.target.closest('.orbit-choice');
  if (!button) return;
  button.focus({preventScroll: true});
  selectOrbit(button.dataset.orbit);
  setPlaying(true);
});
orbitList.addEventListener('keydown', (event) => {
  if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
  if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
  const button = event.target.closest('.orbit-choice');
  if (!button) return;

  event.preventDefault();
  const choices = Array.from(orbitList.querySelectorAll('.orbit-choice'));
  const direction = event.key === 'ArrowDown' ? 1 : -1;
  const next = choices[choices.indexOf(button) + direction];
  if (!next) return;
  next.click();
  next.scrollIntoView({block: 'nearest', inline: 'nearest'});
});
browseButton.addEventListener('click', () => {
  if (gallery.inert) openGallery();
  else closeGallery();
});
browseButton.addEventListener('pointerenter', (event) => {
  if (event.pointerType === 'mouse') openGallery();
});
browseMenu.addEventListener('pointerenter', (event) => {
  if (event.pointerType === 'mouse') clearTimeout(galleryCloseTimer);
});
browseMenu.addEventListener('pointerleave', (event) => {
  if (event.pointerType !== 'mouse') return;
  clearTimeout(galleryCloseTimer);
  galleryCloseTimer = setTimeout(closeGallery, 100);
});
browseMenu.addEventListener('focusout', (event) => {
  if (event.relatedTarget && !browseMenu.contains(event.relatedTarget)) closeGallery();
});
document.addEventListener('pointerdown', (event) => {
  if (!browseMenu.contains(event.target)) closeGallery();
});
window.addEventListener('resize', positionGallery);
gallery.addEventListener('click', (event) => {
  const button = event.target.closest('.orbit-card');
  if (!button) return;
  selectOrbit(button.dataset.orbit);
  setPlaying(true);
  closeGallery();
});
countInput.addEventListener('input', () => {
  if (countInput.validity.valid && countInput.value !== '' && chosenCount() !== active.count) selectOrbit(active.id);
});
countInput.addEventListener('change', () => {
  countInput.value = chosenCount();
  if (chosenCount() !== active.count) selectOrbit(active.id);
});
$('path').addEventListener('change', render);
tailsInput.addEventListener('change', () => {
  tails.clear();
  simulation.setSampleListener(tailsInput.checked ? recordTail : undefined);
  render();
});
colorInput.addEventListener('change', () => {
  cachePaths();
  render();
});
$('theme').addEventListener('click', () => setTheme(themeRoot.dataset.theme !== 'dark'));

canvas.addEventListener('pointerdown', (event) => {
  if (!active.spatial || pointer || event.button !== 0) return;
  pointer = {id: event.pointerId, x: event.clientX, y: event.clientY};
  canvas.setPointerCapture(pointer.id);
});
canvas.addEventListener('pointermove', (event) => {
  if (!pointer || pointer.id !== event.pointerId || !active.spatial) return;
  rotate((event.clientX - pointer.x) * .01, (event.clientY - pointer.y) * .01);
  pointer.x = event.clientX;
  pointer.y = event.clientY;
});
canvas.addEventListener('lostpointercapture', () => { pointer = undefined; });

window.addEventListener('keydown', (event) => {
  if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
  const key = event.key.toLowerCase();
  if (!gallery.inert && key === 'escape') {
    event.preventDefault();
    closeGallery();
    return;
  }
  if (event.target.closest('input') || (!gallery.inert && key !== 'd')) return;
  if (event.target === canvas && active.spatial && event.key.startsWith('Arrow')) {
    event.preventDefault();
    const dx = event.key === 'ArrowLeft' ? -.1 : event.key === 'ArrowRight' ? .1 : 0;
    const dy = event.key === 'ArrowUp' ? -.1 : event.key === 'ArrowDown' ? .1 : 0;
    rotate(dx, dy);
    return;
  }
  switch (key) {
    case ' ':
      if (event.target.closest('button, a')) return;
      event.preventDefault();
      setPlaying(!playing);
      break;
    case 'arrowleft':
    case 'arrowright': {
      event.preventDefault();
      const step = event.key === 'ArrowLeft' ? -1 : 1;
      speedIndex = Math.max(0, Math.min(speeds.length - 1, speedIndex + step));
      break;
    }
    case 'd':
      setTheme(themeRoot.dataset.theme !== 'dark');
      break;
    case 'r':
      reset();
      break;
    case 'l':
      repeating = !repeating;
      reset();
      break;
  }
});

setTheme(themeRoot.dataset.theme === 'dark');
populateOrbitList();
const initialSelection = selectionFromUrl(window.location.href);
countInput.value = initialSelection.count;
selectOrbit(orbitIdForSlug($('app').dataset.orbit) ?? initialSelection.id);
orbitList.querySelector('[aria-current]').scrollIntoView({block: 'nearest'});
new ResizeObserver(resize).observe(canvas);
resize();
setPlaying(playing);

import {integrate} from './integrator.mjs';

const tau = 2 * Math.PI;
const identity = [[1, 0], [0, 1]];

function circularOrbit(count) {
  let radialForce = 0;
  for (let i = 1; i < count; i++) radialForce += 1 / (4 * Math.sin(Math.PI * i / count));
  const frequency = Math.sqrt(radialForce);
  const initial = [];
  for (let i = 0; i < count; i++) {
    const angle = tau * i / count;
    const x = Math.cos(angle);
    const y = Math.sin(angle);
    initial.push([x, y, 0, -frequency * y, frequency * x, 0]);
  }
  return {count, period: tau / frequency, parts: count, shift: 1, initial};
}

function segmentTransforms(parts, transform) {
  let a = 1;
  let b = 0;
  let c = 0;
  let d = 1;
  const [[e, f], [g, h]] = transform;
  return Array.from({length: parts}, () => {
    const current = [a, b, c, d];
    [a, b, c, d] = [a * e + b * g, a * f + b * h, c * e + d * g, c * f + d * h];
    return current;
  });
}

function indexInSegment(orbit, part, body) {
  return ((body + part * orbit.shift) % orbit.count + orbit.count) % orbit.count * 6;
}

function drawGuide(orbit) {
  // Integrate one symmetry segment to draw the reference path.
  // The animation uses its own integrator and initial state.
  const solver = integrate(orbit.initial, orbit.period);
  const count = Math.max(12, Math.ceil(4000 / orbit.parts));
  const samples = [solver.state.slice()];
  // Retain adaptive steps through close encounters so the outline follows
  // sharp bends as accurately as the live simulation.
  const recordSample = (state) => samples.push(state.slice());
  for (let i = 1; i <= count; i++) {
    const target = orbit.interval * i / count;
    solver.advance(target, 2048, recordSample);
    if (solver.failed || solver.time < target) throw new Error('The reference orbit could not be integrated');
  }
  const curves = Array.from({length: orbit.pathCount}, () => new Float64Array(orbit.parts * samples.length * 3));
  const min = [Infinity, Infinity];
  const max = [-Infinity, -Infinity];
  let radius = 0;
  for (let body = 0; body < curves.length; body++) {
    const curve = curves[body];
    let cursor = 0;
    for (let part = 0; part < orbit.parts; part++) {
      const [a, b, c, d] = orbit.transforms[part];
      const j = indexInSegment(orbit, part, body);
      for (const state of samples) {
        const x = a * state[j] + b * state[j + 1];
        const y = c * state[j] + d * state[j + 1];
        const z = state[j + 2];
        curve[cursor++] = x;
        curve[cursor++] = y;
        curve[cursor++] = z;
        min[0] = Math.min(min[0], x);
        min[1] = Math.min(min[1], y);
        max[0] = Math.max(max[0], x);
        max[1] = Math.max(max[1], y);
        radius = Math.max(radius, Math.hypot(x, y, z));
      }
    }
  }
  return {curves, min, max, radius};
}

export function buildOrbit(definition, requestedCount) {
  const model = definition.kind === 'polygon' ? circularOrbit(requestedCount) : definition;
  const orbit = {
    count: model.count,
    period: model.period,
    parts: model.parts,
    shift: model.shift,
    spatial: Boolean(model.spatial),
    pathCount: model.separatePaths ? model.count : 1,
    initial: Float64Array.from(model.initial.flat()),
    interval: model.period / model.parts,
    transforms: segmentTransforms(model.parts, model.transform ?? identity),
  };
  return {...orbit, ...drawGuide(orbit)};
}

export function createSimulation(orbit, repeating, onSample) {
  const solver = integrate(orbit.initial, orbit.period);
  let sample = onSample ? new Float64Array(orbit.count * 3) : null;
  // Close encounters need many short steps even when their total CPU cost is low.
  // Keep the count-dependent work limit without truncating normal display frames.
  const frameSteps = Math.max(5, Math.min(4096, Math.floor(180000 / (orbit.count * orbit.count))));
  let segment = 0;
  let elapsed = 0;
  const tolerance = orbit.period * 1e-12;

  function setSampleListener(listener) {
    onSample = listener;
    if (listener && !sample) sample = new Float64Array(orbit.count * 3);
  }

  function recordSteps(before) {
    if (!onSample) return undefined;
    return (_, localTime) => {
      positions(sample);
      onSample(sample, elapsed + localTime - before);
    };
  }

  function advance(duration, limit = frameSteps) {
    limit = Math.min(limit, frameSteps);
    if (!repeating) {
      const before = solver.time;
      solver.advance(before + duration, limit, recordSteps(before));
      elapsed += solver.time - before;
      return;
    }
    let remaining = duration;
    while (remaining > tolerance && limit > 0 && !solver.failed) {
      const before = solver.time;
      limit -= solver.advance(Math.min(orbit.interval, before + remaining), limit, recordSteps(before));
      const delta = solver.time - before;
      elapsed += delta;
      remaining -= delta;
      if (solver.time === orbit.interval) {
        // Copy the symmetry-related starting state by resetting the
        // local integration and applying its transform when drawing.
        segment = (segment + 1) % orbit.parts;
        solver.reset();
      } else if (!delta) {
        break;
      }
    }
  }

  function positions(output) {
    const state = solver.state;
    const [a, b, c, d] = orbit.transforms[segment];
    for (let i = 0; i < orbit.count; i++) {
      const j = indexInSegment(orbit, segment, i);
      output[3 * i] = a * state[j] + b * state[j + 1];
      output[3 * i + 1] = c * state[j] + d * state[j + 1];
      output[3 * i + 2] = state[j + 2];
    }
  }

  return {
    advance,
    positions,
    setSampleListener,
    get time() { return segment * orbit.interval + solver.time; },
    get failed() { return solver.failed; },
  };
}

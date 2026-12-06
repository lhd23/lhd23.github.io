// Dormand–Prince 5(4), with the last derivative reused on accepted steps.
const stages = [
  [1 / 5],
  [3 / 40, 9 / 40],
  [44 / 45, -56 / 15, 32 / 9],
  [19372 / 6561, -25360 / 2187, 64448 / 6561, -212 / 729],
  [9017 / 3168, -355 / 33, 46732 / 5247, 49 / 176, -5103 / 18656],
  [35 / 384, 0, 500 / 1113, 125 / 192, -2187 / 6784, 11 / 84],
];
const lowerOrder = [5179 / 57600, 0, 7571 / 16695, 393 / 640, -92097 / 339200, 187 / 2100, 1 / 40];
const errorWeights = lowerOrder.map((value, index) => (stages[5][index] ?? 0) - value);

function derivative(state, rates) {
  for (let i = 0; i < state.length; i += 6) {
    rates[i] = state[i + 3];
    rates[i + 1] = state[i + 4];
    rates[i + 2] = state[i + 5];
    rates[i + 3] = rates[i + 4] = rates[i + 5] = 0;
  }
  for (let i = 0; i < state.length; i += 6) {
    for (let j = i + 6; j < state.length; j += 6) {
      const x = state[j] - state[i];
      const y = state[j + 1] - state[i + 1];
      const z = state[j + 2] - state[i + 2];
      const square = x * x + y * y + z * z;
      const inverseCube = 1 / (square * Math.sqrt(square));
      const ax = x * inverseCube;
      const ay = y * inverseCube;
      const az = z * inverseCube;
      rates[i + 3] += ax;
      rates[i + 4] += ay;
      rates[i + 5] += az;
      rates[j + 3] -= ax;
      rates[j + 4] -= ay;
      rates[j + 5] -= az;
    }
  }
}

export function integrate(initial, period) {
  const state = new Float64Array(initial);
  const trial = new Float64Array(state.length);
  const rates = Array.from({length: 7}, () => new Float64Array(state.length));
  const maxStep = period / 64;
  const minStep = period * 1e-14;
  const absoluteTolerance = 2e-13;
  const relativeTolerance = 3e-12;
  let time = 0;
  let step = period / 2048;
  let failed = false;
  let needsDerivative = true;

  function reset() {
    state.set(initial);
    time = 0;
    step = period / 2048;
    failed = false;
    needsDerivative = true;
  }

  function advance(target, stepLimit, onStep) {
    let attempts = 0;
    while (time < target && attempts < stepLimit && !failed) {
      const h = Math.min(step, target - time);
      if (time + h === time) {
        time = target;
        break;
      }
      attempts++;
      if (needsDerivative) {
        derivative(state, rates[0]);
        needsDerivative = false;
      }
      for (let i = 0; i < stages.length; i++) {
        const weights = stages[i];
        for (let k = 0; k < state.length; k++) {
          let sum = 0;
          for (let j = 0; j < weights.length; j++) sum += weights[j] * rates[j][k];
          trial[k] = state[k] + h * sum;
        }
        derivative(trial, rates[i + 1]);
      }
      let error = 0;
      for (let k = 0; k < state.length; k++) {
        let delta = 0;
        for (let i = 0; i < errorWeights.length; i++) delta += errorWeights[i] * rates[i][k];
        const scale = absoluteTolerance + relativeTolerance * Math.max(Math.abs(state[k]), Math.abs(trial[k]));
        error = Math.max(error, Math.abs(h * delta) / scale);
      }
      if (error <= 1) {
        state.set(trial);
        time = h === target - time ? target : time + h;
        onStep?.(state, time);
        [rates[0], rates[6]] = [rates[6], rates[0]];
      } else if (h <= minStep) {
        failed = true;
      }
      const factor = Number.isFinite(error) ? Math.max(.2, Math.min(4, .92 * error ** -.2)) : .2;
      step = Math.max(minStep, Math.min(maxStep, h * factor));
    }
    return attempts;
  }

  return {state, reset, advance, get time() { return time; }, get failed() { return failed; }};
}

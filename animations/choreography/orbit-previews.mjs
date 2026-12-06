import {catalogue} from './catalogue.mjs';
import {buildOrbit} from './physics.mjs';

self.addEventListener('message', ({data: {id, count, key}}) => {
  try {
    const orbit = buildOrbit(catalogue[id], count);
    const buffers = [orbit.initial.buffer, ...orbit.curves.map((curve) => curve.buffer)];
    self.postMessage({key, orbit}, buffers);
  } catch (error) {
    self.postMessage({key, error: error.message});
  }
});

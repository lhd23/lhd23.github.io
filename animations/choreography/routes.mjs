import {catalogue, orbitGroups} from './catalogue.mjs';

export const defaultOrbit = 'daisy-nine';
const baseUrl = new URL('./', import.meta.url);
const ids = orbitGroups.flatMap(([, group]) => group);
const labelCounts = new Map();
for (const id of ids) {
  const label = catalogue[id].label;
  labelCounts.set(label, (labelCounts.get(label) ?? 0) + 1);
}

export const orbitRoutes = ids.map((id) => {
  const {label, count} = catalogue[id];
  let slug = label.normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase().replace(/['’]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  if (labelCounts.get(label) > 1) slug += `-${count}`;
  return {id, slug};
});
const routeBySlug = new Map(orbitRoutes.map((route) => [route.slug, route]));

export function orbitIdForSlug(slug) {
  return routeBySlug.get(slug)?.id;
}

export function selectionFromUrl(address, base = baseUrl) {
  const url = new URL(address);
  const relative = url.pathname.startsWith(base.pathname) ? url.pathname.slice(base.pathname.length) : '';
  const slug = relative.replace(/(?:\/)?index\.html$/, '').replace(/\/$/, '');
  const id = orbitIdForSlug(slug) ?? defaultOrbit;
  const requestedCount = Number(url.searchParams.get('bodies'));
  const count = catalogue[id].kind === 'polygon' && Number.isInteger(requestedCount)
    && requestedCount >= 2 && requestedCount <= 99 ? requestedCount : 3;
  return {id, count};
}

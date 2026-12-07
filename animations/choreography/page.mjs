export async function mountChoreography({target, orbit}) {
  target.innerHTML = `  <header class="heading">
    <h1>Celestial choreography</h1>
    <div class="orbit-controls">
      <div class="browse-menu">
        <button id="browse-orbits" type="button" aria-haspopup="dialog" aria-controls="orbit-gallery" aria-expanded="false">Browse</button>
        <div id="orbit-gallery" role="dialog" aria-label="Browse" inert></div>
      </div>
      <label class="toggle"><input id="path" type="checkbox"> Show path</label>
      <label class="toggle"><input id="tails" type="checkbox" checked> Show tails</label>
      <label class="toggle"><input id="color" type="checkbox"> Colour</label>
      <label id="polygon-controls" hidden>Bodies <input id="count" type="number" min="2" max="99" step="1" value="3"></label>
    </div>
    <button id="theme" type="button" aria-label="Switch to dark mode" title="Switch to dark mode (D)"></button>
  </header>

  <div class="orbit-layout">
    <aside class="orbit-sidebar">
      <nav id="orbit-list" class="orbit-list" aria-label="Orbits" aria-description="Use the Up and Down arrow keys to select an orbit."></nav>
      <nav class="sidebar-links" aria-label="Information">
        <a href="./about.html">About</a>
        <a class="sidebar-references" href="./references.html">References</a>
      </nav>
    </aside>
    <section class="instrument" aria-label="Gravitational simulation">
      <canvas id="plot" role="img" tabindex="0" aria-label="Nine equal masses moving along an eight-petal orbit">
        Animation of the selected Newtonian choreography.
      </canvas>
      <p id="simulation-status" role="status" hidden></p>
    </section>
  </div>`;
  if (orbit) target.dataset.orbit = orbit;
  for (const link of target.querySelectorAll('.sidebar-links a')) {
    link.href = new URL(link.getAttribute('href'), import.meta.url).href;
  }
  await import('./app.mjs');
}

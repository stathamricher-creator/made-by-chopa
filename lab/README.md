# Botanical Lab 0.1

Open `/lab/` after Pages deploy. Six parametric indexed meshes, three detail levels, four material IDs, UV and unit normals. The viewer projects actual 3D triangles with a CPU painter algorithm; it is not a GPU benchmark and not the full flower field. No external dependencies. Run `node lab/botanical-mesh.test.mjs` for numeric regression tests. Main site stays V0.3 until field integration and visual QA pass.

## Field Lab 0.2

`field.html` — separate comparison page. `field-layout.mjs` returns deterministic instances and camera projection. `field-renderer.mjs` provides experimental WebGL2 instanced rendering; `field-viewer.mjs` controls quality comparison, pause and CPU fallback. `node lab/field-layout.test.mjs` checks layouts. Base configuration: 2856 plants, 18 batches; hybrid geometry 470568 triangles (calculated), sprites 5712. GPU validation pending; fallback is not the same rendering. No production integration yet.

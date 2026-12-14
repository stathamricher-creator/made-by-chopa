# Botanical Lab 0.1

Open `/lab/` after Pages deploy. Six parametric indexed meshes, three detail levels, four material IDs, UV and unit normals. The viewer projects actual 3D triangles with a CPU painter algorithm; it is not a GPU benchmark and not the full flower field. No external dependencies. Run `node lab/botanical-mesh.test.mjs` for numeric regression tests. Main site stays V0.3 until field integration and visual QA pass.

## Field Lab 0.2

`field.html` — separate comparison page. `field-layout.mjs` returns deterministic instances and camera projection. `field-renderer.mjs` provides experimental WebGL2 instanced rendering; `field-viewer.mjs` controls quality comparison, pause and CPU fallback. `node lab/field-layout.test.mjs` checks layouts. Base configuration: 2856 plants, 18 batches; hybrid geometry 470568 triangles (calculated), sprites 5712. GPU validation pending; fallback is not the same rendering. No production integration yet.

## Field Lab 0.3 / Optical Atmosphere

`field-shaders.mjs` centralizes GLSL sources, compiled and rendered in native GLES 3.2 software rasterizer. 5768 plants; 18 batches; hybrid 603288 triangles, sprite-only 11536. Improved material response, normals, petal tilt, fog and horizon. See QA.md for actual rendering conditions and limitations; earlier numbers describe 0.2. Browser WebGL2 and target-device tests still required.

## Field Lab 0.4 / Organic Valley & Camera

Compact mid-distance mesh `detail=0`, shuffled depth strata, reversible `cameraFor(..., progress)` with manual timeline scrubber. 5768 plants, 18 batches, 405152 hybrid triangles. Native GLES software renders verified; no real browser GPU or target-device FPS claim. Scroll integration is still pending. Main page unchanged.

## Cinematic Preview 0.6 / Optical Control

`../preview/index.html` — separate full portfolio preview with live field and original interface; `cinematic-controller.mjs` maps scroll to camera progress, handles renderer fallback and reduced motion. Field Lab includes lighting direction, transmission and UV-root occlusion controls (GPU only). Actual native GLES renders and local Chromium Canvas preview tested. Root occlusion is not shadow mapping; main stays V0.3 pending production gates.

## Cinematic Preview 0.8 / Editorial + adaptive runtime

Module contracts: `botanical-mesh.mjs` returns indexed mesh attributes for species 0–5 and detail 0–3; `field-layout.mjs` owns deterministic instance data, grouping and camera projection; `field-shaders.mjs` exports GLSL sources; `field-renderer.mjs` exposes `createRenderer(canvas,groups,meshFactory)` with `draw(camera,time,mode,optics)` and `dispose()`; `cinematic-controller.mjs` owns scroll state, renderer lifecycle, adaptive DPR and fallback; `preview/experience.mjs` controls menu, navigation and motion preference; `preview/experience.css` owns the editorial design. Main remains V0.3. Current candidate uses 8968 plants and 18 batches. CI runs numerical and actual Chromium WebGL2 tests using SwiftShader software graphics, not physical iPhone hardware.

## 0.8 architecture contracts

- `botanical-mesh.mjs`: deterministic indexed geometry, typed positions/normals/UV/materials/indices; 4 detail levels.
- `field-layout.mjs`: field instance list + grouping, camera and pure projection.
- `field-shaders.mjs`: shared GLSL ES vertex/fragment strings.
- `field-renderer.mjs`: `createRenderer(canvas,groups,meshFactory)` → `{draw(cam,time,mode,optics),dispose()}`; modes hybrid/near/sprites; reports submitted draw counts and triangle counts.
- `cinematic-controller.mjs`: `scrollState`, `qualityStep`, DOM mounting; owns RAF/resize, GPU fallback/restoration, DPR, scene diagnostics. Does not manage portfolio content.
- `preview/experience.css` and `preview/experience.mjs`: presentation/navigation, disclosures, motion preference; communicate with scene via data-motion and scene-motion-change. Core content remains in preview/index.html.
- `tests/browser_smoke.py`, three numeric tests, `.github/workflows/portfolio-qa.yml`: verified CI on Ubuntu 24.04. `tests/capture_cases.py` is read-only against external public repositories, writes only own case snapshots.

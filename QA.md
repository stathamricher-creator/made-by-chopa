# QA V0.2

Chromium headless, 14.12.2026. Проверена видимость цветочного поля по снимкам, отсутствие горизонтального переполнения, навигация/открытие карточки и брифа на мобильном.

| Режим | Размер | Результат |
|---|---|---|
| Desktop | 1440×810 | Canvas 2D, цветы видны, без ошибок JS |
| Mobile viewport | 390×844 | Canvas 2D, цветы видны, без ошибок JS |
| Имитация отказа компиляции WebGL | 1280×720 | Canvas 2D, цветы видны, без ошибок JS |
| Все графические контексты отключены | 390×844 | Постер, цветы видны, без ошибок JS |
| JavaScript отключён | 390×844 | Постер, цветы видны |

Ограничение: тестовый Chromium выбрал Canvas 2D и в десктопном режиме, поэтому успешный WebGL-рендер и переключение с реально активного GPU-контекста отдельно не подтверждены. Тест мобильного размера не заменяет тест на реальном Safari/iPhone. FPS не измерялся.


## QA V0.3 — 14.12.2026

Chromium headless: desktop 1440×810 Canvas 2D; mobile viewport 390×844 Canvas 2D; injected shader compile failure 1280×720 Canvas 2D; all graphics disabled and no-JS 390×844 poster. No page errors or horizontal overflow in tested scripted modes; project dialog and brief opened on mobile. Bright pixel fraction in bottom 38%: 0.208 desktop, 0.165 mobile, 0.223 injected failure, 0.546 poster, 0.515 no-JS. These are visibility checks, not visual similarity metrics. Native WebGL context unavailable in the test runtime (getContext returned null), so the injection does not exercise active shader failure. GPU, Safari/iPhone, FPS and actual context loss remain unverified. Embedded static poster remains V0.2 fallback. Local tested source and fetched GitHub index matched by length 382942 and FNV-1a UTF-16 2789611106. 

## Beyond Reference — Botanical Lab 0.1 (14.12.2026)

- Geometry numeric tests: 18/18 species × detail combinations; five invalid arguments rejected. Index bounds, finite attributes, unit normals, UVs in [0,1], four material groups, triangle area > 1e-10, petal depth > .05, repeatability. Triangle counts 576–6216; petal depth .1457–.2922 world units.
- GitHub/local source parity (FNV-1a UTF-16): index.html 3039485503 (3938 chars), viewer.mjs 4207977239 (3838), botanical-mesh.mjs 3300910861 (3330).
- Chromium local test used self-contained preview with identical geometry/viewer logic inlined because navigation to local files/localhost was blocked in runtime. 1440×900 / 390×844: nonempty canvas (alpha coverage 8.32% / 11.28%), six species changes, High detail, rotation changes pixels, wire toggle/reset, zero page errors, no horizontal overflow. CPU projection is for inspecting one mesh, not production quality or FPS validation. Screenshot visually inspected for default Alba. All-six visual matrix pending.
- Main index unchanged (blob 46e0a3fb8679aeb8d8637f8eb353fae389f0d29e). Public Pages URL could not be opened from verification environment; deployment, external module MIME, GPU field and Safari remain unverified. No claim of superiority to reference yet.

## Field Lab 0.2 — 14.12.2026

- Six-species CPU viewer contact sheet, local Chromium 1050×750, elevation 65°, Medium, zero page errors. Distinct silhouettes: B03 accepted; visible faceting and overlap artifacts remain. This is not the final material quality.
- Fetched field sources executed in JS sandbox: deterministic layout, all instance values finite, groups preserve count, perspective projection finite for 3 densities and 4 viewport dimensions. Density .25/1/2 = 714/2856/5712 plants; predicted hybrid triangles 117264/470568/935368. Base 2229 white of 2856.
- Mock WebGL2 API: 18 indexed instanced draws for each mode, 2856 instances, 470568 vs 5712 triangles. Mock does not compile shaders, draw pixels, or provide FPS. Null WebGL2 context error handled.
- Mock DOM and Canvas: fallback disables hybrid, reports Canvas, drawImage invoked, pause stops scheduling. Timing from mock is not a measurement. Chromium WebGL2 unavailable even with tested SwiftShader flags. No real GPU shader compilation, field screenshot, context loss on active GPU, or iPhone measurements yet.
- Main V0.3 unchanged. Public Pages and lab URL availability remain unconfirmed. Keep B04/B05/B06/B07/B08 and C tasks open until their visual/technical gates pass.

## Field Lab 0.3 — Optical Atmosphere (14.12.2026)

- Native EGL surfaceless / OpenGL ES 3.2 Mesa 25.0.7-2, llvmpipe LLVM 19.1.7 (software rasterizer), 24-bit depth buffer. GLSL ES vertex and fragment shaders compiled and linked; indexed instanced draws completed with GL_NO_ERROR. Same source shader and layout as GitHub (FNV-1a UTF-16 shader 1400241534, layout 3311141221 including header, botanical mesh 3300910861). Test harness uses same vertex attributes, index buffers, instance stride, projection and uniforms; not execution of browser WebGL wrapper.
- Base 5768 instances: 128 near + 440 mid + 5200 far, 18 batches. Hybrid 603288 triangles, sprite-only 11536. Both modes rendered at 1440x810, 390x844, 844x390, 1920x1080 and 1280x720 with x=.30,y=2.22 camera. Main comparisons use identical camera and layout. Bright pixel fraction maxRGB>80 in final hybrid: .1446 desktop, .1481 portrait, .1475 landscape, .1440 full HD. Visibility check only, not a quality score.
- Single-frame software glFinish observations 395.02/54.97/308.22/309.36 ms hybrid at listed first four sizes, 6.68/4.11/4.4/9.42 ms sprites. Includes driver initialization/compilation and uncontrolled CPU overhead; not benchmark, not FPS, not target device evidence. Do not compare these as reliable performance metrics.
- Visual inspection 1440x810: actual petal folds, separate leaves and cores, right ridge above left; far field still banded, needs more organic distribution, lighting needs final polish. C01/C03 acceptance is for lab baseline only, not final scene. C02 and B04/B05 remain open; browser WebGL2 context unavailable locally. No Safari/iPhone, deployment, actual browser dynamic resizing or production integration confirmed.

## Field Lab 0.4 — Organic Valley & Camera

- Source parity local/GitHub FNV-1a UTF-16: botanical-mesh.mjs 4260352470 (3434 chars), field-layout.mjs 3356335955 (2297 chars). Shared GLSL unchanged from 0.3. Native EGL harness uses compact mid mesh, same attributes, instance stride and camera uniforms.
- 24 combinations species/detail 0–3: finite positions, valid indices, normalized normals, nonzero triangle area. Compact triangle counts by species: 172/188/172/204/188/220. Three densities × four viewport sizes × five progress values: deterministic layout, finite projection for every plant.
- GLES 3.2 Mesa llvmpipe: compiled/linked; GL_NO_ERROR in both modes. 5768 instances, 18 draws, 405152 hybrid triangles, 11536 sprite triangles. Previous hybrid 603288, reduction 32.84% (triangle count, not FPS). 1440×810 / 390×844 base renders; desktop progress .5/1 renders. Visible pixel fraction maxRGB>80: base .1424/.1502, desktop mid .1315, end .1702. Software timing not a target-device benchmark. Near flower geometry unchanged; randomized placement changes mid/far composition. Remaining horizon bands and material quality require more work.
- Fetched actual viewer source tested in JS with mock DOM/Canvas and reduced motion: timeline 0→1→.5→0, reset correct, 5482 drawImage calls across 4 frames, no queued RAF afterward. No real browser interaction or physical GPU measurement. Main V0.3 remains unchanged.

## Cinematic Preview 0.6 — Optical Control (14.12.2026)

- Source parity local/GitHub FNV-1a UTF-16: field-shaders.mjs 2390584556 (3761), field-renderer.mjs 3120093700 (3849), cinematic-controller.mjs 3345890454 (5497), preview/index.html 3637170380 (374129). Layout and mesh unchanged (see 0.4). Inlined same source modules for local Chromium verification because public GitHub access unavailable in local runtime.
- Native EGL / GLES 3.2 Mesa llvmpipe: shader compile/link, all four optical variants at 1440×810 and 390×844, GL_NO_ERROR. Same 405152 hybrid triangles, 18 batches. Front light, back light, back light without transmission, front light without root occlusion. Pixel fraction maxRGB>80 desktop: .1405/.1257/.1083/.1424; mobile: .1482/.1301/.1092/.1502. Confirms material change, not visual superiority or FPS. UV-root occlusion is an approximation, no inter-object shadow map. Highlight shoulder is not bloom.
- Actual Chromium headless preview with inlined modules: Canvas2D fallback selected desktop/mobile, zero page errors, no horizontal overflow. Scroll progress desktop .501→1→0, mobile .5→1→0. Reduced motion 0→0→0. Hero arrow navigated to #works, reverse scroll returned to start, resize desktop→mobile and landscape worked. Mobile project dialog and brief opened. All contexts disabled: independent poster opacity=1. No-JS: hero and poster visible. Tested actual browser interaction and local screenshot, not physical iPhone or GPU FPS.
- The full preview is a separate path /preview/. Main unchanged; still no confirmed public deployment. GPU/WebGL2 browser tests and comparison of motion to the long reference remain necessary.

## Cinematic Preview 0.8 — Editorial and CI (14.12.2026)

GitHub Actions Portfolio QA run 49276511185, head a46f4acb424c178d199bd16f90b6b7b4df097808: completed success. Geometry 24 profiles/details, layout 3 densities × 4 viewports × 5 timeline positions, scene state bounds passed. Actual Chromium WebGL2 (SwiftShader software renderer) at 1440×810, 390×844, 1920×1080, 844×390; context loss and restore passed. Browser smoke also verified scroll reversal, responsive menu, Escape, project dialog, service disclosure, brief dialog, motion control, no-JS and forced no-context poster. Screenshots retained: https://github.com/stathamricher-creator/made-by-chopa/actions/runs/49276511185/artifacts/16746010586 . First CI run failed due to Playwright/Ubuntu 26.04 incompatibility; pinning Ubuntu 24.04 resolved it. Current preview has 8968 plants, revised distant distribution, responsive editorial UI, five service disclosures with prices on request, and source repository links to actual projects. Physical GPU FPS, Safari/iPhone, public Pages and actual case screenshots/contact delivery remain unverified. Main unchanged. No claim of superiority to reference.

## Cinematic Preview 0.8 — Editorial & Runtime

- Local Chromium 1440×810 / 390×844 (Canvas fallback): new hero, mobile navigation menu with Escape/focus, case dialog focus return, five native service disclosures with contact anchor, brief dialog, manual pause, no horizontal overflow, zero page errors. No-JS hero/services remain visible. System font stack, no font files distributed. Local preview snapshot includes dense layout and shader 0.8; subsequent repository case-name correction and diagnostics are separately versioned.
- GitHub Actions Portfolio QA first run 49275748258: numeric tests passed; browser install failed because ubuntu-latest became 26.04, incompatible with pinned Playwright. Fixed by pinning ubuntu-24.04. Run 49275907411 (0.7) and run 49276511185 (0.8 density/metadata) completed successfully. Logs explicitly report desktop webgl2, mobile webgl2, fullhd webgl2, landscape webgl2, context loss and restore passed. This is headless Chromium with SwiftShader flags, not physical GPU or Safari. Browser checks include scroll/reverse, modal, services, brief, poster/no-JS. Artifacts: https://github.com/stathamricher-creator/made-by-chopa/actions/runs/49276511185/artifacts/16746010586 . Extended touch, real rotation and settled RAF test run 49277090394 pending.
- Field 0.8: 8968 plants (128/440/8400), 18 batches, 411552 hybrid triangles vs 405152 before (+1.58%), extra billboards dispersed over continuous depth, rotated silhouettes. EGL/GLES 3.2 software compiled/linked, GL_NO_ERROR. Front bright pixels >80 maxRGB fraction .2230 desktop/.2356 portrait; old 0.6 front .1405/.1482. Not a quality score or FPS metric. Near geometry unchanged. Native frame inspection still shows stylized distant sprites; no claim of photorealism or superiority to reference.
- Verified both public case repository identities through GitHub: БУХ-ИННОВАЦИЯ, ATELIER NOIR demo. Do not equate source URLs with verified live deployments. Case capture job 49276926992 pending. No new contact endpoint added; brief copy only. F07 remains open.
- Public Pages URL not confirmed. Main V0.3 remains unchanged. Real device, final reference recording, contact shadows, bloom, image review, accessibility and performance gates remain open.

- Case captures run 49276926992 succeeded and committed four JPG assets. Manifest records source commit and title. All four captures opened and inspected via GitHub binary retrieval: genuine desktop/mobile screens, no blank pages. External browser requests were blocked during capture. Cards and modal now reference actual assets; new CI tests check naturalWidth. Screenshot of new composed cards still pending.
- Expanded QA run 49277090394 failed at settled paint assertion. It waited for rounded displayed 1.000 rather than actual camera settling; under slow software WebGL extra settling frames were possible. Controller now reports exact sceneActive; tests wait for false before measuring paint count. Added touch/rotation/reduced-motion path and image load tests. Do not treat pending rerun as success. Superseded QA runs now canceled.

- Expanded QA rerun 49277749525 (head 005aeae70adf98e58dc3e213d7a1a2abd6466682) completed successfully; numeric and browser regressions both passed. Job 151612274803 logs confirm WebGL2 on desktop/mobile/fullhd/landscape and successful context loss/restore. Current smoke suite includes actual case image loads, case focus return, touch, rotation, reduced-motion interactions and exact settled-paint stop. Nine screenshot files uploaded: https://github.com/stathamricher-creator/made-by-chopa/actions/runs/49277749525/artifacts/16748385969 . Composed screenshots not yet visually inspected in this run; physical device and final performance/accessibility gates remain open.

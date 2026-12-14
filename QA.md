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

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

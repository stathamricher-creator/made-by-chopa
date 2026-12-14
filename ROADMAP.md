# MADE BY CHOPA — BEYOND REFERENCE / Master Roadmap

Дата: 14.12.2026. Базовая версия: V0.3. Цель: сначала достичь визуального уровня 43,93-секундного референса, затем превзойти его по наблюдаемым параметрам и добавить измеримые инженерные преимущества. Ориентир — уровень award-quality, не обещание награды. Не копировать чужие логотипы, работы или исходные материалы.

## Аудит видео

| Время | Наблюдаемое в видео | Направление реализации |
|---|---|---|
| 0–2 с | Чёрный кадр, затем появляется сцена | Мягкое вступление без задержки доступности контента |
| 2–8 с | Цветочная долина, светлые лепестки, тёмное небо, крупный заголовок, изменение перспективы | Глубина, разномасштабность, индивидуальная ориентация, плавная камера |
| 8–12 с | Поле поднимается/перетекает над заголовком, переход к работам | Scroll-driven переход без смены фоновой системы |
| 12–18 с | Три карточки работ; активная карточка визуально приподнимается, круглая кнопка | Превью реальных кейсов, hover/focus/touch, глубина и слои |
| 18–26 с | Таблица услуг и цен, тонкие горизонтальные линии, полупрозрачность | Читаемая таблица, адаптивность, собственные услуги и цены |
| 26–32 с | Четыре нумерованных шага с линией сверху | Четырёхколоночная композиция, адаптация и акценты |
| 32–39 с | Большой заголовок «есть проект?», светлые кнопки, тёмное поле | Финальный CTA, рабочие ссылки, непрерывный фон |
| 39–43,93 с | Заставка TikTok | Не относится к сайту, исключить |

Точная реализация исходной графики, гарнитура и параметры камеры по записи не установлены. Ниже — инженерные решения для приближения, а не утверждения о коде оригинала.

## Критерии превосходства и gates

- GATE 1 — Reference parity: совпадает характер композиции, масштаба, движения и переходов на контрольных кадрах 2/8/10/14/22/30/36 с. Это не пиксельная копия.
- GATE 2 — Signature: объёмная ботаника, материал, оптика, реакция на пользователя и собственная режиссура. Оценка по парным кадрам и записи; владелец подтверждает эстетическую сторону.
- GATE 3 — Product: только реальные проекты, доступные взаимодействия и рабочие контакты.
- GATE 4 — Engineering: целевые 60 FPS (16,7 мс на кадр), p95 ≤ 25 мс на согласованных устройствах, LCP ≤2,5 с / INP ≤200 мс / CLS ≤0,1, адаптивное качество. Это цели, не текущие замеры. Видеозапись референса не доказывает его FPS, доступность или метрики, поэтому превосходство по этим параметрам измеряем по собственным критериям.
- Релиз блокируют: пустой фон, нерабочие контакты, критические ошибки, недоступная навигация и отсутствие подтверждённой публичной версии.
- Архив прежней карты: `ROADMAP-v03.md`. 10/40 прежних задач — базовый результат, не автоматически закрытые новые задачи. Стабильная ветка main; лаборатория отдельно. Статусы: [x] проверено, [ ] открыто, частичная реализация отмечена в журнале. Визуальные пункты закрываются только после скриншота/видео, инженерные — тестом. Скиллы Taste/UI UX Pro Max/Hallmark применять только при доступе к их реальным инструкциям.

## 64 задачи / 8 пакетов

### A. Foundation & reference fidelity — Надёжная основа и эталон
- [x] **A01** Зафиксировать аудит 43,93 с, семь контрольных кадров и исходную V0.3; сохранить прежний план без потери истории. **Приёмка:** Аудит и архив доступны в репозитории; сравнение ведётся с одной версией.
- [x] **A02** Определить критерии превосходства и бюджет производительности, отдельно desktop и mobile. **Приёмка:** Публичные критерии и пороги; неизвестные свойства референса отмечены.
- [x] **A03** Сохранить стабильную HTML-версию без CDN, доступный контент и статический резерв. **Приёмка:** Контент и цветы видны при no-JS/без GPU.
- [x] **A04** Развести стабильный сайт и экспериментальную сцену. **Приёмка:** Лаборатория доступна отдельным путём и не ломает главную.
- [x] **A05** Модульная архитектура рендера, камеры, данных и интерфейса. **Приёмка:** Независимые модули с документированными контрактами.
- [x] **A06** Управление жизненным циклом canvas, visibility, resize, context loss. **Приёмка:** Нет дублированных циклов RAF; восстановление после потери контекста.
- [x] **A07** Автоматические проверки JS, WebGL, адаптивности и no-JS. **Приёмка:** CI с отчётом и скриншотами.
- [x] **A08** HTTPS Pages, корректный путь проекта, стабильный rollback. **Приёмка:** Публичный URL и версия подтверждены; предыдущий релиз восстанавливается.

### B. Botanical Geometry — Настоящая 3D-ботаника
- [x] **B01** Создать независимый процедурный генератор объёмных лепестков, нормалей и UV/атрибутов. **Приёмка:** Валидные треугольники, объёмный изгиб; численные тесты.
- [x] **B02** Создать стебли с изгибом, листья и сердцевины как отдельные 3D-поверхности. **Приёмка:** Проверка геометрии, разные материалы и отсутствие NaN.
- [x] **B03** Шесть характеров цветов: число лепестков, ширина, длина, изгиб и асимметрия. **Приёмка:** Силуэты различимы на рендере крупным планом.
- [ ] **B04** Масштабируемый instanced rendering по видам и LOD. **Приёмка:** Измерения draw calls, треугольников и кадров.
- [ ] **B05** Сравнить спрайты и меши в одинаковой композиции. **Приёмка:** Кадры и замеры; выбрать гибрид по качеству.
- [ ] **B06** Натуральное распределение цветов по долине, свободный передний план. **Приёмка:** Сопоставление кадров 2/4/6/8 с; без хаотичных кластеров.
- [x] **B07** Разнообразить наклоны, высоту, возраст цветка, ориентацию. **Приёмка:** Детерминированная сцена без повторяющегося паттерна.
- [x] **B08** Стабильная проекция при resize/orientation и гибрид дальнего плана. **Приёмка:** Тесты 390×844, 1440×810, 1920×1080 и поворота.

### C. Optical Atmosphere — Свет, материалы и глубина
- [x] **C01** Основной направленный и рассеянный свет, холодное небо. **Приёмка:** Читаемая объёмная форма без пересветов.
- [x] **C02** Материал лепестков с мягким просвечиванием и градиентом. **Приёмка:** Визуальная проверка при смене ракурса.
- [x] **C03** Материалы сердцевин, стеблей и листьев. **Приёмка:** Разные отклики света, без пластикового блеска.
- [x] **C04** Окклюзия и контактные тени без избыточной стоимости. **Приёмка:** Сравнение с/без эффекта.
- [x] **C05** Туман по глубине и плавное затухание дальнего поля. **Приёмка:** Тёмный горизонт без плоской стены.
- [x] **C06** Контролируемый bloom и тонмаппинг, без белой каши. **Приёмка:** Светлые лепестки сохраняют детали.
- [x] **C07** Локальный световой акцент на главном кадре. **Приёмка:** Читаемость заголовка и фокуса.
- [x] **C08** Собственная световая палитра и эталонные кадры. **Приёмка:** Сравнительный визуальный отчёт.

### D. Cinematic Direction — Режиссура и движение
- [x] **D01** Вступление с темноты, без блокировки первого взаимодействия. **Приёмка:** Заголовок и поле проявляются плавно; reduced-motion.
- [x] **D02** Камера: инерция, мягкая перспектива, ближний/дальний параллакс. **Приёмка:** Без скачков и чрезмерной тряски.
- [ ] **D03** Поле ветра, несинхронное движение и упругость стеблей. **Приёмка:** Видимая естественная динамика на крупном плане.
- [x] **D04** Реакция цветов на курсор и касание без помех прокрутке. **Приёмка:** Зона влияния, мягкое затухание, touch QA.
- [ ] **D05** Режиссура перехода 8–12 с: поле поднимается и раскрывает работы. **Приёмка:** Сопоставление записи с эталоном.
- [x] **D06** Обратимая scroll timeline и переходы по якорям. **Приёмка:** Прокрутка назад, быстрые скроллы и resize без рывков.
- [ ] **D07** Свет и композиция поля по секциям, непрерывность сцены. **Приёмка:** Контраст текста, без визуального шума.
- [x] **D08** Оригинальная финальная кульминация у CTA. **Приёмка:** Видеозапись полного прохода; не копировать TikTok-заставку.

### E. Editorial Interface — Дизайн и типографика
- [ ] **E01** Выбрать легальную гарнитуру, оптические размеры и кириллицу. **Приёмка:** Проверка лицензии и читаемости.
- [x] **E02** Настроить hero по контрольным кадрам и сделать собственную композицию. **Приёмка:** Сравнение desktop/mobile.
- [x] **E03** Премиальная шапка, навигация, состояния кнопок. **Приёмка:** Клавиатура, touch, scroll.
- [ ] **E04** Сетка, ритм отступов, дизайн-токены и контраст. **Приёмка:** Аудит всех секций.
- [x] **E05** Интерактивная таблица услуг без выдуманных цен. **Приёмка:** Мобильная раскладка и понятный CTA.
- [x] **E06** Четыре этапа работы с собственной графической подачей. **Приёмка:** Сканируемость и адаптация.
- [x] **E07** Система микровзаимодействий и деликатных эффектов. **Приёмка:** Hover, focus, active, reduced motion.
- [ ] **E08** Финальный CTA, подвал и единый язык бренда. **Приёмка:** Проверка всех состояний и ссылок.

### F. Portfolio Experience — Презентация реальных работ
- [ ] **F01** Подключить проверенные ссылки на реальные проекты. **Приёмка:** Нет битых URL, ложных кейсов и заявлений.
- [x] **F02** Подготовить настоящие скриншоты проектов и адаптивные обложки. **Приёмка:** Оптимизированные изображения и alt.
- [x] **F03** Пространственные карточки с устройствами/слоями. **Приёмка:** Визуальное качество выше базовых макетов.
- [x] **F04** Интерактив карточек: фокус, hover, touch и стрелка. **Приёмка:** Доступность и отсутствие прыжков.
- [ ] **F05** Детальные кейсы: задача, решение, функционал, результаты только при наличии доказательств. **Приёмка:** Реальные факты, рабочие ссылки.
- [x] **F06** Навигация по кейсам и возврат в портфолио. **Приёмка:** Сохраняется положение и фокус.
- [ ] **F07** Контакты и бриф с реальным маршрутом отправки. **Приёмка:** Проверка успешного и ошибочного сценариев; без фиктивной отправки.
- [ ] **F08** Проверить клиентский путь от первого кадра до обращения. **Приёмка:** Нет тупиков; содержательный UX-отчёт.

### G. Performance & Accessibility — Скорость, iPhone, доступность
- [ ] **G01** Отдельная мобильная режиссура, safe-area и динамический viewport. **Приёмка:** Реальные Safari/iPhone, portrait/landscape.
- [ ] **G02** GPU/CPU профилирование и масштабирование DPR/LOD. **Приёмка:** Протокол измерений на устройствах.
- [x] **G03** Ограничение нагрузки в фоне, пауза анимаций вне видимости. **Приёмка:** Нет лишнего RAF и утечек.
- [ ] **G04** Адаптивные уровни качества и стабильная частота кадров. **Приёмка:** Цель 60 FPS на согласованных устройствах, p95 frame time измерен.
- [x] **G05** Аварийная деградация WebGL→Canvas→poster, context restore. **Приёмка:** Реальный тест потери контекста, no-JS.
- [ ] **G06** WCAG 2.2 AA: контраст, клавиатура, семантика и focus. **Приёмка:** Авто- и ручной аудит; исключения задокументированы.
- [x] **G07** Reduced motion и сохранение полной функциональности без анимации. **Приёмка:** Проверка всех ключевых взаимодействий.
- [ ] **G08** LCP ≤2,5 с, INP ≤200 мс, CLS ≤0,1 как цели; вес и загрузка. **Приёмка:** Лабораторные замеры с условиями, затем полевые данные при наличии.

### H. Release & Quality Gates — Сравнение и выпуск
- [ ] **H01** Матрица сравнения с эталоном по композиции, геометрии, свету, движению, интерфейсу и содержанию. **Приёмка:** Кадры 2/8/10/14/22/30/36 с.
- [ ] **H02** Тесты полного маршрута Chromium, Firefox, WebKit. **Приёмка:** Отчёт, ошибки устранены или явно отмечены.
- [ ] **H03** Ручной тест iPhone, Android и desktop. **Приёмка:** Устройства, FPS и скриншоты.
- [ ] **H04** SEO, favicon, соцпревью, метаданные и лицензии. **Приёмка:** Проверка assets и ссылок.
- [ ] **H05** Security/privacy: формы, внешние ссылки, зависимости и секреты. **Приёмка:** Нет секретов; минимизация данных.
- [ ] **H06** Сравнительная запись финального сайта и независимая оценка владельца. **Приёмка:** Нет подмены качества количеством задач.
- [ ] **H07** Релиз через Pages, проверка HTTP/HTTPS, smoke test и rollback. **Приёмка:** Публичная версия подтверждена.
- [ ] **H08** Финальная полировка после тестов, релизный отчёт и список ограничений. **Приёмка:** Согласованные визуальные и технические критерии, без недоказанных обещаний.

## Очерёдность

A → B/C совместно → D → E/F → G непрерывно → H. Первая итерация: A04, B01, B02 — настоящая геометрия, без замены проверенного рендера до визуальной валидации. Не начинать декоративные эффекты раньше формы и света. Следующая итерация — B03/B04/B05: форма всех видов, WebGL2 инстансинг, тестовый рендер и сравнение со спрайтами.

## Журнал

14.12.2026: утверждена новая цель, аудит и критерии сохранены. 2/64 закрыто по документации; прежние 10/40 сохранены в архиве. Остальные статусы после проверок.

14.12.2026 — Botanical Lab 0.1: A03 — неизменённый index.html V0.3 с проверенным ранее резервом (см. QA V0.3); A04 — отдельный lab/index.html, главная не менялась; B01/B02 — 6 параметрических типов × 3 уровня детализации, 18/18 численных тестов: координаты, UV, нормали, индексы, невырожденные треугольники, объёмный изгиб и 4 материала. Проверены 5 некорректных входов. Геометрия от 576 до 6216 треугольников на экземпляр. Исходники лаборатории сверены с GitHub по длинам и FNV-1a. В Chromium проверена локальная сборка HTML со встроенными модулями на 1440×900 и 390×844: отображение, 6 переключений, High, изменение ракурса, сетка, reset, отсутствие ошибок и горизонтального переполнения. B03 частично: формы готовы, требуется отдельная визуальная матрица всех форм. Доступ к Pages и HTTP-модули на хостинге не подтверждены (A08 открыт). CPU viewer только для одиночного экземпляра; массовый GPU-рендер B04 не реализован. Итого 6/64 по новой карте.

14.12.2026 — Field Lab 0.2: B03 закрыт по визуальному критерию различимости шести силуэтов: локальный Chromium, ракурс 65°, Medium; контактный лист из шести кадров. Фасеточность и перекрытия ещё требуют улучшения на этапе C. B04/B05 частично: `lab/field.html`, `field-layout.mjs`, `field-renderer.mjs`, `field-viewer.mjs`; WebGL2 instancing, глубинный тест, LOD0/1 mesh, LOD2 sprite, переключатель all-sprites, CPU fallback. База 2856 растений: 96/360/2400; 18 групп, 470568 треугольников hybrid против 5712 sprites — расчёт и тест API mock, не измерение FPS. B06/B07 частично: стратифицированная раскладка с jitter, параметры возраста/наклона/поворота, 3 плотности × 4 viewport в численном тесте; сравнение с кадрами и проверка визуальных повторов ещё нужны. C01–C03 частично: начальные GLSL-материалы, двустороннее освещение и туман; фактическая компиляция и GPU-кадры не подтверждены. A05/A06 частично: отдельные модули, один RAF, пауза и fallback проверены на mock DOM; основная страница не изменена. 7/64. Следующий приоритет: реальный WebGL2 smoke test, кадры гибрид/спрайты и оптимизация бюджета; B04/B05 не закрывать без этого.

14.12.2026 — Field Lab 0.3 / Optical Atmosphere: C01/C03 приняты по локальным кадрам OpenGL ES 3.2 Mesa llvmpipe: направленный и рассеянный свет, холодный фон, отдельные материалы сердцевины, стебля и листьев. Введены корректировка нормалей при масштабировании и изгибе, наклон к камере, имитация просвечивания лепестков, жилки, сглаживание краёв спрайтов, ослабление тумана. C02/C05 частично: имитация просвечивания есть, требуется отдельная проверка материала при изменении направления света; плотность дальнего поля повышена, дальнейшая визуальная полировка обязательна. B04/B05 существенный прогресс: реальные компиляция, линковка и instanced draw в GLES 3.2 (программный llvmpipe, не WebGL2-браузер и не физический GPU). 5768 растений (128/440/5200), 18 групп, 603288 треугольников hybrid против 11536 sprites. Рендеры 1440×810, 390×844, 844×390, 1920×1080 и дополнительный смещённый ракурс 1280×720. Кадры одинаковой раскладки подтверждают преимущество гибрида по форме ближних цветов; гибрид — кандидат, окончательный выбор по FPS на устройствах. B06/B07/B08 частично: изменены плотность, асимметрия горизонта, размер цветов, проверены статические аспекты; браузерный resize/orientation и сравнение всех кадров референса не завершены. Итого 9/64. Главная V0.3 сохранена. Следующий приоритет: уменьшить нагрузку LOD1, реальный WebGL2 smoke, устранить заметные полосы дальнего поля, проверить передачу света и начать scroll-driven камеру.

14.12.2026 — Field Lab 0.4 / Organic Valley & Camera: B07 принято: фиксированный seed, независимые страты глубины/ширины со случайной перестановкой среднего и дальнего плана, индивидуальные высота/возраст/наклон/поворот. Рендер 1440×810 показывает менее регулярные ряды; отдельные полосы горизонта ещё заметны, B06 остаётся открытым. B04/B05/G02/G04 частично: новый компактный LOD detail=0, 172–220 треугольников на цветок среднего плана; ближний LOD не изменён. 5768 растений, 18 batches, 405152 треугольника вместо 603288 (−32,84%), all-sprites 11536. EGL/GLES 3.2 software: компиляция/линковка успешны, кадры 1440×810 и 390×844, GL_NO_ERROR. 24/24 комбинаций вида и детализации прошли численные проверки. 3 плотности × 4 viewport × 5 позиций камеры — конечные координаты, одинаковый seed. D02/D05/D06 частично: плавная обратимая cameraFor(progress), движение камеры вперёд и наклон вниз; кадры 0/0.5/1 показывают подъём поля и освобождение нижней зоны. Ползунок Field Lab подключён, mock DOM/Canvas проверил 0→1→0.5→0 и отсутствие лишнего RAF в reduced motion. Это пока ручная шкала, не scroll-driven переход главной. Главная V0.3 не изменена; реальные WebGL2/FPS/Safari и Pages остаются открыты. Итого 10/64. Следом: WebGL2 browser smoke, визуальное приближение дальнего плана, затем интеграция scroll timeline и контроль референса.

14.12.2026 — Cinematic Preview 0.6 / Optical Control: C02 закрыт на уровне лаборатории: регулируемое направление света, имитация просвечивания лепестков и контроль отключения; фронтальный/контровой свет и ablation-кадры отрисованы в GLES 3.2 software. C04 частично: локальное затенение основания лепестка по UV (псевдоокклюзия), не полноценные контактные тени между объектами. C06 частично: ограничение ярких участков, без bloom. D06 принят для логики отдельного полноэкранного preview: обратимый scroll-driven progress, демпфирование, якорь работ, быстрые переходы и изменение viewport проверены в Chromium на Canvas. D01/D02/D05/D07 частично: новый фон на всех секциях, мягкое проявление, единая камера, подъём поля и затемнение; необходимо сравнить полную запись с референсом и провести GPU-проверку. `preview/index.html` сохраняет весь интерфейс V0.3 и независимый постер; `lab/cinematic-controller.mjs` подключает новую сцену, Canvas fallback и reduced motion. Проверены десктоп 1440×810, мобильный 390×844, landscape 844×390, отсутствие графических контекстов и JS; диалоги и бриф работают. Main V0.3 не изменён. Pages и фактический WebGL2 на устройствах ещё не подтверждены. Итого 12/64. Следом C04–C06 (тени/атмосфера), D01–D05 (референсная кинематография), E01–E03 (типографика и адаптивная композиция); B04/B05 остаются открыты до замеров GPU.

14.12.2026 — Cinematic Preview 0.8: 18/64 accepted. A05 module contracts documented; A06/G05 actual Chromium context loss→Canvas→WebGL2 restore plus no-JS/poster; A07 successful GitHub Actions numerical and browser suite with screenshot artifacts; B08 four viewport dimensions and earlier dynamic resize verification; E05 five interactive service disclosures, price on request and CTA, mobile smoke. New editorial interface, responsive menu, animation pause, adaptive DPR/near-only geometry, 8968-plant continuous-depth layout, varied distant bloom silhouettes, verified source repository links. CI run 49276511185 success. Remaining visual, target device performance and release gates stay open; no physical GPU benchmark or public Pages confirmation. Main V0.3 remains unchanged.

14.12.2026 — Cinematic Preview 0.8 / Editorial & Runtime: 22/64 приняты по текущей карте. A05 — отдельные модули сцены, геометрии, шейдеров, рендера, контроллера и UI; контракты в lab/README.md. A06/G05 — сохранение оригинального GPU-canvas, Canvas fallback, повторная инициализация при contextrestored; реальный Chromium/WebGL2 в GitHub Actions успешно потерял и восстановил контекст. A07 — workflow Portfolio QA, numeric/browser/no-JS, скриншоты; прогоны 49275907411 и 49276511185 успешны. C05 — скорректирована плотность/экстинкция: 8968 растений, 18 batches, 411552 треугольника hybrid; кадры GLES 1440×810 и 390×844, менее пустой средний план, тёмный неоднородный горизонт. D01 — неблокирующее вступление .95 с и reduced-motion CSS; E02 — новая редакционная композиция первого кадра, проверены локальные desktop/mobile screenshots; E05 — пять доступных details/summary без придуманных цен, рабочий переход к брифу; F06 — локальный browser test открытия/закрытия кейса с восстановлением фокуса. E03/E04/E06/E07/E08/F01/F03/F04/F05/G01/G02/G03/G04/G06/G07/H04 частично: мобильное меню, семантика, пауза, репозиторные ссылки, актуальные названия проектов, адаптивный DPR/near-only LOD, остановка settled RAF, метаданные, favicon; расширенная CI-проверка 49277090394 в работе. Автоматический захват реальных обложек из публичных исходников в отдельном workflow 49276926992, результат ещё не подтверждён. Не закрывать F02 до проверки фактических кадров. B04/B05 остаются открыты до замеров кадра на целевых устройствах; B08 до динамической GPU rotation QA. C04/C06 полноценные тени и bloom ещё не готовы. A08/H07: публичный Pages URL из этой среды недоступен, деплой не подтверждён. F07: не задан подтверждённый контакт для отправки. Главная V0.3 намеренно не заменена; preview 0.8 доступен в репозитории. Следующий пакет: принять результаты CI и case captures, интегрировать проверенные обложки, реальный bloom/тени, D02–D08, E/F/G/H; блокеры не маскировать и не закрывать непроверенные задачи.

14.12.2026 — Portfolio case capture: workflow 49276926992 success, four actual JPEG screenshots (desktop and mobile) generated from public repository commits db3ac17f91a7028d2d6d2e296a993584bd930f0a and 12a28032e8e7844293435f3519d02a5e1c613fea. All four visually inspected: correct project pages and readable layout. F02 accepted. Actual assets committed to preview/assets/cases/ with manifest; real desktop/phone cards and dialog images integrated. F03/F04 pending browser screenshot and interactions after integration. Extended QA 49277090394 failed because displayed rounded progress reached 1.000 before exact camera settlement on software GPU. Added explicit sceneActive state and exact wait, then reran; G03 not closed until successful result. Case names corrected from current public sources. B08 was already checked in repository (four browser sizes and earlier Canvas rotation); latest extended dynamic GPU rotation verification still pending. Current count 23/64, no production release yet.

14.12.2026 — Optical candidate 0.9: C06 принято для текущего лабораторного рендера после успешного CI 49279275205 и просмотра реальных сравнительных кадров с/без bloom: мягкое свечение, детали ближних лепестков сохранены; RGBA8 и highlight roll-off, не HDR. 24/64. Добавлены depth-aware contact occlusion, многослойный ветер, пассивная реакция на курсор/касание, режиссура обратимой камеры и отдельный портретный объектив. Проверки ablation и контрольный кадр середины перехода запущены в 49280093418; C04/D02–D05 остаются открытыми. Сравнение исходного видео, ручная проверка физического iPhone и финальная эстетика ещё впереди. V0.3 не изменена. См. QA.md.

14.12.2026 — Nocturnal Gallery 0.10: C04 принято по успешному run 49280093418 и сравнению реальных кадров; контактное затенение на основе глубины, не directional shadow map. 25/64. D02/D03/D04/D05 технически продвинулись (камера, ветер, локальная деформация, midpoint), визуальная приёмка движения и исходного референса остаётся открытой. Дополнительное направление владельца: выразительная неоновая биолюминесценция цветов и крупная премиальная галерея реальных кейсов, параллельно с исходными критериями. Реализованы emission, широкий bloom, контролируемая световая палитра и новый responsive gallery; CI 49281576799 in_progress. C07/C08, F03/F04 и прочие критерии не закрыты без приёмки. Главная V0.3 сохранена.

14.12.2026 — Run 49283010096 success, artifact 16750865104 inspected: D04/E03/F03/F04/G03/G07 accepted for Chromium baseline. 31/64. Actual touch swipe/release, keyboard navigation, gallery geometry and modal focus, visibility pause/resume, reduced-motion brief copy verified. Physical Safari and cross-browser gates remain open. Neon ablation works but frozen full-quality frame shows excessive saturated halo and hero subtitle needs contrast; C07/C08 remain open. Stable V0.3 unchanged.

14.12.2026 — Owner-authorized root promotion 0.10: main index updated in 89d523b, verified 0.10 source 5ed46ed and successful run 49283010096. Runtime assets frozen at release/0.10 (seven matching blob SHAs), four case JPEGs matched verified source, root paths adapted. V0.3 rollback branch rollback/v0.3-20261214 points to 34a2e78. Root is a visual release; public Pages HTTP/HTTPS and real contact delivery not confirmed, A08/H07/F07 remain open. Preview remains independent for 0.11. D02 accepted for existing camera: 1001-point trajectory on three aspects, max adjacent parameter change .00195; near/far horizontal parallax ratio >7.3, existing live forward/reverse/settlement tests and midpoint screenshots. 32/64. No physical FPS claim. 0.11 run 49285586743 failed active feedback: intro animation fill-mode both owned transform; f767b46 changed it to backwards. Desktop subtitle sample p05 15.97 and four-step geometry passed before failure, mobile and remaining checks pending. Portfolio QA 49286401712 and independent Root release QA 49286447625 are running. Do not mark C07/C08/E06/E07 until acceptance.

14.12.2026 — Root release QA 49286447625 completed successfully: actual root path under /made-by-chopa/ rendered in Chromium WebGL2 desktop/mobile, case images and modal/brief/no-JS checks passed. CI job 151642282989 directly fetched public HTTPS https://stathamricher-creator.github.io/made-by-chopa/ and reported HTTP 200 plus expected release/0.10/experience.css marker. Thus public 0.10 is confirmed. Rollback branch root SHA verified equal to old V0.3 blob. Added safe local rollback rendering and strict HTTP/HTTPS live checks in b8bffcd; A08/H07 pending those checks. F07 remains open: brief copy only, no verified contact delivery.

14.12.2026 — 0.11 scoped acceptance: run 49286401712 passed desktop/mobile/fullHD before landscape overflow; artifact 16749644653 downloaded and visually reviewed (hero desktop/mobile, frozen neon vs no-bloom and process desktop/mobile). C07 accepted: sampled subtitle contrast p05 15.97 desktop / 14.74 mobile, minimum sampled 13.67 / 6.53; readable focal composition. C08 accepted: comparison shows controlled lavender/cyan/rose light, less blown out than previous 0.10, petal shape preserved; further art direction welcome, no claim of reference superiority. E06 accepted: 4 readable steps, desktop 4×292px and mobile 2×163px columns, no internal overflow. 35/64. Full suite NOT green: landscape root scrollWidth exceeded innerWidth; hero focal vignette extended beyond narrow viewport, containment fix 1c914dd submitted, needs rerun. E07 remains open until reduced-motion and full regression pass, even though desktop focus/hover/press passed. Public 0.10 remains pinned; 0.11 only preview. Root rollback and HTTP redirect tests pending. No physical device FPS claim.

14.12.2026 — 35/64. C07/E06 приняты по замерам контраста, desktop/mobile геометрии и просмотренным кадрам 0.11 (run 49286401712, artifact 16749644653). Полный QA не пройден из-за overflow Full HD; другие пункты не закрыты. Root QA 49286447625 прошёл desktop/mobile/no-JS; HTTPS публичной Pages не подтверждён. По обратной связи владельца создана cinematic/0.12: самостоятельное вступление, глубина, более выраженный ветер, световые частицы и сохранение glow на пониженном LOD. Приоритет — реальная видеозапись и проверка визуального эффекта, не формальные галочки.

14.12.2026 — 36/64. E07 принято: полный успешный run 49287195664 (desktop hover/focus/press, четыре размера, reduced motion), подтверждено 0.12 run 49287943234/49287943219. Оригинальный референс вновь загружен и просмотрен (18 кадров, 43.93 с). 0.13 оба CI зелёные; сравнение выявило недостаток непрерывности и яркости нижней долины. 0.14 перераспределяет 620 растений в передний план без роста общего числа, усиливает читаемость лепестков; ждёт реальных кадров. Сохраняем приоритет художественного превосходства над количеством галочек. Подробнее QA.md. Публичная 0.10 неизменна.

14.12.2026 — 36/64. 0.14 Director QA passed, real screenshots reviewed; lower foreground now too dense, full QA failed press test. Active cinematic development moved to cinematic/0.15: composition corrected, reversible optical sweep and hover/press fix implemented, new capture and numeric gates. D05/B06 remain open until visual acceptance against source; continue from current branch head, not old 0.13. Public root remains 0.10.

14.12.2026 — 38/64. Public 0.15 confirmed (87b89f3, Pages 49292383146, strict Root QA 49292386061; HTTP→HTTPS 200, rollback restored locally), A08 accepted. 0.16 director 49291871263 passed complete route, original orbital finale captured and inspected; D08 accepted for current baseline, full Portfolio QA still pending. Active branch cinematic/0.16. D05/D07/B06 remain open: early title clipping, dense lower foreground, excessive service background. Final H07/H06 still open. See QA.md.

14.12.2026 — 38/64. Владелец изменил принцип навигации: отказаться от обычной прокрутки страницы в пользу живых сцен, управляемых касаниями. Active candidate cinematic/0.17 (50f0853): пять полноэкранных сцен, drag + inertia, обратный свайп, wheel/keyboard/nav, реакция камеры и света, внутренний скролл длинного содержимого, резерв ?mode=document. Gesture QA 49297814865 and Portfolio QA 49297814745 pending. D05/D07/H06 require actual gesture-driven recording and reference review; public 0.15 unchanged. Continue from 0.17, not the prior scroll-based preview. See QA.md.

14.12.2026 — 38/64. Gesture 0.17 active head b9f1337: first mobile run proved hold/drag/reverse with scrollY=0; mobile nav selector collision fixed. Full-height track replaced by bounded 19vh cinematic depth dissolve after actual screenshot review. Latest QA 49299305918/49299305869 pending; continue from current 0.17 branch head. Root unchanged until successful stage acceptance. No new points counted.

14.12.2026 — 38/64. 0.17 Gesture and Portfolio QA successful (49299305918/49299305869); actual mobile frames reviewed. Root 4cc31fe promotes verified gesture build; live confirmation pending. 0.18 cinematic/0.18 introduces persistent touch wave with GPU deformation/emission and decay; acceptance pending. Continue active 0.18, preserve public rollback. No new roadmap points counted without evidence.

14.12.2026 — 38/64. Public 0.17 confirmed via strict Root QA 49300302278. 0.18 gesture and fallback tests green. Active candidate cinematic/0.19, head 05442e2: electric blue emissive petals, white cores, matching all LODs/Canvas and ripple, GPU color acceptance and mobile capture. Owner requires this palette instead of natural botanical colors. Await QA and visual inspection before promotion.

14.12.2026 — 38/64. Public 0.19 confirmed, 0.20 gesture/portfolio QA green. Active candidate cinematic/0.21 (4880afb): remove both dark hero scrims, raised central terrain, true 3D camera choreography and idle drift, deforming/rotating/blooming petals, two waves and luminous outlines. Fixed initial selector failure, GPU motion ablation and latest mobile/portfolio QA 49307308303/49307308101 pending. No new points counted. Preserve public 0.19 until candidate acceptance.

14.12.2026 — 38/64. Owner approved visible 0.21 improvement but rejected 0.22 chapter motion as vertically emerging sections, insufficient vs reference. 0.22 candidate c0c201a passed Gesture/Portfolio QA 49312145509/49312145548 and isolated review deploy 49315391681 succeeded; not final acceptance. Active branch cinematic/0.23 head 1efb7ad: no vertical panel motion, continuous same-world camera bridge, GPU world-space crest, depth-only optical handoff and removal of inherited document reveals. Test status pending; retain 0.22 review and stable root. D05/D07/H06 remain open. Continue from current 0.23 SHA, not old 0.21.

14.12.2026 — 38/64. Owner clarified final navigation direction: native continuous document scroll, no hero arrow or scene controls, content overlays a permanently interactive fixed flower field. Active candidate cinematic/0.24 at a4f64ba2d24977d88020c3e0f967f8eda99d1b3f supersedes stage-first 0.23. Keep default continuous mode; explicit ?mode=stage and ?mode=document retained for regression. 0.23 Gesture QA passed, Portfolio QA failed browser installation; 0.24 includes install retries and new native-route QA. Do not mark D05/D07 or release gates accepted before screenshots, full CI and owner review. Stable root and review/0.22 unchanged.

14.12.2026 — 38/64. Continuous Meadow 0.24 c851881: Gesture and native meadow QA 49319461819 and Portfolio QA 49319461792 passed; review publication a40ab20 / Pages 49320364848 succeeded. Owner personally confirmed the new continuous architecture as the desired level, noted obsolete flowers flashing on opening, requested next animated process narrative. Active candidate cinematic/0.25 bd476c2 replaces legacy bitmap posters and implements scroll-driven four-stage process diagrams. Preserve reviewed 0.24 and stable root; latest 0.25 checks pending. No new roadmap points counted without gate evidence.

14.12.2026 — 38/64. Owner requests additional roadmap work and review publication. Active cinematic/0.27 058b00a adds F05 case narratives with actual capture assets and pinned source versions, accessible named dialog and focus restoration; includes 0.25 startup poster correction and 0.26 service stories. 0.25 Portfolio QA 49321429005 passed, native-suite acceptance pending at this observation. 0.27 checks 49322475773/49322475669 pending. Owner-requested isolated review only; preserve root and 0.24. No extra gates accepted pending review and verification.

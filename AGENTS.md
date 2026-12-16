# Made by Chopa

В этой ветке текущая версия сайта находится в `preview/`, а код сцены — в `lab/`. В `release/0.10/` лежит архив.

## Навыки проекта

- Для точечных правок используй [$ponytail](.agents/skills/ponytail/SKILL.md). Найди причину, проверь затронутые вызовы, внеси минимальное полное изменение и проверь изменённое поведение. Не смешивай правку с посторонним рефакторингом.
- Для навигации по коду используй [$graphify](.agents/skills/graphify/SKILL.md). Если есть `graphify-out/graph.json`, начни с `graphify def ИМЯ`, `graphify callers ФАЙЛ:ИМЯ` или `graphify query "вопрос" --budget 600`. Сверяй найденные связи с исходниками. Для текста, HTML и CSS используй прямой поиск.

## Локальная карта

Запускай из корня проекта. Если есть `.venv/bin/graphify`, активируй окружение командой `source .venv/bin/activate`. На свежей копии без окружения можно заменить `graphify` в командах ниже на `uvx --from graphifyy==0.9.130 graphify`.

```sh
graphify extract . --code-only
graphify cluster-only . --no-label
graphify def paint2D
```

Первая команда строит карту кода локально. Вторая создаёт интерактивную карту `graphify-out/graph.html` и краткий отчёт. После правок кода обновляй существующую карту через `graphify update .`. Не включай окружение и сгенерированные файлы в публикацию сайта.

Исходники навыков — [Graphify 0.9.130](https://github.com/Graphify-Labs/graphify/tree/8eb5e25e13da200fd8bef51aa07a45626f690acc) и [Ponytail 5.4.0](https://github.com/DietrichGebert/ponytail/tree/4b36f09c2754e7663f93afe1ee8b79b684e59356).

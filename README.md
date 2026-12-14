# Музыкальная карта

`npm i && npm run data:build && npm run dev`

`npm run lint`, `npm test` и `npm run build` проверяют код и сборку.

Что сделано и что дальше: HANDOFF.md

Границы регионов взяты из [Natural Earth Admin 1](https://github.com/nvkelso/natural-earth-vector/blob/master/geojson/ne_10m_admin_1_states_provinces.geojson), [public domain](https://www.naturalearthdata.com/about/terms-of-use/). В src/geo сохранены 83 именованных объекта с кодом RU и упрощённой общей топологией. Выберите область на глобусе или название региона под городом. Насыщенность заливки зависит от числа групп в текущем фильтре.

Поиск работает локально по названию, жанру и городу, например «постпанк из Калининграда». Для Gemini задайте GEMINI_MODEL и GEMINI_API_KEY только на сервере (.env.local или Vercel). Сервер отправляет текст запроса и краткий каталог без контактов. При ошибке остаётся локальная выдача.

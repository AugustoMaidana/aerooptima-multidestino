# AeroOptima Multi-Destino

[![Tests](https://github.com/AugustoMaidana/aerooptima-multidestino/actions/workflows/tests.yml/badge.svg?branch=main)](https://github.com/AugustoMaidana/aerooptima-multidestino/actions/workflows/tests.yml)

Comparador multi-tramo BCN ↔ Argentina (Resistencia/Corrientes) con stopover en São Paulo (GRU), Enero 2027.

- `index.html` + `app.js` – interfaz estática (GitHub Pages); el JS va en `app.js`.
- `tracker.py` – monitor diario de tarifas (SQLite + `data/prices.json` + alertas Telegram).
- `.github/workflows/flight-alerts.yml` – ejecución diaria gratuita en GitHub Actions.

## Secrets (Settings → Secrets and variables → Actions)
`TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID`, `TRAVELPAYOUTS_TOKEN`.


## Versión

La versión actual aparece en la cabecera y en el pie de la web (también la del monitor). Al publicar cambios, súbela a la vez en `package.json`, `app.js` (`APP_VERSION`), `index.html` (`<script src="app.js?v=…">`, para que el navegador no use una versión en caché) y `tracker.py` (`VERSION`): un test comprueba que coinciden.

## Funciones útiles

- ↶ ↷ Deshacer / rehacer (Ctrl+Z, Ctrl+Mayús+Z).
- 💾 Guardar / 📂 Abrir: copia de seguridad del viaje en un archivo `.json`.
- 🎯 Precio objetivo por ruta (campo `target` en `monitor_routes.json`) con aviso de Telegram, y 📊 resumen semanal por Telegram.
- 🧩 Combinador de fechas ida + vuelta (la pareja de días más barata con tu estancia) y 🚦 semáforo comprar / esperar por ruta y mes.
- ✈️ Precios reales en vivo (opcional): con el secreto `SERPAPI_KEY` el monitor consulta Google Flights (SerpApi) para el día exacto de los 8 primeros tramos (cada 2 días), con tope mensual de búsquedas (`SERPAPI_MONTHLY_CAP`, 200 por defecto) y aerolínea/escalas/duración en la web. Sin clave no cambia nada.
- ✅ Plan de vuelos: eliges un vuelo real por tramo y la web calcula el total y la lista «Qué comprar» (copiable). No compra nada.
- 📌 Mínimo mensual: el monitor guarda cada día el precio más barato del mes de cada ruta (tabla `monthly`), con P20 y aviso de Telegram por mínimo nuevo.
- 🗓 Agenda mensual con las fechas de los próximos viajes (guardados y en pantalla).
- 🗂 Mis viajes: hasta 30 viajes con nombre en el navegador, con autoguardado; el monitor vigila los vuelos de todos (y varios meses del calendario por ruta, opción `months` en `monitor_routes.json`).
- 🖨 Imprimir: vista limpia para papel o PDF.
- 📅 Calendario de precios por día con los días más baratos y la tendencia (lo rellena el monitor diario).
- Aviso si los precios del monitor tienen más de 3 días.

## Manual

Tutorial paso a paso: [manual.html](manual.html) (en la web publicada: `/manual.html`).
`monitor_routes.json` define los vuelos que vigila el monitor diario.


## Pruebas

`npm test` ejecuta 200+ pruebas automáticas (funcionalidad, seguridad, rendimiento, accesibilidad y monitor). Detalle en [tests/README.md](tests/README.md).

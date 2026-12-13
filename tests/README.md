# Pruebas automáticas de AeroOptima

Todo se ejecuta sin internet: las CDN (Tailwind, Chart.js, d3, topojson, world-atlas) se sustituyen por copias de `node_modules`.

## Cómo ejecutarlas

```bash
npm install                      # dependencias de las pruebas (una vez)
npx playwright install chromium  # navegador (una vez)
npm test                         # Python + E2E
```

Por separado: `npm run test:py`, `npm run test:e2e` o `tests/run-e2e.sh seguridad` (un solo archivo, por patrón: `calc`, `editor`, `graph`, `monitor`, `perf`, `map`, `security`, `a11y`, `manual`).
Si ya tienes un Chromium instalado: `PW_CHROMIUM=/ruta/a/chrome npm run test:e2e`.

## Qué cubre cada archivo

| Archivo | Qué comprueba |
|---|---|
| `e2e/calc.test.js` | Fórmulas de coste (billetes, maletas, traslados, hotel por habitaciones, horas, riesgo), valores de referencia del Ejemplo Argentina, fechas dd/mm/aaaa, base de aeropuertos |
| `e2e/editor.test.js` | Formulario del viaje, límites de pasajeros/maletas, alternativas, escalas y stopovers (invariante tramos = escalas + 1), todos los medios de transporte, foco al escribir, modo oscuro, laboratorio |
| `e2e/graph.test.js` | Grafo y Dijkstra (óptimo ≤ cualquier alternativa, combinaciones libres, ciclos, sin camino), percentiles, determinismo de la simulación |
| `e2e/monitor.test.js` | Precios del monitor (aplicación, prioridad del precio manual, desactivar), datos corruptos, exportación de `monitor_routes.json` y sincronía con el repo |
| `e2e/security.test.js` | XSS con 13 cargas por 3 vías (enlace compartido, localStorage, prices.json), inyección en `onclick`, contaminación de prototipo, fuzz de 300 modelos, enlaces seguros, hosts contactados, ausencia de secretos y de `eval` |
| `e2e/perf.test.js` | Peso de las páginas, tiempos de cálculo y render, agrupación de renders por frame, fugas de gráficas/DOM |
| `e2e/map.test.js` | Mapa 3D: aviones del mismo tamaño con cualquier zoom, sentido ida/vuelta, estilos de línea, filtros, zoom acotado, ciudades sin coordenadas |
| `e2e/a11y.test.js` | Idioma, nombres accesibles, etiquetas, teclado, contraste WCAG (claro y oscuro), responsive sin scroll horizontal |
| `e2e/manual.test.js` | El manual carga, sus anclas existen y sus cifras coinciden con las de la app |
| `python/test_tracker.py` | `tracker.py`: percentil, validación estricta de rutas, API mockeada, alertas (cuándo sí y cuándo no), Telegram sin filtrar el token, SQL seguro, esquema de salida |
| `python/test_repo.py` | Integridad de `monitor_routes.json`, `prices.json` y la BD; el workflow (permisos mínimos, secretos, sin inyección); búsqueda de secretos en el repo |

## Integración continua

`docs/ci-tests.yml` es un workflow listo para copiar a `.github/workflows/tests.yml` (hay que crearlo desde la web de GitHub: el token de la sesión no puede escribir en esa carpeta).

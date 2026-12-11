# AeroOptima Multi-Destino

Comparador multi-tramo BCN ↔ Argentina (Resistencia/Corrientes) con stopover en São Paulo (GRU), Enero 2027.

- `index.html` – interfaz estática (GitHub Pages).
- `tracker.py` – monitor diario de tarifas (SQLite + `data/prices.json` + alertas Telegram).
- `.github/workflows/flight-alerts.yml` – ejecución diaria gratuita en GitHub Actions.

## Secrets (Settings → Secrets and variables → Actions)
`TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID`, `KIWI_API_KEY` (opcional).

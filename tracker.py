name: Monitor Diario AeroOptima

on:
  schedule:
    - cron: '0 8 * * *'
  workflow_dispatch:

permissions:
  contents: write

jobs:
  track-flights:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-python@v5
        with:
          python-version: '3.11'
      - run: pip install requests
      - name: Ejecutar rastreador
        env:
          TELEGRAM_BOT_TOKEN: ${{ secrets.TELEGRAM_BOT_TOKEN }}
          TELEGRAM_CHAT_ID: ${{ secrets.TELEGRAM_CHAT_ID }}
          TRAVELPAYOUTS_TOKEN: ${{ secrets.TRAVELPAYOUTS_TOKEN }}
        run: python tracker.py
      - name: Guardar snapshot en repositorio
        run: |
          git config user.name "AeroOptima Bot"
          git config user.email "bot@users.noreply.github.com"
          git add -A flights_history.db data/prices.json
          git commit -m "chore: actualizar tarifas diarias" || exit 0
          git push

import os
import json
import sqlite3
import requests
from datetime import datetime, timezone

TELEGRAM_TOKEN = os.getenv("TELEGRAM_BOT_TOKEN")
TELEGRAM_CHAT_ID = os.getenv("TELEGRAM_CHAT_ID")
TRAVELPAYOUTS_TOKEN = os.getenv("TRAVELPAYOUTS_TOKEN", "")

DB_PATH = "flights_history.db"
JSON_PATH = "data/prices.json"

# 'baseline' solo se usa para calcular un umbral inicial mientras hay pocos datos reales.
ROUTES = [
    {"id": "BCN-ASU", "origin": "BCN", "dest": "ASU", "date": "2027-01-03", "baseline": 817.0, "label": "BCN → ASU (ida)"},
    {"id": "BCN-EZE", "origin": "BCN", "dest": "EZE", "date": "2027-01-03", "baseline": 906.0, "label": "BCN → EZE (ida)"},
    {"id": "GRU-BCN", "origin": "GRU", "dest": "BCN", "date": "2027-01-31", "baseline": 796.0, "label": "GRU → BCN (vuelta)"},
]


def init_db():
    conn = sqlite3.connect(DB_PATH)
    conn.execute("""
        CREATE TABLE IF NOT EXISTS snapshots (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            ts TEXT,
            route_id TEXT,
            price_eur REAL
        )
    """)
    conn.commit()
    return conn


def fetch_price(route):
    """Mejor precio (EUR) en caché de Aviasales para ese día, o None si no hay datos."""
    if not TRAVELPAYOUTS_TOKEN:
        return None
    params = {
        "origin": route["origin"],
        "destination": route["dest"],
        "departure_date": route["date"],
        "one_way": "true",
        "currency": "eur",
        "sorting": "price",
        "limit": 10,
    }
    try:
        r = requests.get(
            "https://api.travelpayouts.com/aviasales/v3/prices_for_dates",
            params=params,
            headers={"X-Access-Token": TRAVELPAYOUTS_TOKEN},
            timeout=20,
        )
        if r.status_code != 200:
            print(f"{route['id']}: HTTP {r.status_code}")
            return None
        data = r.json().get("data") or []
        prices = [float(x["price"]) for x in data if x.get("price") is not None]
        return min(prices) if prices else None
    except Exception as e:
        print(f"Error consultando Travelpayouts para {route['id']}: {e}")
        return None


def send_telegram(text):
    if not TELEGRAM_TOKEN or not TELEGRAM_CHAT_ID:
        print(f"[AVISO LOCAL]\n{text}")
        return
    url = f"https://api.telegram.org/bot{TELEGRAM_TOKEN}/sendMessage"
    resp = requests.post(url, json={"chat_id": TELEGRAM_CHAT_ID, "text": text, "parse_mode": "Markdown"}, timeout=10)
    print(f"Telegram: HTTP {resp.status_code}")


def main():
    os.makedirs("data", exist_ok=True)
    conn = init_db()
    now = datetime.now(timezone.utc).isoformat()
    latest_summary = []

    if not TRAVELPAYOUTS_TOKEN:
        print("Sin TRAVELPAYOUTS_TOKEN: no se registran precios.")

    for r in ROUTES:
        price = fetch_price(r)
        if price is None:
            print(f"{r['id']}: sin datos de precio hoy")
            continue

        conn.execute("INSERT INTO snapshots (ts, route_id, price_eur) VALUES (?, ?, ?)", (now, r["id"], price))
        conn.commit()

        rows = [row[0] for row in conn.execute(
            "SELECT price_eur FROM snapshots WHERE route_id = ? ORDER BY price_eur ASC", (r["id"],)
        ).fetchall()]

        p20 = rows[max(0, int(len(rows) * 0.20) - 1)] if len(rows) >= 5 else r["baseline"] * 0.92
        latest_summary.append({"id": r["id"], "label": r["label"], "price_eur": price, "p20_eur": round(p20, 2)})

        if price <= p20:
            gflights = f"https://www.google.com/travel/flights?q=Flights%20from%20{r['origin']}%20to%20{r['dest']}%20on%20{r['date']}%20oneway&curr=EUR"
            msg = (
                f"📉 *BAJADA DE TARIFA (zona de compra)*\n"
                f"• Ruta: *{r['label']}*\n"
                f"• Fecha: `{r['date']}`\n"
                f"• Precio visto: *{price:.2f} €* (umbral P20: {p20:.2f} €)\n"
                f"• [Verificar en Google Flights]({gflights})\n"
                f"_Precio en caché de Aviasales: confirma antes de comprar._"
            )
            send_telegram(msg)

    with open(JSON_PATH, "w", encoding="utf-8") as f:
        json.dump({"updated_at": now, "routes": latest_summary}, f, indent=2, ensure_ascii=False)

    conn.close()


if __name__ == "__main__":
    main()

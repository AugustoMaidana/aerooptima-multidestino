import os
import json
import sqlite3
import requests
from datetime import datetime, timezone

TELEGRAM_TOKEN = os.getenv("TELEGRAM_BOT_TOKEN")
TELEGRAM_CHAT_ID = os.getenv("TELEGRAM_CHAT_ID")
KIWI_API_KEY = os.getenv("KIWI_API_KEY", "")

DB_PATH = "flights_history.db"
JSON_PATH = "data/prices.json"

ROUTES = [
    {"id": "BCN-ASU-AE", "origin": "BCN", "dest": "ASU", "date": "2027-01-03", "baseline": 817.0, "label": "BCN → MAD → ASU (Air Europa)"},
    {"id": "BCN-EZE-LV", "origin": "BCN", "dest": "EZE", "date": "2027-01-03", "baseline": 906.0, "label": "BCN → EZE Directo (LEVEL)"},
    {"id": "GRU-BCN-IB", "origin": "GRU", "dest": "BCN", "date": "2027-01-31", "baseline": 796.0, "label": "GRU → MAD → BCN (Iberia Stopover)"},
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
    if KIWI_API_KEY:
        url = "https://api.tequila.kiwi.com/v2/search"
        headers = {"apikey": KIWI_API_KEY}
        dt = datetime.strptime(route["date"], "%Y-%m-%d").strftime("%d/%m/%Y")
        params = {
            "fly_from": route["origin"],
            "fly_to": route["dest"],
            "date_from": dt,
            "date_to": dt,
            "curr": "EUR",
            "limit": 1,
        }
        try:
            r = requests.get(url, headers=headers, params=params, timeout=15)
            if r.status_code == 200 and r.json().get("data"):
                return float(r.json()["data"][0]["price"])
        except Exception as e:
            print(f"Error consultando Kiwi para {route['id']}: {e}")
    return route["baseline"]


def send_telegram(text):
    if not TELEGRAM_TOKEN or not TELEGRAM_CHAT_ID:
        print(f"[AVISO LOCAL]\n{text}")
        return
    url = f"https://api.telegram.org/bot{TELEGRAM_TOKEN}/sendMessage"
    requests.post(url, json={"chat_id": TELEGRAM_CHAT_ID, "text": text, "parse_mode": "Markdown"}, timeout=10)


def main():
    os.makedirs("data", exist_ok=True)
    conn = init_db()
    now = datetime.now(timezone.utc).isoformat()
    latest_summary = []

    for r in ROUTES:
        price = fetch_price(r)
        conn.execute("INSERT INTO snapshots (ts, route_id, price_eur) VALUES (?, ?, ?)", (now, r["id"], price))
        conn.commit()

        rows = [row[0] for row in conn.execute(
            "SELECT price_eur FROM snapshots WHERE route_id = ? ORDER BY price_eur ASC", (r["id"],)
        ).fetchall()]

        p20 = rows[max(0, int(len(rows) * 0.20) - 1)] if len(rows) >= 5 else r["baseline"] * 0.92
        latest_summary.append({"id": r["id"], "label": r["label"], "price_eur": price, "p20_eur": round(p20, 2)})

        if price <= p20:
            gflights = f"https://www.google.com/travel/flights?q=Flights%20to%20{r['dest']}%20from%20{r['origin']}%20on%20{r['date']}%20oneway&curr=EUR"
            msg = (
                f"📉 *BAJADA DE TARIFA (Percentil ≤20)*\n"
                f"• Ruta: *{r['label']}*\n"
                f"• Fecha: `{r['date']}`\n"
                f"• Precio actual: *{price:.2f} €* (Umbral P20: {p20:.2f} €)\n"
                f"• [Ver en Google Flights]({gflights})"
            )
            send_telegram(msg)

    with open(JSON_PATH, "w", encoding="utf-8") as f:
        json.dump({"updated_at": now, "routes": latest_summary}, f, indent=2, ensure_ascii=False)

    conn.close()


if __name__ == "__main__":
    main()

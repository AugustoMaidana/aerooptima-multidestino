import os
import re
import json
import sqlite3
import time
import requests
from datetime import date as _date, datetime, timedelta, timezone

TELEGRAM_TOKEN = os.getenv("TELEGRAM_BOT_TOKEN")
TELEGRAM_CHAT_ID = os.getenv("TELEGRAM_CHAT_ID")
TRAVELPAYOUTS_TOKEN = os.getenv("TRAVELPAYOUTS_TOKEN", "")
SERPAPI_KEY = os.getenv("SERPAPI_KEY", "")          # precios REALES de Google Flights (opcional)

VERSION = "1.33.2"   # debe coincidir con package.json e index.html (lo comprueba un test)
API_URL = "https://api.travelpayouts.com/aviasales/v3/"
API_DEADLINE_S = 420          # tiempo máximo total consultando la API en una ejecución
MAX_EXACT_CALLS = 80          # consultas día a día (ventana de flexibilidad) por ejecución
try:
    FLEX_DAYS = max(0, min(7, int(os.getenv("FLEX_DAYS", "3"))))
except ValueError:
    FLEX_DAYS = 3
MIN_SAVING_EUR = 15           # ahorro mínimo (€/persona) para avisar de un día más barato en tu ventana
MIN_SAVING_PCT = 5
_t0 = time.monotonic()
_rate_limited = False

SERP_URL = "https://serpapi.com/search"
LIVE_WATCH_PATH = "live_watch.json"
LIVE_EVERY_DAYS = 3           # cada tramo se vuelve a consultar como pronto a los 3 días (los precios cambian despacio y así alcanza la cuota)
MAX_LIVE = 8                  # tramos vigilados en vivo (como máximo)
AUTO_LIVE = 12                 # sin live_watch.json: los primeros tramos de monitor_routes.json (el viaje abierto en la web va primero)
SERP_RUN_CAP = 8              # búsquedas máximas por ejecución
SERP_DEADLINE_S = 240         # tiempo máximo total consultando SerpApi en una ejecución


def _int_env(name, default, lo, hi):
    try:
        return max(lo, min(hi, int(os.getenv(name, ""))))
    except ValueError:
        return default


SERP_MONTHLY_CAP = _int_env("SERPAPI_MONTHLY_CAP", 240, 0, 250)   # tope de búsquedas por periodo de facturación (el plan gratuito da 250)
SERP_RENEW_DAY = _int_env("SERPAPI_RENEW_DAY", 17, 1, 28)          # día del mes en que SerpApi renueva el plan (no es el 1): el contador se reinicia ese día


def period_start(today, renew=None):
    """Primer día del periodo de facturación de SerpApi al que pertenece «today» (el último día de renovación ≤ today)."""
    renew = renew or SERP_RENEW_DAY
    y, m, d = int(today[:4]), int(today[5:7]), int(today[8:10])
    if d < renew:
        y, m = (y - 1, 12) if m == 1 else (y, m - 1)
    return f"{y:04d}-{m:02d}-{renew:02d}"
FLEX_MAX_DAYS = 3             # ± días alrededor de la fecha de un tramo que se miran con precio REAL (Google Flights)
FLEX_EVERY_DAYS = 7           # cada fecha cercana (a más de 14 días de la salida) se vuelve a medir como pronto a los 7 días
FLEX_NEAR_DAYS = 14           # si la fecha está a ≤ 14 días, los precios cambian deprisa: se renuevan cada 3 días y con más búsquedas por ejecución
FLEX_NEAR_EVERY = 3
FLEX_NEAR_RUN_CAP = 12
FLEX_RUN_CAP = 6              # búsquedas de fechas cercanas por ejecución (el escaneo se reparte en varias)
FLEX_MONTHLY_CAP = _int_env("SERPAPI_FLEX_CAP", 50, 0, 250)   # tope mensual SOLO para fechas cercanas (dentro del tope total)
MIN_SAMPLES = 5  # mediciones minimas para calcular el percentil 20
DB_PATH = "flights_history.db"
JSON_PATH = "data/prices.json"

ROUTES = [
    {"id": "BCN-ASU", "origin": "BCN", "dest": "ASU", "date": "2027-01-03", "baseline": 817.0, "label": "BCN → ASU (ida)"},
    {"id": "BCN-EZE", "origin": "BCN", "dest": "EZE", "date": "2027-01-03", "baseline": 906.0, "label": "BCN → EZE (ida)"},
    {"id": "GRU-BCN", "origin": "GRU", "dest": "BCN", "date": "2027-01-31", "baseline": 796.0, "label": "GRU → BCN (vuelta)"},
]


ID_RE = re.compile(r"^[A-Za-z0-9_-]{1,40}$")
IATA_RE = re.compile(r"^[A-Z]{3}$")
AIRLINE_RE = re.compile(r"^[A-Z0-9]{2}$")   # código IATA de aerolínea (UX, IB, LV…)
DATE_RE = re.compile(r"^\d{4}-\d{2}-\d{2}$")
MAX_ROUTES = 30


def safe_label(text, default):
    """Etiqueta sin caracteres especiales de Markdown (evita romper o falsear el mensaje de Telegram)."""
    t = re.sub(r"[*_`\[\]()<>\\]", "", str(text or ""))[:60].strip()
    return t or default


def valid_date(value):
    if not isinstance(value, str) or not DATE_RE.match(value):
        return False
    try:
        datetime.strptime(value, "%Y-%m-%d")
        return True
    except ValueError:
        return False


def valid_month(m):
    return bool(MONTH_RE.match(m)) and 1 <= int(m[5:]) <= 12 and 2000 <= int(m[:4]) <= 2100


def load_routes(path="monitor_routes.json", fallback=None):
    """Usa monitor_routes.json (exportado desde la web) si existe y es válido; si no, las rutas por defecto.
    Cada entrada se valida de forma estricta: lo que llega aquí acaba en una URL y en un mensaje de Telegram."""
    fallback = ROUTES if fallback is None else fallback
    try:
        with open(path, encoding="utf-8") as f:
            data = json.load(f)
    except (OSError, ValueError):
        return fallback
    if not isinstance(data, list):
        return fallback
    out, seen = [], set()
    for x in data:
        if len(out) >= MAX_ROUTES:
            break
        if not isinstance(x, dict):
            continue
        rid, o, d, date = x.get("id"), x.get("origin"), x.get("dest"), x.get("date")
        if not (isinstance(rid, str) and ID_RE.match(rid) and rid not in seen):
            continue
        if not (isinstance(o, str) and IATA_RE.match(o) and isinstance(d, str) and IATA_RE.match(d) and o != d):
            continue
        if not valid_date(date):
            continue
        seen.add(rid)
        al = x.get("airline")
        al = al if isinstance(al, str) and AIRLINE_RE.match(al) else None
        route = {"id": rid, "origin": o, "dest": d, "date": date, "baseline": 0.0,
                 "label": safe_label(x.get("label"), f"{o} → {d}")}
        if al:
            route["airline"] = al
        months = [m for m in dict.fromkeys(x.get("months") if isinstance(x.get("months"), list) else []) if isinstance(m, str) and valid_month(m)][:6]
        if months:
            route["months"] = months   # meses extra del calendario para esta ruta (además del de su fecha)
        tg = x.get("target")
        if isinstance(tg, (int, float)) and not isinstance(tg, bool) and tg == tg and 1 <= tg <= 99999:
            route["target"] = round(float(tg), 2)   # precio objetivo (€): aviso por Telegram cuando se alcanza
        fx = x.get("flex")
        if isinstance(fx, int) and not isinstance(fx, bool) and 1 <= fx <= FLEX_MAX_DAYS:
            route["flex"] = fx          # mirar también fecha ± fx días con precio real
        rt = x.get("ret")
        if valid_date(rt) and rt > date:
            route["ret"] = rt           # billete de IDA Y VUELTA (precio total de ambos tramos); solo lo usa monitor_extra.json
        out.append(route)
    return out or fallback


def percentile_cont(values, q):
    """Igual que percentile_cont(q) de SQL: interpolación lineal entre los valores ordenados."""
    s = sorted(values)
    pos = (len(s) - 1) * q
    lo, hi = int(pos), min(int(pos) + 1, len(s) - 1)
    return s[lo] + (s[hi] - s[lo]) * (pos - lo)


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
    conn.execute("""
        CREATE TABLE IF NOT EXISTS monthly (
            day TEXT,
            key TEXT,
            price_eur REAL,
            best_day TEXT,
            PRIMARY KEY (day, key)
        )
    """)
    conn.execute("CREATE TABLE IF NOT EXISTS target_alerts (key TEXT PRIMARY KEY, price REAL, best_day TEXT, day TEXT)")
    conn.execute("CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT)")
    conn.execute("CREATE TABLE IF NOT EXISTS serp_usage (day TEXT PRIMARY KEY, n INTEGER)")
    conn.execute("CREATE TABLE IF NOT EXISTS serp_flex (day TEXT PRIMARY KEY, n INTEGER)")
    conn.execute("CREATE TABLE IF NOT EXISTS serp_hub (day TEXT PRIMARY KEY, n INTEGER)")
    conn.execute("CREATE TABLE IF NOT EXISTS serp_cflex (day TEXT PRIMARY KEY, n INTEGER)")
    conn.execute("CREATE TABLE IF NOT EXISTS live_options (id TEXT PRIMARY KEY, day TEXT, options TEXT, url TEXT)")
    if "rdate" not in [r[1] for r in conn.execute("PRAGMA table_info(live_options)")]:
        conn.execute("ALTER TABLE live_options ADD COLUMN rdate TEXT")            # fecha de salida a la que corresponden las opciones guardadas
    conn.execute("CREATE TABLE IF NOT EXISTS live_fail (day TEXT, id TEXT, PRIMARY KEY (day, id))")
    conn.execute("CREATE TABLE IF NOT EXISTS live_prices (day TEXT, id TEXT, price_eur REAL, detail TEXT, PRIMARY KEY (day, id))")
    conn.commit()
    return conn


def track_targets(conn, routes, calendar, exact_prices, today):
    """Avisos de PRECIO OBJETIVO. El objetivo es por ruta (origen→destino); si varias entradas comparten ruta se usa el mayor.
    Se compara con el precio del día exacto (si lo hay) y con el mínimo de cada mes del calendario consultado hoy.
    Cada aviso se registra (clave, precio) para no repetirse; si el precio vuelve a subir por encima del objetivo, se rearma."""
    targets = {}
    for r in routes:
        if r.get("target") and not r.get("airline"):
            k = (r["origin"], r["dest"])
            targets[k] = max(targets.get(k, 0), r["target"])
    if not targets:
        return []
    seen, hits = {}, []     # clave -> (precio, día, etiqueta, objetivo)
    for r in routes:
        t = targets.get((r["origin"], r["dest"]))
        got = exact_prices.get(r["id"])
        if t and got and got[1] in ("dia", "vivo") and not r.get("airline"):
            seen["R:" + r["id"]] = (got[0], r["date"], f"{r['origin']} → {r['dest']} · día {r['date']}" + (" · precio real" if got[1] == "vivo" else ""), t)
    for c in calendar:
        t = targets.get((c["origin"], c["dest"]))
        fresh = bool(c.get("trend")) and c["trend"][-1][0] == today
        days = {d: p for d, p in (c.get("days") or {}).items() if isinstance(p, (int, float)) and 0 < p < 100000}
        if t and fresh and days:
            best = min(days, key=lambda d: (days[d], d))
            seen[f"M:{c['origin']}-{c['dest']}@{c['month']}"] = (float(days[best]), best, f"{c['origin']} → {c['dest']} · mes {c['month']}", t)
    for key, (price, day, label, t) in seen.items():
        row = conn.execute("SELECT price FROM target_alerts WHERE key = ?", (key,)).fetchone()
        if price <= t:
            if row is None or price < row[0] - 0.01:
                hits.append({"label": label, "price": price, "day": day, "target": t})
                conn.execute("INSERT OR REPLACE INTO target_alerts (key, price, best_day, day) VALUES (?, ?, ?, ?)", (key, price, day, today))
        elif row is not None:
            conn.execute("DELETE FROM target_alerts WHERE key = ?", (key,))     # volvió a subir: se rearma el aviso
    conn.commit()
    return hits


def target_alert_text(hits):
    lines = ["🎯 *PRECIO OBJETIVO ALCANZADO*"]
    for h in hits[:10]:
        lines.append(f"• *{h['label']}*: *{h['price']:.0f} €* el `{h['day']}` (objetivo {h['target']:.0f} €)")
    if len(hits) > 10:
        lines.append(f"… y {len(hits) - 10} más")
    lines.append("_Precio en caché o real (Google Flights): confírmalo antes de comprar._" if any("precio real" in h["label"] for h in hits)
                 else "_Precio en caché: confirma en Google Flights antes de comprar._")
    return "\n".join(lines)


def verdict_for(m, trend):
    """Mismo semáforo que la web: (icono, texto) según mínimo mensual, P20 y tendencia."""
    hist = [h[1] for h in m.get("history") or []]
    n = len(hist)
    if n < MIN_SAMPLES or m.get("p20_eur") is None:
        return "⚪", f"faltan datos ({n}/{MIN_SAMPLES})"
    price, p20, lowest = m["price_eur"], m["p20_eur"], min(hist)
    tr = trend or []
    pct = 0.0
    if len(tr) >= 3:
        base = tr[max(0, len(tr) - 8)][1]
        pct = (tr[-1][1] - base) / base * 100
    if price <= p20:
        return "🟢", "compra (zona P20)"
    if pct >= 2 and price <= lowest * 1.05:
        return "🟢", "compra pronto (cerca del mínimo y subiendo)"
    if price > p20 * 1.1 and pct < 2:
        return "🔴", f"espera ({round((price / p20 - 1) * 100)} % sobre el umbral)"
    return "🟡", "vigila"


def weekly_digest(conn, monthly, calendar, today):
    """Resumen semanal por Telegram (una vez cada 7 días como mínimo). Devuelve el texto o None si no toca / no hay datos."""
    if not monthly:
        return None
    row = conn.execute("SELECT value FROM meta WHERE key = 'last_digest'").fetchone()
    if row:
        try:
            if (_date.fromisoformat(today) - _date.fromisoformat(row[0])).days < 7:
                return None
        except ValueError:
            pass
    trends = {(c["origin"], c["dest"], c["month"]): c.get("trend") for c in calendar}
    lines = [f"📊 *RESUMEN SEMANAL* ({today})"]
    for m in sorted(monthly, key=lambda x: (x["origin"], x["dest"], x["month"]))[:12]:
        ico, txt = verdict_for(m, trends.get((m["origin"], m["dest"], m["month"])))
        delta = ""
        old = [h for h in m["history"] if (_date.fromisoformat(today) - _date.fromisoformat(h[0])).days >= 7]
        if old:
            d = m["price_eur"] - old[-1][1]
            delta = f" · {'+' if d > 0 else ''}{d:.0f} € vs hace una semana" if abs(d) >= 0.5 else " · igual que hace una semana"
        lines.append(f"• {ico} *{m['origin']}→{m['dest']}* {m['month']}: *{m['price_eur']:.0f} €* el `{m['best_day']}` — {txt}{delta}")
    lines.append("_Precios en caché de Aviasales: confirma en Google Flights antes de comprar._")
    conn.execute("INSERT OR REPLACE INTO meta (key, value) VALUES ('last_digest', ?)", (today,))
    conn.commit()
    return "\n".join(lines)


def track_monthly(conn, calendar, today):
    """Seguimiento del MÍNIMO MENSUAL de cada ruta y mes del calendario: el día más barato del mes según la caché.
    Una medición por día (si se ejecuta dos veces el mismo día, la última sustituye a la primera). Con ≥5 mediciones
    calcula el P20. Devuelve (resumen para prices.json, avisos de mínimo nuevo o zona de compra)."""
    out, alerts = [], []
    for c in calendar:
        key = f"{c['origin']}-{c['dest']}@{c['month']}"
        fresh = bool(c.get("trend")) and c["trend"][-1][0] == today          # solo precios consultados hoy
        days = {d: p for d, p in (c.get("days") or {}).items() if isinstance(p, (int, float)) and 0 < p < 100000}
        if fresh and days:
            best = min(days, key=lambda d: (days[d], d))
            price = float(days[best])
            history = [x[0] for x in conn.execute("SELECT price_eur FROM monthly WHERE key = ? AND day < ? ORDER BY day", (key, today))]
            prev = conn.execute("SELECT price_eur FROM monthly WHERE key = ? AND day = ?", (key, today)).fetchone()   # medición anterior del mismo día
            conn.execute("INSERT OR REPLACE INTO monthly (day, key, price_eur, best_day) VALUES (?, ?, ?, ?)", (today, key, price, best))
            conn.commit()
            sorted_all = sorted(history + [price])
            p20 = percentile_cont(sorted_all, 0.20) if len(sorted_all) >= MIN_SAMPLES else None
            before = history + ([prev[0]] if prev else [])        # una bajada entre dos ejecuciones del mismo día también cuenta
            last = before[-1] if before else None
            changed = last is None or abs(price - last) > 0.01
            new_min = bool(before) and price < min(before)
            in_zone = p20 is not None and price <= p20
            if changed and (new_min or in_zone):
                alerts.append({"origin": c["origin"], "dest": c["dest"], "month": c["month"], "price": price, "best_day": best,
                               "motivo": "mínimo histórico del mes" if new_min else "zona de compra (P20)", "p20": p20, "n": len(sorted_all)})
        rows = conn.execute("SELECT day, price_eur, best_day FROM monthly WHERE key = ? ORDER BY day DESC LIMIT 180", (key,)).fetchall()[::-1]
        if not rows:
            continue
        vals = sorted(x[1] for x in rows)
        p20 = percentile_cont(vals, 0.20) if len(vals) >= MIN_SAMPLES else None
        out.append({"origin": c["origin"], "dest": c["dest"], "month": c["month"], "price_eur": rows[-1][1], "best_day": rows[-1][2],
                    "p20_eur": round(p20, 2) if p20 is not None else None, "samples": len(vals), "history": [[d, p] for d, p, _ in rows]})
    return out, alerts


def monthly_alert_text(alerts):
    lines = ["📉 *MÍNIMO DEL MES (caché de Aviasales)*"]
    for a in alerts[:10]:
        extra = f" · P20 {a['p20']:.0f} €" if a.get("p20") is not None else ""
        lines.append(f"• *{a['origin']} → {a['dest']}* {a['month']}: *{a['price']:.0f} €* el `{a['best_day']}` — {a['motivo']} ({a['n']} mediciones{extra})")
    if len(alerts) > 10:
        lines.append(f"… y {len(alerts) - 10} más")
    lines.append("_Precio en caché: confirma en Google Flights antes de comprar._")
    return "\n".join(lines)


def api_get(endpoint, params):
    """GET a Travelpayouts con límites de seguridad: tiempo total máximo y parada si la API responde 429."""
    global _rate_limited
    if _rate_limited or time.monotonic() - _t0 > API_DEADLINE_S:
        return None
    r = requests.get(API_URL + endpoint, params=params, headers={"X-Access-Token": TRAVELPAYOUTS_TOKEN}, timeout=20)
    if r.status_code == 429:
        _rate_limited = True
        print("Travelpayouts: límite de peticiones (429), se detienen las consultas restantes")
    return r


def fetch_price(route):
    """Mejor precio (EUR) en caché de Aviasales para ese día, o None si no hay datos."""
    if not TRAVELPAYOUTS_TOKEN:
        return None
    params = {
        "origin": route["origin"],
        "destination": route["dest"],
        "departure_at": route["date"],   # v3: el filtro de fecha se llama departure_at (con departure_date la API lo ignora y devuelve otras fechas)
        "one_way": "true",
        "currency": "eur",
        "sorting": "price",
        "limit": 30 if route.get("airline") else 10,
    }
    try:
        r = api_get("prices_for_dates", params)
        if r is None:
            return None
        if r.status_code != 200:
            print(f"{route['id']}: HTTP {r.status_code}")
            return None
        data = r.json().get("data") or []
        prices, other_days = [], set()
        for x in data:
            if route.get("airline") and (not isinstance(x, dict) or x.get("airline") != route["airline"]):
                continue   # ruta vigilada solo para una aerolínea concreta
            dep = x.get("departure_at") if isinstance(x, dict) else None
            if isinstance(dep, str) and DATE_RE.match(dep[:10]) and dep[:10] != route["date"]:
                other_days.add(dep[:10])   # la API a veces devuelve el vuelo más barato de OTRAS fechas: no vale para este día
                continue
            try:
                p = float(x.get("price"))
            except (TypeError, ValueError, AttributeError):
                continue
            if 0 < p < 100000:  # descarta valores absurdos o corruptos
                prices.append(p)
        if not prices and other_days:
            print(f"{route['id']} {route['date']}: solo hay resultados de otras fechas ({', '.join(sorted(other_days)[:4])}); se descartan")
        return min(prices) if prices else None
    except Exception as e:
        print(f"Error consultando Travelpayouts para {route['id']} ({type(e).__name__})")
        return None


CALENDAR_SCHEMA = 2       # sube cuando cambia el significado de los datos del calendario (descarta lo anterior)
MAX_CALENDARS = 40      # consultas de calendario por ejecución (una por ruta + mes)
MAX_AREA_CALLS = 40     # consultas extra a aeropuertos de la misma ciudad (solo cuando el calendario sale escaso)
SPARSE_DAYS = 10        # un mes con menos días con precio se completa con la ciudad/área
# Aeropuertos de una misma ciudad o área metropolitana → código de área de Aviasales
AREAS = {"EZE": "BUE", "AEP": "BUE", "GRU": "SAO", "CGH": "SAO", "VCP": "SAO", "GIG": "RIO", "SDU": "RIO",
         "LHR": "LON", "LGW": "LON", "STN": "LON", "LTN": "LON", "CDG": "PAR", "ORY": "PAR", "FCO": "ROM", "CIA": "ROM",
         "MXP": "MIL", "LIN": "MIL", "BGY": "MIL", "JFK": "NYC", "EWR": "NYC", "LGA": "NYC", "HND": "TYO", "NRT": "TYO"}
_area_calls = 0
DATE_RE = re.compile(r"^\d{4}-\d{2}-\d{2}$")
MONTH_RE = re.compile(r"^\d{4}-\d{2}$")


def fetch_calendar(origin, dest, month):
    """Precio más barato de cada día del mes (caché de Aviasales). Devuelve {fecha: precio} o None si falla."""
    if not TRAVELPAYOUTS_TOKEN or not MONTH_RE.match(month or ""):
        return None
    params = {"origin": origin, "destination": dest, "departure_at": month, "group_by": "departure_at",
              "one_way": "true", "currency": "eur", "limit": 1000}
    try:
        r = api_get("grouped_prices", params)
        if r is None:
            return None
        if r.status_code != 200:
            print(f"Calendario {origin}-{dest} {month}: HTTP {r.status_code}")
            return None
        data = r.json().get("data") or {}
        if not isinstance(data, dict):
            return None
        days = {}
        for day, x in data.items():
            day = str(day)[:10]
            if not (DATE_RE.match(day) and day.startswith(month)):
                continue
            try:
                p = float(x.get("price"))
            except (TypeError, ValueError, AttributeError):
                continue
            if 0 < p < 100000:
                days[day] = round(p, 2)
        return days or None
    except Exception as e:
        print(f"Calendario {origin}-{dest} {month}: error ({type(e).__name__})")
        return None


def area_variants(origin, dest):
    """Pares (origen, destino) con el código de área de la ciudad, distintos del original."""
    o2, d2 = AREAS.get(origin, origin), AREAS.get(dest, dest)
    out = []
    for pair in ((o2, dest), (origin, d2), (o2, d2)):
        if pair != (origin, dest) and pair[0] != pair[1] and pair not in out:
            out.append(pair)
    return out


def fetch_calendar_area(origin, dest, month, days):
    """Completa un calendario escaso con los días que la caché tiene para la ciudad/área (p. ej. EZE → BUE = EZE + AEP).
    Nunca pisa un día ya conocido del aeropuerto pedido. Devuelve {día: precio} de los días añadidos."""
    global _area_calls
    extra = {}
    if len(days or {}) >= SPARSE_DAYS:
        return extra
    for o2, d2 in area_variants(origin, dest):
        if _area_calls >= MAX_AREA_CALLS:
            break
        _area_calls += 1
        got = fetch_calendar(o2, d2, month) or {}
        for day, p in got.items():
            if day not in (days or {}) and (day not in extra or p < extra[day]):
                extra[day] = p
    return extra


def exact_window(routes, known, flex):
    """Precio exacto (misma consulta que el precio de la ruta) de cada día de la ventana fecha ± flex, sin salir del mes.
    Devuelve {(origen, destino, mes): {fecha: precio}}. `known` = {(origen, destino, fecha): precio} ya consultados."""
    out, seen, calls = {}, set(), 0
    for r in routes:
        if r.get("airline"):
            continue
        base = _date.fromisoformat(r["date"])
        for off in range(-flex, flex + 1):
            d = (base + timedelta(days=off)).isoformat()
            if d[:7] != r["date"][:7] or (r["origin"], r["dest"], d) in seen:
                continue
            seen.add((r["origin"], r["dest"], d))
            p = known.get((r["origin"], r["dest"], d))
            if p is None and calls < MAX_EXACT_CALLS:
                calls += 1
                p = fetch_price(dict(r, date=d))
            if p is not None:
                out.setdefault((r["origin"], r["dest"], d[:7]), {})[d] = round(p, 2)
    return out


def build_calendar(routes, previous, today, known=None, flex=None):
    """Calendario de precios por día para cada vuelo (origen, destino, mes) monitorizado: precios del mes (`days`),
    precios exactos de la ventana de flexibilidad (`exact`) y tendencia de la mediana mensual.
    Si hoy no hay datos de una ruta se conserva lo último que se supo."""
    flex = FLEX_DAYS if flex is None else flex
    exact = exact_window(routes, known or {}, flex) if TRAVELPAYOUTS_TOKEN else {}
    prev = {}
    for x in previous if isinstance(previous, list) else []:
        if isinstance(x, dict):
            prev[(x.get("origin"), x.get("dest"), x.get("month"))] = x
    keys = []
    for r in routes:
        if r.get("airline"):
            continue
        for mth in [r["date"][:7]] + list(r.get("months") or []):
            k = (r["origin"], r["dest"], mth)
            if k not in keys:
                keys.append(k)
    out = []
    for k in keys[:MAX_CALENDARS]:
        days = fetch_calendar(*k)
        extra = fetch_calendar_area(*k, days) if TRAVELPAYOUTS_TOKEN else {}
        if extra:
            days = {**extra, **(days or {})}       # los días del aeropuerto pedido mandan sobre los del área
        old = prev.get(k) or {}
        ex = exact.get(k) or {}
        if days is None:
            old_days = old.get("days") if old.get("v") == CALENDAR_SCHEMA else None   # datos de versiones antiguas pudieron ser erróneos
            base = old_days or ex
            if base:
                e = {"v": CALENDAR_SCHEMA, "origin": k[0], "dest": k[1], "month": k[2], "days": base, "trend": old.get("trend") or []}
                if ex:
                    e["exact"] = ex
                out.append(e)
            continue
        vals = sorted(days.values())
        median = vals[len(vals) // 2] if len(vals) % 2 else (vals[len(vals) // 2 - 1] + vals[len(vals) // 2]) / 2
        trend = [t for t in ((old.get("trend") if old.get("v") == CALENDAR_SCHEMA else None) or []) if isinstance(t, list) and len(t) == 2 and t[0] != today]
        trend.append([today, round(median, 2)])
        entry = {"v": CALENDAR_SCHEMA, "origin": k[0], "dest": k[1], "month": k[2], "days": days, "trend": trend[-60:]}
        if extra:
            entry["area"] = sorted(extra)            # días que vienen de otro aeropuerto de la misma ciudad
        if ex:
            entry["exact"] = ex
        out.append(entry)
    return out


def window_alerts(routes, calendar, previous, flex=None):
    """Días más baratos que el tuyo dentro de la ventana (precio exacto). Devuelve la lista de avisos NUEVOS y deja en
    cada entrada del calendario `notified` {fecha_de_ruta: "mejor_fecha|precio"} para no repetir el mismo aviso."""
    flex = FLEX_DAYS if flex is None else flex
    old = {}
    for x in previous if isinstance(previous, list) else []:
        if isinstance(x, dict) and isinstance(x.get("notified"), dict):
            old[(x.get("origin"), x.get("dest"), x.get("month"))] = x["notified"]
    alerts = []
    for c in calendar:
        ex = c.get("exact") or {}
        notified = {}
        for r in routes:
            if r.get("airline") or (r["origin"], r["dest"], r["date"][:7]) != (c["origin"], c["dest"], c["month"]):
                continue
            ref = ex.get(r["date"])
            if ref is None:
                continue
            base = _date.fromisoformat(r["date"])
            near = {d: p for d, p in ex.items() if d != r["date"] and abs((_date.fromisoformat(d) - base).days) <= flex}
            if not near:
                continue
            best = min(near, key=lambda d: (near[d], d))
            saving = ref - near[best]
            if saving < MIN_SAVING_EUR or saving < ref * MIN_SAVING_PCT / 100:
                continue
            stamp = f"{best}|{near[best]:.2f}"
            notified[r["date"]] = stamp
            if old.get((c["origin"], c["dest"], c["month"]), {}).get(r["date"]) != stamp:
                alerts.append({"route": r, "date": r["date"], "ref": ref, "best": best, "price": near[best], "saving": saving})
        if notified:
            c["notified"] = notified
        else:
            c.pop("notified", None)
    return alerts


def alert_text(alerts):
    lines = ["💡 *Día más barato en tu ventana de fechas*"]
    for a in alerts[:10]:
        r = a["route"]
        g = f"https://www.google.com/travel/flights?q=Flights%20from%20{r['origin']}%20to%20{r['dest']}%20on%20{a['best']}%20oneway&curr=EUR"
        lines.append(f"• *{r['label']}*: el `{a['date']}` sale a {a['ref']:.0f} € y el `{a['best']}` a *{a['price']:.0f} €* "
                     f"(ahorras {a['saving']:.0f} € por persona) · [Google Flights]({g})")
    lines.append("_Precios en caché de Aviasales: confirma antes de comprar._")
    return "\n".join(lines)


def send_telegram(text):
    if not TELEGRAM_TOKEN or not TELEGRAM_CHAT_ID:
        print(f"[AVISO LOCAL]\n{text}")
        return
    url = f"https://api.telegram.org/bot{TELEGRAM_TOKEN}/sendMessage"
    try:
        resp = requests.post(url, json={"chat_id": TELEGRAM_CHAT_ID, "text": text, "parse_mode": "Markdown"}, timeout=10)
        print(f"Telegram: HTTP {resp.status_code}")
    except Exception as e:  # el mensaje de la excepción puede incluir la URL (con el token): no lo mostramos
        print(f"Telegram: error de red ({type(e).__name__})")



# ---------------------------------------------------------------------------------------------------------------
# PRECIOS EN VIVO (Google Flights vía SerpApi): precio real del día exacto de unos pocos tramos, con tope de búsquedas
# ---------------------------------------------------------------------------------------------------------------
TIME_RE = re.compile(r"^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$")


def load_live_watch(path=LIVE_WATCH_PATH, today=None):
    """Tramos a vigilar en vivo (live_watch.json). Validación estricta; ignora fechas pasadas; máximo MAX_LIVE."""
    try:
        with open(path, encoding="utf-8") as f:
            data = json.load(f)
    except (OSError, ValueError):
        return []
    if not isinstance(data, list):
        return []
    out, ids = [], set()
    for x in data[:MAX_LIVE]:
        if not isinstance(x, dict):
            continue
        i, o, d, dt = x.get("id"), x.get("origin"), x.get("dest"), x.get("date")
        if not (isinstance(i, str) and ID_RE.match(i) and i not in ids and isinstance(o, str) and IATA_RE.match(o)
                and isinstance(d, str) and IATA_RE.match(d) and o != d and valid_date(dt)):
            continue
        if today and dt < today:
            continue
        w = {"id": i, "origin": o, "dest": d, "date": dt, "label": safe_label(x.get("label"), f"{o} → {d}")}
        st = x.get("stops")
        if isinstance(st, int) and not isinstance(st, bool) and st in (0, 1, 2):
            w["stops"] = st
        ids.add(i)
        out.append(w)
    return out


FLIGHT_NO_RE = re.compile(r"^[A-Z0-9]{2} ?\d{1,4}[A-Z]?$")
BAG_RE = re.compile(r"(checked|carry-on|baggage|bag)", re.I)


def live_list(resp, limit=16):
    """Opciones de vuelo reales de una respuesta de SerpApi, para elegir una por tramo: precio, vuelos (número, horas), escalas,
    esperas, equipaje y marcas de «más barata», «más rápida» y «más cómoda». Máximo `limit`, ordenadas por precio."""
    opts, seen = [], set()
    if not isinstance(resp, dict):
        return []
    for k in ("best_flights", "other_flights"):
        for f in resp.get(k) or []:
            if not isinstance(f, dict):
                continue
            try:
                price = float(f.get("price"))
            except (TypeError, ValueError):
                continue
            segs = [sg for sg in (f.get("flights") or []) if isinstance(sg, dict)][:6]
            if not (0 < price < 100000) or not segs:
                continue
            nums, out_segs = [], []
            for sg in segs:
                n = sg.get("flight_number")
                n = n.strip().upper() if isinstance(n, str) and FLIGHT_NO_RE.match(n.strip().upper()) else ""
                da, aa = sg.get("departure_airport"), sg.get("arrival_airport")
                da, aa = (da if isinstance(da, dict) else {}), (aa if isinstance(aa, dict) else {})
                fid, tid = da.get("id"), aa.get("id")
                dep, arr = da.get("time"), aa.get("time")
                nums.append(n)
                out_segs.append({"n": n, "a": safe_label(sg.get("airline"), "")[:40],
                                 "from": fid if isinstance(fid, str) and IATA_RE.match(fid) else "", "to": tid if isinstance(tid, str) and IATA_RE.match(tid) else "",
                                 "dep": dep if isinstance(dep, str) and TIME_RE.match(dep) else "", "arr": arr if isinstance(arr, str) and TIME_RE.match(arr) else ""})
            oid = "|".join(n.replace(" ", "") for n in nums if n) or ("P" + str(int(price)) + "S" + str(len(segs)))
            if oid in seen:
                continue
            seen.add(oid)
            lays = []
            for l in [l for l in (f.get("layovers") or []) if isinstance(l, dict)][:5]:
                m, lid = l.get("duration"), l.get("id")
                lays.append({"id": lid if isinstance(lid, str) and IATA_RE.match(lid) else "",
                             "min": int(m) if isinstance(m, (int, float)) and not isinstance(m, bool) and 0 < m < 3000 else 0, "night": l.get("overnight") is True})
            dur = f.get("total_duration")
            dur = int(dur) if isinstance(dur, (int, float)) and not isinstance(dur, bool) and 0 < dur < 10000 else None
            bag = ""
            for e in (f.get("extensions") or []) if isinstance(f.get("extensions"), list) else []:
                if isinstance(e, str) and BAG_RE.search(e) and "emission" not in e.lower():
                    bag = safe_label(e, "")[:60]
                    break
            opts.append({"id": oid[:80], "price_eur": round(price, 2), "stops": len(segs) - 1, "duration_min": dur, "segs": out_segs, "layovers": lays, "bag": bag})
    if not opts:
        return []
    durs = [o["duration_min"] for o in opts if o["duration_min"]]
    shortest = min(durs) if durs else None
    for o in opts:
        o["comfy"] = bool(o["stops"] <= 1 and not any(l["night"] or l["min"] > 360 for l in o["layovers"])
                          and (shortest is None or (o["duration_min"] and o["duration_min"] <= shortest * 1.5)))
    opts.sort(key=lambda o: (o["price_eur"], o["duration_min"] or 10**6))
    def grp(o):   # una opción por tipo de itinerario: directo o por la primera ciudad de conexión
        return "direct" if o["stops"] == 0 else (o["layovers"][0]["id"] if o["layovers"] and o["layovers"][0]["id"] else "?")
    chosen, groups = [], set()
    for o in opts:                                      # primero la más barata de cada conexión (directo, vía Madrid, vía Roma…)
        g = grp(o)
        if g not in groups and len(chosen) < limit:
            groups.add(g)
            chosen.append(o)
    fast = min((o for o in opts if o["duration_min"]), key=lambda o: o["duration_min"], default=None)
    comfy = next((o for o in opts if o["comfy"]), None)
    for extra in (fast, comfy):
        if extra and extra not in chosen and len(chosen) < limit:
            chosen.append(extra)
    for o in opts:
        if len(chosen) >= limit:
            break
        if o not in chosen:
            chosen.append(o)
    chosen.sort(key=lambda o: (o["price_eur"], o["duration_min"] or 10**6))
    return chosen


def safe_gf_url(resp):
    u = ((resp.get("search_metadata") or {}) if isinstance(resp, dict) and isinstance(resp.get("search_metadata"), dict) else {}).get("google_flights_url")
    return u if isinstance(u, str) and u.startswith("https://www.google.com/travel/flights") and len(u) <= 700 and not re.search(r"\s", u) else ""


CORE_PATH = "monitor_core.json"
NONCORE_EVERY_DAYS = 6        # los tramos que no son imprescindibles se renuevan más despacio para que quepa la cuota


def merge_core(routes, core):
    """Los tramos de monitor_core.json (los del recorrido del viaje, en los dos sentidos) se vigilan SIEMPRE, vayan donde vayan en monitor_routes.json:
    van primero, con fechas cercanas (flex) y sin entrar en el tope de tramos; el resto pasa detrás y sin fechas cercanas."""
    if not core:
        return routes
    out, keys, ids = [], set(), set()
    ckeys = {(c["origin"], c["dest"], c["date"]) for c in core}
    for r in core + routes:
        k = (r["origin"], r["dest"], r["date"])
        if k in keys:
            continue
        keys.add(k)
        r = dict(r)
        if k in ckeys:
            r["core"] = True
            r["flex"] = r.get("flex") or FLEX_MAX_DAYS
        else:
            r.pop("flex", None)
        if r["id"] in ids:
            r["id"] = (r["id"] + "-" + r["date"])[:40]
        ids.add(r["id"])
        out.append(r)
    return out[:MAX_ROUTES]


EXTRA_PATH = "monitor_extra.json"
EXTRA_EVERY_DAYS = 10         # las comparaciones extra (ida y vuelta, aeropuertos alternativos) se renuevan cada 10 días
EXTRA_RUN_CAP = 6


def extra_watch(extras, today):
    """Búsquedas extra de monitor_extra.json: billetes de ida y vuelta (con «ret») y tramos desde/hacia aeropuertos alternativos.
    Solo se miden con SerpApi (precio real); no pasan por Travelpayouts ni por las alertas."""
    out = []
    for r in extras:
        if r["date"] <= today or (r.get("ret") and r["ret"] <= today):
            continue
        w = {"id": ("X-" + r["id"])[:40], "origin": r["origin"], "dest": r["dest"], "date": r["date"], "label": r["label"]}
        if r.get("ret"):
            w["ret"] = r["ret"]
        if r.get("airline"):
            w["inc"] = r["airline"]         # solo esa aerolínea (include_airlines de Google Flights)
        out.append(w)
    return out


HUBS_PATH = "monitor_hubs.json"
HUB_EVERY_DAYS = 14           # los tramos cortos (por una ciudad de conexión) se renuevan cada 14 días
HUB_RUN_CAP = 8
HUB_MONTHLY_CAP = _int_env("SERPAPI_HUB_CAP", 30, 0, 100)     # tope mensual propio de estas búsquedas (dentro del tope total)
MAX_HUBS = 8


def load_hubs(path=HUBS_PATH):
    """monitor_hubs.json: el viaje (origen, destino, fecha de ida y de vuelta) y las ciudades de conexión a explorar. Todo se valida: acaba en búsquedas y en la web."""
    try:
        with open(path, encoding="utf-8") as f:
            d = json.load(f)
    except (OSError, ValueError):
        return None
    if not isinstance(d, dict):
        return None
    o, de, out, back = d.get("origin"), d.get("dest"), d.get("out"), d.get("back")
    if not (isinstance(o, str) and IATA_RE.match(o) and isinstance(de, str) and IATA_RE.match(de) and o != de and valid_date(out) and valid_date(back) and back > out):
        return None
    hubs = []
    for h in d.get("hubs") if isinstance(d.get("hubs"), list) else []:
        if not isinstance(h, dict) or len(hubs) >= MAX_HUBS:
            continue
        via = h.get("via")
        sec = h.get("second", via)
        if isinstance(via, str) and IATA_RE.match(via) and isinstance(sec, str) and IATA_RE.match(sec) and via not in (o, de) and sec not in (o, de):
            hubs.append({"via": via, "second": sec})
    extra = []
    for b in d.get("backs") if isinstance(d.get("backs"), list) else []:   # otras fechas de vuelta a medir (p. ej. el día más barato que elegiste)
        if valid_date(b) and b > out and b != back and b not in extra and len(extra) < 3:
            extra.append(b)
    return {"origin": o, "dest": de, "out": out, "back": back, "backs": extra, "hubs": hubs} if hubs else None


def hub_watch(cfg, known, today):
    """Para cada ciudad de conexión: los 4 tramos cortos (origen→conexión, conexión→destino, y a la vuelta destino→conexión, conexión→origen).
    Los que ya se miden por otro lado (known = {(origen, destino, fecha)}) no se repiten. Con ellos la web arma combinaciones de billetes separados de varias aerolíneas."""
    if not cfg:
        return []
    o, de, out, back = cfg["origin"], cfg["dest"], cfg["out"], cfg["back"]
    legs, seen, res = [], set(known), []
    for h in cfg["hubs"]:
        v, sc = h["via"], h["second"]
        legs += [(o, v, out), (sc, de, out)]
        for b in [back] + list(cfg.get("backs") or []):
            legs += [(de, sc, b), (v, o, b)]
    for a, b, d in legs:
        if d <= today or (a, b, d) in seen:
            continue
        seen.add((a, b, d))
        res.append({"id": f"H-{a}-{b}-{d[5:]}", "origin": a, "dest": b, "date": d, "label": f"{a} → {b}"})
    return res


def auto_live_watch(routes, today):
    """Por defecto se vigilan en vivo los primeros AUTO_LIVE tramos de monitor_routes.json (sin filtro de aerolínea y con fecha futura)."""
    out, n = [], 0
    for r in routes:
        if r.get("airline") or r["date"] < today:
            continue
        if not r.get("core"):
            if n >= AUTO_LIVE:
                continue
            n += 1
        w = {"id": ("L-" + r["id"])[:40], "origin": r["origin"], "dest": r["dest"], "date": r["date"], "label": r["label"]}
        if r.get("core"):
            w["core"] = True
        out.append(w)
    return out


def flex_watch(routes, today):
    """Fechas cercanas (fecha ± flex) de los tramos con «flex» en monitor_routes.json. Primero ±1 de todos los tramos, luego ±2, ±3:
    así un escaneo a medias ya cubre lo más útil."""
    out = []
    for k in range(1, FLEX_MAX_DAYS + 1):
        for r in routes:
            if r.get("airline") or r.get("flex", 0) < k or r["date"] <= today:
                continue
            for sign in (-1, 1):
                d = (_date.fromisoformat(r["date"]) + timedelta(days=sign * k)).isoformat()
                if d <= today:
                    continue
                out.append({"id": ("F" + d.replace("-", "") + "-" + r["id"])[:40], "origin": r["origin"], "dest": r["dest"], "date": d,
                            "label": r["label"], "base": r["id"], "off": sign * k})
    return out


COMBO_FLEX_PATH = "monitor_combo_flex.json"
COMBO_FLEX_CAP = _int_env("SERPAPI_COMBO_CAP", 40, 0, 100)   # tope mensual de fechas cercanas de las combinaciones (dentro del tope total)


def combo_flex_watch(today):
    """Fechas cercanas (±flex) de los tramos largos de las combinaciones (monitor_combo_flex.json), p. ej. Madrid→Resistencia."""
    if not os.path.isfile(COMBO_FLEX_PATH):
        return []
    try:
        with open(COMBO_FLEX_PATH, encoding="utf-8") as f:
            raw = json.load(f)
    except (OSError, ValueError):
        return []
    rs, singles = [], []
    for x in raw if isinstance(raw, list) else []:
        try:
            d = _date.fromisoformat(x["date"]).isoformat()
            if x.get("single") is True and re.fullmatch(r"[A-Z]{3}", x["origin"]) and re.fullmatch(r"[A-Z]{3}", x["dest"]):   # un día suelto que falta por medir
                if d > today:
                    singles.append({"id": ("F" + d.replace("-", "") + "-" + re.sub(r"[^A-Za-z0-9-]", "", str(x["id"])))[:40], "origin": x["origin"], "dest": x["dest"], "date": d,
                                    "label": str(x.get("label", ""))[:60], "base": re.sub(r"[^A-Za-z0-9-]", "", str(x["id"]))[:24], "off": 0})
                continue
            fx = max(0, min(FLEX_MAX_DAYS, int(x.get("flex", FLEX_MAX_DAYS))))
            if re.fullmatch(r"[A-Z]{3}", x["origin"]) and re.fullmatch(r"[A-Z]{3}", x["dest"]) and fx:
                rs.append({"id": re.sub(r"[^A-Za-z0-9-]", "", str(x["id"]))[:24] or "CF", "origin": x["origin"], "dest": x["dest"], "date": d,
                           "label": str(x.get("label", ""))[:60], "flex": fx})
        except (KeyError, ValueError, TypeError):
            continue
    return flex_watch(rs[:8], today) + singles[:8]


def live_options(resp):
    """De la respuesta de SerpApi saca (el más barato, el más cómodo). Cómodo = como mucho 1 escala, sin escala nocturna,
    escalas de ≤ 6 h y duración ≤ 1,5 × la del vuelo más corto; es el más barato que cumple eso."""
    flights = []
    if not isinstance(resp, dict):
        return None, None
    for k in ("best_flights", "other_flights"):
        for f in resp.get(k) or []:
            if not isinstance(f, dict):
                continue
            try:
                price = float(f.get("price"))
            except (TypeError, ValueError):
                continue
            segs = [sg for sg in (f.get("flights") or []) if isinstance(sg, dict)]
            if not (0 < price < 100000) or not segs:
                continue
            lay = [l for l in (f.get("layovers") or []) if isinstance(l, dict)]
            dur = f.get("total_duration")
            dur = int(dur) if isinstance(dur, (int, float)) and not isinstance(dur, bool) and 0 < dur < 10000 else None
            lays = [l.get("duration") for l in lay if isinstance(l.get("duration"), (int, float)) and not isinstance(l.get("duration"), bool)]
            dep = (segs[0].get("departure_airport") or {}).get("time") if isinstance(segs[0].get("departure_airport"), dict) else None
            arr = (segs[-1].get("arrival_airport") or {}).get("time") if isinstance(segs[-1].get("arrival_airport"), dict) else None
            airlines = []
            for sg in segs:
                a = safe_label(sg.get("airline"), "")[:40]
                if a and a not in airlines:
                    airlines.append(a)
            flights.append({
                "price_eur": round(price, 2), "stops": len(segs) - 1, "duration_min": dur,
                "airlines": airlines[:3], "dep": dep if isinstance(dep, str) and TIME_RE.match(dep) else "",
                "arr": arr if isinstance(arr, str) and TIME_RE.match(arr) else "",
                "overnight": any(l.get("overnight") is True for l in lay), "max_layover": int(max(lays)) if lays else 0,
            })
    if not flights:
        return None, None
    cheapest = min(flights, key=lambda x: (x["price_eur"], x["duration_min"] or 10**6))
    durs = [x["duration_min"] for x in flights if x["duration_min"]]
    shortest = min(durs) if durs else None
    ok = [x for x in flights if x["stops"] <= 1 and not x["overnight"] and x["max_layover"] <= 360
          and (shortest is None or (x["duration_min"] and x["duration_min"] <= shortest * 1.5))]
    comfy = min(ok, key=lambda x: (x["price_eur"], x["duration_min"] or 10**6)) if ok else None
    if comfy is cheapest:
        comfy = None
    for x in (cheapest, comfy):
        if x:
            x.pop("overnight", None)
            x.pop("max_layover", None)
    return cheapest, comfy


def parse_google_history(pi):
    """Historial de precios que Google Flights da en price_insights: [[timestamp, precio], ...] → [[YYYY-MM-DD, precio], ...] (≤ 90 días)."""
    out = {}
    rows = pi.get("price_history") if isinstance(pi, dict) else None
    for h in (rows if isinstance(rows, list) else [])[:400]:
        if not (isinstance(h, list) and len(h) >= 2):
            continue
        ts, p = h[0], h[1]
        if any(isinstance(v, bool) or not isinstance(v, (int, float)) for v in (ts, p)) or not (1e9 < ts < 5e9) or not (0 < p < 100000):
            continue
        out[datetime.fromtimestamp(ts, timezone.utc).strftime("%Y-%m-%d")] = round(float(p), 2)
    return [[d, out[d]] for d in sorted(out)][-90:]


def fetch_live(w):
    """Una búsqueda en SerpApi (Google Flights, solo ida). Devuelve (resultado o None, fatal). fatal = clave rechazada o límite (429)."""
    params = {"engine": "google_flights", "departure_id": w["origin"], "arrival_id": w["dest"], "outbound_date": w["date"], "type": "1" if w.get("ret") else "2",
              "currency": "EUR", "hl": "es", "api_key": SERPAPI_KEY}      # exactamente la consulta probada en el Playground de SerpApi
    if w.get("inc"):
        params["include_airlines"] = w["inc"]
    if w.get("ret"):
        params["return_date"] = w["ret"]            # ida y vuelta: el precio es el total del billete combinado
    if "stops" in w:
        params["stops"] = str(w["stops"] + 1)       # SerpApi: 1 = solo directos, 2 = ≤ 1 escala, 3 = ≤ 2 escalas
    try:
        r = requests.get(SERP_URL, params=params, timeout=75)      # una búsqueda tarda ~20 s
    except Exception as e:
        print(f"{w['id']}: SerpApi no respondió ({type(e).__name__})")      # nunca se imprime la URL: lleva la clave
        return None, False
    if r.status_code in (401, 403):
        print("SerpApi: clave rechazada (revisa el secreto SERPAPI_KEY); se detienen las consultas en vivo")
        return None, True
    if r.status_code == 429:
        print("SerpApi: límite de peticiones (429); se detienen las consultas en vivo")
        return None, True
    if r.status_code != 200:
        print(f"{w['id']}: SerpApi HTTP {r.status_code}")
        return None, False
    try:
        data = r.json()
    except ValueError:
        print(f"{w['id']}: respuesta de SerpApi no válida")
        return None, False
    if isinstance(data, dict) and data.get("error"):
        print(f"{w['id']} {w['date']}: SerpApi sin resultados ({safe_label(data.get('error'), 'sin detalle')[:80]})")
        return None, False
    cheapest, comfy = live_options(data)
    if cheapest is None:
        print(f"{w['id']} {w['date']}: sin vuelos en la respuesta de Google Flights")
        return None, False
    pi = data.get("price_insights") if isinstance(data, dict) and isinstance(data.get("price_insights"), dict) else {}
    level = pi.get("price_level") if pi.get("price_level") in ("low", "typical", "high") else None
    rng = pi.get("typical_price_range")
    typical = [round(float(v), 2) for v in rng[:2] if isinstance(v, (int, float)) and not isinstance(v, bool) and 0 < v < 100000] if isinstance(rng, list) else []
    return {"cheapest": cheapest, "comfortable": comfy, "level": level, "typical": typical, "history": parse_google_history(pi),
            "options": live_list(data), "url": safe_gf_url(data)}, False


def serp_used(conn, today):
    return conn.execute("SELECT COALESCE(SUM(n), 0) FROM serp_usage WHERE day >= ? AND day <= ?", (period_start(today), today)).fetchone()[0]


def flex_used(conn, today):
    return conn.execute("SELECT COALESCE(SUM(n), 0) FROM serp_flex WHERE day >= ? AND day <= ?", (period_start(today), today)).fetchone()[0]


def flex_summary(conn, fwatch, today):
    """Precio real de las fechas cercanas, en versión ligera (sin historial; pocas opciones) para prices.json."""
    meta = {w["id"]: w for w in fwatch}
    out = []
    for x in live_summary(conn, fwatch, today):
        w = meta.get(x["id"])
        if not w or x["day"] < (_date.fromisoformat(today) - timedelta(days=FLEX_EVERY_DAYS * 3)).isoformat():
            continue                                     # mediciones de hace más de un mes ya no sirven
        out.append({**{k: x[k] for k in ("id", "label", "origin", "dest", "date", "day", "price_eur", "cheapest", "level", "url")},
                    "base": w["base"], "off": w["off"], "options": x["options"][:4]})
    return out


def extra_summary(conn, xwatch, today):
    """Mediciones extra (ida y vuelta / aeropuertos alternativos) en versión ligera para prices.json."""
    out = []
    for x in live_summary(conn, xwatch, today):
        if x["day"] < (_date.fromisoformat(today) - timedelta(days=EXTRA_EVERY_DAYS * 3)).isoformat():
            continue
        out.append({**{k: x[k] for k in ("id", "label", "origin", "dest", "date", "day", "price_eur", "cheapest", "level", "url")},
                    **({"ret": x["ret"]} if x.get("ret") else {}), "options": x["options"][:6]})
    return out


def row_date(detail, options=None):
    """Fecha de salida a la que corresponde una medición guardada (si no la trae, se deduce del primer vuelo)."""
    try:
        d = json.loads(detail) if isinstance(detail, str) else (detail or {})
    except ValueError:
        return None
    if isinstance(d, dict) and isinstance(d.get("date"), str):
        return d["date"]
    dep = ((d.get("cheapest") or {}).get("dep") if isinstance(d, dict) and isinstance(d.get("cheapest"), dict) else None)
    if not dep and options:
        try:
            dep = (json.loads(options) if isinstance(options, str) else options)[0]["segs"][0]["dep"]
        except (ValueError, KeyError, IndexError, TypeError):
            dep = None
    return dep[:10] if isinstance(dep, str) and re.match(r"\d{4}-\d{2}-\d{2}", dep) else None


def live_backoff(conn, wid, today):
    """Un tramo que lleva días sin resultados (≥3 fallos en la última semana y ningún precio) se reintenta solo cada 3 días."""
    week = (_date.fromisoformat(today) - timedelta(days=7)).isoformat()
    fails = [r[0] for r in conn.execute("SELECT day FROM live_fail WHERE id = ? AND day >= ? AND day < ? ORDER BY day", (wid, week, today))]
    if len(fails) < 3 or conn.execute("SELECT 1 FROM live_prices WHERE id = ? AND day >= ?", (wid, week)).fetchone():
        return False
    return (_date.fromisoformat(today) - _date.fromisoformat(fails[-1])).days < 3


def run_live(conn, watch, today, every=None, run_cap=None, flex_cap=None, cap_table="serp_flex"):
    """Consulta en vivo los tramos vigilados que aún no se midieron hoy, respetando el tope mensual y el de la ejecución.
    Cada intento cuenta como búsqueda (también si falla), así nunca se pasa del tope. Devuelve el número de búsquedas hechas."""
    if not SERPAPI_KEY or not watch:
        return 0
    every, run_cap = every or LIVE_EVERY_DAYS, run_cap or SERP_RUN_CAP
    used, sent, t0 = serp_used(conn, today), 0, time.monotonic()
    fused = conn.execute(f"SELECT COALESCE(SUM(n), 0) FROM {cap_table} WHERE day >= ? AND day <= ?", (period_start(today), today)).fetchone()[0] if flex_cap is not None else 0   # cap_table es siempre una constante interna
    for w in watch:
        recent = (_date.fromisoformat(today) - timedelta(days=every - 1)).isoformat()
        orow = conn.execute("SELECT day, options, rdate FROM live_options WHERE day >= ? AND id = ?", (recent, w["id"])).fetchone()
        fresh = bool(orow) and (orow[2] or row_date(None, orow[1])) in (None, w["date"])     # una medición de OTRA fecha (el tramo cambió de día) no vale: se vuelve a buscar
        if fresh or conn.execute("SELECT 1 FROM live_fail WHERE day = ? AND id = ?", (today, w["id"])).fetchone():
            continue                                    # como mucho una búsqueda cada LIVE_EVERY_DAYS días por tramo (si la medición vieja no guardó vuelos, se repite) (y una al día si no hubo resultados)
        if live_backoff(conn, w["id"], today):
            continue
        if used >= SERP_MONTHLY_CAP or sent >= run_cap or (flex_cap is not None and fused >= flex_cap):
            print(f"SerpApi: tope alcanzado ({used}/{SERP_MONTHLY_CAP} este mes, {sent}/{run_cap} en esta ejecución" + (f", fechas cercanas {fused}/{flex_cap}" if flex_cap is not None else "") + "); no se consultan más tramos")
            break
        if time.monotonic() - t0 > SERP_DEADLINE_S:
            print("SerpApi: tiempo máximo de la ejecución alcanzado")
            break
        used += 1
        sent += 1
        conn.execute("INSERT INTO serp_usage (day, n) VALUES (?, 1) ON CONFLICT(day) DO UPDATE SET n = n + 1", (today,))
        if flex_cap is not None:
            fused += 1
            conn.execute(f"INSERT INTO {cap_table} (day, n) VALUES (?, 1) ON CONFLICT(day) DO UPDATE SET n = n + 1", (today,))
        conn.commit()
        res, fatal = fetch_live(w)
        if res:
            conn.execute("INSERT OR REPLACE INTO live_prices (day, id, price_eur, detail) VALUES (?, ?, ?, ?)",
                         (today, w["id"], res["cheapest"]["price_eur"], json.dumps({**{k: res.get(k) for k in ("cheapest", "comfortable", "level", "typical", "history")}, "date": w["date"]}, ensure_ascii=False)))
            conn.execute("INSERT OR REPLACE INTO live_options (id, day, options, url, rdate) VALUES (?, ?, ?, ?, ?)",
                         (w["id"], today, json.dumps(res.get("options") or [], ensure_ascii=False), res.get("url") or "", w["date"]))
            conn.commit()
        elif not fatal:
            conn.execute("INSERT OR REPLACE INTO live_fail (day, id) VALUES (?, ?)", (today, w["id"]))
            conn.commit()
        if fatal:
            break
    return sent


def live_summary(conn, watch, today):
    """Resumen para prices.json: última medición de cada tramo vigilado y su historial de precios."""
    out = []
    for w in watch:
        rows = [r for r in conn.execute("SELECT day, price_eur, detail FROM live_prices WHERE id = ? ORDER BY day DESC LIMIT 90", (w["id"],)).fetchall()[::-1]
                if row_date(r[2]) in (None, w["date"])]     # solo mediciones de la fecha que se vigila ahora
        if not rows:
            continue
        try:
            d = json.loads(rows[-1][2])
        except ValueError:
            continue
        vals = [r[1] for r in rows]
        orow = conn.execute("SELECT day, options, url, rdate FROM live_options WHERE id = ?", (w["id"],)).fetchone()
        try:
            options = json.loads(orow[1]) if orow and orow[0] == rows[-1][0] and (orow[3] or row_date(None, orow[1])) in (None, w["date"]) else []
        except ValueError:
            options = []
        out.append({"options": options, "url": (orow[2] if orow and orow[0] == rows[-1][0] else ""), "id": w["id"], "label": w["label"], "origin": w["origin"], "dest": w["dest"], "date": w["date"], **({"ret": w["ret"]} if w.get("ret") else {}),
                    "day": rows[-1][0], "price_eur": rows[-1][1], "min_eur": min(vals), "samples": len(vals),
                    "cheapest": d.get("cheapest"), "comfortable": d.get("comfortable"), "level": d.get("level"), "typical": d.get("typical") or [],
                    "google_history": d.get("history") or [],
                    "history": [[r[0], r[1]] for r in rows]})
    return out


def main():
    global _t0, _rate_limited, _area_calls
    _t0, _rate_limited, _area_calls = time.monotonic(), False, 0
    os.makedirs("data", exist_ok=True)
    conn = init_db()
    now = datetime.now(timezone.utc).isoformat()
    latest_summary = []

    if not TRAVELPAYOUTS_TOKEN:
        print("Sin TRAVELPAYOUTS_TOKEN: no se registran precios.")

    routes_all = merge_core(load_routes(), load_routes(CORE_PATH, []) if os.path.isfile(CORE_PATH) else [])
    exact_prices = {}                       # id -> (precio, origen del dato)
    for r in routes_all:
        p = fetch_price(r)
        if p is not None:
            exact_prices[r["id"]] = (p, "dia")

    try:
        with open(JSON_PATH, encoding="utf-8") as f:
            previous_calendar = json.load(f).get("calendar")
    except (OSError, ValueError, AttributeError):
        previous_calendar = None
    known = {(r["origin"], r["dest"], r["date"]): exact_prices[r["id"]][0] for r in routes_all if r["id"] in exact_prices and not r.get("airline")}
    calendar = build_calendar(routes_all, previous_calendar, now[:10], known)

    # Si la caché no tiene el día exacto, el calendario del mes suele traer ese día: se usa como precio de la ruta
    by_key = {(c["origin"], c["dest"], c["month"]): c for c in calendar}
    for r in routes_all:
        if r["id"] in exact_prices or r.get("airline"):
            continue
        c = by_key.get((r["origin"], r["dest"], r["date"][:7]))
        fresh = bool(c) and bool(c.get("trend")) and c["trend"][-1][0] == now[:10]   # solo datos consultados hoy, no los conservados de ayer
        p = (c.get("days") or {}).get(r["date"]) if fresh else None
        if isinstance(p, (int, float)) and 0 < p < 100000:
            exact_prices[r["id"]] = (float(p), "calendario")

    # Precio REAL de Google Flights (SerpApi) para los tramos de live_watch.json: manda sobre el de la caché
    watch = (load_live_watch(today=now[:10]) if os.path.exists(LIVE_WATCH_PATH) else []) or auto_live_watch(routes_all, now[:10])
    has_core = any(w.get("core") for w in watch)
    searches = run_live(conn, [w for w in watch if w.get("core") or not has_core], now[:10])
    if has_core:
        searches += run_live(conn, [w for w in watch if not w.get("core")], now[:10], every=NONCORE_EVERY_DAYS)
    fwatch = flex_watch(routes_all, now[:10]) if SERPAPI_KEY else []
    horizon = (_date.fromisoformat(now[:10]) + timedelta(days=FLEX_NEAR_DAYS)).isoformat()
    near = [w for w in fwatch if w["date"] <= horizon]
    fsearches = run_live(conn, near, now[:10], every=FLEX_NEAR_EVERY, run_cap=FLEX_NEAR_RUN_CAP, flex_cap=FLEX_MONTHLY_CAP) if near else 0
    far = [w for w in fwatch if w["date"] > horizon]
    fsearches += run_live(conn, far, now[:10], every=FLEX_EVERY_DAYS, run_cap=FLEX_RUN_CAP, flex_cap=FLEX_MONTHLY_CAP) if far else 0
    cwatch = combo_flex_watch(now[:10]) if SERPAPI_KEY else []
    fsearches += run_live(conn, [w for w in cwatch if w["date"] <= horizon], now[:10], every=FLEX_NEAR_EVERY, run_cap=24, flex_cap=COMBO_FLEX_CAP, cap_table="serp_cflex") if cwatch else 0
    fsearches += run_live(conn, [w for w in cwatch if w["date"] > horizon], now[:10], every=FLEX_EVERY_DAYS, run_cap=24, flex_cap=COMBO_FLEX_CAP, cap_table="serp_cflex") if cwatch else 0
    xwatch = extra_watch(load_routes(EXTRA_PATH, []) if os.path.isfile(EXTRA_PATH) else [], now[:10]) if SERPAPI_KEY else []
    xsearches = run_live(conn, xwatch, now[:10], every=EXTRA_EVERY_DAYS, run_cap=EXTRA_RUN_CAP) if xwatch else 0
    hwatch = hub_watch(load_hubs() if os.path.isfile(HUBS_PATH) else None, {(w["origin"], w["dest"], w["date"]) for w in watch + xwatch}, now[:10]) if SERPAPI_KEY else []
    hsearches = run_live(conn, hwatch, now[:10], every=HUB_EVERY_DAYS, run_cap=HUB_RUN_CAP, flex_cap=HUB_MONTHLY_CAP, cap_table="serp_hub") if hwatch else 0
    for w in watch:
        row = next(((r[0],) for r in conn.execute("SELECT price_eur, detail FROM live_prices WHERE day >= ? AND id = ? ORDER BY day DESC",
                                                   ((_date.fromisoformat(now[:10]) - timedelta(days=LIVE_EVERY_DAYS)).isoformat(), w["id"])) if row_date(r[1]) in (None, w["date"])), None)
        if not row:
            continue
        for r in routes_all:
            if not r.get("airline") and (r["origin"], r["dest"], r["date"]) == (w["origin"], w["dest"], w["date"]):
                exact_prices[r["id"]] = (float(row[0]), "vivo")

    n_ok = sum(1 for v in exact_prices.values() if v[1] == "dia")
    n_cal = sum(1 for v in exact_prices.values() if v[1] == "calendario")
    n_live = sum(1 for v in exact_prices.values() if v[1] == "vivo")
    print(f"Resumen: {len(routes_all)} rutas · {n_ok} con precio del día exacto · {n_cal} con precio tomado del calendario del mes · "
          f"{n_live} con precio real en vivo · {len(routes_all) - n_ok - n_cal - n_live} sin datos · {len(calendar)} calendarios mensuales")
    if SERPAPI_KEY:
        print(f"SerpApi: {searches} búsquedas en esta ejecución · {serp_used(conn, now[:10])}/{SERP_MONTHLY_CAP} este mes · {len(watch)} tramos vigilados")
    else:
        print("SerpApi: sin SERPAPI_KEY, no se consultan precios en vivo")

    for r in routes_all:
        got = exact_prices.get(r["id"])
        if got is None:
            print(f"{r['id']}: sin datos de precio hoy")
            continue
        price, source = got
        if source == "calendario":
            print(f"{r['id']} {r['date']}: sin precio del día exacto en la caché; se usa el del calendario del mes ({price:.2f} €)")

        # Historial anterior (sin contar el precio de hoy)
        history = [row[0] for row in conn.execute(
            "SELECT price_eur FROM snapshots WHERE route_id = ? ORDER BY id ASC", (r["id"],)
        ).fetchall()]
        last = history[-1] if history else None

        conn.execute("INSERT INTO snapshots (ts, route_id, price_eur) VALUES (?, ?, ?)", (now, r["id"], price))
        conn.commit()

        sorted_all = sorted(history + [price])
        if len(sorted_all) >= MIN_SAMPLES:
            p20 = percentile_cont(sorted_all, 0.20)
        else:
            p20 = None  # aun no hay datos suficientes para un percentil fiable

        hist_rows = conn.execute(
            "SELECT substr(ts, 1, 10), price_eur FROM snapshots WHERE route_id = ? ORDER BY id DESC LIMIT 180", (r["id"],)
        ).fetchall()[::-1]
        latest_summary.append({
            "id": r["id"], "label": r["label"], "origin": r["origin"], "dest": r["dest"],
            "date": r["date"], "price_eur": price, "source": source, **({"airline": r["airline"]} if r.get("airline") else {}),
            "p20_eur": round(p20, 2) if p20 is not None else None,
            "samples": len(sorted_all),
            "history": [[d, p] for d, p in hist_rows],
        })

        # Menos ruido: solo avisa si el precio cambió respecto a la última medición Y
        #  a) es un mínimo nuevo del histórico, o
        #  b) hay suficientes datos y está en la zona de compra (<= P20).
        changed = last is None or abs(price - last) > 0.01
        new_min = bool(history) and price < min(history)
        in_buy_zone = p20 is not None and price <= p20
        if changed and (new_min or in_buy_zone):
            motivo = "mínimo histórico" if new_min else "zona de compra (P20)"
            gflights = f"https://www.google.com/travel/flights?q=Flights%20from%20{r['origin']}%20to%20{r['dest']}%20on%20{r['date']}%20oneway&curr=EUR"
            umbral = f" · umbral P20: {p20:.2f} €" if p20 is not None else ""
            msg = (
                f"📉 *BAJADA DE TARIFA ({motivo})*\n"
                f"• Ruta: *{r['label']}*\n"
                f"• Fecha: `{r['date']}`\n"
                f"• Precio visto: *{price:.2f} €*{umbral}\n"
                f"• Mediciones: {len(sorted_all)}\n"
                f"• [Verificar en Google Flights]({gflights})\n"
                f"{'_Precio real de Google Flights (vía SerpApi): confírmalo antes de pagar._' if source == 'vivo' else '_Precio en caché de Aviasales: confirma antes de comprar._'}"
            )
            send_telegram(msg)

    routes_now = routes_all
    monthly, month_alerts = track_monthly(conn, calendar, now[:10])
    if month_alerts:
        send_telegram(monthly_alert_text(month_alerts))
    hits = track_targets(conn, routes_now, calendar, exact_prices, now[:10])
    if hits:
        send_telegram(target_alert_text(hits))
    digest = weekly_digest(conn, monthly, calendar, now[:10]) if TRAVELPAYOUTS_TOKEN else None
    if digest:
        send_telegram(digest)
    new_alerts = window_alerts(routes_now, calendar, previous_calendar)
    if new_alerts:
        send_telegram(alert_text(new_alerts))
    live = live_summary(conn, watch, now[:10])
    flex = flex_summary(conn, flex_watch(routes_all, now[:10]) + combo_flex_watch(now[:10]), now[:10])
    hub = extra_summary(conn, hub_watch(load_hubs() if os.path.isfile(HUBS_PATH) else None, {(w["origin"], w["dest"], w["date"]) for w in watch + extra_watch(load_routes(EXTRA_PATH, []) if os.path.isfile(EXTRA_PATH) else [], now[:10])}, now[:10]), now[:10])
    extra = extra_summary(conn, extra_watch(load_routes(EXTRA_PATH, []) if os.path.isfile(EXTRA_PATH) else [], now[:10]), now[:10])
    live_meta = {"month": now[:7], "used": serp_used(conn, now[:10]), "cap": SERP_MONTHLY_CAP, "enabled": bool(SERPAPI_KEY), "flex_used": flex_used(conn, now[:10]), "flex_cap": FLEX_MONTHLY_CAP, "hub_cap": HUB_MONTHLY_CAP}
    with open(JSON_PATH, "w", encoding="utf-8") as f:
        json.dump({"updated_at": now, "tracker_version": VERSION, "routes": latest_summary, "calendar": calendar, "monthly": monthly,
                   "live": live, "flex": flex, "extra": extra, "hub": hub, "live_meta": live_meta}, f, indent=2, ensure_ascii=False)

    conn.close()


if __name__ == "__main__":
    main()

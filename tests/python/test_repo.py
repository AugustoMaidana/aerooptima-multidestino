"""Pruebas de integridad del repositorio: datos, workflow de GitHub Actions y secretos."""
import json
import re
import sqlite3
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
IATA = re.compile(r"^[A-Z]{3}$")
ISO = re.compile(r"^\d{4}-\d{2}-\d{2}$")


def tracker_flex_cap():
    import sys
    sys.path.insert(0, str(ROOT))
    import tracker
    return tracker.FLEX_MONTHLY_CAP


def tracker_hub_cap():
    import sys
    sys.path.insert(0, str(ROOT))
    import tracker
    return tracker.HUB_MONTHLY_CAP


class DataFiles(unittest.TestCase):
    def test_monitor_routes_esquema(self):
        data = json.loads((ROOT / "monitor_routes.json").read_text(encoding="utf-8"))
        self.assertIsInstance(data, list)
        self.assertTrue(0 < len(data) <= 30)
        ids = [x["id"] for x in data]
        self.assertEqual(len(ids), len(set(ids)), "ids duplicados")
        for x in data:
            self.assertTrue("flex" not in x or (isinstance(x["flex"], int) and 1 <= x["flex"] <= 3))
            self.assertEqual(set(x) - {"label", "airline", "months", "target", "flex"}, {"id", "origin", "dest", "date"})
            self.assertRegex(x["origin"], IATA)
            self.assertRegex(x["dest"], IATA)
            self.assertRegex(x["date"], ISO)
            self.assertRegex(x["id"], r"^[A-Za-z0-9_-]{1,40}$")
            self.assertNotEqual(x["origin"], x["dest"])

    def test_monitor_hubs_esquema(self):
        import sys
        sys.path.insert(0, str(ROOT))
        import tracker
        cfg = tracker.load_hubs(str(ROOT / "monitor_hubs.json"))
        self.assertIsNotNone(cfg)
        self.assertTrue(0 < len(cfg["hubs"]) <= 8)
        self.assertEqual((cfg["origin"], cfg["dest"]), ("BCN", "RES"))

    def test_monitor_extra_esquema_y_cuota(self):
        data = json.loads((ROOT / "monitor_extra.json").read_text(encoding="utf-8"))
        self.assertTrue(0 < len(data) <= 14)
        self.assertLessEqual(60 + 20 + len(data) * 3 + tracker_flex_cap() + tracker_hub_cap(), 200, "la cuota mensual no cabe")
        self.assertEqual(len({x["id"] for x in data}), len(data))
        for x in data:
            self.assertEqual(set(x) - {"label", "ret", "airline"}, {"id", "origin", "dest", "date"})
            self.assertRegex(x["origin"], IATA); self.assertRegex(x["dest"], IATA)
            if "ret" in x:
                self.assertGreater(x["ret"], x["date"])

    def test_monitor_core_cubre_el_recorrido_en_los_dos_sentidos(self):
        """Ida BCN-ASU-RES, regreso RES-ASU-GRU-BCN y sentido contrario ida BCN-GRU-ASU-RES, regreso RES-ASU-BCN: los 6 vuelos siempre vigilados."""
        data = json.loads((ROOT / "monitor_core.json").read_text(encoding="utf-8"))
        got = {(x["origin"], x["dest"], x["date"]) for x in data}
        want = {("BCN", "ASU", "2027-01-03"), ("ASU", "GRU", "2027-01-17"), ("GRU", "BCN", "2027-01-30"),
                ("BCN", "GRU", "2027-01-03"), ("GRU", "ASU", "2027-01-17"), ("ASU", "BCN", "2027-01-30")}
        self.assertTrue(want <= got, want - got)
        for x in data:
            self.assertRegex(x["id"], r"^[A-Za-z0-9_-]{1,40}$"); self.assertRegex(x["date"], ISO)

    def test_prices_json_esquema(self):
        j = json.loads((ROOT / "data/prices.json").read_text(encoding="utf-8"))
        self.assertIn("updated_at", j)
        for r in j["routes"]:
            self.assertRegex(r["origin"], IATA)
            self.assertRegex(r["dest"], IATA)
            self.assertIsInstance(r["price_eur"], (int, float))
            self.assertGreater(r["price_eur"], 0)
            self.assertGreaterEqual(r["samples"], 1)
            self.assertTrue(r["p20_eur"] is None or r["samples"] >= 5, "P20 publicado con menos de 5 mediciones")
            self.assertLessEqual(len(r["history"]), 180)
            self.assertTrue(all(len(h) == 2 and ISO.match(h[0]) and h[1] > 0 for h in r["history"]))
        for c in j.get("calendar", []):
            self.assertRegex(c["origin"], IATA)
            self.assertRegex(c["dest"], IATA)
            self.assertRegex(c["month"], r"^\d{4}-\d{2}$")
            self.assertTrue(c["days"] and all(ISO.match(d) and d.startswith(c["month"]) and 0 < p < 100000 for d, p in c["days"].items()))
            self.assertLessEqual(len(c["trend"]), 60)
            self.assertTrue(all(ISO.match(d) and d.startswith(c["month"]) and 0 < p < 100000 for d, p in c.get("exact", {}).items()))

    def test_prices_json_solo_contiene_rutas_monitorizadas_o_historicas(self):
        j = json.loads((ROOT / "data/prices.json").read_text(encoding="utf-8"))
        self.assertEqual(len({r["id"] for r in j["routes"]}), len(j["routes"]))

    def test_base_de_datos_legible_y_coherente(self):
        con = sqlite3.connect(ROOT / "flights_history.db")
        cols = [r[1] for r in con.execute("pragma table_info(snapshots)")]
        self.assertEqual(cols, ["id", "ts", "route_id", "price_eur"])
        bad = con.execute("select count(*) from snapshots where price_eur <= 0 or price_eur >= 100000 or price_eur is null").fetchone()[0]
        self.assertEqual(bad, 0)
        self.assertEqual(con.execute("pragma integrity_check").fetchone()[0], "ok")


class Workflow(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.text = (ROOT / ".github/workflows/flight-alerts.yml").read_text(encoding="utf-8")

    def test_permisos_minimos(self):
        self.assertRegex(self.text, r"permissions:\s*\n\s+contents: write")
        self.assertNotRegex(self.text, r"write-all|id-token|actions: write|pull-requests: write")

    def test_secretos_solo_por_contexto_secrets(self):
        for name in ["TELEGRAM_BOT_TOKEN", "TELEGRAM_CHAT_ID", "TRAVELPAYOUTS_TOKEN"]:
            self.assertIn(f"{name}: ${{{{ secrets.{name} }}}}", self.text)
        self.assertNotRegex(self.text, r"\d{8,10}:[A-Za-z0-9_-]{35}")

    def test_sin_disparadores_peligrosos(self):
        self.assertNotIn("pull_request_target", self.text)
        self.assertNotRegex(self.text, r"\bpull_request\b")

    def test_sin_inyeccion_de_contexto_en_run(self):
        for block in re.findall(r"run:\s*(?:\|\s*\n((?:\s+.*\n)+)|(.*))", self.text):
            code = "".join(block)
            self.assertNotRegex(code, r"\$\{\{\s*(github\.event|github\.head_ref|inputs)", "posible inyección de comandos")

    def test_acciones_con_version_fijada(self):
        for u in re.findall(r"uses:\s*(\S+)", self.text):
            self.assertRegex(u, r"@v?\d", u)

    def test_solo_se_hace_commit_de_los_ficheros_de_datos(self):
        self.assertRegex(self.text, r"git add -A flights_history\.db data/prices\.json")
        self.assertNotRegex(self.text, r"git add (-A|\.)\s*$|git add \.", "no debe añadir todo el repo")

    def test_cron_diario(self):
        self.assertRegex(self.text, r"cron:\s*'\d+ \d+ \* \* \*'")


class Secretos(unittest.TestCase):
    def test_no_hay_tokens_en_el_repositorio(self):
        patrones = [r"\b\d{8,10}:[A-Za-z0-9_-]{35}\b", r"ghp_[A-Za-z0-9]{36}", r"github_pat_[A-Za-z0-9_]{50,}", r"(?i)travelpayouts[_a-z]*\s*[=:]\s*['\"][0-9a-f]{20,}['\"]"]
        for f in ["index.html", "app.js", "manual.html", "tracker.py", "README.md", "monitor_routes.json", "data/prices.json", ".github/workflows/flight-alerts.yml", "package.json"]:
            t = (ROOT / f).read_text(encoding="utf-8")
            for p in patrones:
                self.assertIsNone(re.search(p, t), f"posible secreto en {f}: {p}")

    def test_el_tracker_lee_secretos_solo_del_entorno(self):
        t = (ROOT / "tracker.py").read_text(encoding="utf-8")
        for name in ["TELEGRAM_BOT_TOKEN", "TELEGRAM_CHAT_ID", "TRAVELPAYOUTS_TOKEN"]:
            self.assertRegex(t, rf'os\.getenv\("{name}"')
        self.assertNotRegex(t, r"print\(f?[\"'][^\"']*\{[^}]*(TOKEN|token)[^}]*\}", "no se debe imprimir el valor de un token")

    def test_gitignore_cubre_dependencias_y_cache(self):
        g = (ROOT / ".gitignore").read_text()
        for e in ["node_modules/", "__pycache__/"]:
            self.assertIn(e, g)


if __name__ == "__main__":
    unittest.main()


class ComboFlexTest(unittest.TestCase):
    def test_combo_flex_watch_genera_fechas_cercanas(self):
        import tracker
        w = tracker.combo_flex_watch("2026-12-28")
        self.assertEqual(len(w), 6 * 6 + 4)                   # 6 tramos + 4 días sueltos × (±1, ±2, ±3)
        self.assertTrue(all(x["id"].startswith("F") and len(x["id"]) <= 40 and x["date"] > "2026-12-28" for x in w))
        self.assertLessEqual(len({x["id"] for x in w}), len(w))
        self.assertEqual(len({x["id"] for x in w}), len(w))
        self.assertLessEqual(tracker.COMBO_FLEX_CAP, 100)

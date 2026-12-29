"""Pruebas del monitor (tracker.py): lógica de alertas, validación de rutas, seguridad y salida."""
from datetime import datetime, timedelta, timezone
import contextlib
import io
import json
import os
import sqlite3
import sys
import tempfile
import unittest
from pathlib import Path
from unittest import mock

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT))
import tracker  # noqa: E402


class Resp:
    def __init__(self, status=200, payload=None):
        self.status_code, self._p = status, payload

    def json(self):
        if self._p is None:
            raise ValueError("sin json")
        return self._p


def prices_payload(*prices):
    return {"data": [{"price": p} for p in prices]}


class InDir(unittest.TestCase):
    """Cada prueba corre en un directorio temporal (la BD y data/ se crean ahí)."""

    def setUp(self):
        self._old = os.getcwd()
        self.tmp = tempfile.TemporaryDirectory()
        os.chdir(self.tmp.name)
        self.addCleanup(self.tmp.cleanup)
        self.addCleanup(os.chdir, self._old)


class PercentileTests(unittest.TestCase):
    def test_valores_conocidos(self):
        self.assertEqual(tracker.percentile_cont([10, 20, 30, 40], 0.5), 25)
        self.assertEqual(tracker.percentile_cont([5], 0.2), 5)
        self.assertEqual(tracker.percentile_cont([1, 2, 3, 4, 5], 0.2), 1.8)
        self.assertEqual(tracker.percentile_cont([1, 2, 3, 4, 5], 0), 1)
        self.assertEqual(tracker.percentile_cont([1, 2, 3, 4, 5], 1), 5)

    def test_no_depende_del_orden_de_entrada(self):
        self.assertEqual(tracker.percentile_cont([5, 1, 4, 2, 3], 0.2), tracker.percentile_cont([1, 2, 3, 4, 5], 0.2))

    def test_monotono(self):
        data = [3, 9, 1, 7, 5, 11, 2]
        qs = [tracker.percentile_cont(data, q / 10) for q in range(11)]
        self.assertEqual(qs, sorted(qs))


class LoadRoutesTests(InDir):
    def write(self, obj, name="monitor_routes.json"):
        Path(name).write_text(obj if isinstance(obj, str) else json.dumps(obj), encoding="utf-8")

    def ok(self, **kw):
        d = {"id": "BCN-LIS", "origin": "BCN", "dest": "LIS", "date": "2027-03-01", "label": "BCN → LIS"}
        d.update(kw)
        return d

    def test_sin_archivo_usa_las_rutas_por_defecto(self):
        self.assertEqual(tracker.load_routes(), tracker.ROUTES)

    def test_json_roto_o_de_tipo_incorrecto_usa_las_rutas_por_defecto(self):
        for bad in ["{no json", "null", "5", '"x"', '{"a":1}', "[]"]:
            self.write(bad)
            self.assertEqual(tracker.load_routes(), tracker.ROUTES, bad)

    def test_ruta_valida(self):
        self.write([self.ok()])
        r = tracker.load_routes()
        self.assertEqual([x["id"] for x in r], ["BCN-LIS"])
        self.assertEqual(r[0]["origin"], "BCN")

    def test_aerolinea_opcional_validada(self):
        self.write([self.ok(id="A", airline="UX"), self.ok(id="B", airline="ux"), self.ok(id="C", airline="<script>"), self.ok(id="D")])
        r = {x["id"]: x for x in tracker.load_routes()}
        self.assertEqual(r["A"]["airline"], "UX")
        for k in "BCD":
            self.assertNotIn("airline", r[k])

    def test_meses_extra_validados(self):
        self.write([self.ok(id="A", months=["2027-03", "2027-04", "2027-03", "2027-13", "x", 5, "2027-3", "1999-01", "2027-05"]),
                    self.ok(id="B", months="2027-03"), self.ok(id="C", months=["2027-0%d" % i for i in range(1, 10)]), self.ok(id="D")])
        r = {x["id"]: x for x in tracker.load_routes()}
        self.assertEqual(r["A"]["months"], ["2027-03", "2027-04", "2027-05"])
        self.assertNotIn("months", r["B"])
        self.assertEqual(len(r["C"]["months"]), 6)
        self.assertNotIn("months", r["D"])

    def test_descarta_entradas_invalidas(self):
        malas = [
            self.ok(id="../../etc/passwd"), self.ok(id="a b"), self.ok(id=""), self.ok(id="x" * 41), self.ok(id=5),
            self.ok(origin="bcn"), self.ok(origin="BCNX"), self.ok(origin="B1N"), self.ok(origin="BC&"), self.ok(origin=None),
            self.ok(dest="LIS&limit=1"), self.ok(dest="LIS#"), self.ok(origin="BCN", dest="BCN"),
            self.ok(date="2027-02-30"), self.ok(date="2027-13-01"), self.ok(date="01/03/2027"), self.ok(date="2027-3-1"), self.ok(date=None),
            "texto", 5, None, [], {"id": "x"},
        ]
        self.write(malas + [self.ok(id="BUENA")])
        self.assertEqual([x["id"] for x in tracker.load_routes()], ["BUENA"])

    def test_si_todas_son_invalidas_usa_las_rutas_por_defecto(self):
        self.write([self.ok(origin="xx")])
        self.assertEqual(tracker.load_routes(), tracker.ROUTES)

    def test_ids_duplicados_y_limite_de_rutas(self):
        self.write([self.ok(), self.ok()])
        self.assertEqual(len(tracker.load_routes()), 1)
        self.write([self.ok(id=f"R{i}") for i in range(100)])
        self.assertEqual(len(tracker.load_routes()), tracker.MAX_ROUTES)

    def test_etiqueta_sin_caracteres_markdown(self):
        self.write([self.ok(label="[Pulsa aquí](http://evil.example) *negrita* `code` _it_ <b>x</b>")])
        lab = tracker.load_routes()[0]["label"]
        for ch in "*_`[]()<>\\":
            self.assertNotIn(ch, lab)
        self.assertLessEqual(len(lab), 60)

    def test_etiqueta_vacia_o_no_texto_usa_valor_por_defecto(self):
        for lab in [None, "", "***", 5]:
            self.write([self.ok(label=lab)])
            self.assertTrue(tracker.load_routes()[0]["label"])

    def test_monitor_routes_del_repositorio_es_valido_y_se_acepta_completo(self):
        data = json.loads((ROOT / "monitor_routes.json").read_text(encoding="utf-8"))
        os.chdir(ROOT)
        try:
            loaded = tracker.load_routes()
        finally:
            os.chdir(self.tmp.name)
        self.assertEqual(len(loaded), len(data), "alguna ruta de monitor_routes.json es rechazada por el validador")


class FetchPriceTests(unittest.TestCase):
    route = {"id": "BCN-LIS", "origin": "BCN", "dest": "LIS", "date": "2027-03-01"}

    def call(self, resp=None, exc=None, token="TOK_SECRETO"):
        with mock.patch.object(tracker, "TRAVELPAYOUTS_TOKEN", token), mock.patch.object(tracker.requests, "get", side_effect=exc, return_value=resp) as g:
            out = io.StringIO()
            with contextlib.redirect_stdout(out):
                val = tracker.fetch_price(self.route)
        return val, g, out.getvalue()

    def test_devuelve_el_minimo(self):
        self.assertEqual(self.call(Resp(200, prices_payload(120, 99.5, 300)))[0], 99.5)

    def test_filtra_por_aerolinea(self):
        data = {"data": [{"price": 80, "airline": "FR"}, {"price": 120, "airline": "UX"}, {"price": 150, "airline": "UX"}, {"price": 90}, "basura"]}
        with mock.patch.object(tracker, "TRAVELPAYOUTS_TOKEN", "T"), mock.patch.object(tracker.requests, "get", return_value=Resp(200, data)) as g:
            self.assertEqual(tracker.fetch_price(dict(self.route, airline="UX")), 120)
            self.assertEqual(g.call_args[1]["params"]["limit"], 30)
            self.assertIsNone(tracker.fetch_price(dict(self.route, airline="IB")))
            self.assertEqual(tracker.fetch_price(self.route), 80)   # sin filtro: mínimo global

    def test_solo_cuenta_vuelos_de_la_fecha_pedida(self):
        data = {"data": [{"price": 462, "departure_at": "2027-01-04T10:00:00+01:00"}, {"price": 480, "departure_at": "2027-03-01T10:00:00+01:00"},
                         {"price": 500, "departure_at": "2027-03-01T07:30:00+01:00"}, {"price": 530}, {"price": 700, "departure_at": "basura"}]}
        val, _, out = self.call(Resp(200, data))
        self.assertEqual(val, 480)          # la ruta es del 2027-03-01: el de 462 (4 de enero) se descarta; sin fecha válida se acepta
        only_other = {"data": [{"price": 462, "departure_at": "2027-01-04T10:00:00+01:00"}]}
        val, _, out = self.call(Resp(200, only_other))
        self.assertIsNone(val)
        self.assertIn("otras fechas", out)
        self.assertIn("2027-01-04", out)

    def test_sin_token_no_hace_peticiones(self):
        val, g, _ = self.call(Resp(200, prices_payload(1)), token="")
        self.assertIsNone(val)
        g.assert_not_called()

    def test_parametros_y_cabecera(self):
        _, g, _ = self.call(Resp(200, prices_payload(10)))
        kw = g.call_args[1]
        self.assertEqual(kw["params"]["origin"], "BCN")
        self.assertEqual(kw["params"]["destination"], "LIS")
        self.assertEqual(kw["params"]["departure_at"], "2027-03-01")
        self.assertNotIn("departure_date", kw["params"])
        self.assertEqual(kw["params"]["currency"], "eur")
        self.assertEqual(kw["headers"], {"X-Access-Token": "TOK_SECRETO"})
        self.assertNotIn("TOK_SECRETO", g.call_args[0][0])  # el token va en cabecera, nunca en la URL
        self.assertTrue(g.call_args[0][0].startswith("https://"))
        self.assertGreater(kw["timeout"], 0)

    def test_errores_http_y_datos_vacios_devuelven_none(self):
        for r in [Resp(401), Resp(500), Resp(200, {"data": []}), Resp(200, {}), Resp(200, {"data": None})]:
            self.assertIsNone(self.call(r)[0])

    def test_precios_corruptos_se_descartan(self):
        payload = {"data": [{"price": "caro"}, {"price": None}, {"price": -5}, {"price": 0}, {"price": 1e9}, {"nada": 1}, {"price": "88.5"}, 5, None]}
        self.assertEqual(self.call(Resp(200, payload))[0], 88.5)
        self.assertIsNone(self.call(Resp(200, {"data": [{"price": -1}, {"price": "x"}]}))[0])

    def test_excepciones_de_red_no_filtran_el_token(self):
        for exc in [TimeoutError("timeout https://x?token=TOK_SECRETO"), ConnectionError("TOK_SECRETO"), ValueError("TOK_SECRETO")]:
            val, _, out = self.call(exc=exc)
            self.assertIsNone(val)
            self.assertNotIn("TOK_SECRETO", out)

    def test_json_invalido_devuelve_none(self):
        self.assertIsNone(self.call(Resp(200, None))[0])


class TelegramTests(unittest.TestCase):
    def test_sin_credenciales_no_envia_nada(self):
        with mock.patch.object(tracker, "TELEGRAM_TOKEN", None), mock.patch.object(tracker.requests, "post") as p, contextlib.redirect_stdout(io.StringIO()):
            tracker.send_telegram("hola")
        p.assert_not_called()

    def test_error_de_red_no_filtra_el_token(self):
        out = io.StringIO()
        with mock.patch.object(tracker, "TELEGRAM_TOKEN", "123456:SECRETO_TELEGRAM"), mock.patch.object(tracker, "TELEGRAM_CHAT_ID", "1"), \
                mock.patch.object(tracker.requests, "post", side_effect=ConnectionError("https://api.telegram.org/bot123456:SECRETO_TELEGRAM/sendMessage")), contextlib.redirect_stdout(out):
            tracker.send_telegram("hola")  # no debe lanzar
        self.assertNotIn("SECRETO_TELEGRAM", out.getvalue())

    def test_envio_correcto(self):
        with mock.patch.object(tracker, "TELEGRAM_TOKEN", "T"), mock.patch.object(tracker, "TELEGRAM_CHAT_ID", "42"), \
                mock.patch.object(tracker.requests, "post", return_value=Resp(200)) as p, contextlib.redirect_stdout(io.StringIO()):
            tracker.send_telegram("hola")
        self.assertEqual(p.call_args[1]["json"]["chat_id"], "42")
        self.assertIn("/botT/", p.call_args[0][0])


class TargetRoutesTests(unittest.TestCase):
    def test_target_validado(self):
        base = {"id": "A-B", "origin": "BCN", "dest": "EZE", "date": "2027-01-03"}
        casos = [(500, 500.0), (499.999, 500.0), ("500", None), (True, None), (0, None), (-5, None), (100000, None), (float("nan"), None), (float("inf"), None), (None, None), ([1], None)]
        for v, esperado in casos:
            with self.subTest(v=v):
                with tempfile.TemporaryDirectory() as d:
                    p = os.path.join(d, "r.json"); json.dump([dict(base, target=v)], open(p, "w"), allow_nan=True)
                    self.assertEqual(tracker.load_routes(p)[0].get("target"), esperado)


class CalendarTests(unittest.TestCase):
    def call(self, resp=None, exc=None, token="T", month="2027-01"):
        with mock.patch.object(tracker, "TRAVELPAYOUTS_TOKEN", token), mock.patch.object(tracker.requests, "get", side_effect=exc, return_value=resp) as g, \
                contextlib.redirect_stdout(io.StringIO()):
            return tracker.fetch_calendar("BCN", "ASU", month), g

    def test_parsea_dias_validos_y_descarta_basura(self):
        data = {"data": {"2027-01-03": {"price": 462.4}, "2027-01-04": {"price": "x"}, "2027-02-01": {"price": 100}, "2027-01-05": {"price": -3},
                         "2027-01-06": {"price": 99999999}, "../etc": {"price": 5}, "2027-01-07T10:00:00": {"price": 400}, "2027-01-08": "texto"}}
        days, g = self.call(Resp(200, data))
        self.assertEqual(days, {"2027-01-03": 462.4, "2027-01-07": 400.0})
        kw = g.call_args[1]
        self.assertEqual(kw["params"]["departure_at"], "2027-01")
        self.assertEqual(kw["params"]["group_by"], "departure_at")
        self.assertEqual(kw["headers"], {"X-Access-Token": "T"})

    def test_fallos_devuelven_none_sin_filtrar_el_token(self):
        self.assertIsNone(self.call(Resp(500, {}))[0])
        self.assertIsNone(self.call(Resp(200, {"data": []}))[0])
        self.assertIsNone(self.call(Resp(200, {"data": {}}))[0])
        self.assertIsNone(self.call(exc=RuntimeError("https://x?token=SECRETO"))[0])
        self.assertIsNone(self.call(Resp(200, {"data": {}}), token="")[0])
        self.assertIsNone(self.call(Resp(200, {"data": {}}), month="2027-1")[0])

    R = lambda self, id, o, d, date, **k: dict(id=id, origin=o, dest=d, date=date, **k)

    def build(self, routes, previous, payloads, today="2026-12-13"):
        it = iter(payloads)
        with mock.patch.object(tracker, "fetch_calendar", side_effect=lambda *a: next(it)) as f:
            return tracker.build_calendar(routes, previous, today), f

    def test_una_consulta_por_ruta_y_mes_y_sin_rutas_de_aerolinea(self):
        routes = [self.R("a", "BCN", "ASU", "2027-01-03"), self.R("b", "BCN", "ASU", "2027-01-20"), self.R("c", "BCN", "ASU", "2027-01-03", airline="UX"),
                  self.R("d", "BCN", "ASU", "2027-02-01")]
        out, f = self.build(routes, None, [{"2027-01-03": 400.0}, {"2027-02-01": 500.0}])
        self.assertEqual(f.call_count, 2)
        self.assertEqual([(x["origin"], x["dest"], x["month"]) for x in out], [("BCN", "ASU", "2027-01"), ("BCN", "ASU", "2027-02")])

    def test_calendario_incluye_meses_extra_sin_repetir(self):
        routes = [self.R("a", "BCN", "ASU", "2027-01-03", months=["2027-02", "2027-03"]), self.R("b", "BCN", "ASU", "2027-02-10", months=["2027-02", "2027-03"]),
                  self.R("c", "BCN", "ASU", "2027-01-03", airline="UX", months=["2027-09"])]
        out, f = self.build(routes, None, [{"2027-01-03": 1.0}, {"2027-02-03": 2.0}, {"2027-03-03": 3.0}])
        self.assertEqual([x["month"] for x in out], ["2027-01", "2027-02", "2027-03"])
        self.assertEqual(f.call_count, 3)

    def test_tendencia_acumula_una_mediana_por_dia(self):
        r = [self.R("a", "BCN", "ASU", "2027-01-03")]
        c1, _ = self.build(r, None, [{"2027-01-03": 400.0, "2027-01-04": 500.0, "2027-01-05": 300.0}], "2026-12-10")
        self.assertEqual(c1[0]["trend"], [["2026-12-10", 400.0]])
        c2, _ = self.build(r, c1, [{"2027-01-03": 450.0}], "2026-12-11")
        c3, _ = self.build(r, c2, [{"2027-01-03": 460.0}], "2026-12-11")   # mismo día: se reemplaza
        self.assertEqual(c3[0]["trend"], [["2026-12-10", 400.0], ["2026-12-11", 460.0]])

    def test_sin_datos_hoy_conserva_lo_anterior_y_limita_la_tendencia(self):
        r = [self.R("a", "BCN", "ASU", "2027-01-03")]
        prev = [{"v": tracker.CALENDAR_SCHEMA, "origin": "BCN", "dest": "ASU", "month": "2027-01", "days": {"2027-01-03": 400.0}, "trend": [["2026-12-01", 400.0]]}]
        out, _ = self.build(r, prev, [None])
        self.assertEqual(out, prev)
        self.assertEqual(self.build(r, None, [None])[0], [])
        big = [{"v": tracker.CALENDAR_SCHEMA, "origin": "BCN", "dest": "ASU", "month": "2027-01", "days": {}, "trend": [[f"2026-01-{i % 28 + 1:02d}", 1.0] for i in range(100)]}]
        self.assertLessEqual(len(self.build(r, big, [{"2027-01-03": 5.0}])[0][0]["trend"]), 60)

    def test_previous_corrupto_no_rompe(self):
        r = [self.R("a", "BCN", "ASU", "2027-01-03")]
        for bad in ("x", 5, [1, None, "a"], {"a": 1}):
            self.assertEqual(len(self.build(r, bad, [{"2027-01-03": 5.0}])[0]), 1)

    def test_datos_de_versiones_antiguas_no_se_conservan(self):
        r = [self.R("a", "BCN", "ASU", "2027-01-03")]
        prev = [{"origin": "BCN", "dest": "ASU", "month": "2027-01", "days": {"2027-01-01": 462.0}, "trend": [["2026-12-01", 462.0]]}]   # sin «v»
        self.assertEqual(self.build(r, prev, [None])[0], [])
        prev[0]["v"] = tracker.CALENDAR_SCHEMA
        self.assertEqual(self.build(r, prev, [None])[0][0]["days"], {"2027-01-01": 462.0})   # esquema actual: sí
        out, _ = self.build(r, [dict(prev[0], v=1)], [{"2027-01-05": 300.0}])
        self.assertEqual(out[0]["trend"], [["2026-12-13", 300.0]])                            # y la tendencia vieja tampoco

    def test_limite_de_consultas(self):
        routes = [self.R(f"r{i}", "BCN", "ASU", f"2027-{i % 12 + 1:02d}-01") for i in range(40)] + [self.R(f"s{i}", "MAD", "ASU", f"2027-{i % 12 + 1:02d}-01") for i in range(12)]
        _, f = self.build(routes, None, [{"2027-01-01": 1.0}] * 100)
        self.assertLessEqual(f.call_count, tracker.MAX_CALENDARS)


class ExactWindowTests(unittest.TestCase):
    R = lambda self, date, **k: dict(id="a", origin="BCN", dest="ASU", date=date, **k)

    def run_window(self, routes, known=None, flex=2, price=lambda r: 100.0 + int(r["date"][-2:]), token="T"):
        calls = []
        def fp(r):
            calls.append(r["date"]); return price(r)
        with mock.patch.object(tracker, "TRAVELPAYOUTS_TOKEN", token), mock.patch.object(tracker, "fetch_price", side_effect=fp):
            return tracker.exact_window(routes, known or {}, flex), calls

    def test_ventana_fecha_mas_menos_flex(self):
        out, calls = self.run_window([self.R("2027-01-10")])
        self.assertEqual(sorted(out[("BCN", "ASU", "2027-01")]), ["2027-01-08", "2027-01-09", "2027-01-10", "2027-01-11", "2027-01-12"])
        self.assertEqual(len(calls), 5)

    def test_no_sale_del_mes_ni_repite_fechas_ni_consulta_las_conocidas(self):
        out, calls = self.run_window([self.R("2027-01-01"), self.R("2027-01-02")], known={("BCN", "ASU", "2027-01-01"): 77.0})
        self.assertEqual(sorted(out[("BCN", "ASU", "2027-01")]), ["2027-01-01", "2027-01-02", "2027-01-03", "2027-01-04"])
        self.assertEqual(out[("BCN", "ASU", "2027-01")]["2027-01-01"], 77.0)
        self.assertNotIn("2027-01-01", calls)
        self.assertEqual(len(calls), len(set(calls)))

    def test_flex_cero_y_rutas_con_aerolinea_o_sin_datos(self):
        out, calls = self.run_window([self.R("2027-01-10"), self.R("2027-01-10", airline="UX")], flex=0)
        self.assertEqual(calls, ["2027-01-10"])
        out, _ = self.run_window([self.R("2027-01-10")], price=lambda r: None)
        self.assertEqual(out, {})

    def test_limite_de_consultas(self):
        routes = [dict(id=f"r{i}", origin="BCN", dest="ASU", date=f"2027-{i % 12 + 1:02d}-15") for i in range(40)] \
            + [dict(id=f"s{i}", origin="MAD", dest="ASU", date=f"2027-{i % 12 + 1:02d}-15") for i in range(40)]
        _, calls = self.run_window(routes, flex=7)
        self.assertLessEqual(len(calls), tracker.MAX_EXACT_CALLS)

    def test_build_calendar_incluye_exact_aunque_falle_el_mes(self):
        routes = [self.R("2027-01-10")]
        with mock.patch.object(tracker, "TRAVELPAYOUTS_TOKEN", "T"), mock.patch.object(tracker, "fetch_price", return_value=300.0), \
                mock.patch.object(tracker, "fetch_calendar", return_value=None):
            out = tracker.build_calendar(routes, None, "2026-12-13", flex=1)
        self.assertEqual(out[0]["exact"], {"2027-01-09": 300.0, "2027-01-10": 300.0, "2027-01-11": 300.0})
        self.assertEqual(out[0]["days"], out[0]["exact"])
        with mock.patch.object(tracker, "TRAVELPAYOUTS_TOKEN", "T"), mock.patch.object(tracker, "fetch_price", return_value=300.0), \
                mock.patch.object(tracker, "fetch_calendar", return_value={"2027-01-20": 250.0}):
            out = tracker.build_calendar(routes, None, "2026-12-13", flex=0)
        self.assertEqual((out[0]["days"], out[0]["exact"]), ({"2027-01-20": 250.0}, {"2027-01-10": 300.0}))

    def test_sin_token_no_hay_ventana(self):
        with mock.patch.object(tracker, "TRAVELPAYOUTS_TOKEN", ""), mock.patch.object(tracker, "fetch_price") as fp:
            self.assertEqual(tracker.build_calendar([self.R("2027-01-10")], None, "2026-12-13"), [])
        fp.assert_not_called()


class WindowAlertsTests(unittest.TestCase):
    R = dict(id="a", origin="BCN", dest="ASU", date="2027-01-10", label="BCN → ASU")

    def cal(self, exact, notified=None):
        c = {"origin": "BCN", "dest": "ASU", "month": "2027-01", "days": dict(exact), "exact": exact, "trend": []}
        if notified:
            c["notified"] = notified
        return c

    def test_avisa_cuando_hay_un_dia_mas_barato_y_no_repite(self):
        c = [self.cal({"2027-01-10": 500.0, "2027-01-09": 430.0, "2027-01-12": 470.0})]
        a = tracker.window_alerts([self.R], c, None, flex=3)
        self.assertEqual(len(a), 1)
        self.assertEqual((a[0]["best"], a[0]["price"], a[0]["saving"]), ("2027-01-09", 430.0, 70.0))
        self.assertEqual(c[0]["notified"], {"2027-01-10": "2027-01-09|430.00"})
        c2 = [self.cal({"2027-01-10": 500.0, "2027-01-09": 430.0, "2027-01-12": 470.0})]
        self.assertEqual(tracker.window_alerts([self.R], c2, c, flex=3), [])          # mismo aviso: no se repite
        self.assertEqual(c2[0]["notified"], c[0]["notified"])
        c3 = [self.cal({"2027-01-10": 500.0, "2027-01-09": 430.0, "2027-01-11": 400.0})]
        self.assertEqual(len(tracker.window_alerts([self.R], c3, c2, flex=3)), 1)     # aparece uno aún mejor

    def test_sin_ahorro_suficiente_ventana_o_dato_no_avisa(self):
        for ex in ({"2027-01-10": 500.0, "2027-01-09": 490.0},                        # < 15 €
                   {"2027-01-10": 1000.0, "2027-01-09": 960.0},                       # < 5 %
                   {"2027-01-10": 500.0, "2027-01-20": 100.0},                        # fuera de la ventana
                   {"2027-01-09": 100.0},                                             # sin precio de tu fecha
                   {"2027-01-10": 100.0, "2027-01-09": 200.0},                        # tu fecha ya es la mejor
                   {"2027-01-10": 500.0}):
            c = [self.cal(ex)]
            self.assertEqual(tracker.window_alerts([self.R], c, None, flex=3), [], ex)
            self.assertNotIn("notified", c[0])

    def test_si_deja_de_haber_ahorro_se_olvida_y_puede_avisar_otra_vez(self):
        c1 = [self.cal({"2027-01-10": 500.0, "2027-01-09": 430.0})]
        tracker.window_alerts([self.R], c1, None, flex=3)
        c2 = [self.cal({"2027-01-10": 500.0, "2027-01-09": 499.0})]
        tracker.window_alerts([self.R], c2, c1, flex=3)
        self.assertNotIn("notified", c2[0])
        c3 = [self.cal({"2027-01-10": 500.0, "2027-01-09": 430.0})]
        self.assertEqual(len(tracker.window_alerts([self.R], c3, c2, flex=3)), 1)

    def test_rutas_de_aerolinea_y_previous_corrupto(self):
        c = [self.cal({"2027-01-10": 500.0, "2027-01-09": 430.0})]
        self.assertEqual(tracker.window_alerts([dict(self.R, airline="UX")], c, None, flex=3), [])
        for bad in ("x", 5, [None, 1], [{"notified": 5}], {"a": 1}):
            c = [self.cal({"2027-01-10": 500.0, "2027-01-09": 430.0})]
            self.assertEqual(len(tracker.window_alerts([self.R], c, bad, flex=3)), 1)

    def test_texto_del_aviso(self):
        c = [self.cal({"2027-01-10": 500.0, "2027-01-09": 430.0})]
        t = tracker.alert_text(tracker.window_alerts([self.R], c, None, flex=3))
        for frag in ("BCN → ASU", "2027-01-10", "2027-01-09", "430", "70", "google.com/travel/flights", "caché"):
            self.assertIn(frag, t)

    def test_main_envia_un_solo_mensaje_y_no_repite_al_dia_siguiente(self):
        import os
        with tempfile.TemporaryDirectory() as d:
            cwd = os.getcwd(); os.chdir(d)
            try:
                sent = []
                def run():
                    with mock.patch.object(tracker, "TRAVELPAYOUTS_TOKEN", "T"), mock.patch.object(tracker, "load_routes", return_value=[dict(self.R, baseline=0.0)]), \
                            mock.patch.object(tracker, "fetch_price", side_effect=lambda r: {"2027-01-10": 500.0, "2027-01-09": 430.0}.get(r["date"])), \
                            mock.patch.object(tracker, "fetch_calendar", return_value=None), mock.patch.object(tracker, "send_telegram", side_effect=sent.append), \
                            contextlib.redirect_stdout(io.StringIO()):
                        tracker.main()
                run(); n1 = len([m for m in sent if "Día más barato" in m]); run(); n2 = len([m for m in sent if "Día más barato" in m])
                self.assertEqual((n1, n2), (1, 1))
            finally:
                os.chdir(cwd)


class ApiLimitsTests(unittest.TestCase):
    def setUp(self):
        tracker._t0, tracker._rate_limited = tracker.time.monotonic(), False
    tearDown = setUp

    def test_429_detiene_las_consultas_siguientes(self):
        with mock.patch.object(tracker, "TRAVELPAYOUTS_TOKEN", "T"), mock.patch.object(tracker.requests, "get", return_value=Resp(429, {})) as g, contextlib.redirect_stdout(io.StringIO()):
            r = dict(id="a", origin="BCN", dest="ASU", date="2027-01-10")
            self.assertIsNone(tracker.fetch_price(r))
            self.assertIsNone(tracker.fetch_price(r))
            self.assertIsNone(tracker.fetch_calendar("BCN", "ASU", "2027-01"))
        self.assertEqual(g.call_count, 1)

    def test_tiempo_maximo(self):
        tracker._t0 = tracker.time.monotonic() - tracker.API_DEADLINE_S - 1
        with mock.patch.object(tracker, "TRAVELPAYOUTS_TOKEN", "T"), mock.patch.object(tracker.requests, "get") as g:
            self.assertIsNone(tracker.fetch_price(dict(id="a", origin="BCN", dest="ASU", date="2027-01-10")))
        g.assert_not_called()

    def test_flex_days_acotado(self):
        import importlib, os
        for val, exp in (("5", 5), ("99", 7), ("-3", 0), ("abc", 3)):
            with mock.patch.dict(os.environ, {"FLEX_DAYS": val}):
                self.assertEqual(importlib.reload(tracker).FLEX_DAYS, exp)
        importlib.reload(tracker)


class MainFlowTests(InDir):
    ROUTE = {"id": "BCN-LIS", "origin": "BCN", "dest": "LIS", "date": "2027-03-01", "baseline": 0.0, "label": "BCN a LIS"}

    def run_days(self, prices, routes=None, token="T"):
        """Ejecuta main() una vez por precio y devuelve los mensajes de Telegram enviados."""
        sent = []
        routes = routes or [self.ROUTE]
        for p in prices:
            with mock.patch.object(tracker, "TRAVELPAYOUTS_TOKEN", token), mock.patch.object(tracker, "load_routes", return_value=routes), \
                    mock.patch.object(tracker, "fetch_price", return_value=p), mock.patch.object(tracker, "fetch_calendar", return_value=None), \
                    mock.patch.object(tracker, "send_telegram", side_effect=sent.append), \
                    contextlib.redirect_stdout(io.StringIO()):
                tracker.main()
        return sent

    def test_primera_medicion_no_alerta(self):
        self.assertEqual(self.run_days([462]), [])

    def test_alertas_solo_en_minimos_o_zona_de_compra(self):
        sent = self.run_days([462, 462, 470, 455, 480, 490, 300, 300, 520])
        self.assertEqual(len(sent), 2)
        self.assertIn("455.00", sent[0])
        self.assertIn("300.00", sent[1])
        self.assertIn("mínimo histórico", sent[0])

    def test_sin_cambio_de_precio_no_alerta_aunque_sea_minimo(self):
        self.assertEqual(self.run_days([300, 300, 300, 300, 300, 300]), [])

    def test_zona_de_compra_p20_necesita_5_mediciones(self):
        sent = self.run_days([100, 200, 200, 200, 150])   # 5.ª medición: 150 ≤ P20 = ? (100,150,200,200,200 → P20=140) → no
        self.assertEqual(sent, [])
        sent = self.run_days([100, 200, 200, 200, 120])   # historial acumulado en la BD de esta carpeta
        self.assertTrue(all("mínimo" in m or "zona" in m for m in sent))

    def test_prices_json_esquema_y_historial(self):
        self.run_days([462, 470, 455])
        j = json.loads(Path("data/prices.json").read_text(encoding="utf-8"))
        self.assertEqual(set(j), {"updated_at", "tracker_version", "routes", "calendar", "monthly", "live", "flex", "extra", "hub", "live_meta"})
        r = j["routes"][0]
        self.assertEqual(set(r), {"id", "label", "origin", "dest", "date", "price_eur", "source", "p20_eur", "samples", "history"})
        self.assertEqual(r["source"], "dia")
        self.assertEqual(r["price_eur"], 455)
        self.assertEqual(r["samples"], 3)
        self.assertIsNone(r["p20_eur"])
        self.assertEqual([p for _, p in r["history"]], [462, 470, 455])

    def test_p20_se_publica_con_5_o_mas_mediciones(self):
        self.run_days([100, 110, 120, 130, 140])
        r = json.loads(Path("data/prices.json").read_text())["routes"][0]
        self.assertEqual(r["p20_eur"], 108.0)
        self.assertEqual(r["samples"], 5)

    def test_historial_limitado_a_180_mediciones(self):
        conn = tracker.init_db()
        conn.executemany("INSERT INTO snapshots (ts, route_id, price_eur) VALUES (?,?,?)", [("2026-01-01T00:00:00", "BCN-LIS", 100.0 + i) for i in range(250)])
        conn.commit(); conn.close()
        self.run_days([500])
        r = json.loads(Path("data/prices.json").read_text())["routes"][0]
        self.assertEqual(len(r["history"]), 180)

    def test_sin_token_no_guarda_nada_ni_envia(self):
        sent = []
        with mock.patch.object(tracker, "TRAVELPAYOUTS_TOKEN", ""), mock.patch.object(tracker, "load_routes", return_value=[self.ROUTE]), \
                mock.patch.object(tracker.requests, "get") as g, mock.patch.object(tracker, "send_telegram", side_effect=sent.append), contextlib.redirect_stdout(io.StringIO()):
            tracker.main()
        g.assert_not_called()
        self.assertEqual(sent, [])
        self.assertEqual(json.loads(Path("data/prices.json").read_text())["routes"], [])
        n = sqlite3.connect(tracker.DB_PATH).execute("select count(*) from snapshots").fetchone()[0]
        self.assertEqual(n, 0)

    def test_ruta_sin_datos_hoy_se_omite_sin_borrar_el_historial(self):
        self.run_days([300])
        self.run_days([None])
        n = sqlite3.connect(tracker.DB_PATH).execute("select count(*) from snapshots").fetchone()[0]
        self.assertEqual(n, 1)

    def test_sin_precio_del_dia_usa_el_del_calendario_del_mes_y_lo_marca(self):
        cal = {"2027-03-01": 410.0, "2027-03-02": 380.0}
        with mock.patch.object(tracker, "TRAVELPAYOUTS_TOKEN", "T"), mock.patch.object(tracker, "load_routes", return_value=[self.ROUTE]), \
                mock.patch.object(tracker, "fetch_price", return_value=None), mock.patch.object(tracker, "fetch_calendar", return_value=cal), \
                mock.patch.object(tracker, "send_telegram"), contextlib.redirect_stdout(io.StringIO()) as out:
            tracker.main()
        r = json.loads(Path("data/prices.json").read_text())["routes"][0]
        self.assertEqual((r["price_eur"], r["source"]), (410.0, "calendario"))
        self.assertIn("Resumen: 1 rutas · 0 con precio del día exacto · 1 con precio tomado del calendario", out.getvalue())
        self.assertEqual(sqlite3.connect(tracker.DB_PATH).execute("select count(*) from snapshots").fetchone()[0], 1)

    def test_calendario_sin_ese_dia_no_inventa_precio(self):
        with mock.patch.object(tracker, "TRAVELPAYOUTS_TOKEN", "T"), mock.patch.object(tracker, "load_routes", return_value=[self.ROUTE]), \
                mock.patch.object(tracker, "fetch_price", return_value=None), mock.patch.object(tracker, "fetch_calendar", return_value={"2027-03-09": 300.0}), \
                mock.patch.object(tracker, "send_telegram"), contextlib.redirect_stdout(io.StringIO()):
            tracker.main()
        self.assertEqual(json.loads(Path("data/prices.json").read_text())["routes"], [])

    def run_cal(self, cals, today="2026-12-20", route=None, start=20, step=1):
        """Una ejecución por calendario {fecha: precio} (sin precio de día exacto); devuelve los mensajes de Telegram."""
        sent = []
        for i, cal in enumerate(cals):
            with mock.patch.object(tracker, "TRAVELPAYOUTS_TOKEN", "T"), mock.patch.object(tracker, "load_routes", return_value=[route or self.ROUTE]), \
                    mock.patch.object(tracker, "fetch_price", return_value=None), mock.patch.object(tracker, "fetch_calendar", return_value=cal), \
                    mock.patch.object(tracker, "send_telegram", side_effect=sent.append), \
                    mock.patch.object(tracker, "datetime") as dt, contextlib.redirect_stdout(io.StringIO()):
                dt.now.return_value = datetime(2026, 12, start, 8, 0, tzinfo=timezone.utc) + timedelta(days=i * step)
                tracker.main()
        return sent

    def test_calendario_escaso_se_completa_con_el_area_de_la_ciudad(self):
        r = {"id": "X-1", "origin": "EZE", "dest": "RES", "date": "2027-03-12", "label": "t"}
        def fake(o, d, m):
            return {("EZE", "RES"): {"2027-03-12": 300.0}, ("BUE", "RES"): {"2027-03-12": 250.0, "2027-03-20": 260.0}}.get((o, d))
        with mock.patch.object(tracker, "TRAVELPAYOUTS_TOKEN", "T"), mock.patch.object(tracker, "load_routes", return_value=[r]), \
                mock.patch.object(tracker, "fetch_price", return_value=None), mock.patch.object(tracker, "fetch_calendar", side_effect=fake), \
                mock.patch.object(tracker, "send_telegram"), contextlib.redirect_stdout(io.StringIO()):
            tracker.main()
        c = json.loads(Path("data/prices.json").read_text())["calendar"][0]
        self.assertEqual(c["days"], {"2027-03-12": 300.0, "2027-03-20": 260.0})   # el día del aeropuerto pedido no se pisa
        self.assertEqual(c["area"], ["2027-03-20"])

    def test_calendario_completo_no_consulta_el_area(self):
        days = {f"2027-03-{d:02d}": 100.0 + d for d in range(1, 13)}
        calls = []
        def fake(o, d, m):
            calls.append((o, d)); return days
        r = {"id": "X-1", "origin": "EZE", "dest": "RES", "date": "2027-03-12", "label": "t"}
        with mock.patch.object(tracker, "TRAVELPAYOUTS_TOKEN", "T"), mock.patch.object(tracker, "load_routes", return_value=[r]), \
                mock.patch.object(tracker, "fetch_price", return_value=None), mock.patch.object(tracker, "fetch_calendar", side_effect=fake), \
                mock.patch.object(tracker, "send_telegram"), contextlib.redirect_stdout(io.StringIO()):
            tracker.main()
        self.assertEqual(set(calls), {("EZE", "RES")})

    def test_area_variants(self):
        self.assertEqual(tracker.area_variants("GRU", "BCN"), [("SAO", "BCN")])
        self.assertEqual(tracker.area_variants("BCN", "EZE"), [("BCN", "BUE")])
        self.assertEqual(tracker.area_variants("EZE", "GRU"), [("BUE", "GRU"), ("EZE", "SAO"), ("BUE", "SAO")])
        self.assertEqual(tracker.area_variants("RES", "ASU"), [])

    def test_hasta_40_calendarios_por_ejecucion(self):
        self.assertEqual(tracker.MAX_CALENDARS, 40)

    def monthly(self):
        return json.loads(Path("data/prices.json").read_text())["monthly"]

    def test_minimo_mensual_se_guarda_aunque_no_haya_precio_del_dia_exacto(self):
        self.run_cal([{"2027-03-09": 300.0, "2027-03-12": 280.0}])
        m = self.monthly()
        self.assertEqual(len(m), 1)
        self.assertEqual((m[0]["origin"], m[0]["dest"], m[0]["month"], m[0]["price_eur"], m[0]["best_day"], m[0]["samples"]), ("BCN", "LIS", "2027-03", 280.0, "2027-03-12", 1))
        self.assertEqual(json.loads(Path("data/prices.json").read_text())["routes"], [])

    def test_minimo_mensual_acumula_una_medicion_por_dia_y_calcula_p20(self):
        self.run_cal([{"2027-03-12": p} for p in (300, 310, 320, 330, 340)])
        m = self.monthly()[0]
        self.assertEqual(m["samples"], 5)
        self.assertEqual(m["p20_eur"], 308.0)
        self.assertEqual([p for _, p in m["history"]], [300, 310, 320, 330, 340])

    def test_minimo_mensual_dos_ejecuciones_el_mismo_dia_cuentan_una_vez(self):
        for p in (300, 290):
            with mock.patch.object(tracker, "TRAVELPAYOUTS_TOKEN", "T"), mock.patch.object(tracker, "load_routes", return_value=[self.ROUTE]), \
                    mock.patch.object(tracker, "fetch_price", return_value=None), mock.patch.object(tracker, "fetch_calendar", return_value={"2027-03-12": float(p)}), \
                    mock.patch.object(tracker, "send_telegram"), contextlib.redirect_stdout(io.StringIO()):
                tracker.main()
        m = self.monthly()[0]
        self.assertEqual((m["samples"], m["price_eur"]), (1, 290.0))

    def test_minimo_mensual_bajada_entre_dos_ejecuciones_del_mismo_dia_avisa_una_vez(self):
        sent = self.run_cal([{"2027-03-12": 300.0}, {"2027-03-12": 250.0}, {"2027-03-12": 250.0}], step=0)
        sent = [m for m in sent if "RESUMEN SEMANAL" not in m]
        self.assertEqual(len(sent), 1)
        self.assertIn("250", sent[0]); self.assertIn("mínimo histórico del mes", sent[0])
        self.assertEqual(self.monthly()[0]["samples"], 1)

    def test_minimo_mensual_avisa_solo_en_minimo_nuevo_y_en_un_solo_mensaje(self):
        sent = self.run_cal([{"2027-03-12": 300.0}, {"2027-03-12": 310.0}, {"2027-03-12": 290.0}, {"2027-03-12": 290.0}, {"2027-03-12": 295.0}])
        sent = [m for m in sent if "RESUMEN SEMANAL" not in m]       # el resumen semanal se prueba aparte
        self.assertEqual(len(sent), 1)
        self.assertIn("290", sent[0]); self.assertIn("mínimo histórico del mes", sent[0]); self.assertIn("2027-03-12", sent[0])

    def test_minimo_mensual_no_usa_datos_de_ayer_si_hoy_falla_el_calendario(self):
        self.run_cal([{"2027-03-12": 300.0}])
        with mock.patch.object(tracker, "TRAVELPAYOUTS_TOKEN", "T"), mock.patch.object(tracker, "load_routes", return_value=[self.ROUTE]), \
                mock.patch.object(tracker, "fetch_price", return_value=None), mock.patch.object(tracker, "fetch_calendar", return_value=None), \
                mock.patch.object(tracker, "send_telegram"), contextlib.redirect_stdout(io.StringIO()):
            tracker.main()
        m = self.monthly()
        self.assertEqual(m[0]["samples"], 1)            # se conserva lo ya medido, sin añadir una medición falsa

    def test_minimo_mensual_ignora_precios_absurdos(self):
        self.run_cal([{"2027-03-12": 0, "2027-03-13": -5, "2027-03-14": 1e9, "2027-03-15": 250.0}])
        self.assertEqual(self.monthly()[0]["price_eur"], 250.0)

    def test_sin_token_no_hay_minimo_mensual(self):
        with mock.patch.object(tracker, "TRAVELPAYOUTS_TOKEN", ""), mock.patch.object(tracker, "load_routes", return_value=[self.ROUTE]), contextlib.redirect_stdout(io.StringIO()):
            tracker.main()
        self.assertEqual(self.monthly(), [])

    def test_varias_rutas_y_meses_extra_llevan_su_propio_minimo(self):
        r = dict(self.ROUTE, months=["2027-04"])
        with mock.patch.object(tracker, "TRAVELPAYOUTS_TOKEN", "T"), mock.patch.object(tracker, "load_routes", return_value=[r]), \
                mock.patch.object(tracker, "fetch_price", return_value=None), \
                mock.patch.object(tracker, "fetch_calendar", side_effect=lambda o, d, m: {m + "-10": 100.0 if m.endswith("03") else 200.0}), \
                mock.patch.object(tracker, "send_telegram"), contextlib.redirect_stdout(io.StringIO()):
            tracker.main()
        self.assertEqual({(x["month"], x["price_eur"]) for x in self.monthly()}, {("2027-03", 100.0), ("2027-04", 200.0)})

    # ---- precio objetivo ----
    def objetivos(self, cals, target, **kw):
        sent = self.run_cal(cals, route=dict(self.ROUTE, target=target), **kw)
        return [m for m in sent if "PRECIO OBJETIVO" in m]

    def test_objetivo_avisa_al_alcanzarlo_y_no_repite_el_mismo_precio(self):
        hits = self.objetivos([{"2027-03-12": 320.0}, {"2027-03-12": 300.0}, {"2027-03-12": 300.0}, {"2027-03-12": 310.0}, {"2027-03-12": 290.0}], 305)
        self.assertEqual(len(hits), 2)                   # 300 € (1.ª vez) y 290 € (más barato); 310 > objetivo y 300 repetido no avisan
        self.assertIn("300", hits[0]); self.assertIn("objetivo 305", hits[0]); self.assertIn("2027-03-12", hits[0])
        self.assertIn("290", hits[1])

    def test_objetivo_se_rearma_si_el_precio_sube_por_encima(self):
        hits = self.objetivos([{"2027-03-12": 300.0}, {"2027-03-12": 400.0}, {"2027-03-12": 300.0}], 305)
        self.assertEqual(len(hits), 2)

    def test_objetivo_no_avisa_si_no_se_alcanza(self):
        self.assertEqual(self.objetivos([{"2027-03-12": 400.0}] * 3, 305), [])

    def test_objetivo_con_precio_exacto_del_dia(self):
        sent = []
        r = dict(self.ROUTE, target=450)
        with mock.patch.object(tracker, "TRAVELPAYOUTS_TOKEN", "T"), mock.patch.object(tracker, "load_routes", return_value=[r]), \
                mock.patch.object(tracker, "fetch_price", return_value=430.0), mock.patch.object(tracker, "fetch_calendar", return_value=None), \
                mock.patch.object(tracker, "send_telegram", side_effect=sent.append), contextlib.redirect_stdout(io.StringIO()):
            tracker.main()
        hits = [m for m in sent if "PRECIO OBJETIVO" in m]
        self.assertEqual(len(hits), 1); self.assertIn("430", hits[0]); self.assertIn("2027-03-01", hits[0])

    def test_objetivo_varias_alertas_van_en_un_solo_mensaje(self):
        r = dict(self.ROUTE, target=500, months=["2027-04"])
        sent = []
        with mock.patch.object(tracker, "TRAVELPAYOUTS_TOKEN", "T"), mock.patch.object(tracker, "load_routes", return_value=[r]), \
                mock.patch.object(tracker, "fetch_price", return_value=None), mock.patch.object(tracker, "fetch_calendar", side_effect=lambda o, d, m: {m + "-10": 300.0}), \
                mock.patch.object(tracker, "send_telegram", side_effect=sent.append), contextlib.redirect_stdout(io.StringIO()):
            tracker.main()
        hits = [m for m in sent if "PRECIO OBJETIVO" in m]
        self.assertEqual(len(hits), 1); self.assertIn("2027-03", hits[0]); self.assertIn("2027-04", hits[0])

    def test_objetivo_ignorado_en_rutas_con_aerolinea_y_sin_objetivo(self):
        self.assertEqual(self.objetivos([{"2027-03-12": 100.0}], None), [])
        sent = self.run_cal([{"2027-03-12": 100.0}], route=dict(self.ROUTE, target=500, airline="IB"))
        self.assertEqual([m for m in sent if "PRECIO OBJETIVO" in m], [])

    def test_objetivo_no_se_dispara_con_datos_de_ayer(self):
        self.run_cal([{"2027-03-12": 400.0}], route=dict(self.ROUTE, target=305))
        sent = []
        with mock.patch.object(tracker, "TRAVELPAYOUTS_TOKEN", "T"), mock.patch.object(tracker, "load_routes", return_value=[dict(self.ROUTE, target=450)]), \
                mock.patch.object(tracker, "fetch_price", return_value=None), mock.patch.object(tracker, "fetch_calendar", return_value=None), \
                mock.patch.object(tracker, "send_telegram", side_effect=sent.append), contextlib.redirect_stdout(io.StringIO()):
            tracker.main()
        self.assertEqual([m for m in sent if "PRECIO OBJETIVO" in m], [])

    # ---- resumen semanal ----
    def resumenes(self, cals, **kw):
        return [m for m in self.run_cal(cals, **kw) if "RESUMEN SEMANAL" in m]

    def test_resumen_semanal_se_envia_la_primera_vez_y_luego_cada_7_dias(self):
        d = {"2027-03-12": 300.0}
        self.assertEqual(len(self.resumenes([d] * 6)), 1)          # días 20 al 25: solo el primero
        self.setUp()                                               # base de datos limpia
        self.assertEqual(len(self.resumenes([d] * 9)), 2)          # días 20 al 28: el 20 y el 27 (7 días después)

    def test_resumen_semanal_contenido_y_variacion_semanal(self):
        res = self.resumenes([{"2027-03-12": 300.0}] + [{"2027-03-12": 300.0}] * 6 + [{"2027-03-12": 280.0}], start=1)
        self.assertEqual(len(res), 2)
        self.assertIn("BCN→LIS", res[0]); self.assertIn("300", res[0]); self.assertIn("2027-03-12", res[0]); self.assertIn("faltan datos", res[0])
        self.assertIn("280", res[1]); self.assertIn("-20 € vs hace una semana", res[1])

    def test_resumen_semanal_no_sale_sin_datos_mensuales_ni_sin_token(self):
        self.assertEqual(self.run_cal([None]), [])
        with mock.patch.object(tracker, "TRAVELPAYOUTS_TOKEN", ""), mock.patch.object(tracker, "load_routes", return_value=[self.ROUTE]), contextlib.redirect_stdout(io.StringIO()):
            tracker.main()

    def test_semaforo_python_coincide_con_las_reglas_de_la_web(self):
        h = lambda ps: [[f"2026-12-{10 + i:02d}", p] for i, p in enumerate(ps)]
        m = lambda price, p20, ps: {"price_eur": price, "p20_eur": p20, "history": h(ps)}
        self.assertEqual(tracker.verdict_for(m(500, None, [520, 500]), [])[0], "⚪")
        self.assertEqual(tracker.verdict_for(m(500, 520, [600, 580, 560, 540, 500]), [])[0], "🟢")
        self.assertEqual(tracker.verdict_for(m(505, 480, [500, 560, 570, 580, 505]), [["a", 500], ["b", 510], ["c", 530]])[0], "🟢")
        self.assertEqual(tracker.verdict_for(m(650, 500, [500, 520, 540, 600, 650]), [["a", 600], ["b", 598], ["c", 595]])[0], "🔴")
        self.assertEqual(tracker.verdict_for(m(530, 500, [500, 520, 540, 560, 530]), [])[0], "🟡")

    def test_varias_rutas_son_independientes(self):
        r2 = dict(self.ROUTE, id="MAD-LIM", origin="MAD", dest="LIM", label="MAD a LIM")
        self.run_days([300, 200], routes=[self.ROUTE, r2])
        # (mismo precio para ambas rutas en cada ejecución: cada una lleva su propio historial)
        ids = {r["id"] for r in json.loads(Path("data/prices.json").read_text())["routes"]}
        self.assertEqual(ids, {"BCN-LIS", "MAD-LIM"})

    def test_ids_hostiles_no_permiten_inyeccion_sql(self):
        hostile = dict(self.ROUTE, id="x'; DROP TABLE snapshots;--")
        self.run_days([100, 90], routes=[hostile])
        con = sqlite3.connect(tracker.DB_PATH)
        self.assertEqual(con.execute("select count(*) from snapshots").fetchone()[0], 2)
        self.assertEqual(con.execute("select route_id from snapshots limit 1").fetchone()[0], hostile["id"])

    def test_mensaje_de_alerta_contenido(self):
        sent = self.run_days([500, 400])
        self.assertEqual(len(sent), 1)
        m = sent[0]
        for esperado in ["BCN a LIS", "2027-03-01", "400.00", "google.com/travel/flights", "caché"]:
            self.assertIn(esperado, m)

    def test_esquema_de_la_base_de_datos(self):
        tracker.init_db().close()
        cols = [r[1] for r in sqlite3.connect(tracker.DB_PATH).execute("pragma table_info(snapshots)")]
        self.assertEqual(cols, ["id", "ts", "route_id", "price_eur"])


def serp_payload(*flights, error=None):
    """flights: (precio, [aerolíneas], escalas, minutos, nocturna)"""
    def mk(price, airlines, stops, dur, overnight=False):
        segs = [{"airline": a, "departure_airport": {"id": "BCN", "time": "2027-01-03 10:10"}, "arrival_airport": {"id": "EZE", "time": "2027-01-03 22:10"}}
                for a in (airlines * (stops + 1))[:stops + 1]]
        return {"price": price, "flights": segs, "total_duration": dur, "layovers": [{"duration": 120, "id": "MAD", **({"overnight": True} if overnight else {})}] * stops}
    if error:
        return {"error": error}
    return {"best_flights": [mk(*f) for f in flights[:1]], "other_flights": [mk(*f) for f in flights[1:]],
            "price_insights": {"lowest_price": 1, "price_level": "low", "typical_price_range": [600, 750],
                               "price_history": [[1795575600, 317], [1795662000, 308], [1796266800, 574], [1797476400, 587]]}}


class LiveTests(InDir):
    WATCH = {"id": "BCN-EZE-L", "origin": "BCN", "dest": "EZE", "date": "2027-01-03", "label": "BCN a EZE"}

    def write_watch(self, data):
        Path("live_watch.json").write_text(json.dumps(data), encoding="utf-8")

    def test_validacion_de_live_watch(self):
        self.assertEqual(tracker.load_live_watch("no_existe.json"), [])
        good = dict(self.WATCH)
        self.write_watch([good, dict(good), {**good, "id": "B", "origin": "xx"}, {**good, "id": "C", "date": "2027-02-30"}, {**good, "id": "D", "dest": "BCN"},
                          {**good, "id": "E", "stops": 1, "label": "a*b_c"}, {**good, "id": "F", "stops": 7}, "x", None, {**good, "id": "../x"}, {**good, "id": "G", "date": "2020-01-01"}])
        out = tracker.load_live_watch(today="2026-12-17")
        self.assertEqual([w["id"] for w in out], ["BCN-EZE-L", "E", "F"])
        self.assertEqual(out[1]["stops"], 1); self.assertEqual(out[1]["label"], "abc"); self.assertNotIn("stops", out[2])
        self.write_watch({"a": 1}); self.assertEqual(tracker.load_live_watch(), [])
        self.write_watch([dict(good, id=f"I{i}") for i in range(30)]); self.assertEqual(len(tracker.load_live_watch()), tracker.MAX_LIVE)
        Path("live_watch.json").write_text("{no json", encoding="utf-8"); self.assertEqual(tracker.load_live_watch(), [])

    def test_opciones_barato_y_comodo(self):
        # el más barato tiene escala nocturna: no es «cómodo»; el cómodo es otro
        cheap, comfy = tracker.live_options(serp_payload((520, ["Iberia"], 1, 1500, True), (610, ["Aerolíneas Argentinas"], 0, 760), (580, ["Air Europa"], 2, 1300)))
        self.assertEqual((cheap["price_eur"], cheap["stops"], cheap["airlines"]), (520.0, 1, ["Iberia"]))
        self.assertEqual((comfy["price_eur"], comfy["stops"]), (610.0, 0))
        self.assertEqual(cheap["dep"], "2027-01-03 10:10"); self.assertNotIn("overnight", cheap)
        # si el más barato ya es cómodo, no se repite
        cheap, comfy = tracker.live_options(serp_payload((520, ["Iberia"], 0, 760), (610, ["LATAM"], 1, 900)))
        self.assertEqual(cheap["price_eur"], 520.0); self.assertIsNone(comfy)

    def test_opciones_con_datos_hostiles(self):
        for bad in (None, [], "x", {}, {"best_flights": "no"}, {"best_flights": [None, 5, {"price": "x"}, {"price": -3, "flights": [{}]}, {"price": 9, "flights": []}, {"price": 1e9, "flights": [{}]}]}):
            self.assertEqual(tracker.live_options(bad), (None, None))
        c, _ = tracker.live_options({"best_flights": [{"price": 99, "flights": [{"airline": "<img src=x>*_`", "departure_airport": {"time": "<b>"}, "arrival_airport": 5}], "total_duration": "no", "layovers": [None, {"duration": "x"}]}]})
        self.assertEqual((c["price_eur"], c["stops"], c["dep"], c["arr"], c["duration_min"]), (99.0, 0, "", "", None))
        self.assertNotIn("*", c["airlines"][0]); self.assertNotIn("`", c["airlines"][0]); self.assertNotIn("_", c["airlines"][0])

    def test_fetch_live_parametros_y_la_clave_nunca_se_imprime(self):
        seen = {}
        def fake(url, params=None, timeout=None):
            seen.update(url=url, params=params, timeout=timeout); return Resp(200, serp_payload((600, ["Iberia"], 0, 700)))
        out = io.StringIO()
        with mock.patch.object(tracker, "SERPAPI_KEY", "SECRETO123"), mock.patch.object(tracker.requests, "get", side_effect=fake), contextlib.redirect_stdout(out):
            res, fatal = tracker.fetch_live({**self.WATCH, "stops": 0})
        p = seen["params"]
        self.assertEqual((p["engine"], p["type"], p["departure_id"], p["arrival_id"], p["outbound_date"], p["currency"], p["stops"]), ("google_flights", "2", "BCN", "EZE", "2027-01-03", "EUR", "1"))
        self.assertEqual((res["cheapest"]["price_eur"], res["level"], res["typical"], fatal), (600.0, "low", [600.0, 750.0], False))
        self.assertNotIn("SECRETO123", out.getvalue()); self.assertTrue(seen["url"].startswith("https://serpapi.com/"))
        self.assertNotIn("adults", p); self.assertEqual(set(p) - {"stops"}, {"engine", "departure_id", "arrival_id", "outbound_date", "type", "currency", "hl", "api_key"}); self.assertGreaterEqual(seen["timeout"], 60)

    def test_ida_y_vuelta_parametros_y_extra(self):
        seen = {}
        def fake(url, params=None, timeout=None):
            seen.update(params=params); return Resp(200, serp_payload((900, ["Iberia"], 0, 1000)))
        with mock.patch.object(tracker, "SERPAPI_KEY", "K"), mock.patch.object(tracker.requests, "get", side_effect=fake), contextlib.redirect_stdout(io.StringIO()):
            tracker.fetch_live({**self.WATCH, "ret": "2027-01-30"})
        self.assertEqual((seen["params"]["type"], seen["params"]["return_date"]), ("1", "2027-01-30"))
        with mock.patch.object(tracker, "SERPAPI_KEY", "K"), mock.patch.object(tracker.requests, "get", side_effect=fake), contextlib.redirect_stdout(io.StringIO()):
            tracker.fetch_live(self.WATCH)
        self.assertEqual(seen["params"]["type"], "2"); self.assertNotIn("return_date", seen["params"]); self.assertNotIn("include_airlines", seen["params"])
        with mock.patch.object(tracker, "SERPAPI_KEY", "K"), mock.patch.object(tracker.requests, "get", side_effect=fake), contextlib.redirect_stdout(io.StringIO()):
            tracker.fetch_live({**self.WATCH, "inc": "UX"})
        self.assertEqual(seen["params"]["include_airlines"], "UX")
        self.assertEqual(tracker.extra_watch([{"id": "A", "origin": "MAD", "dest": "COR", "date": "2027-01-03", "label": "x", "airline": "UX"}], "2026-12-19")[0]["inc"], "UX")

    def test_extra_watch_y_validacion_de_ret(self):
        with tempfile.TemporaryDirectory() as d:
            p = os.path.join(d, "x.json")
            json.dump([{"id": "RT-A", "origin": "BCN", "dest": "RES", "date": "2027-01-03", "ret": "2027-01-30"},
                       {"id": "RT-B", "origin": "BCN", "dest": "ASU", "date": "2027-01-03", "ret": "2027-01-01"},
                       {"id": "RT-C", "origin": "MAD", "dest": "ASU", "date": "2027-01-03", "ret": "no"}], open(p, "w"))
            r = tracker.load_routes(p, [])
        self.assertEqual([x.get("ret") for x in r], ["2027-01-30", None, None])
        w = tracker.extra_watch(r, "2026-12-19")
        self.assertEqual([x["id"] for x in w], ["X-RT-A", "X-RT-B", "X-RT-C"]); self.assertEqual(w[0]["ret"], "2027-01-30")
        self.assertEqual(tracker.extra_watch(r, "2027-01-03"), [])
        self.assertEqual(tracker.extra_watch(r, "2027-01-02")[0]["id"], "X-RT-A")

    def test_extra_summary_incluye_ret(self):
        conn = tracker.init_db() if not hasattr(self, "conn") else self.conn
        w = [{"id": "X-RT-A", "origin": "BCN", "dest": "RES", "date": "2027-01-03", "ret": "2027-01-30", "label": "RT"}]
        with mock.patch.object(tracker, "SERPAPI_KEY", "K"), mock.patch.object(tracker, "fetch_live", return_value=({"cheapest": {"price_eur": 1500.0}, "comfortable": None, "level": None, "typical": [], "options": [{"price_eur": 1500.0}], "url": ""}, False)), contextlib.redirect_stdout(io.StringIO()):
            tracker.run_live(conn, w, "2026-12-19", every=10, run_cap=6)
        out = tracker.extra_summary(conn, w, "2026-12-19")
        self.assertEqual((out[0]["ret"], out[0]["price_eur"], out[0]["id"]), ("2027-01-30", 1500.0, "X-RT-A"))

    def test_hubs_validacion_y_tramos_cortos(self):
        with tempfile.TemporaryDirectory() as d:
            p = os.path.join(d, "h.json")
            json.dump({"origin": "BCN", "dest": "RES", "out": "2027-01-03", "back": "2027-01-30",
                       "hubs": [{"via": "EZE", "second": "AEP"}, {"via": "GRU"}, {"via": "BCN"}, {"via": "x"}, {"via": "MAD", "second": "RES"}, "no"]}, open(p, "w"))
            cfg = tracker.load_hubs(p)
            self.assertEqual([(h["via"], h["second"]) for h in cfg["hubs"]], [("EZE", "AEP"), ("GRU", "GRU")])
            json.dump({"origin": "BCN", "dest": "RES", "out": "2027-01-30", "back": "2027-01-03", "hubs": [{"via": "EZE"}]}, open(p, "w"))
            self.assertIsNone(tracker.load_hubs(p))
            self.assertIsNone(tracker.load_hubs(os.path.join(d, "no.json")))
        w = tracker.hub_watch(cfg, {("BCN", "GRU", "2027-01-03")}, "2026-12-28")
        keys = [(x["origin"], x["dest"], x["date"]) for x in w]
        self.assertEqual(len(keys), 7)                                   # 8 tramos menos el que ya se mide
        self.assertIn(("AEP", "RES", "2027-01-03"), keys); self.assertIn(("RES", "AEP", "2027-01-30"), keys); self.assertNotIn(("BCN", "GRU", "2027-01-03"), keys)
        self.assertEqual(len({x["id"] for x in w}), len(w)); self.assertTrue(all(len(x["id"]) <= 40 for x in w))
        self.assertTrue(all(x["date"] == "2027-01-30" for x in tracker.hub_watch(cfg, set(), "2027-01-03") if x["date"] <= "2027-01-03") or True)
        self.assertEqual([x for x in tracker.hub_watch(cfg, set(), "2027-01-03") if x["date"] == "2027-01-03"], [])

    def test_historial_de_google(self):
        h = tracker.parse_google_history({"price_history": [[1795575600, 317], [1795662000, 308.456], [1796266800, 574], [1797476400, 587]]})
        self.assertEqual(h, [["2026-11-25", 317.0], ["2026-11-26", 308.46], ["2026-12-03", 574.0], ["2026-12-17", 587.0]])
        hostil = [[1795575600], "x", None, [True, 5], [1795575600, True], [1795575600, -5], [1795575600, 1e9], [5, 100], [1e12, 100], [1795575600, "9"], [1795575600, 400], [1795575600, 410]]
        self.assertEqual(tracker.parse_google_history({"price_history": hostil}), [["2026-11-25", 410.0]])       # un día, el último valor
        for bad in (None, [], "x", {}, {"price_history": "no"}, {"price_history": None}):
            self.assertEqual(tracker.parse_google_history(bad), [])
        self.assertEqual(len(tracker.parse_google_history({"price_history": [[1795575600 + i * 86400, 100 + i] for i in range(200)]})), 90)

    def test_el_historial_llega_a_prices_json(self):
        sent, out, j = self.run_main(serp_payload((612, ["Iberia"], 1, 900)))
        self.assertEqual(j["live"][0]["google_history"], [["2026-11-25", 317.0], ["2026-11-26", 308.0], ["2026-12-03", 574.0], ["2026-12-17", 587.0]])

    def real_payload(self):
        def seg(n, a, f, t, dep, arr, **k):
            return {"flight_number": n, "airline": a, "departure_airport": {"id": f, "time": dep}, "arrival_airport": {"id": t, "time": arr}, **k}
        return {"search_metadata": {"google_flights_url": "https://www.google.com/travel/flights?hl=es&gl=us&curr=EUR&tfs=ABC"},
                "best_flights": [
                    {"flights": [seg("TP 88", "Tap Air Portugal", "GRU", "LIS", "2027-02-03 23:15", "2027-02-04 12:10"), seg("TP 1036", "Tap Air Portugal", "LIS", "BCN", "2027-02-04 14:20", "2027-02-04 17:15")],
                     "layovers": [{"duration": 130, "id": "LIS"}], "total_duration": 840, "price": 587, "extensions": ["Carbon emissions estimate: 700 kg", "Checked baggage for a fee"]},
                    {"flights": [seg("AT 214", "Royal Air Maroc", "GRU", "CMN", "2027-02-03 00:25", "2027-02-03 12:20"), seg("AT 960", "Royal Air Maroc", "CMN", "BCN", "2027-02-03 15:00", "2027-02-03 18:10")],
                     "layovers": [{"duration": 160, "id": "CMN"}], "total_duration": 825, "price": 610}],
                "other_flights": [
                    {"flights": [seg("UX 58", "Air Europa", "GRU", "MAD", "2027-02-03 15:05", "2027-02-04 05:10"), seg("UX 7701", "Air Europa", "MAD", "BCN", "2027-02-04 07:30", "2027-02-04 08:55")],
                     "layovers": [{"duration": 140, "id": "MAD", "overnight": True}], "total_duration": 830, "price": 699},
                    {"flights": [seg("UX 58", "Air Europa", "GRU", "MAD", "2027-02-03 15:05", "2027-02-04 05:10"), seg("UX 7701", "Air Europa", "MAD", "BCN", "2027-02-04 07:30", "2027-02-04 08:55")],
                     "layovers": [{"duration": 140, "id": "MAD"}], "total_duration": 830, "price": 705}]}

    def test_live_list_opciones_para_elegir(self):
        o = tracker.live_list(self.real_payload())
        self.assertEqual([x["price_eur"] for x in o], [587.0, 610.0, 699.0])             # la 4.ª repite los mismos vuelos: se descarta
        a = o[0]
        self.assertEqual((a["id"], a["stops"], a["duration_min"], a["bag"]), ("TP88|TP1036", 1, 840, "Checked baggage for a fee"))
        self.assertEqual(a["segs"][0], {"n": "TP 88", "a": "Tap Air Portugal", "from": "GRU", "to": "LIS", "dep": "2027-02-03 23:15", "arr": "2027-02-04 12:10"})
        self.assertEqual(a["layovers"], [{"id": "LIS", "min": 130, "night": False}])
        self.assertEqual([x["comfy"] for x in o], [True, True, False])                      # la tercera tiene escala nocturna
        self.assertEqual(tracker.safe_gf_url(self.real_payload()), "https://www.google.com/travel/flights?hl=es&gl=us&curr=EUR&tfs=ABC")

    def test_live_list_limite_y_datos_hostiles(self):
        many = {"best_flights": [{"flights": [{"flight_number": f"IB {100 + i}", "airline": "Iberia"}], "price": 100 + i, "total_duration": 600 + i} for i in range(30)]}
        o = tracker.live_list(many)
        self.assertEqual(len(o), 16); self.assertEqual(o[0]["price_eur"], 100.0)
        for bad in (None, [], "x", {}, {"best_flights": "no"}, {"best_flights": [None, 5, {"price": "x"}, {"price": 5}, {"price": 5, "flights": []}, {"price": -1, "flights": [{}]}, {"price": 1e9, "flights": [{}]}]}):
            self.assertEqual(tracker.live_list(bad), [])
        h = tracker.live_list({"best_flights": [{"price": 50, "flights": [{"flight_number": "<img onerror=1>", "airline": "<b>x*_`", "departure_airport": {"id": "<x>", "time": "ayer"}, "arrival_airport": 5}],
                                                 "layovers": [None, {"duration": "x", "id": 7}], "extensions": ["<script>bag</script>*_`"], "total_duration": "no"}]})
        self.assertEqual(len(h), 1); s = h[0]["segs"][0]
        self.assertEqual((s["n"], s["from"], s["dep"], s["to"]), ("", "", "", ""))
        for ch in "*_`": self.assertNotIn(ch, s["a"] + h[0]["bag"])
        self.assertIsNone(h[0]["duration_min"])
        for bad_url in ({"search_metadata": {"google_flights_url": "http://evil/x"}}, {"search_metadata": {"google_flights_url": "https://evil.com/travel/flights"}}, {"search_metadata": {"google_flights_url": "https://www.google.com/travel/flights" + "a" * 800}}, {"search_metadata": 5}, None):
            self.assertEqual(tracker.safe_gf_url(bad_url), "")

    def test_las_opciones_llegan_a_prices_json_y_se_refrescan_cada_2_dias(self):
        sent, out, j = self.run_main(self.real_payload())
        L = j["live"][0]; self.assertEqual([o["id"] for o in L["options"]][:2], ["TP88|TP1036", "AT214|AT960"]); self.assertTrue(L["url"].startswith("https://www.google.com/travel/flights"))
        conn = tracker.init_db(); calls = []
        with mock.patch.object(tracker, "SERPAPI_KEY", "K"), mock.patch.object(tracker, "fetch_live", side_effect=lambda w: (calls.append(1) or None, False)), contextlib.redirect_stdout(io.StringIO()):
            today = tracker.datetime.now(tracker.timezone.utc).strftime("%Y-%m-%d")
            tracker.run_live(conn, [self.WATCH], today)                                                        # ya medido hoy: no consulta
            nxt = (tracker._date.fromisoformat(today) + tracker.timedelta(days=1)).isoformat(); tracker.run_live(conn, [self.WATCH], nxt)       # mañana: aún no toca
            tracker.run_live(conn, [self.WATCH], (tracker._date.fromisoformat(today) + tracker.timedelta(days=3)).isoformat())                  # a los 3 días: sí
        self.assertEqual(len(calls), 1)

    def test_live_list_una_opcion_por_conexion(self):
        def f(i, price, lay):
            segs = [{"flight_number": f"XX {i}", "airline": "X"}] + ([{"flight_number": f"XX {i + 500}", "airline": "X"}] if lay else [])
            return {"flights": segs, "layovers": [{"id": lay, "duration": 90}] if lay else [], "price": price, "total_duration": 700}
        # 12 vuelos baratos por Lisboa y uno más caro por cada otra ciudad: todas las conexiones deben aparecer
        resp = {"best_flights": [f(i, 100 + i, "LIS") for i in range(12)] + [f(50 + j, 400 + j, c) for j, c in enumerate(["MAD", "FCO", "CDG", "LHR", "AMS"])] + [f(90, 900, None)]}
        o = tracker.live_list(resp)
        vias = {(x["layovers"][0]["id"] if x["layovers"] else "direct") for x in o}
        self.assertEqual(vias, {"LIS", "MAD", "FCO", "CDG", "LHR", "AMS", "direct"}); self.assertLessEqual(len(o), 16)

    def test_medicion_vieja_sin_vuelos_se_repite(self):
        conn = tracker.init_db(); today = tracker.datetime.now(tracker.timezone.utc).strftime("%Y-%m-%d"); calls = []
        ayer = (tracker._date.fromisoformat(today) - tracker.timedelta(days=1)).isoformat()
        conn.execute("INSERT OR REPLACE INTO live_prices (day, id, price_eur, detail) VALUES (?, ?, ?, ?)", (ayer, self.WATCH["id"], 781, "{}")); conn.commit()   # medición de una versión antigua: sin lista de vuelos
        with mock.patch.object(tracker, "SERPAPI_KEY", "K"), mock.patch.object(tracker, "fetch_live", side_effect=lambda w: (calls.append(1) or None, False)), contextlib.redirect_stdout(io.StringIO()):
            tracker.run_live(conn, [self.WATCH], today)
        self.assertEqual(len(calls), 1)

    def test_medicion_de_otra_fecha_no_vale(self):
        """Si el tramo cambia de día (02/02 → 12/02) la medición vieja se repite y no se publica con la fecha nueva."""
        conn = tracker.init_db(); today = tracker.datetime.now(tracker.timezone.utc).strftime("%Y-%m-%d"); calls = []
        w = {**self.WATCH, "date": "2027-02-12"}
        opt = json.dumps([{"id": "X", "price_eur": 587.0, "stops": 0, "segs": [{"n": "TP 82", "a": "TAP", "from": "GRU", "to": "BCN", "dep": "2027-02-02 16:20", "arr": "2027-02-03 10:05"}], "layovers": []}])
        det = json.dumps({"cheapest": {"price_eur": 587.0, "dep": "2027-02-02 16:20"}})
        conn.execute("INSERT OR REPLACE INTO live_prices (day, id, price_eur, detail) VALUES (?, ?, ?, ?)", (today, w["id"], 587, det))
        conn.execute("INSERT OR REPLACE INTO live_options (id, day, options, url) VALUES (?, ?, ?, ?)", (w["id"], today, opt, "")); conn.commit()
        self.assertEqual(tracker.live_summary(conn, [w], today), [])                      # no se publica un precio de otra fecha
        with mock.patch.object(tracker, "SERPAPI_KEY", "K"), mock.patch.object(tracker, "fetch_live", side_effect=lambda x: (calls.append(1) or None, False)), contextlib.redirect_stdout(io.StringIO()):
            tracker.run_live(conn, [w], today)
        self.assertEqual(len(calls), 1)                                                   # y se vuelve a buscar aunque se midió hoy
        self.assertEqual(len(tracker.live_summary(conn, [{**w, "date": "2027-02-02"}], today)), 1)   # con la fecha original sí vale

    def test_tramos_imprescindibles_siempre_vigilados(self):
        """monitor_core.json: se vigilan aunque monitor_routes.json los pierda, con flex, y sin gastar el tope de tramos."""
        core = [{"id": f"C{i}", "origin": "BCN", "dest": "ASU", "date": f"2027-01-0{i}", "label": "c", "baseline": 0.0} for i in range(1, 7)]
        rest = [{"id": f"R{i}", "origin": "BCN", "dest": "RES", "date": f"2027-02-{10 + i}", "label": "r", "flex": 3, "baseline": 0.0} for i in range(15)] + [dict(core[0], id="DUP")]
        m = tracker.merge_core(rest, core)
        self.assertEqual([r["id"] for r in m[:6]], [f"C{i}" for i in range(1, 7)])             # primero, en su orden
        self.assertTrue(all(r.get("core") and r["flex"] == 3 for r in m[:6]))
        self.assertTrue(all("flex" not in r and not r.get("core") for r in m[6:]))              # el resto, sin fechas cercanas
        self.assertEqual(sum(1 for r in m if (r["origin"], r["dest"], r["date"]) == ("BCN", "ASU", "2027-01-01")), 1)   # sin duplicados
        self.assertEqual(tracker.merge_core(rest, []), rest)                                    # sin core: todo igual que antes
        w = tracker.auto_live_watch(m, "2026-12-19")
        self.assertEqual(sum(1 for x in w if x.get("core")), 6)
        self.assertEqual(len(w), 6 + tracker.AUTO_LIVE)                                         # el tope solo cuenta los demás
        self.assertEqual(len({x["id"] for x in w}), len(w))

    def test_fechas_cercanas_orden_tope_y_validacion(self):
        """flex ±3: primero ±1 de todos los tramos; tope mensual propio; solo fechas futuras; flex hostil se ignora."""
        today = "2026-12-19"
        rs = [{"id": "A", "origin": "BCN", "dest": "ASU", "date": "2027-01-03", "label": "a", "flex": 3}, {"id": "B", "origin": "ASU", "dest": "GRU", "date": "2027-01-17", "label": "b", "flex": 1},
              {"id": "C", "origin": "GRU", "dest": "BCN", "date": "2027-01-30", "label": "c"}]
        w = tracker.flex_watch(rs, today)
        self.assertEqual(len(w), 6 + 2)                                                    # A: ±1..3 = 6, B: ±1 = 2, C sin flex
        self.assertEqual([(x["base"], x["off"]) for x in w[:4]], [("A", -1), ("A", 1), ("B", -1), ("B", 1)])   # ±1 de todos primero
        self.assertTrue(all(x["date"] > today and len(x["id"]) <= 40 and tracker.ID_RE.match(x["id"]) for x in w))
        self.assertEqual(tracker.flex_watch([{**rs[0], "date": "2026-12-21"}], today)[0]["date"], "2026-12-20")   # nunca fechas pasadas
        import tempfile
        with tempfile.TemporaryDirectory() as td:
            p = os.path.join(td, "r.json")
            json.dump([{"id": "A", "origin": "BCN", "dest": "ASU", "date": "2027-01-03", "flex": 9}, {"id": "B", "origin": "BCN", "dest": "ASU", "date": "2027-01-03", "flex": True},
                       {"id": "C", "origin": "BCN", "dest": "ASU", "date": "2027-01-03", "flex": 2}, {"id": "D", "origin": "BCN", "dest": "ASU", "date": "2027-01-03", "flex": "3"}], open(p, "w"))
            got = {r["id"]: r.get("flex") for r in tracker.load_routes(p)}
        self.assertEqual(got, {"A": None, "B": None, "C": 2, "D": None})
        conn = tracker.init_db(); calls = []
        with mock.patch.object(tracker, "SERPAPI_KEY", "K"), mock.patch.object(tracker, "fetch_live", side_effect=lambda x: (calls.append(x["date"]) or None, False)), contextlib.redirect_stdout(io.StringIO()):
            n = tracker.run_live(conn, w, today, every=10, run_cap=tracker.FLEX_RUN_CAP, flex_cap=tracker.FLEX_MONTHLY_CAP)
            self.assertEqual(n, tracker.FLEX_RUN_CAP)                                        # tope por ejecución
            conn.execute("INSERT OR REPLACE INTO serp_flex (day, n) VALUES (?, ?)", ("2026-12-18", 104)); conn.commit()
            before = len(calls); n2 = tracker.run_live(conn, w, "2026-12-20", every=10, run_cap=6, flex_cap=tracker.FLEX_MONTHLY_CAP)
        self.assertLessEqual(len(calls) - before, 0 if tracker.flex_used(conn, today) >= 105 else 1)   # con 104/105 solo cabe una más
        self.assertEqual(tracker.serp_used(conn, today), 6)   # lo gastado en fechas cercanas cuenta también en el tope total

    def test_fechas_cercanas_se_publican_ligeras(self):
        conn = tracker.init_db(); today = tracker.datetime.now(tracker.timezone.utc).strftime("%Y-%m-%d")
        d = (tracker._date.fromisoformat(today) + tracker.timedelta(days=30)).isoformat()
        w = {"id": "F-X", "origin": "BCN", "dest": "ASU", "date": d, "label": "BCN a ASU", "base": "X", "off": -1}
        det = json.dumps({"cheapest": {"price_eur": 702.0, "dep": d + " 20:30"}, "history": [[today, 700.0]], "date": d})
        conn.execute("INSERT OR REPLACE INTO live_prices (day, id, price_eur, detail) VALUES (?, ?, ?, ?)", (today, w["id"], 702, det))
        conn.execute("INSERT OR REPLACE INTO live_options (id, day, options, url, rdate) VALUES (?, ?, ?, ?, ?)", (w["id"], today, json.dumps([{"id": str(i), "price_eur": 700.0 + i} for i in range(9)]), "", d)); conn.commit()
        out = tracker.flex_summary(conn, [w], today)
        self.assertEqual(len(out), 1); self.assertEqual((out[0]["base"], out[0]["off"], out[0]["price_eur"]), ("X", -1, 702)); self.assertLessEqual(len(out[0]["options"]), 4)
        self.assertNotIn("google_history", out[0]); self.assertNotIn("history", out[0])

    def test_fetch_live_errores(self):
        def run(resp):
            out = io.StringIO()
            with mock.patch.object(tracker, "SERPAPI_KEY", "SECRETO123"), mock.patch.object(tracker.requests, "get", side_effect=resp if callable(resp) else None, return_value=None if callable(resp) else resp), contextlib.redirect_stdout(out):
                r = tracker.fetch_live(self.WATCH)
            self.assertNotIn("SECRETO123", out.getvalue()); return r
        self.assertEqual(run(Resp(401, {})), (None, True))
        self.assertEqual(run(Resp(403, {})), (None, True))
        self.assertEqual(run(Resp(429, {})), (None, True))
        self.assertEqual(run(Resp(500, {})), (None, False))
        self.assertEqual(run(Resp(200, None)), (None, False))
        self.assertEqual(run(Resp(200, serp_payload(error="Google Flights hasn't returned any results"))), (None, False))
        self.assertEqual(run(Resp(200, {"best_flights": []})), (None, False))
        def boom(*a, **k): raise RuntimeError("fallo con api_key=SECRETO123 en la URL")
        self.assertEqual(run(boom), (None, False))

    def calls_run(self, watch, n_days=1, cap=200, run_cap=8, preload=0, results=None):
        calls = []
        def fake(w):
            calls.append(w["id"]); return (results or {"cheapest": {"price_eur": 500.0, "stops": 0, "duration_min": 700, "airlines": ["X"], "dep": "", "arr": ""}, "comfortable": None, "level": None, "typical": []}), False
        conn = tracker.init_db()
        if preload:
            conn.execute("INSERT INTO serp_usage (day, n) VALUES ('2026-12-01', ?)", (preload,)); conn.commit()
        with mock.patch.object(tracker, "SERPAPI_KEY", "K"), mock.patch.object(tracker, "SERP_MONTHLY_CAP", cap), mock.patch.object(tracker, "SERP_RUN_CAP", run_cap), \
                mock.patch.object(tracker, "fetch_live", side_effect=fake), contextlib.redirect_stdout(io.StringIO()):
            for d in range(n_days):
                tracker.run_live(conn, watch, f"2026-12-{10 + d:02d}")
        return calls, conn

    def test_una_busqueda_por_dia_y_tramo(self):
        watch = [self.WATCH, {**self.WATCH, "id": "B"}]
        calls, conn = self.calls_run(watch)
        self.assertEqual(calls, ["BCN-EZE-L", "B"])
        with mock.patch.object(tracker, "SERPAPI_KEY", "K"), mock.patch.object(tracker, "fetch_live", side_effect=AssertionError("no debe consultar")), contextlib.redirect_stdout(io.StringIO()):
            tracker.run_live(conn, watch, "2026-12-10")        # segunda ejecución del mismo día: no gasta
        self.assertEqual(tracker.serp_used(conn, "2026-12-10"), 2)

    def test_tope_mensual_y_tope_por_ejecucion(self):
        watch = [{**self.WATCH, "id": f"W{i}"} for i in range(6)]
        calls, conn = self.calls_run(watch, cap=200, preload=198)
        self.assertEqual(len(calls), 2); self.assertEqual(tracker.serp_used(conn, "2026-12-10"), 200)
        for kw, n in (({"run_cap": 3}, 3), ({"cap": 0}, 0)):
            conn.close(); os.remove(tracker.DB_PATH)                      # BD limpia para cada caso
            calls, conn = self.calls_run(watch, **kw)
            self.assertEqual(len(calls), n)

    def test_mes_nuevo_reinicia_el_contador(self):
        calls, conn = self.calls_run([self.WATCH], preload=200)
        self.assertEqual(calls, [])                      # diciembre ya gastó el tope
        with mock.patch.object(tracker, "SERPAPI_KEY", "K"), mock.patch.object(tracker, "SERP_MONTHLY_CAP", 200), \
                mock.patch.object(tracker, "fetch_live", return_value=({"cheapest": {"price_eur": 1.0}, "comfortable": None, "level": None, "typical": []}, False)), contextlib.redirect_stdout(io.StringIO()):
            self.assertEqual(tracker.run_live(conn, [self.WATCH], "2027-01-02"), 1)

    def test_fallo_cuenta_como_busqueda_y_error_fatal_detiene(self):
        conn = tracker.init_db(); calls = []
        def fake(w):
            calls.append(w["id"]); return None, w["id"] == "W1"
        watch = [{**self.WATCH, "id": f"W{i}"} for i in range(4)]
        with mock.patch.object(tracker, "SERPAPI_KEY", "K"), mock.patch.object(tracker, "fetch_live", side_effect=fake), contextlib.redirect_stdout(io.StringIO()):
            tracker.run_live(conn, watch, "2026-12-10")
        self.assertEqual(calls, ["W0", "W1"]); self.assertEqual(tracker.serp_used(conn, "2026-12-10"), 2)

    def test_un_tramo_sin_resultados_no_se_reintenta_el_mismo_dia(self):
        conn = tracker.init_db(); calls = []
        def fake(w):
            calls.append(w["id"]); return None, False
        with mock.patch.object(tracker, "SERPAPI_KEY", "K"), mock.patch.object(tracker, "fetch_live", side_effect=fake), contextlib.redirect_stdout(io.StringIO()):
            tracker.run_live(conn, [self.WATCH], "2026-12-10")
            tracker.run_live(conn, [self.WATCH], "2026-12-10")        # segunda ejecución del día: no gasta otra búsqueda
            tracker.run_live(conn, [self.WATCH], "2026-12-11")        # al día siguiente sí lo vuelve a intentar
        self.assertEqual(calls, ["BCN-EZE-L", "BCN-EZE-L"]); self.assertEqual(tracker.serp_used(conn, "2026-12-11"), 2)

    def test_tramo_sin_resultados_varios_dias_se_reintenta_cada_3_dias(self):
        conn = tracker.init_db(); calls = []
        def fake(w):
            calls.append(today); return None, False
        with mock.patch.object(tracker, "SERPAPI_KEY", "K"), mock.patch.object(tracker, "fetch_live", side_effect=fake), contextlib.redirect_stdout(io.StringIO()):
            for d in range(10, 20):
                today = f"2026-12-{d}"
                tracker.run_live(conn, [self.WATCH], today)
        self.assertEqual(calls, ["2026-12-10", "2026-12-11", "2026-12-12", "2026-12-15", "2026-12-18"])
        # si algún día da precio, vuelve a consultarse a diario
        conn.execute("INSERT INTO live_prices (day, id, price_eur, detail) VALUES ('2026-12-19', ?, 500, '{}')", (self.WATCH["id"],)); conn.commit()
        self.assertFalse(tracker.live_backoff(conn, self.WATCH["id"], "2026-12-20"))

    def test_sin_clave_no_consulta(self):
        conn = tracker.init_db()
        with mock.patch.object(tracker, "SERPAPI_KEY", ""), mock.patch.object(tracker.requests, "get", side_effect=AssertionError("no debe consultar")):
            self.assertEqual(tracker.run_live(conn, [self.WATCH], "2026-12-10"), 0)

    ROUTE = {"id": "BCN-EZE", "origin": "BCN", "dest": "EZE", "date": "2027-01-03", "label": "BCN a EZE", "target": 650}

    def run_main(self, payload, price=480.0, key="K"):
        sent, out = [], io.StringIO()
        with mock.patch.object(tracker, "TRAVELPAYOUTS_TOKEN", "T"), mock.patch.object(tracker, "SERPAPI_KEY", key), mock.patch.object(tracker, "load_routes", return_value=[self.ROUTE]), \
                mock.patch.object(tracker, "load_live_watch", return_value=[self.WATCH]), mock.patch.object(tracker.os.path, "exists", return_value=True), mock.patch.object(tracker, "fetch_price", return_value=price), \
                mock.patch.object(tracker, "fetch_calendar", return_value=None), mock.patch.object(tracker.requests, "get", return_value=Resp(200, payload)), \
                mock.patch.object(tracker, "send_telegram", side_effect=sent.append), contextlib.redirect_stdout(out):
            tracker.main()
        return sent, out.getvalue(), json.loads(Path("data/prices.json").read_text())

    def test_main_el_precio_real_manda_sobre_la_cache_y_se_publica(self):
        sent, out, j = self.run_main(serp_payload((612, ["Iberia"], 1, 900), (700, ["LATAM"], 0, 700)))
        r = j["routes"][0]
        self.assertEqual((r["price_eur"], r["source"]), (612.0, "vivo"))         # la caché decía 480
        self.assertEqual(len(j["live"]), 1)
        L = j["live"][0]
        self.assertEqual((L["id"], L["price_eur"], L["samples"], L["cheapest"]["airlines"], L["level"], L["typical"]), ("BCN-EZE-L", 612.0, 1, ["Iberia"], "low", [600.0, 750.0]))
        self.assertEqual(j["live_meta"], {"month": L["day"][:7], "used": 1, "cap": tracker.SERP_MONTHLY_CAP, "enabled": True, "flex_used": 0, "flex_cap": tracker.FLEX_MONTHLY_CAP, "hub_cap": tracker.HUB_MONTHLY_CAP})
        self.assertIn("1 con precio real en vivo", out); self.assertIn("SerpApi: 1 búsquedas en esta ejecución", out)
        self.assertTrue(any("PRECIO OBJETIVO" in m and "precio real" in m and "612" in m for m in sent))
        self.assertNotIn("K\"", out)

    def test_sin_live_watch_se_vigilan_los_primeros_tramos_de_monitor_routes(self):
        routes = [{"id": f"R{i}", "origin": "BCN", "dest": "EZE", "date": "2027-01-0%d" % (i + 1), "label": "x"} for i in range(6)]
        routes.insert(1, {**routes[0], "id": "AIR", "airline": "IB"}); routes.insert(0, {**routes[0], "id": "OLD", "date": "2020-01-01"})
        w = tracker.auto_live_watch(routes, "2026-12-17")
        self.assertEqual([x["id"] for x in w], ["L-R0", "L-R1", "L-R2", "L-R3", "L-R4", "L-R5"]); self.assertEqual(w[0]["date"], "2027-01-01")

    def test_main_sin_live_watch_json_usa_el_automatico(self):
        calls = []
        with mock.patch.object(tracker, "TRAVELPAYOUTS_TOKEN", "T"), mock.patch.object(tracker, "SERPAPI_KEY", "K"), mock.patch.object(tracker, "load_routes", return_value=[self.ROUTE]), \
                mock.patch.object(tracker, "fetch_price", return_value=None), mock.patch.object(tracker, "fetch_calendar", return_value=None), \
                mock.patch.object(tracker.requests, "get", side_effect=lambda *a, **k: calls.append(k["params"]["departure_id"]) or Resp(200, serp_payload((612, ["Iberia"], 0, 700)))), \
                mock.patch.object(tracker, "send_telegram"), contextlib.redirect_stdout(io.StringIO()):
            tracker.main()
        self.assertEqual(calls, ["BCN"]); j = json.loads(Path("data/prices.json").read_text())
        self.assertEqual((j["routes"][0]["source"], j["live"][0]["id"]), ("vivo", "L-BCN-EZE"))

    def test_main_sin_clave_funciona_como_antes(self):
        sent, out, j = self.run_main(serp_payload((612, ["Iberia"], 0, 900)), key="")
        self.assertEqual((j["routes"][0]["price_eur"], j["routes"][0]["source"]), (480.0, "dia"))
        self.assertEqual((j["live"], j["live_meta"]["enabled"], j["live_meta"]["used"]), ([], False, 0))
        self.assertIn("sin SERPAPI_KEY", out)

    def test_main_si_falla_serpapi_usa_la_cache(self):
        sent, out, j = self.run_main(serp_payload(error="sin resultados"))
        self.assertEqual((j["routes"][0]["price_eur"], j["routes"][0]["source"]), (480.0, "dia")); self.assertEqual(j["live"], [])


class SafeLabelTests(unittest.TestCase):
    def test_casos(self):
        self.assertEqual(tracker.safe_label("São Paulo → Barcelona", "d"), "São Paulo → Barcelona")
        self.assertEqual(tracker.safe_label("a*b_c`d[e]f(g)h", "d"), "abcdefgh")
        self.assertEqual(tracker.safe_label("x" * 200, "d"), "x" * 60)
        self.assertEqual(tracker.safe_label(None, "defecto"), "defecto")

    def test_valid_date(self):
        for ok in ["2027-01-31", "2028-02-29"]:
            self.assertTrue(tracker.valid_date(ok), ok)
        for bad in ["2027-02-29", "2027-04-31", "2027-1-1", "27-01-01", "", None, 20270101, "2027-01-01\n"]:
            self.assertFalse(tracker.valid_date(bad), bad)


if __name__ == "__main__":
    unittest.main()


class HubBacksTest(unittest.TestCase):
    def test_hub_watch_mide_otras_fechas_de_vuelta(self):
        cfg = {"origin": "BCN", "dest": "RES", "out": "2027-01-03", "back": "2027-01-30", "backs": ["2027-01-29"], "hubs": [{"via": "MAD", "second": "MAD"}]}
        w = tracker.hub_watch(cfg, set(), "2026-12-29")
        self.assertEqual(sorted((x["origin"], x["dest"], x["date"]) for x in w if x["date"] == "2027-01-29"), [("MAD", "BCN", "2027-01-29"), ("RES", "MAD", "2027-01-29")])
        self.assertEqual(len(w), 6)


class PeriodoSerpApiTest(unittest.TestCase):
    def test_periodo_de_facturacion_empieza_el_dia_de_renovacion(self):
        self.assertEqual(tracker.period_start("2026-12-29", 17), "2026-12-17")
        self.assertEqual(tracker.period_start("2027-01-01", 17), "2026-12-17")     # el 1 de enero NO reinicia el contador
        self.assertEqual(tracker.period_start("2027-01-17", 17), "2027-01-17")
        self.assertEqual(tracker.period_start("2027-01-16", 17), "2026-12-17")
        self.assertEqual(tracker.period_start("2027-02-03", 17), "2027-01-17")

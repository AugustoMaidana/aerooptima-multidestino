const { test, describe, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { launch } = require('../helpers');

let h;
before(async () => { h = await launch(); });
after(async () => { await h.close(); });

const today = () => new Date().toISOString().slice(0, 10);
const opt = (o = {}) => ({ price_eur: 612, stops: 1, duration_min: 905, airlines: ['Iberia'], dep: '2027-01-03 10:10', arr: '2027-01-03 22:35', ...o });
const live = (o = {}) => ({ id: 'L-BCN-EZE', label: 'BCN a EZE', origin: 'BCN', dest: 'EZE', date: '2027-01-03', day: today(), price_eur: 612, min_eur: 590, samples: 3,
  cheapest: opt(), comfortable: opt({ price_eur: 680, stops: 0, duration_min: 760, airlines: ['Aerolíneas Argentinas'] }), level: 'low', typical: [650, 780],
  history: [[today(), 612]], ...o });
const meta = { month: today().slice(0, 7), used: 12, cap: 200, enabled: true };
const open = async (lv, m = meta, opts = {}) => { const a = await h.open({ ...opts, prices: { updated_at: new Date().toISOString(), routes: [], calendar: [], monthly: [], live: lv, live_meta: m } }); await a.page.waitForTimeout(450); return a; };
const txt = p => p.evaluate(() => document.querySelector('#liveSection').textContent.replace(/\s+/g, ' '));
const vis = p => p.evaluate(() => !document.querySelector('#liveSection').classList.contains('hidden'));

describe('Precios reales en vivo (Google Flights)', () => {
  test('sin datos en vivo la sección está oculta (prices.json antiguo o sin clave)', async () => {
    for (const lv of [undefined, [], 'no', null, {}]) { const a = await open(lv, undefined); assert.equal(await vis(a.page), false); assert.deepEqual(a.errors, []); await a.ctx.close(); }
  });
  test('muestra precio, aerolínea, escalas, duración, horas, nivel y la opción más cómoda', async () => {
    const a = await open([live()]); assert.equal(await vis(a.page), true); const t = await txt(a.page);
    assert.match(t, /612 €/); assert.match(t, /Iberia · 1 escala · 15 h 05 min · sale 10:10, llega 22:35/);
    assert.match(t, /💚 barato para esta ruta \(habitual 650 €–780 €\)/);
    assert.match(t, /Opción más cómoda: 680 € \(68 € más\) · Aerolíneas Argentinas · directo · 12 h 40 min/);
    assert.match(t, /3 medición\(es\) · mínimo visto 590 €/); assert.match(t, /12 de 200 permitidas/);
    assert.doesNotMatch(t, /dato antiguo/); assert.deepEqual(a.errors, []); await a.ctx.close();
  });
  test('el enlace de verificación es https a Google Flights con noopener', async () => {
    const a = await open([live()]);
    const l = await a.page.evaluate(() => { const e = document.querySelector('#liveList a'); return { href: e.href, rel: e.rel, target: e.target }; });
    assert.match(l.href, /^https:\/\/www\.google\.com\/travel\/flights\?q=Flights%20from%20BCN%20to%20EZE%20on%202027-01-03/); assert.match(l.rel, /noopener/); assert.equal(l.target, '_blank'); await a.ctx.close();
  });
  test('avisa si el dato es antiguo y marca el mínimo histórico', async () => {
    const a = await open([live({ day: '2026-11-01' })]); assert.match(await txt(a.page), /dato antiguo/); await a.ctx.close();
    const b = await open([live({ price_eur: 590, min_eur: 590, samples: 4 })]); assert.match(await txt(b.page), /¡el más bajo hasta ahora!/); await b.ctx.close();
    const c = await open([live({ samples: 1, min_eur: 612 })]); assert.doesNotMatch(await txt(c.page), /el más bajo hasta ahora/); await c.ctx.close();
  });
  const gh = (n = 60, f = i => (i < 40 ? 310 : 570)) => Array.from({ length: n }, (_, i) => { const d = new Date(Date.UTC(2026, 9, 18 + i)); return [d.toISOString().slice(0, 10), f(i)]; });
  test('historial de Google: mínimo, máximo, salto de precio y minigráfica accesible', async () => {
    const a = await open([live({ price_eur: 587, min_eur: 587, google_history: gh() })]); const t = await txt(a.page);
    assert.match(t, /Historial de Google \(60 días\)/); assert.match(t, /mínimo 310 €/); assert.match(t, /máximo 570 €/); assert.match(t, /hoy 587 €/); assert.match(t, /\+89 % sobre el mínimo/);
    assert.match(t, /subió de 310 € a 570 € el 27\/11\/2026/);
    const s = await a.page.evaluate(() => { const e = document.querySelector('#liveList svg.live-spark'); return { role: e.getAttribute('role'), label: e.getAttribute('aria-label'), pts: e.querySelector('polyline').getAttribute('points').split(' ').length, h: e.getBoundingClientRect().height }; });
    assert.equal(s.role, 'img'); assert.match(s.label, /Últimos 60 días: mínimo 310 €/); assert.equal(s.pts, 60); assert.ok(s.h > 20 && s.h < 60); assert.deepEqual(a.errors, []); await a.ctx.close();
  });
  test('historial: cerca del mínimo no alarma; con menos de 5 puntos o sin historial no se dibuja', async () => {
    const a = await open([live({ price_eur: 312, google_history: gh(60, () => 310) })]); const t = await txt(a.page);
    assert.match(t, /cerca del mínimo/); assert.doesNotMatch(t, /sobre el mínimo/); assert.doesNotMatch(t, /subió de/); await a.ctx.close();
    for (const g of [undefined, [], gh(4), 'no', null]) { const b = await open([live({ google_history: g })]); assert.doesNotMatch(await txt(b.page), /Historial de Google/); assert.equal(await b.page.locator('#liveList svg').count(), 0); await b.ctx.close(); }
  });
  test('historial hostil se descarta sin ejecutar nada y se acota a 90 días', async () => {
    const img = '<img src=x onerror=window.__x=1>';
    const a = await open([live({ google_history: [[img, 5], [1, 2], null, 'x', ['2026-12-01', -1], ['2026-12-01', 1e9], ['2026-12-01', img], ...gh(200)] })]);
    assert.equal(await a.page.evaluate(() => window.__x), undefined); assert.equal(await a.page.locator('#liveSection img').count(), 0);
    assert.equal(await a.page.evaluate(() => state.live[0].gh.length), 90); assert.deepEqual(a.errors, []); await a.ctx.close();
  });
  test('sin opción cómoda distinta ni nivel, no se inventan', async () => {
    const a = await open([live({ comfortable: null, level: null, typical: [] })]); const t = await txt(a.page);
    assert.doesNotMatch(t, /más cómoda/); assert.doesNotMatch(t, /barato para esta ruta|habitual/); await a.ctx.close();
  });
  test('datos hostiles o corruptos se descartan sin ejecutar nada', async () => {
    const img = '<img src=x onerror=window.__x=1>';
    const bad = [null, 5, 'x', live({ origin: img }), live({ date: img }), live({ day: 'ayer' }), live({ price_eur: -1 }), live({ price_eur: 1e9 }), live({ cheapest: null }), live({ cheapest: { price_eur: 'x' } }),
      live({ label: img, cheapest: opt({ airlines: [img, 5, null], dep: img, arr: 5, stops: 'x', duration_min: 'x' }), comfortable: opt({ airlines: img }), level: img, typical: [img, -5, 1e9, 5, 6, 7], history: 'no', samples: 'x', min_eur: img }),
      ...Array.from({ length: 30 }, () => live())];
    for (const lv of [bad, 'no es lista', { a: 1 }]) {
      const a = await open(lv, { used: img, cap: -1, month: img });
      assert.equal(await a.page.evaluate(() => window.__x), undefined);
      assert.equal(await a.page.evaluate(() => document.querySelectorAll('#liveSection img, #liveSection script').length), 0);
      assert.ok(await a.page.evaluate(() => state.live.length <= 24)); assert.equal(await a.page.evaluate(() => state.liveMeta), null); assert.deepEqual(a.errors, []); await a.ctx.close();
    }
  });
  test('cleanLive limita el tamaño y el formato de cada campo', async () => {
    const a = await open([live({ label: 'x'.repeat(500), cheapest: opt({ airlines: ['y'.repeat(300), 'b', 'c', 'd', 'e'] }) })]);
    const r = await a.page.evaluate(() => ({ l: state.live[0].label.length, a: state.live[0].cheapest.airlines.length, al: state.live[0].cheapest.airlines[0].length })); assert.deepEqual(r, { l: 60, a: 3, al: 40 }); await a.ctx.close();
  });
  test('accesibilidad: región con título y en móvil/oscuro sin desbordamiento', async () => {
    const a = await open([live(), live({ id: 'L-2', origin: 'GRU', dest: 'BCN', date: '2027-02-03' })], meta, { width: 375, scheme: 'dark' });
    assert.equal(await a.page.evaluate(() => document.querySelector('#liveSection').getAttribute('aria-labelledby')), 'liveTitle');
    assert.ok(await a.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)); assert.deepEqual(a.errors, []); await a.ctx.close();
  });
  test('rendimiento: 8 tramos se pintan en < 100 ms y el DOM no crece al repetir', async () => {
    const a = await open(Array.from({ length: 8 }, (_, i) => live({ id: 'L' + i })));
    const r = await a.page.evaluate(() => { const n0 = document.querySelectorAll('*').length, t = performance.now(); for (let i = 0; i < 20; i++) renderLive(); return { ms: (performance.now() - t) / 20, grow: document.querySelectorAll('*').length - n0 }; });
    assert.ok(r.ms < 100, r.ms); assert.equal(r.grow, 0); await a.ctx.close();
  });
});

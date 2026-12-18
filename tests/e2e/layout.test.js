const { test, describe, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { launch } = require('../helpers');
let h; before(async () => { h = await launch(); }); after(async () => { await h.close(); });
describe('Orden de la página y fechas por tramo', () => {
  test('las secciones salen en el orden de las 4 fases', async () => {
    const a = await h.open(); await a.page.waitForTimeout(400);
    const order = await a.page.evaluate(() => ['sec-mis', 'sec-viaje', 'sec-alt', 'sec-comp', 'sec-graf', 'mapa', 'sec-agenda', 'advancedPanel'].map(id => { const e = document.getElementById(id); return e ? e.getBoundingClientRect().top + scrollY : null; }));
    assert.ok(order.every(x => x !== null), JSON.stringify(order));
    const vis = order.filter((x, i) => i < 7); assert.deepEqual([...vis].sort((p, q) => p - q), vis, 'orden: ' + vis);
    assert.equal(await a.page.locator('.phase').count(), 4); assert.deepEqual(a.errors, []); await a.ctx.close();
  });
  test('cada tramo tiene su fecha editable y las noches de la escala se ajustan', async () => {
    const a = await h.open(); await a.page.waitForTimeout(400);
    const r = await a.page.evaluate(() => {
      const it = model.its.find(x => /Asunci/.test(x.name)); state.sel = model.its.indexOf(it); renderEditor();
      const before = computeIt(it).legs.map(l => l.date);
      const inputs = document.querySelectorAll('.leg-date').length;
      const el = { value: '' }; const l1 = computeIt(it).legs.find(l => l.dir === 'ida' && l.i === 1); el.value = toDMY(addDays(l1.date, 2));
      setLegDate('ida', 1, el); const after = computeIt(it).legs.map(l => l.date);
      const bad = { value: '01/01/2020' }; setLegDate('ida', 1, bad); const same = computeIt(it).legs.map(l => l.date);
      const junk = { value: 'x' }; setLegDate('ida', 1, junk); setLegDate('zz', 1, el); setLegDate('ida', 99, el);
      return { before, after, same, inputs };
    });
    assert.ok(r.inputs >= 4, r.inputs); assert.equal(r.after[1], addDaysJS(r.before[1], 2)); assert.deepEqual(r.same, r.after); assert.deepEqual(a.errors, []); await a.ctx.close();
  });
  test('precios por tramo: una tarjeta por vuelo, real primero y referencia atenuada; las fuentes quedan plegadas', async () => {
    const live = [{ origin: 'BCN', dest: 'EZE', date: '2027-01-03', day: new Date().toISOString().slice(0, 10), price_eur: 700, samples: 1, min_eur: 700, cheapest: { price_eur: 700, stops: 1, duration_min: 800, airlines: ['TAP'], dep: '2027-01-03 23:15', arr: '2027-01-04 17:15' }, comfy: null, options: [{ id: 'TP88', price_eur: 700, stops: 1, duration_min: 800, segs: [{ n: 'TP88', a: 'TAP', from: 'BCN', to: 'EZE', dep: '2027-01-03 23:15', arr: '2027-01-04 17:15' }], layovers: [], bag: '', comfy: false }], url: '', level: 'typical', typical: [600, 800], history: [] }];
    const a = await h.open({ keepFold: true, prices: { updated_at: new Date().toISOString(), routes: [{ id: 'R', origin: 'EZE', dest: 'RES', date: '2027-01-03', price_eur: 120, p20_eur: 110, samples: 9, source: 'calendario', history: [] }], calendar: [], monthly: [], live, live_meta: null } }); await a.page.waitForTimeout(600);
    assert.equal(await a.page.locator('#srcDetails').evaluate(d => d.open), false); assert.equal(await a.page.locator('#sec-lp').isVisible(), true);
    const t = await a.page.locator('#legPrices').innerText(); assert.match(t, /Barcelona → Buenos Aires Ezeiza/); assert.match(t, /precio real/); assert.match(t, /referencia caché/); assert.match(t, /Sin precio real todavía/);
    assert.deepEqual(a.errors, []); await a.ctx.close();
  });
  test('la barra fija muestra el viaje y el total', async () => {
    const a = await h.open(); await a.page.waitForTimeout(400);
    const t = await a.page.locator('#tripBar').innerText(); assert.match(t, /Barcelona/); assert.match(t, /€/); assert.match(t, /vuelos elegidos/); await a.ctx.close();
  });
});
function addDaysJS(iso, n) { const d = new Date(iso + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }

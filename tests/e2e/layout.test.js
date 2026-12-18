const { test, describe, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { launch } = require('../helpers');
let h; before(async () => { h = await launch(); }); after(async () => { await h.close(); });
describe('Orden de la página y fechas por tramo', () => {
  test('las secciones salen en el orden de las 4 fases', async () => {
    const a = await h.open(); await a.page.waitForTimeout(400);
    const order = await a.page.evaluate(() => ['sec-mis', 'sec-viaje', 'sec-alt', 'sec-precios', 'sec-comp', 'sec-plan', 'sec-graf', 'mapa', 'sec-agenda', 'advancedPanel'].map(id => { const e = document.getElementById(id); return e ? e.getBoundingClientRect().top + scrollY : null; }));
    assert.ok(order.every(x => x !== null), JSON.stringify(order));
    const vis = order.filter((x, i) => i < 9); assert.deepEqual([...vis].sort((p, q) => p - q), vis, 'orden: ' + vis);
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
  test('la barra fija muestra el viaje y el total', async () => {
    const a = await h.open(); await a.page.waitForTimeout(400);
    const t = await a.page.locator('#tripBar').innerText(); assert.match(t, /Barcelona/); assert.match(t, /€/); assert.match(t, /vuelos elegidos/); await a.ctx.close();
  });
});
function addDaysJS(iso, n) { const d = new Date(iso + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }

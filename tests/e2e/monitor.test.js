const { test, describe, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { launch, settle, setModel, L, trip, ROOT } = require('../helpers');

let h;
before(async () => { h = await launch(); });
after(async () => { await h.close(); });
const price = (o, d, date, p, extra = {}) => Object.assign({ id: `${o}-${d}`, label: `${o}→${d}`, origin: o, dest: d, date, price_eur: p, p20_eur: null, samples: 2, history: [] }, extra);

describe('Monitor de precios', () => {
  test('sin prices.json (404) la app funciona con precios manuales', async () => {
    const a = await h.open({ prices: null }); assert.deepEqual(a.errors, []);
    assert.equal(await a.page.isVisible('#monitorSection'), false); assert.match(await a.page.textContent('#syncStatus'), /manuales/);
    await a.ctx.close();
  });
  test('prices.json corrupto no rompe la app', async () => {
    const a = await h.open({ prices: '{esto no es json' }); await settle(a.page); assert.deepEqual(a.errors, []); assert.equal(await a.page.evaluate(() => LIST.length), 3); await a.ctx.close();
  });
  test('prices.json con formas inesperadas se ignora con seguridad', async () => {
    for (const p of [[], 'x', 5, { routes: 'no' }, { routes: [null, 1, 'a', {}, { origin: 'BCN' }] }, { routes: [{ origin: 'BCN', dest: 'ASU', date: '2027-01-03', price_eur: 'caro' }] }]) {
      const a = await h.open({ prices: p }); await settle(a.page); await a.page.waitForTimeout(150);
      assert.deepEqual(a.errors, [], JSON.stringify(p)); assert.ok(await a.page.evaluate(() => LIST.every(x => Number.isFinite(x.total))), JSON.stringify(p)); await a.ctx.close();
    }
  });
  test('un precio del monitor se aplica al tramo coincidente (origen, destino y fecha)', async () => {
    const a = await h.open({ prices: { updated_at: '2026-12-13T08:00:00+00:00', routes: [price('BCN', 'ASU', '2027-01-03', 400)] } }); await a.page.waitForTimeout(300); await settle(a.page);
    const r = await a.page.evaluate(() => LIST.flatMap(x => x.legs).filter(l => l.mon).map(l => [l.from, l.to, l.date, l.price]));
    assert.deepEqual(r, [['BCN', 'ASU', '2027-01-03', 400]]);
    assert.ok(await a.page.locator('text=📡 monitor').count() >= 1); assert.match(await a.page.textContent('#syncStatus'), /13\/12\/2026|2026-12-13/);
    assert.match(await a.page.textContent('#monitorNote'), /13\/12\/2026/);
    await a.ctx.close();
  });
  test('misma ruta con otra fecha NO se aplica', async () => {
    const a = await h.open({ prices: { routes: [price('BCN', 'ASU', '2027-01-04', 100)] } }); await a.page.waitForTimeout(300); await settle(a.page);
    assert.equal(await a.page.evaluate(() => LIST.flatMap(x => x.legs).filter(l => l.mon).length), 0); await a.ctx.close();
  });
  test('un precio editado a mano gana al del monitor y se puede revertir', async () => {
    const a = await h.open({ prices: { routes: [price('BCN', 'ASU', '2027-01-03', 400)] } }); await a.page.waitForTimeout(300); await settle(a.page);
    await a.page.evaluate(() => { const l = model.its.find(i => i.name.startsWith('Asunción')).ida.legs[0]; l.price = 999; l.edited = true; recalc(); }); await settle(a.page);
    assert.equal(await a.page.evaluate(() => LIST.flatMap(x => x.legs).filter(l => l.mon).length), 0);
    await a.page.evaluate(() => { model.its.find(i => i.name.startsWith('Asunción')).ida.legs[0].edited = false; recalc(); }); await settle(a.page);
    assert.equal(await a.page.evaluate(() => LIST.flatMap(x => x.legs).filter(l => l.mon).length), 1); await a.ctx.close();
  });
  test('desmarcar «usar monitor» vuelve a los precios manuales', async () => {
    const a = await h.open({ prices: { routes: [price('BCN', 'ASU', '2027-01-03', 400)] } }); await a.page.waitForTimeout(300);
    const t1 = await a.page.evaluate(() => Math.round(LIST.find(x => x.it.name.startsWith('Asunción')).total));
    await a.page.uncheck('#useMonitorChk'); await settle(a.page);
    const t2 = await a.page.evaluate(() => Math.round(LIST.find(x => x.it.name.startsWith('Asunción')).total));
    assert.ok(t2 > t1); assert.equal(t2, 2453); await a.ctx.close();
  });
  test('«🔄 Actualizar precios» recarga los datos y avisa', async () => {
    const a = await h.open({ prices: { updated_at: '2026-12-01T00:00:00+00:00', routes: [price('BCN', 'ASU', '2027-01-03', 400)] } }); await a.page.waitForTimeout(300);
    await a.page.click('text=🔄 Actualizar precios'); await a.page.waitForTimeout(300); assert.match(await a.page.textContent('#toast'), /actualizados|Precios/); await a.ctx.close();
  });
  test('tarjetas del monitor muestran umbral P20 / zona de compra', async () => {
    const a = await h.open({ prices: { routes: [price('BCN', 'ASU', '2027-01-03', 400, { p20_eur: 450, samples: 9 }), price('BCN', 'EZE', '2027-01-03', 500, { p20_eur: 450, samples: 9 }), price('EZE', 'RES', '2027-01-03', 100)] } }); await a.page.waitForTimeout(300);
    const t = await a.page.textContent('#monitorList'); assert.match(t, /Zona de compra/); assert.match(t, /Umbral P20/); assert.match(t, /Recopilando/); await a.ctx.close();
  });
  test('JSON exportado: IATA válidos, fechas ISO, ids únicos y sin duplicados', async () => {
    const a = await h.open(); const r = await a.page.evaluate(() => monitorRoutes());
    assert.ok(r.length >= 5);
    assert.equal(new Set(r.map(x => x.id)).size, r.length); assert.equal(new Set(r.map(x => x.origin + x.dest + x.date)).size, r.length);
    for (const x of r) { assert.match(x.origin, /^[A-Z]{3}$/); assert.match(x.dest, /^[A-Z]{3}$/); assert.match(x.date, /^\d{4}-\d{2}-\d{2}$/); assert.match(x.id, /^[A-Za-z0-9_-]{1,40}$/); assert.notEqual(x.origin, x.dest); }
    await a.ctx.close();
  });
  test('los tramos en bus/transfer no se exportan al monitor', async () => {
    const a = await h.open(); const r = await a.page.evaluate(() => monitorRoutes().map(x => x.origin + x.dest));
    assert.ok(!r.includes('ASURES') && !r.includes('RESASU')); await a.ctx.close();
  });
  test('monitor_routes.json del repositorio es válido (es el viaje real del usuario, ya no el ejemplo)', async () => {
    const file = JSON.parse(fs.readFileSync(path.join(ROOT, 'monitor_routes.json'), 'utf8'));
    assert.ok(Array.isArray(file) && file.length > 0 && file.length <= 60);
    for (const r of file) { assert.match(r.origin, /^[A-Z]{3}$/); assert.match(r.dest, /^[A-Z]{3}$/); assert.match(r.date, /^\d{4}-\d{2}-\d{2}$/); }
    assert.equal(new Set(file.map(r => `${r.origin}|${r.dest}|${r.date}`)).size, file.length, 'rutas duplicadas');
  });
  test('data/prices.json real del repo es compatible con la web', async () => {
    const real = fs.readFileSync(path.join(ROOT, 'data/prices.json'), 'utf8');
    const a = await h.open({ prices: real }); await a.page.waitForTimeout(300); await settle(a.page); assert.deepEqual(a.errors, []);
    const hasRoutes = (JSON.parse(real).routes || []).length > 0;   // sin precios hoy la sección se oculta (es lo correcto)
    assert.equal(await a.page.isVisible('#monitorSection'), hasRoutes); await a.ctx.close();
  });
});

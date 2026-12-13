const { test, describe, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), os = require('os'), path = require('path');
const { launch, settle } = require('../helpers');

let h;
before(async () => { h = await launch(); });
after(async () => { await h.close(); });

describe('Deshacer / rehacer', () => {
  test('botones desactivados al inicio; cambiar → deshacer → rehacer', async () => {
    const a = await h.open(); const p = a.page;
    assert.equal(await p.evaluate(() => $('undoBtn').disabled), true);
    await p.evaluate(() => { model.trip.pax = 5; recalc(); });
    assert.equal(await p.evaluate(() => $('undoBtn').disabled), false);
    await p.click('#undoBtn'); await settle(p);
    assert.equal(await p.evaluate(() => model.trip.pax), 2);
    assert.equal(await p.evaluate(() => $('redoBtn').disabled), false);
    await p.click('#redoBtn'); await settle(p);
    assert.equal(await p.evaluate(() => model.trip.pax), 5);
    assert.deepEqual(a.errors, []); await a.ctx.close();
  });
  test('atajos Ctrl+Z / Ctrl+Mayús+Z y los campos de texto conservan su deshacer nativo', async () => {
    const a = await h.open(); const p = a.page;
    await p.evaluate(() => { model.trip.bags = 3; recalc(); });
    await p.keyboard.press('Control+z'); await settle(p);
    assert.equal(await p.evaluate(() => model.trip.bags), 1);
    await p.keyboard.press('Control+Shift+z'); await settle(p);
    assert.equal(await p.evaluate(() => model.trip.bags), 3);
    await p.focus('#fOrigin'); await p.keyboard.press('Control+z');   // dentro de un campo no se intercepta
    assert.equal(await p.evaluate(() => model.trip.bags), 3);
    await a.ctx.close();
  });
  test('un cambio nuevo tras deshacer descarta el «rehacer»; el historial está acotado', async () => {
    const a = await h.open(); const p = a.page;
    await p.evaluate(() => { model.trip.pax = 3; recalc(); });
    await p.waitForTimeout(900);
    await p.evaluate(() => { model.trip.pax = 4; recalc(); });
    await p.click('#undoBtn');
    await p.evaluate(() => { model.trip.pax = 6; recalc(); });
    assert.equal(await p.evaluate(() => $('redoBtn').disabled), true);
    const n = await p.evaluate(async () => { for (let i = 0; i < 90; i++) { model.trip.pax = 1 + (i % 9); histT = 0; recalc(); } return HIST.length; });
    assert.ok(n <= 60, 'historial ≤ 60, hay ' + n);
    await a.ctx.close();
  });
  test('deshacer restaura también alternativas añadidas', async () => {
    const a = await h.open(); const p = a.page;
    const n0 = await p.evaluate(() => model.its.length);
    await p.evaluate(() => { addAlt('direct'); });
    assert.equal(await p.evaluate(() => model.its.length), n0 + 1);
    await p.click('#undoBtn'); await settle(p);
    assert.equal(await p.evaluate(() => model.its.length), n0);
    assert.deepEqual(a.errors, []); await a.ctx.close();
  });
});

describe('Guardar y abrir viaje (archivo .json)', () => {
  test('exporta e importa el mismo viaje', async () => {
    const a = await h.open(); const p = a.page;
    await p.evaluate(() => { model.trip.pax = 4; model.its[0].name = 'Mi alternativa'; recalc(); });
    const json = await p.evaluate(() => JSON.stringify(model));
    const f = path.join(os.tmpdir(), 'viaje-test-' + process.pid + '.json'); fs.writeFileSync(f, json);
    await p.evaluate(() => { loadPreset('blank'); });
    await p.setInputFiles('#importFile', f); await p.waitForTimeout(300); await settle(p);
    assert.equal(await p.evaluate(() => model.trip.pax), 4);
    assert.equal(await p.evaluate(() => model.its[0].name), 'Mi alternativa');
    fs.unlinkSync(f); assert.deepEqual(a.errors, []); await a.ctx.close();
  });
  test('archivos basura, enormes u hostiles no rompen ni ejecutan nada', async () => {
    const a = await h.open(); const p = a.page; const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'imp-'));
    const cases = { 'a.json': 'esto no es json', 'b.json': 'null', 'c.json': '[1,2,3]', 'd.json': '{"trip":{},"its":"x"}',
      'e.json': JSON.stringify({ trip: { origin: '<img src=x onerror=window.__x=1>' }, its: [{ id: "a');window.__x=1;//", name: '<script>window.__x=1</script>', ida: { stops: [], legs: [{}] }, vuelta: { stops: [], legs: [{}] } }] }),
      'f.json': ' '.repeat(600000) };
    for (const [n, c] of Object.entries(cases)) { const f = path.join(dir, n); fs.writeFileSync(f, c); await p.setInputFiles('#importFile', f); await p.waitForTimeout(200); }
    await settle(p);
    assert.equal(await p.evaluate(() => window.__x), undefined);
    assert.ok(await p.evaluate(() => model.its.length >= 1 && /^[A-Za-z0-9_-]+$/.test(model.its[0].id)));
    assert.deepEqual(a.errors.filter(e => !/dialog/.test(e)), []); await a.ctx.close();
  });
});

describe('Aviso de precios antiguos y modo impresión', () => {
  const mk = days => ({ updated_at: new Date(Date.now() - days * 864e5).toISOString(), routes: [{ id: 'BCN-ASU', label: 'x', origin: 'BCN', dest: 'ASU', date: '2027-01-03', price_eur: 400, p20_eur: 380, samples: 6, history: [['2026-12-01', 400]] }] });
  test('datos de 10 días muestran el aviso; de 1 día no', async () => {
    let a = await h.open({ prices: mk(10) }); await a.page.waitForTimeout(400);
    assert.match(await a.page.evaluate(() => $('monitorNote').textContent), /10 días/); await a.ctx.close();
    a = await h.open({ prices: mk(1) }); await a.page.waitForTimeout(400);
    const t = await a.page.evaluate(() => $('monitorNote').textContent);
    assert.match(t, /Monitor/); assert.doesNotMatch(t, /días: el monitor/); await a.ctx.close();
  });
  test('al imprimir se ocultan botones y editor y se conserva el contenido', async () => {
    const a = await h.open(); const p = a.page; await p.emulateMedia({ media: 'print' });
    const r = await p.evaluate(() => ({ btn: [...document.querySelectorAll('button')].filter(b => b.offsetParent !== null).length, ed: $('editor').offsetParent === null, cards: $('cards').offsetParent !== null }));
    assert.equal(r.btn, 0); assert.ok(r.ed); assert.ok(r.cards); await a.ctx.close();
  });
});

describe('Robustez si fallan las librerías externas (CDN)', () => {
  test('sin Chart.js ni d3 la app calcula y permite editar', async () => {
    const a = await h.open({ blockCdn: true }); const p = a.page; await settle(p);
    const r = await p.evaluate(() => { model.trip.pax = 3; recalc(); return LIST.length && LIST[0].total > 0; });
    assert.ok(r); assert.ok(await p.evaluate(() => /€/.test($('cards').textContent)));
    await a.ctx.close();
  });
});

describe('Rutas del monitor filtradas por aerolínea', () => {
  const r = (id, price, airline) => ({ id, label: id, origin: 'BCN', dest: 'ASU', date: '2027-01-03', price_eur: price, p20_eur: null, samples: 1, history: [], ...(airline ? { airline } : {}) });
  test('una ruta de una aerolínea concreta se muestra pero NO sustituye al precio general de la web', async () => {
    const a = await h.open({ prices: { updated_at: new Date().toISOString(), routes: [r('BCN-ASU-UX', 900, 'UX'), r('BCN-ASU', 400)] } });
    await a.page.waitForTimeout(400);
    const m = await a.page.evaluate(() => monitorFor('BCN', 'ASU', '2027-01-03'));
    assert.equal(m.price_eur, 400);
    assert.match(await a.page.evaluate(() => $('monitorList').textContent), /✈ UX/);
    await a.ctx.close();
  });
  test('airline hostil se descarta', async () => {
    const a = await h.open({ prices: { updated_at: new Date().toISOString(), routes: [r('X', 400, '<img src=x onerror=window.__x=1>')] } });
    await a.page.waitForTimeout(400);
    assert.equal(await a.page.evaluate(() => state.monitor[0].airline), ''); assert.equal(await a.page.evaluate(() => window.__x), undefined);
    await a.ctx.close();
  });
});

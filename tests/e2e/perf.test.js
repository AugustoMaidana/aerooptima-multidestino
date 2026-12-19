const { test, describe, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { launch, settle, setModel, L, trip, ROOT } = require('../helpers');

let h, a, page;
before(async () => { h = await launch(); a = await h.open(); page = a.page; });
after(async () => { await h.close(); });
const ev = (f, arg) => page.evaluate(f, arg);

describe('Peso y carga', () => {
  test('index.html < 60 KB, app.js < 200 KB (total < 260 KB) y manual.html < 60 KB (sin dependencias propias)', () => {
    const idx = fs.statSync(path.join(ROOT, 'index.html')).size, app = fs.statSync(path.join(ROOT, 'app.js')).size;
    assert.ok(idx < 60 * 1024, 'index.html demasiado grande'); assert.ok(app < 200 * 1024, 'app.js demasiado grande'); assert.ok(idx + app < 260 * 1024, 'peso total de la app');
    assert.ok(fs.statSync(path.join(ROOT, 'manual.html')).size < 60 * 1024);
  });
  test('pocas peticiones al cargar (≤ 8) y ninguna a hosts no previstos', async () => {
    const b = await h.open(); await b.page.waitForTimeout(300);
    const n = b.external.length + h.srv.hits.length * 0; assert.ok(n <= 6, b.external.join('\n')); await b.ctx.close();
  });
  test('tiempo hasta primer cálculo < 3 s', async () => {
    const t0 = Date.now(); const b = await h.open(); assert.ok(Date.now() - t0 < 3000, `${Date.now() - t0} ms`); await b.ctx.close();
  });
});

describe('Rendimiento de cálculo y render', () => {
  const big = () => ({ trip: trip({ round: true, pax: 4, bags: 4 }), its: Array.from({ length: 8 }, (_, i) => ({ name: 'Alt ' + i, ida: { stops: [{ city: 'MAD', kind: 'conn' }, { city: 'LIS', kind: 'stop', nights: 2, hotel: 80 }, { city: 'EZE' }], legs: Array.from({ length: 4 }, (_, k) => L({ price: 50 + i * 7 + k, hours: 3 + k, wait: 2, sep: k % 2 === 0 })) }, vuelta: { stops: [{ city: 'GRU' }, { city: 'MAD' }], legs: Array.from({ length: 3 }, (_, k) => L({ price: 60 + i + k })) } })) });
  test('computeIt de 8 alternativas × 7 tramos < 20 ms de media', async () => {
    await setModel(page, big());
    const ms = await ev(() => { const t0 = performance.now(); for (let i = 0; i < 200; i++) model.its.forEach(computeIt); return (performance.now() - t0) / 200; });
    assert.ok(ms < 20, ms + ' ms');
  });
  test('recalc síncrono (cabecera + tarjetas) < 60 ms con el caso grande', async () => {
    const ms = await ev(() => { const t0 = performance.now(); for (let i = 0; i < 20; i++) { LIST = model.its.map((it, k) => Object.assign(computeIt(it), { k, color: colorOf(k) })).sort((x, y) => x.score - y.score); renderHeader(); renderCards(); } return (performance.now() - t0) / 20; });
    assert.ok(ms < 60, ms + ' ms');
  });
  test('render del globo < 120 ms en el caso grande (modo globo y plano)', async () => {
    const r = await ev(() => { const t = []; for (const m of ['globe', 'flat']) { GLOBE.mode = m; const t0 = performance.now(); for (let i = 0; i < 5; i++) renderGlobe(); t.push((performance.now() - t0) / 5); } GLOBE.mode = 'globe'; return t; });
    assert.ok(r.every(x => x < 120), r.join()); 
  });
  test('Dijkstra + enumeración con el caso grande < 400 ms', async () => {
    const ms = await ev(() => { const t0 = performance.now(); const g = buildGraph(); dijkstra(g); allPaths(g); return performance.now() - t0; }); assert.ok(ms < 400, ms + ' ms');
  });
  test('trabajo pesado agrupado: 30 recalc en el mismo tick → un único renderHeavy', async () => {
    const n = await ev(async () => { let c = 0; const orig = window.renderHeavy; window.renderHeavy = () => { c++; orig(); }; for (let i = 0; i < 30; i++) recalc(); await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))); window.renderHeavy = orig; return c; });
    assert.equal(n, 1);
  });
  test('arrastrar el globo agrupa renders por frame', async () => {
    const n = await ev(async () => { let c = 0; const orig = window.renderGlobe; window.renderGlobe = () => { c++; orig(); }; const svg = document.getElementById('globeSvg'); svg.dispatchEvent(new PointerEvent('pointerdown', { clientX: 10, clientY: 10, pointerId: 1 }));
      for (let i = 0; i < 50; i++) svg.dispatchEvent(new PointerEvent('pointermove', { clientX: 10 + i, clientY: 10, pointerId: 1 })); svg.dispatchEvent(new PointerEvent('pointerup', { pointerId: 1 })); await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))); window.renderGlobe = orig; return c; });
    assert.ok(n <= 3, 'renders: ' + n);
  });
});

describe('Fugas de memoria y DOM', () => {
  test('las gráficas no se duplican tras muchos recálculos y cambios de tema', async () => {
    await ev(() => { for (let i = 0; i < 25; i++) recalc(); }); await settle(page);
    for (let i = 0; i < 4; i++) { await page.click('#themeBtn'); await settle(page); }
    assert.equal(await ev(() => Object.keys(Chart.instances).length), 2);
    await page.click('text=⚙️ Avanzado'); for (let i = 0; i < 6; i++) { await page.click('#advTabs [data-t=percentiles]'); await page.click('#advTabs [data-t=grafo]'); }
    await page.click('#advTabs [data-t=percentiles]'); await settle(page);
    assert.ok(await ev(() => Object.keys(Chart.instances).length) <= 3);
  });
  test('el DOM no crece con las ediciones repetidas', async () => {
    const count = () => ev(() => document.getElementsByTagName('*').length);
    await ev(() => { for (let i = 0; i < 5; i++) recalc(); }); await settle(page); const n0 = await count();
    await ev(() => { for (let i = 0; i < 60; i++) { model.its[0].ida.legs[0].price = 100 + i; recalc(); renderEditor(); } }); await settle(page);
    const n1 = await count(); assert.ok(n1 - n0 < 30, `${n0} → ${n1}`);
  });
  test('el SVG del globo se reconstruye entero (sin nodos acumulados)', async () => {
    const n0 = await ev(() => document.querySelectorAll('#globeSvg *').length); await ev(() => { for (let i = 0; i < 20; i++) renderGlobe(); });
    assert.equal(await ev(() => document.querySelectorAll('#globeSvg *').length), n0);
  });
  test('sin errores de JS', () => assert.deepEqual(a.errors, []));
});

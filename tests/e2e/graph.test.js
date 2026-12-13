const { test, describe, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { launch, settle, setModel, L, trip } = require('../helpers');

let h, a, page;
before(async () => { h = await launch(); a = await h.open(); page = a.page; });
after(async () => { await h.close(); });
const ev = (f, arg) => page.evaluate(f, arg);

describe('Grafo y Dijkstra', () => {
  test('el camino óptimo nunca es peor que la mejor alternativa (ejemplo Argentina)', async () => {
    const r = await ev(() => { const g = buildGraph(), d = dijkstra(g); return { total: d.total, best: LIST[0].score, n: d.path.length }; });
    assert.ok(r.total <= r.best + 1e-6, JSON.stringify(r)); // puede ser menor: combina tramos de varias alternativas
    assert.ok(r.n >= 4);
  });
  test('para cualquier prioridad Dijkstra ≤ cualquier alternativa y coincide con el mínimo de combinaciones', async () => {
    for (const p of [[5, 30], [12, 65], [25, 120], [0, 0], [60, 300]]) {
      const r = await ev(([tv, rv]) => { state.tv = tv; state.rv = rv; recalc(); const g = buildGraph(), d = dijkstra(g), all = allPaths(g); return { d: d.total, min: Math.min(...LIST.map(x => x.score)), enumMin: all[0].c }; }, p);
      assert.ok(r.d <= r.min + 1e-6, `${p} ${JSON.stringify(r)}`);
      assert.ok(Math.abs(r.d - r.enumMin) < 1e-6, `enum ${p} ${JSON.stringify(r)}`);
    }
  });
  test('encuentra una combinación libre mejor que todas las alternativas', async () => {
    // A: ida barata + vuelta cara; B: ida cara + vuelta barata; compartiendo ciudades de la estancia
    const it = (name, ida, vuelta) => ({ name, ida: { stops: [], legs: [L({ price: ida })] }, vuelta: { stops: [], legs: [L({ price: vuelta })] } });
    await setModel(page, { trip: trip({ round: true }), its: [it('A', 100, 500), it('B', 500, 100)] }); await ev(() => { state.tv = 12; state.rv = 65; recalc(); });
    const r = await ev(() => { const d = dijkstra(buildGraph()); return { d: d.total, min: Math.min(...LIST.map(x => x.score)) }; });
    assert.ok(r.d < r.min, JSON.stringify(r));
    assert.equal(Math.round(r.d), 100 + 100 + 10 * 12); // 200 € + 10 h × 12 €/h
  });
  test('sin camino completo no revienta', async () => {
    await setModel(page, { trip: trip({ round: false }), its: [{ name: 'X', ida: { stops: [{ city: 'MAD', kind: 'conn' }], legs: [L(), L()] }, vuelta: { stops: [], legs: [L()] } }] });
    await ev(() => { model.trip.dest = 'LIS'; });
    await page.click('text=⚙️ Avanzado'); await page.click('#advTabs [data-t=grafo]'); await settle(page);
    assert.deepEqual(a.errors, []);
    assert.ok((await page.textContent('#graphSummary')).length > 10);
  });
  test('aristas idénticas de varias alternativas se fusionan', async () => {
    const same = L({ price: 111, carrier: 'Same' });
    await setModel(page, { trip: trip({ round: false }), its: [{ name: 'A', ida: { stops: [], legs: [same] }, vuelta: { stops: [], legs: [L()] } }, { name: 'B', ida: { stops: [], legs: [same] }, vuelta: { stops: [], legs: [L()] } }] });
    const r = await ev(() => buildGraph().edges.filter(e => e.name === 'Same').map(e => e.its)); assert.equal(r.length, 1); assert.deepEqual(r[0].sort(), ['A', 'B']);
  });
  test('enumeración de caminos acotada (rendimiento)', async () => {
    const legs = n => Array.from({ length: n }, () => L());
    const its = Array.from({ length: 8 }, (_, i) => ({ name: 'I' + i, ida: { stops: [{ city: 'MAD' }, { city: 'PAR' }, { city: 'LIS' }], legs: legs(4).map((l, k) => L({ price: 10 + i * 3 + k })) }, vuelta: { stops: [{ city: 'LIS' }], legs: legs(2).map((l, k) => L({ price: 10 + i + k })) } }));
    await setModel(page, { trip: trip({ round: true }), its });
    const t = await ev(() => { const t0 = performance.now(); const p = allPaths(buildGraph()); return { ms: performance.now() - t0, n: p.length }; });
    assert.ok(t.n <= 4000 && t.ms < 1500, JSON.stringify(t));
  });
  test('SVG del grafo se dibuja con nodos y aristas', async () => {
    await page.click('text=Ejemplo Argentina').catch(() => {}); await ev(() => { loadPreset('arg'); }); await settle(page);
    if (!(await page.isVisible('#advancedPanel'))) await page.click('text=⚙️ Avanzado');
    await page.click('#advTabs [data-t=grafo]'); await settle(page);
    assert.ok(await page.locator('#graphSvg ellipse').count() >= 6); assert.ok(await page.locator('#graphSvg path[marker-end]').count() >= 6);
    assert.ok(await page.locator('#traceTable tr').count() > 3); assert.ok(await page.locator('#comboTable tr').count() > 3);
  });
  test('percentiles: simulación estable (misma semilla) y percentiles ordenados', async () => {
    await page.click('#advTabs [data-t=percentiles]'); await settle(page);
    const t1 = await page.textContent('#pctInfo'); await page.click('#advTabs [data-t=grafo]'); await page.click('#advTabs [data-t=percentiles]'); await settle(page);
    assert.equal(await page.textContent('#pctInfo'), t1);
    const q = await ev(() => { const s = Array.from({ length: 50 }, (_, i) => (i * 37) % 101); return [.1, .2, .5, .8].map(x => pctCont(s, x)); });
    assert.deepEqual(q, [...q].sort((x, y) => x - y));
    assert.equal(await ev(() => pctCont([10, 20, 30, 40], .5)), 25);
    assert.equal(await ev(() => pctCont([5], .2)), 5);
  });
  test('mulberry32 es determinista', async () => {
    const r = await ev(() => { const a = mulberry32(42), b = mulberry32(42); return [a(), a(), b(), b()]; }); assert.equal(r[0], r[2]); assert.equal(r[1], r[3]);
  });
  test('sin errores de JS', () => assert.deepEqual(a.errors, []));
});

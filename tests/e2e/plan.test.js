const { test, describe, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { launch } = require('../helpers');

let h;
before(async () => { h = await launch(); });
after(async () => { await h.close(); });

const today = () => new Date().toISOString().slice(0, 10);
const seg = (n, a, f, t, dep, arr) => ({ n, a, from: f, to: t, dep, arr });
const opt = (id, price, o = {}) => ({ id, price_eur: price, stops: 1, duration_min: 840, comfy: true, bag: 'Checked baggage for a fee',
  segs: [seg('TP 88', 'Tap Air Portugal', 'BCN', 'LIS', '2027-01-03 23:15', '2027-01-04 12:10'), seg('TP 1036', 'Tap Air Portugal', 'LIS', 'EZE', '2027-01-04 14:20', '2027-01-04 17:15')],
  layovers: [{ id: 'LIS', min: 130, night: false }], ...o });
const L = (origin, dest, date, options, o = {}) => ({ id: `L-${origin}-${dest}`, label: 'x', origin, dest, date, day: today(), price_eur: Math.min(...options.map(p => p.price_eur)), min_eur: 1, samples: 1,
  cheapest: { price_eur: 1, stops: 0, duration_min: 600, airlines: ['X'], dep: '', arr: '' }, comfortable: null, level: null, typical: [], history: [], options, url: 'https://www.google.com/travel/flights?hl=es&tfs=ABC', ...o });
const BCN = () => L('BCN', 'EZE', '2027-01-03', [opt('TP88|TP1036', 600), opt('IB6844', 540, { stops: 0, duration_min: 760, comfy: true, bag: '', layovers: [], segs: [seg('IB 6844', 'Iberia', 'BCN', 'EZE', '2027-01-03 10:10', '2027-01-03 20:00')] }),
  opt('UX58|UX7701', 699, { duration_min: 1500, comfy: false, layovers: [{ id: 'MAD', min: 140, night: true }] })]);
const EZE = () => L('EZE', 'RES', '2027-01-03', [opt('AR1', 184, { stops: 0, duration_min: 95, bag: '', layovers: [], segs: [seg('AR 1', 'Aerolineas Argentinas', 'EZE', 'RES', '2027-01-03 18:25', '2027-01-03 20:00')] })]);
const RES = () => L('RES', 'GRU', '2027-01-31', [opt('G3100', 260, { stops: 0, duration_min: 150, bag: '', layovers: [], segs: [seg('G3 100', 'GOL', 'RES', 'GRU', '2027-01-31 09:00', '2027-01-31 11:30')] })]);
const GRU = () => L('GRU', 'BCN', '2027-02-03', [opt('TP88|TP1036', 587, { segs: [seg('TP 88', 'Tap Air Portugal', 'GRU', 'LIS', '2027-02-03 23:15', '2027-02-04 12:10'), seg('TP 1036', 'Tap Air Portugal', 'LIS', 'BCN', '2027-02-04 14:20', '2027-02-04 17:15')] })]);
const open = async (live, opts = {}) => { const a = await h.open({ ...opts, prices: { updated_at: new Date().toISOString(), routes: [], calendar: [], monthly: [], live, live_meta: null } }); await a.page.waitForTimeout(500); return a; };
const txt = p => p.evaluate(() => document.querySelector('#sec-plan').textContent.replace(/\s+/g, ' '));
const total = p => p.evaluate(() => Math.round(planCur().total));
const click = (p, id) => p.evaluate(i => document.querySelector(`#planBody button[onclick*="'${i}'"]`).click(), id);

describe('Plan de vuelos: elegir un vuelo real por tramo', () => {
  test('sin precios reales avisa en cada tramo y ofrece Google Flights', async () => {
    const a = await open([]); const t = await txt(a.page);
    assert.match(t, /0 de 4 vuelos elegidos/); assert.equal((t.match(/Sin precios reales para este tramo/g) || []).length, 4);
    assert.equal(await a.page.locator('#planBody a[href^="https://www.google.com/travel/flights"]').count(), 4); assert.deepEqual(a.errors, []); await a.ctx.close();
  });
  test('muestra las opciones con aerolínea, vuelos, horas, escalas, equipaje y etiquetas', async () => {
    const a = await open([BCN(), EZE(), RES(), GRU()]); const t = await txt(a.page);
    assert.match(t, /540 €.*Iberia IB 6844 · 10:10 → 20:00 · 12 h 40 min · directo/);
    assert.match(t, /600 €.*Tap Air Portugal TP 88 \+ TP 1036 · 23:15 → 17:15 \(\+1\) · 14 h 00 min · 1 escala \(Lisboa 2 h 10 min\) · maleta facturada de pago/);
    assert.match(t, /nocturna/); assert.match(t, /💰 más barata/); assert.match(t, /⏱ más rápida/); assert.match(t, /🛋 cómoda/);
    assert.equal(await a.page.locator('#planBody .plan-opt').count(), 6); assert.deepEqual(a.errors, []); await a.ctx.close();
  });
  test('elegir un vuelo recalcula el total y se puede quitar', async () => {
    const a = await open([BCN(), EZE(), RES(), GRU()]); const t0 = await total(a.page);
    await click(a.page, 'TP88|TP1036'); await a.page.waitForTimeout(200);
    assert.equal(await total(a.page), t0 + (600 - 540) * 2);                       // 2 pasajeros
    assert.match(await txt(a.page), /1 de 4 vuelos elegidos/); assert.equal(await a.page.locator('#planBody .plan-opt.sel').count(), 1);
    assert.equal(await a.page.locator('#planBody .plan-opt.sel').getAttribute('aria-pressed'), 'true');
    await click(a.page, 'TP88|TP1036'); await a.page.waitForTimeout(200); assert.equal(await total(a.page), t0); assert.match(await txt(a.page), /0 de 4 vuelos elegidos/); await a.ctx.close();
  });
  test('la elección sobrevive a recargar y alimenta la comparativa', async () => {
    const a = await open([BCN(), EZE(), RES(), GRU()]); await click(a.page, 'TP88|TP1036'); await a.page.waitForTimeout(200); const t1 = await total(a.page);
    await a.page.reload(); await a.page.waitForTimeout(600);
    assert.equal(await total(a.page), t1); assert.equal(await a.page.locator('#planBody .plan-opt.sel').count(), 1);
    await a.ctx.close();
  });
  test('todos elegidos: plan completo con qué comprar y texto copiable', async () => {
    const a = await open([BCN(), EZE(), RES(), GRU()]);
    for (const id of ['IB6844', 'AR1', 'G3100', 'TP88|TP1036']) { const n = await a.page.locator(`#planBody button[onclick*="'${id}'"]`).count(); for (let i = (id[0] === 'T' ? n - 1 : 0); i < n; i++) await a.page.evaluate(([x, k]) => document.querySelectorAll(`#planBody button[onclick*="'${x}'"]`)[k].click(), [id, i]); await a.page.waitForTimeout(150); }
    const t = await txt(a.page); assert.match(t, /4 de 4 vuelos elegidos/); assert.match(t, /Todos los vuelos elegidos/);
    const plan = await a.page.evaluate(() => planText(planCur()));
    assert.match(plan, /Ida 03\/01\/2027 · Barcelona → Buenos Aires Ezeiza: Iberia IB 6844 · 10:10 → 20:00/); assert.match(plan, /Vuelos elegidos: 4 de 4/); assert.match(plan, /por persona/); assert.doesNotMatch(plan, /sin elegir/);
    await a.ctx.close();
  });
  test('si la opción elegida desaparece de los precios nuevos, avisa', async () => {
    const a = await open([BCN(), EZE(), RES(), GRU()]); await click(a.page, 'IB6844'); await a.page.waitForTimeout(200);
    await a.page.evaluate(() => { state.live[0].options = state.live[0].options.filter(o => o.id !== 'IB6844'); recalc(); });
    assert.match(await txt(a.page), /ya no aparece en los precios actuales/); await a.ctx.close();
  });
  test('cambiar de alternativa muestra sus tramos', async () => {
    const a = await open([BCN(), EZE(), RES(), GRU()]); await a.page.evaluate(() => setPlanAlt(model.its.find(x => /Asunci/.test(x.name)).id)); await a.page.waitForTimeout(200);
    const t = await txt(a.page); assert.match(t, /Barcelona → Asunción/); assert.match(t, /Transfer privado/); assert.deepEqual(a.errors, []); await a.ctx.close();
  });
  test('seguridad: datos hostiles se descartan y pickFlight con argumentos manipulados no hace nada', async () => {
    const img = '<img src=x onerror=window.__x=1>';
    const bad = BCN(); bad.options.push(opt(img, 100), opt('OK1', 'x'), null, 5, opt('OK2', 100, { segs: [] }), opt('OK3', 100, { segs: [seg(img, img, img, img, img, img)], layovers: [{ id: img, min: 'x', night: 5 }], bag: img }));
    bad.url = 'javascript:alert(1)';
    const a = await open([bad, EZE(), RES(), GRU()]);
    assert.equal(await a.page.evaluate(() => window.__x), undefined); assert.equal(await a.page.locator('#sec-plan img').count(), 0);
    assert.equal(await a.page.evaluate(() => liveFor('BCN', 'EZE', '2027-01-03').url), ''); const before = await total(a.page);
    await a.page.evaluate(() => { pickFlight("x'); alert(1);//", 'EZE', '2027-01-03', 'IB6844'); pickFlight('BCN', 'EZE', '2027-01-03', "<img src=x onerror=window.__x=1>"); pickFlight('BCN', 'EZE', 'ayer', 'IB6844'); pickFlight('BCN', 'EZE', '2027-01-03', 5); pickFlight('XXX', 'YYY', '2027-01-03', 'IB6844'); });
    assert.equal(await total(a.page), before); assert.equal(await a.page.evaluate(() => Object.keys(state.picks).length), 0); assert.deepEqual(a.errors, []); await a.ctx.close();
  });
  test('almacenamiento de selecciones envenenado se descarta', async () => {
    const a = await open([BCN(), EZE(), RES(), GRU()]);
    await a.page.evaluate(() => localStorage.setItem('aerooptima.picks', JSON.stringify({ '<img>': 'IB6844', 'BCN-EZE-2027-01-03': '<img src=x>', 'BCN-EZE-2027-01-04': 5, 'BCN-EZE-2027-01-05': 'OK', __proto__: { x: 1 } })));
    const r = await a.page.evaluate(() => { const p = loadPicks(); return { n: Object.keys(p).length, ok: p['BCN-EZE-2027-01-05'] }; }); assert.deepEqual(r, { n: 1, ok: 'OK' });
    await a.page.evaluate(() => localStorage.setItem('aerooptima.picks', '{no json')); assert.deepEqual(await a.page.evaluate(() => loadPicks()), {}); await a.ctx.close();
  });
  test('móvil (375 px) y oscuro sin desbordamiento; botones con nombre accesible', async () => {
    const a = await open([BCN(), EZE(), RES(), GRU()], { width: 375, scheme: 'dark' });
    assert.ok(await a.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    assert.equal(await a.page.evaluate(() => [...document.querySelectorAll('#planBody .plan-opt')].every(b => b.hasAttribute('aria-pressed') && b.textContent.trim().length > 5)), true);
    assert.equal(await a.page.evaluate(() => document.querySelector('#sec-plan').getAttribute('aria-labelledby')), 'planTitle'); assert.deepEqual(a.errors, []); await a.ctx.close();
  });
  test('rendimiento: 4 tramos × 8 opciones se pintan en < 100 ms y el DOM no crece', async () => {
    const many = (o, d, date) => L(o, d, date, Array.from({ length: 8 }, (_, i) => opt('P' + i, 300 + i * 10)));
    const a = await open([many('BCN', 'EZE', '2027-01-03'), many('EZE', 'RES', '2027-01-03'), many('RES', 'GRU', '2027-01-31'), many('GRU', 'BCN', '2027-02-03')]);
    const r = await a.page.evaluate(() => { const n0 = document.querySelectorAll('*').length, t = performance.now(); for (let i = 0; i < 20; i++) renderPlan(); return { ms: (performance.now() - t) / 20, grow: document.querySelectorAll('*').length - n0 }; });
    assert.ok(r.ms < 100, r.ms); assert.equal(r.grow, 0); await a.ctx.close();
  });
  test('cada alternativa de la comparativa muestra su cobertura y deja elegir vuelos dentro de la tarjeta', async () => {
    const a = await open([BCN(), EZE(), RES(), GRU()]);
    const n = await a.page.locator('#cards article').count(); assert.ok(n >= 3, n);
    assert.equal(await a.page.locator('#cards article #sec-plan').count(), 1);
    const all = await a.page.locator('#cards').innerText(); assert.match(all, /vuelos con precio real/); assert.match(all, /Sin precio real|sin precio real/);
    await a.page.locator('#cards article', { hasText: 'Asunci' }).first().locator('button', { hasText: 'Elegir esta alternativa y sus vuelos' }).click(); await a.page.waitForTimeout(300);
    assert.match(await txt(a.page), /Barcelona → Asunción/); assert.equal(await a.page.locator('#cards article #sec-plan').count(), 1); assert.deepEqual(a.errors, []); await a.ctx.close();
  });
  test('tramo sin precios reales: caché atenuada y precio manual que cambia el total', async () => {
    const a = await h.open({ prices: { updated_at: new Date().toISOString(), routes: [{ id: 'R', origin: 'BCN', dest: 'EZE', date: '2027-01-03', price_eur: 520, p20_eur: 500, samples: 9, source: 'calendario', history: [] }], calendar: [], monthly: [], live: [EZE(), RES(), GRU()], live_meta: null } }); await a.page.waitForTimeout(500);
    await a.page.evaluate(() => setPlanAlt(model.its.find(x => /Buenos Aires/.test(x.name)).id));
    const t = await txt(a.page); assert.match(t, /referencia caché: 520/); const t0 = await total(a.page);
    await a.page.evaluate(() => planManual(planCur().it.id, 'ida', 0, '900')); await a.page.waitForTimeout(200);
    assert.ok(await total(a.page) > t0); assert.match(await txt(a.page), /precio escrito por ti/);
    await a.page.evaluate(() => { planManual('nope', 'ida', 0, '5'); planManual(planCur().it.id, 'x', 0, '5'); planManual(planCur().it.id, 'ida', 0, '-4'); planManual(planCur().it.id, 'ida', 0, 'abc'); });
    assert.deepEqual(a.errors, []); await a.ctx.close();
  });
});

const { test, describe, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { launch } = require('../helpers');
let h; before(async () => { h = await launch(); }); after(async () => { await h.close(); });
const today = () => new Date().toISOString().slice(0, 10);
const seg = (n, a, f, t, dep, arr) => ({ n, a, from: f, to: t, dep, arr });
const opt = (id, price, stops, lay) => ({ id, price_eur: price, stops, duration_min: stops ? 840 : 700, comfy: true, bag: '', layovers: lay ? [{ id: lay, min: 120, night: false }] : [], segs: stops ? [seg('TP 1', 'X', 'BCN', lay, '2027-01-03 10:00', '2027-01-03 12:00'), seg('TP 2', 'X', lay, 'EZE', '2027-01-03 14:00', '2027-01-03 22:00')] : [seg('IB 1', 'X', 'BCN', 'EZE', '2027-01-03 10:00', '2027-01-03 22:00')] });
const L = (o, d, date, options) => ({ id: `L-${o}-${d}`, label: 'x', origin: o, dest: d, date, day: today(), price_eur: Math.min(...options.map(p => p.price_eur)), min_eur: 1, samples: 1, cheapest: { price_eur: 1, stops: 0, duration_min: 600, airlines: ['X'], dep: '', arr: '' }, comfortable: null, level: null, typical: [], history: [], options, url: '' });
const LIVE = () => [L('BCN', 'EZE', '2027-01-03', [opt('IB1', 540, 0), opt('TP1', 600, 1, 'LIS'), opt('TP2', 640, 1, 'LIS'), opt('IB2', 650, 1, 'MAD')]), L('EZE', 'BCN', '2027-01-31', [opt('IB9', 560, 0), opt('TP9', 590, 1, 'LIS')])];
const open = async live => { const a = await h.open({ prices: { updated_at: new Date().toISOString(), routes: [], calendar: [], monthly: [], live, live_meta: null } }); await a.page.waitForTimeout(500); return a; };
const setup = (a, extra = {}) => a.page.evaluate(x => { model = clean({ trip: { origin: 'BCN', dest: 'EZE', dateOut: '2027-01-03', dateBack: '2027-01-31', round: true, pax: 2, bags: 1, auto: true, stopovers: [], ...x }, its: [{ id: 'm1', name: 'Mía', ida: { stops: [], legs: [{ price: 999 }] }, vuelta: { stops: [], legs: [{ price: 999 }] } }] }); state.sel = 0; syncTripFields(); renderEditor(); recalc(); }, extra);
const names = a => a.page.evaluate(() => LIST.map(x => x.it.name));
describe('Alternativas sugeridas automáticamente', () => {
  test('genera el vuelo directo y una alternativa por cada conexión, con el precio real de esa opción', async () => {
    const a = await open(LIVE()); await setup(a);
    const n = await names(a); assert.ok(n.includes('Vuelo directo') && n.includes('Con escala en Lisboa') && n.some(x => /^Con escala en Madrid/.test(x)) && n.includes('Mía'), n.join('|'));
    const r = await a.page.evaluate(() => Object.fromEntries(LIST.map(x => [x.it.name, [x.legs[0].price, x.legs[x.legs.length - 1].price]])));
    assert.deepEqual(r['Vuelo directo'], [540, 560]); assert.deepEqual(r['Con escala en Lisboa'], [600, 590]); assert.equal(r['Con escala en Madrid (solo ida)'][0], 650);
    assert.match(await a.page.locator('#autoStatus').innerText(), /4 vuelos, 1 directos/); assert.deepEqual(a.errors, []); await a.ctx.close();
  });
  test('el plan de una alternativa con escala muestra primero los vuelos de esa conexión', async () => {
    const a = await open(LIVE()); await setup(a);
    await a.page.evaluate(() => setPlanAlt(model.its.find(x => x.name === 'Con escala en Lisboa').id)); await a.page.waitForTimeout(250);
    const t = await a.page.locator('#sec-plan').innerText(); assert.match(t, /con escala en Lisboa/); assert.match(t, /Otros vuelos \(2\)/); await a.ctx.close();
  });
  test('stopover: se añade desde el formulario, genera su alternativa con dos tramos y se puede quitar', async () => {
    const a = await open(LIVE()); await setup(a);
    await a.page.fill('#soCity', 'Lisboa'); await a.page.fill('#soDate', '07/01/2027'); await a.page.click('text=Añadir stopover'); await a.page.waitForTimeout(250);
    let n = await names(a); assert.ok(n.some(x => /Lisboa primero \(4 noches\)/.test(x)), n.join('|'));
    const legs = await a.page.evaluate(() => LIST.find(x => /Lisboa primero/.test(x.it.name)).legs.filter(l => l.dir === 'ida').map(l => nm(l.from) + '>' + nm(l.to) + '@' + l.date)); assert.deepEqual(legs, ['Barcelona>Lisboa@2027-01-03', 'Lisboa>Buenos Aires Ezeiza@2027-01-07']);
    await a.page.fill('#soCity', 'Madrid'); await a.page.fill('#soDate', '20/01/2027'); await a.page.selectOption('#soDir', 'vuelta'); await a.page.click('text=Añadir stopover'); await a.page.waitForTimeout(250);
    const rl = await a.page.evaluate(() => LIST.find(x => /Stopover en Madrid/.test(x.it.name)).legs.filter(l => l.dir === 'vuelta').map(l => nm(l.from) + '>' + nm(l.to) + '@' + l.date)); assert.deepEqual(rl, ['Buenos Aires Ezeiza>Madrid@2027-01-20', 'Madrid>Barcelona@2027-01-31']);
    assert.ok(await a.page.evaluate(() => LIST.some(x => /Stopover en Madrid \(11 noches\)/.test(x.it.name))));
    await a.page.selectOption('#soDir', 'ida'); await a.page.fill('#soCity', 'Lisboa'); await a.page.fill('#soDate', '01/01/2027'); await a.page.click('text=Añadir stopover'); assert.equal(await a.page.evaluate(() => T().stopovers.length), 2);   // fecha anterior a la llegada: se rechaza
    await a.page.fill('#soCity', 'zzzz'); await a.page.click('text=Añadir stopover'); assert.equal(await a.page.evaluate(() => T().stopovers.length), 2);
    await a.page.evaluate(() => { for (let i = 0; i < 5; i++) { $('soCity').value = 'MAD'; addStopover(); } }); assert.ok(await a.page.evaluate(() => T().stopovers.length) <= 3);
    await a.page.evaluate(() => delStopover(0)); await a.page.waitForTimeout(150); assert.ok(!(await names(a)).some(x => /Lisboa primero \(4/.test(x)));
    assert.deepEqual(a.errors, []); await a.ctx.close();
  });
  test('sin datos reales sugiere una alternativa genérica; al desactivar las sugerencias pasan a ser tuyas', async () => {
    const a = await open([]); await setup(a); assert.ok((await names(a)).includes('BCN→EZE · sin datos reales aún')); assert.match(await a.page.locator('#autoStatus').innerText(), /Aún no hay vuelos reales/);
    await a.page.evaluate(() => setAuto(false)); assert.equal(await a.page.evaluate(() => model.its.some(x => x.auto)), false);
    await a.page.evaluate(() => recalc()); assert.ok((await names(a)).includes('BCN→EZE · sin datos reales aún')); await a.ctx.close();
  });
  test('un precio escrito a mano en una alternativa sugerida sobrevive a recalcular; datos hostiles se limpian', async () => {
    const a = await open(LIVE()); await setup(a);
    await a.page.evaluate(() => { const it = model.its.find(x => x.name === 'Vuelo directo'); planManual(it.id, 'ida', 0, '123'); recalc(); });
    assert.equal(await a.page.evaluate(() => LIST.find(x => x.it.name === 'Vuelo directo').legs[0].price), 123);
    const c = await a.page.evaluate(() => { const m = clean({ trip: { auto: 'sí', stopovers: [{ city: '<img>', nights: 9999, dir: 'x' }, 5, null, {}, {}, {}, {}] }, its: [{ ida: { legs: [{ filter: '<script>' }] } }] }); return { auto: m.trip.auto, s: m.trip.stopovers, f: m.its[0].ida.legs[0].filter }; });
    assert.equal(c.auto, false); assert.equal(c.f, ''); assert.ok(c.s.length <= 3 && c.s.every(s => s.nights <= 30 && s.dir === 'ida')); assert.deepEqual(a.errors, []); await a.ctx.close();
  });
  test('regresión: con un stopover guardado la página arranca al recargar (clean() se ejecuta al cargar)', async () => {
    const a = await open(LIVE()); await setup(a, { stopovers: [{ city: 'LIS', nights: 4, date: '2027-01-07', hotel: 0, dir: 'ida' }] });
    await a.page.reload(); await a.page.waitForTimeout(800);
    assert.deepEqual(a.errors, []); const n = await names(a); assert.ok(n.some(x => /Lisboa primero/.test(x)), n.join('|')); assert.notEqual(await a.page.locator('#cards article').count(), 0); await a.ctx.close();
  });
  test('sin vuelos reales al destino propone llegar vía las ciudades con datos, y una conexión del mismo día es válida', async () => {
    const a = await open([L('BCN', 'EZE', '2027-01-03', [opt('IB1', 540, 0), opt('TP1', 600, 1, 'LIS')]), L('EZE', 'RES', '2027-01-03', [opt('IB1', 120, 0)])]);
    await setup(a, { dest: 'RES' });
    const names0 = await names(a); assert.ok(!names0.some(x => /directo/i.test(x)), names0.join('|')); assert.ok(names0.some(x => /sin datos reales/.test(x)));
    const sug = await a.page.locator('#autoSuggest').innerText(); assert.match(sug, /Ida vía Buenos Aires Ezeiza/);
    await a.page.locator('#autoSuggest button', { hasText: 'Ida vía Buenos Aires' }).click(); await a.page.waitForTimeout(250);
    const r = await a.page.evaluate(() => LIST.find(x => /Vía Buenos Aires/.test(x.it.name)).legs.filter(l => l.dir === 'ida').map(l => nm(l.from) + '>' + nm(l.to) + '@' + l.date + ':' + l.price)); assert.deepEqual(r, ['Barcelona>Buenos Aires Ezeiza@2027-01-03:540', 'Buenos Aires Ezeiza>Resistencia@2027-01-03:120']);
    assert.match(await a.page.locator('#soList').innerText(), /mismo día/); assert.deepEqual(a.errors, []); await a.ctx.close();
  });
  test('calendario: el botón 📅 vuelca la fecha elegida al campo y dispara el cambio; el campo también admite escribir', async () => {
    const a = await open(LIVE()); await setup(a);
    await a.page.evaluate(() => { document.querySelector('#fOut + .dp-btn').click(); const d = document.querySelector('.dpw input[type=date]'); d.value = '2027-01-05'; d.dispatchEvent(new Event('change', { bubbles: true })); });
    assert.equal(await a.page.evaluate(() => T().dateOut), '2027-01-05'); assert.equal(await a.page.inputValue('#fOut'), '05/01/2027');
    await a.page.fill('#fOut', '06/01/2027'); await a.page.dispatchEvent('#fOut', 'change'); assert.equal(await a.page.evaluate(() => T().dateOut), '2027-01-06');
    assert.ok(await a.page.locator('.leg-date + .dp-btn').count() >= 1); assert.deepEqual(a.errors, []); await a.ctx.close();
  });
  test('caso real: regreso RES → GRU (17/01, te quedas) → BCN (30/01), con tramos sin datos y botón para el monitor', async () => {
    const a = await open([]); await setup(a, { dest: 'RES', dateBack: '2027-01-30' });
    await a.page.evaluate(() => { $('soDir').value = 'vuelta'; renderAutoPanel(); $('soCity').value = 'GRU'; $('soDate').value = '17/01/2027'; addStopover(); });
    const r = await a.page.evaluate(() => { const x = LIST.find(y => /Stopover en São Paulo/.test(y.it.name)); return x ? { n: x.it.name, legs: x.legs.filter(l => l.dir === 'vuelta').map(l => l.from + '>' + l.to + '@' + l.date), stay: x.stay } : null; });
    assert.ok(r, 'sin alternativa'); assert.match(r.n, /13 noches/); assert.deepEqual(r.legs, ['RES>GRU@2027-01-17', 'GRU>BCN@2027-01-30']);
    const routes = await a.page.evaluate(() => monitorRoutes().map(x => `${x.origin}>${x.dest}@${x.date}`)); assert.ok(routes.includes('RES>GRU@2027-01-17') && routes.includes('GRU>BCN@2027-01-30'), routes.join(','));
    assert.match(await a.page.locator('#lpActions').innerText(), /sin precio real/); await a.page.reload(); await a.page.waitForTimeout(700);
    assert.deepEqual(a.errors, []); assert.ok((await names(a)).some(x => /Stopover en São Paulo/.test(x))); await a.ctx.close();
  });
});
describe('Totales incompletos y alternativas rotas', () => {
  test('una alternativa con ciudad sin elegir o precios de relleno no gana ni encabeza la lista; sus tramos rotos no salen en «Precios»', async () => {
    const a = await open(LIVE());
    await a.page.evaluate(() => { model = clean({ trip: { origin: 'BCN', dest: 'EZE', dateOut: '2027-01-03', dateBack: '2027-01-31', round: true, pax: 2, bags: 0, auto: true, stopovers: [{ city: 'GRU', nights: 10, date: '2027-01-21', hotel: 0, dir: 'vuelta' }] },
      its: [{ id: 'rota', name: 'Rota', ida: { stops: [{ city: '', kind: 'conn' }], legs: [{ price: 100 }, { price: 100 }] }, vuelta: { stops: [], legs: [{ price: 100 }] } }] }); state.noStopShow = true; state.sel = 0; syncTripFields(); renderEditor(); recalc(); });
    const r = await a.page.evaluate(() => ({ order: LIST.map(x => x.it.name + ':' + x.incomplete), kpi: document.getElementById('kpiBestRoute').textContent, price: document.getElementById('kpiBestPrice').textContent }));
    assert.equal(r.order[0].endsWith(':false'), true, r.order.join('|')); assert.ok(r.order.findIndex(x => x.startsWith('Rota')) > r.order.findIndex(x => x.endsWith(':false')));
    assert.ok(/Stopover en São Paulo.*:true/.test(r.order.join('|')), r.order.join('|'));
    const lp = await a.page.locator('#legPrices').innerText(); assert.ok(!/¿\?/.test(lp), 'tramos con ciudad sin elegir en Precios');
    assert.match(await a.page.locator('#cards').innerText(), /total incompleto/); assert.match(await a.page.locator('#cards').innerText(), /sin precio real/);
    assert.deepEqual(a.errors, []); await a.ctx.close();
  });
  test('«Quitar» elimina una alternativa manual (con confirmación) y no existe para las sugeridas', async () => {
    const a = await open(LIVE()); await setup(a);
    await a.page.evaluate(() => document.querySelectorAll('#cards .alt-det').forEach(d => d.open = true));
    assert.equal(await a.page.locator('#cards button', { hasText: 'Quitar' }).count(), 1);   // solo la manual «Mía»
    await a.page.locator('#cards button', { hasText: 'Quitar' }).click(); await a.page.waitForTimeout(150); assert.ok((await names(a)).includes('Mía'), 'el primer clic solo avisa'); assert.equal(await a.page.locator('#cards button.rm-arm').count(), 1); await a.page.locator('#cards button.rm-arm').click(); await a.page.waitForTimeout(250);
    assert.ok(!(await names(a)).includes('Mía')); await a.ctx.close();
  });
});

const { test, describe, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { launch, settle } = require('../helpers');

let h;
before(async () => { h = await launch(); });
after(async () => { await h.close(); });

const days = () => ({ '2027-01-01': 612, '2027-01-05': 612, '2027-01-11': 562, '2027-01-19': 658 });
const cal = (o = {}) => ({ origin: 'BCN', dest: 'EZE', month: '2027-01', days: days(), trend: [['2026-12-13', 641], ['2026-12-15', 639]], ...o });
const mon = (o = {}) => ({ origin: 'BCN', dest: 'EZE', month: '2027-01', price_eur: 562, best_day: '2027-01-11', p20_eur: null, samples: 2, history: [['2026-12-13', 580], ['2026-12-15', 562]], ...o });
const open = async (monthly, calendar = [cal()], opts = {}) => { const a = await h.open({ ...opts, prices: { updated_at: new Date().toISOString(), routes: [], calendar, monthly } }); await a.page.waitForTimeout(450); return a; };
const line = p => p.evaluate(() => { const e = [...document.querySelectorAll('#calendarList .text-xs')].find(x => x.textContent.includes('Mínimo del mes')); return e ? e.textContent : null; });

describe('Seguimiento del mínimo mensual (web)', () => {
  test('días de otro aeropuerto de la ciudad: aviso en la tarjeta y marca en el mínimo; datos hostiles se descartan', async () => {
    const a = await open([mon()], [cal({ area: ['2027-01-11', '2027-02-30', '<img src=x onerror=alert(1)>', 7, null] })]);
    const t = await line(a.page); assert.match(t, /aeropuerto cercano/);
    const note = await a.page.evaluate(() => document.querySelector('#calendarList').textContent);
    assert.match(note, /1 día\(s\) de este mes salen de otro aeropuerto/); assert.equal(await a.page.locator('#calendarList img').count(), 0);
    assert.deepEqual(a.errors, []); await a.ctx.close();
    const b = await open([mon()], [cal()]); assert.doesNotMatch(await b.page.evaluate(() => document.querySelector('#calendarList').textContent), /otro aeropuerto/); await b.ctx.close();
  });
  test('muestra el mínimo del mes con su día, el récord y la evolución', async () => {
    const a = await open([mon()]); const t = await line(a.page);
    assert.match(t, /562 €.*11\/01\/2027/); assert.match(t, /récord 562 €/); assert.match(t, /-3\.1 %/); assert.match(t, /2\/5 mediciones/);
    assert.deepEqual(a.errors, []); await a.ctx.close();
  });
  test('con 5 o más mediciones muestra el umbral P20 y marca la zona de compra', async () => {
    const hist = [['2026-12-11', 700], ['2026-12-12', 690], ['2026-12-13', 680], ['2026-12-14', 640], ['2026-12-15', 560]];
    const a = await open([mon({ price_eur: 560, p20_eur: 660, samples: 5, history: hist })]); const t = await line(a.page);
    assert.match(t, /umbral P20 660 €/); assert.match(t, /zona de compra/); await a.ctx.close();
    const b = await open([mon({ price_eur: 700, best_day: '2027-01-01', p20_eur: 660, samples: 5, history: hist.slice().reverse() })]); assert.doesNotMatch(await line(b.page), /✅ zona de compra/); await b.ctx.close();
  });
  test('una sola medición no muestra evolución ni récord', async () => {
    const a = await open([mon({ samples: 1, history: [['2026-12-15', 562]] })]); const t = await line(a.page);
    assert.doesNotMatch(t, /récord|desde la 1\.ª/); assert.match(t, /1\/5 mediciones/); await a.ctx.close();
  });
  test('sin datos mensuales (prices.json antiguo) el calendario funciona igual', async () => {
    const a = await open(undefined); assert.equal(await line(a.page), null);
    assert.ok(await a.page.evaluate(() => document.querySelectorAll('#calendarList .cal-col').length > 0)); assert.deepEqual(a.errors, []); await a.ctx.close();
  });
  test('cada ruta y mes enseña el suyo, y no se mezclan', async () => {
    const a = await open([mon(), mon({ month: '2027-02', price_eur: 540, best_day: '2027-02-17' })], [cal(), cal({ month: '2027-02', days: { '2027-02-17': 540 } })], {});
    await a.page.evaluate(() => { state.calAll = true; renderCalendar(); });
    const ls = await a.page.evaluate(() => [...document.querySelectorAll('#calendarList .text-xs')].filter(x => x.textContent.includes('Mínimo del mes')).map(x => x.textContent));
    assert.equal(ls.length, 2); assert.match(ls[0], /562 €/); assert.match(ls[1], /540 €.*17\/02\/2027/); await a.ctx.close();
  });
  test('datos hostiles o corruptos se descartan sin ejecutar nada', async () => {
    const img = '<img src=x onerror=window.__x=1>';
    const bad = [null, 5, 'x', { origin: img, dest: 'EZE', month: '2027-01', price_eur: 5, best_day: '2027-01-01' }, mon({ price_eur: -1 }), mon({ price_eur: 1e9 }), mon({ best_day: img }), mon({ month: img }),
      mon({ p20_eur: img, history: [[img, 5], [1, 2], null, ['2026-12-15', 'x']] }), mon({ history: 'no' }), ...Array.from({ length: 80 }, () => mon())];
    for (const m of [bad, 'no es lista', { a: 1 }, null]) {
      const a = await open(m); assert.equal(await a.page.evaluate(() => window.__x), undefined);
      assert.equal(await a.page.evaluate(() => document.querySelectorAll('#calendarList img, #calendarList script').length), 0);
      assert.ok(await a.page.evaluate(() => state.monthly.length <= 40)); assert.deepEqual(a.errors, []); await a.ctx.close();
    }
  });
  test('móvil (375 px) sin desbordamiento y en oscuro se ve', async () => {
    const a = await open([mon()], [cal()], { width: 375, scheme: 'dark' });
    assert.ok(await a.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)); assert.ok(await line(a.page)); await a.ctx.close();
  });
  test('rendimiento: 24 calendarios con su mínimo se pintan en < 250 ms y el DOM no crece', async () => {
    const cals = Array.from({ length: 24 }, (_, i) => cal({ origin: 'BCN', dest: ['EZE', 'GRU', 'LIS', 'MAD'][i % 4], month: `2027-${String(i % 12 + 1).padStart(2, '0')}`, days: { [`2027-${String(i % 12 + 1).padStart(2, '0')}-10`]: 100 + i } }));
    const mons = cals.map(c => mon({ dest: c.dest, month: c.month, best_day: Object.keys(c.days)[0] }));
    const a = await open(mons, cals); await a.page.evaluate(() => { state.calAll = true; });
    const r = await a.page.evaluate(() => { const t = performance.now(); renderCalendar(); const ms = performance.now() - t, n = document.querySelectorAll('#calendarList *').length; for (let i = 0; i < 10; i++) renderCalendar(); return { ms, same: n === document.querySelectorAll('#calendarList *').length }; });
    assert.ok(r.ms < 250, r.ms + ' ms'); assert.ok(r.same); await a.ctx.close();
  });
  test('data/prices.json real del repo (con o sin «monthly») es compatible', async () => {
    const fs = require('fs'), path = require('path'); const j = JSON.parse(fs.readFileSync(path.join(__dirname, '..', '..', 'data', 'prices.json'), 'utf8'));
    const a = await h.open({ prices: j }); await a.page.waitForTimeout(450); assert.deepEqual(a.errors, []); await a.ctx.close();
  });
});

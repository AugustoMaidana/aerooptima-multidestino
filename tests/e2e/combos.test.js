const { test, describe, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { launch, settle } = require('../helpers');

let h;
before(async () => { h = await launch(); });
after(async () => { await h.close(); });

const calOut = (days = { '2027-01-03': 600, '2027-01-10': 500, '2027-01-20': 700 }) => ({ origin: 'BCN', dest: 'EZE', month: '2027-01', days, trend: [['2026-12-14', 600], ['2026-12-15', 600]] });
const calRet = (days = { '2027-02-03': 400, '2027-02-10': 300, '2027-02-20': 380 }) => ({ origin: 'GRU', dest: 'BCN', month: '2027-02', days, trend: [['2026-12-14', 380], ['2026-12-15', 380]] });
const mon2 = (c, month) => ({ ...c, month });
const open = async (calendar = [calOut(), calRet()], monthly, opts = {}) => { const a = await h.open({ ...opts, prices: { updated_at: new Date().toISOString(), routes: [], calendar, monthly } }); await a.page.waitForTimeout(450); return a; };
const box = p => p.evaluate(() => $('comboBox').textContent);

describe('Combinador de fechas ida + vuelta', () => {
  test('propone la pareja más barata respetando la estancia y calcula el ahorro frente a tus fechas', async () => {
    const a = await open(); const b = await a.page.evaluate(() => bestCombos(3));
    assert.equal(b.dur, 31); assert.equal(b.base, 1000);
    assert.deepEqual(b.list.map(x => [x.o, x.r, x.total]), [['2027-01-10', '2027-02-10', 800], ['2027-01-03', '2027-02-03', 1000], ['2027-01-20', '2027-02-20', 1080]]);
    assert.match(await box(a.page), /ahorras 200 €/); assert.match(await box(a.page), /10\/01\/2027.*10\/02\/2027.*800 €/s);
    assert.deepEqual(a.errors, []); await a.ctx.close();
  });
  test('«Usar estas fechas» mueve ida y vuelta a la vez y se deshace de una vez', async () => {
    const a = await open(); const p = a.page;
    await p.click('#comboBox button >> nth=0'); await settle(p);
    const r = await p.evaluate(() => [model.trip.dateOut, model.trip.dateBack, bestCombos(1).base]);
    assert.deepEqual(r, ['2027-01-10', '2027-02-07', 800]);
    await p.click('#undoBtn'); await settle(p);
    assert.deepEqual(await p.evaluate(() => [model.trip.dateOut, model.trip.dateBack]), ['2027-01-03', '2027-01-31']);
    assert.deepEqual(a.errors, []); await a.ctx.close();
  });
  test('la flexibilidad cambia el abanico de estancias', async () => {
    const a = await open(); const p = a.page;
    await p.evaluate(() => { state.flex = 0; renderCalendar(); });
    assert.ok((await p.evaluate(() => bestCombos(9).list)).every(x => x.st === 31));
    await p.evaluate(() => { state.flex = 10; renderCalendar(); });
    assert.ok((await p.evaluate(() => bestCombos(9).found)) > 3); await a.ctx.close();
  });
  test('el filtro «±15 días de la tuya» limita las salidas', async () => {
    const a = await open([calOut({ '2027-01-03': 600, '2027-01-10': 500 }), mon2(calOut({ '2027-02-10': 100 }), '2027-02'), calRet({ '2027-02-03': 400 }), mon2(calRet({ '2027-03-13': 50 }), '2027-03')]); const p = a.page;
    assert.equal((await p.evaluate(() => bestCombos(1).list[0])).o, '2027-02-10');
    await p.selectOption('#comboWin', '15');
    assert.ok((await p.evaluate(() => bestCombos(9).list)).every(x => Math.abs(Date.parse(x.o) - Date.parse('2027-01-03')) <= 15 * 864e5));
    assert.equal(await p.evaluate(() => $('comboWin').value), '15'); await a.ctx.close();
  });
  test('sin pareja posible muestra un mensaje y mantiene el selector', async () => {
    const a = await open([calOut({ '2027-01-03': 600 }), mon2(calRet({ '2027-06-01': 300 }), '2027-06')]);
    assert.match(await box(a.page), /ninguna pareja/); assert.equal(await a.page.evaluate(() => !!$('comboWin')), true); await a.ctx.close();
  });
  test('si tus fechas no tienen precio en la caché lo dice y no inventa un ahorro', async () => {
    const a = await open([calOut({ '2027-01-10': 500 }), calRet({ '2027-02-10': 300 })]);
    assert.match(await box(a.page), /no tienen precio en la caché/); assert.doesNotMatch(await box(a.page), /ahorras/); await a.ctx.close();
  });
  test('viaje solo de ida o sin calendarios de tus vuelos: no aparece', async () => {
    const a = await open(); await a.page.evaluate(() => { model.trip.round = false; recalc(); renderCalendar(); });
    assert.equal((await box(a.page)).trim(), ''); await a.ctx.close();
    const b = await open([{ origin: 'MAD', dest: 'ROM', month: '2027-01', days: { '2027-01-05': 50 }, trend: [] }]); assert.equal((await box(b.page)).trim(), ''); await b.ctx.close();
  });
  test('los precios exactos mandan sobre la caché agregada', async () => {
    const a = await open([{ ...calOut(), exact: { '2027-01-10': 450 } }, calRet()]);
    assert.equal(await a.page.evaluate(() => bestCombos(1).list[0].po), 450); await a.ctx.close();
  });
  test('datos hostiles en el calendario no rompen ni ejecutan nada', async () => {
    const img = '<img src=x onerror=window.__x=1>';
    const a = await open([calOut({ [img]: 5, '2027-01-10': -3, '2027-01-11': 1e9, '2027-01-12': img }), calRet(), { origin: img, dest: 'EZE', month: '2027-01', days: { '2027-01-01': 1 } }]);
    assert.equal(await a.page.evaluate(() => window.__x), undefined); assert.equal(await a.page.evaluate(() => document.querySelectorAll('#comboBox img').length), 0); assert.deepEqual(a.errors, []); await a.ctx.close();
  });
  test('un clic con argumentos manipulados no hace nada', async () => {
    const a = await open(); const before = await a.page.evaluate(() => JSON.stringify(model.trip));
    await a.page.evaluate(() => { applyCombo(99); applyCombo(-1); applyCombo('x'); applyCombo(null); });
    assert.equal(await a.page.evaluate(() => JSON.stringify(model.trip)), before); assert.deepEqual(a.errors, []); await a.ctx.close();
  });
  test('móvil (375 px) sin desbordamiento y en oscuro', async () => {
    const a = await open(undefined, undefined, { width: 375, scheme: 'dark' });
    assert.ok(await a.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)); assert.match(await box(a.page), /Usar estas fechas/); await a.ctx.close();
  });
  test('rendimiento: 24 calendarios de 31 días se cruzan en < 100 ms', async () => {
    const mk = (o, d, m) => ({ origin: o, dest: d, month: m, days: Object.fromEntries(Array.from({ length: 31 }, (_, i) => [`${m}-${String(i + 1).padStart(2, '0')}`, 100 + (i * 7) % 90])), trend: [] });
    const cals = [...Array.from({ length: 12 }, (_, i) => mk('BCN', 'EZE', `2027-${String(i + 1).padStart(2, '0')}`)), ...Array.from({ length: 12 }, (_, i) => mk('GRU', 'BCN', `2027-${String(i + 1).padStart(2, '0')}`))];
    const a = await open(cals); const ms = await a.page.evaluate(() => { const t = performance.now(); for (let i = 0; i < 5; i++) bestCombos(3); return (performance.now() - t) / 5; });
    assert.ok(ms < 100, ms + ' ms'); await a.ctx.close();
  });
});

describe('Semáforo comprar / esperar', () => {
  const hist = ps => ps.map((p, i) => [`2026-12-${String(10 + i).padStart(2, '0')}`, p]);
  const mon = (price, p20, ps, o = {}) => ({ origin: 'BCN', dest: 'EZE', month: '2027-01', price_eur: price, best_day: '2027-01-10', p20_eur: p20, samples: ps.length, history: hist(ps), ...o });
  const v = (m, tr) => h.open({ prices: { updated_at: new Date().toISOString(), routes: [], calendar: [{ ...calOut(), trend: tr || [] }], monthly: [m] } });
  const verdictOf = async (m, tr) => { const a = await v(m, tr); await a.page.waitForTimeout(450); const t = await a.page.evaluate(() => { const e = document.querySelector('#calendarList .verdict'); return e ? [e.textContent, e.className] : null; }); await a.ctx.close(); return t; };
  test('⚪ con menos de 5 mediciones', async () => { const t = await verdictOf(mon(500, null, [520, 500])); assert.match(t[0], /⚪.*Faltan datos \(2\/5/); });
  test('🟢 en zona de compra (≤ P20)', async () => { const t = await verdictOf(mon(500, 520, [600, 580, 560, 540, 500])); assert.match(t[0], /🟢.*zona de compra/); assert.match(t[1], /buy/); });
  test('🟢 cerca del mínimo y con precios subiendo', async () => { const t = await verdictOf(mon(505, 480, [500, 560, 570, 580, 505]), [['2026-12-01', 500], ['2026-12-02', 510], ['2026-12-03', 530]]); assert.match(t[0], /🟢.*cerca del mínimo/); });
  test('🔴 muy por encima del umbral y sin subir', async () => { const t = await verdictOf(mon(650, 500, [500, 520, 540, 600, 650]), [['2026-12-01', 600], ['2026-12-02', 598], ['2026-12-03', 595]]); assert.match(t[0], /🔴.*Espera: 30 %/); assert.match(t[1], /wait/); });
  test('🟡 cerca del umbral', async () => { const t = await verdictOf(mon(530, 500, [500, 520, 540, 560, 530])); assert.match(t[0], /🟡.*Vigila/); assert.match(t[1], /watch/); });
  test('sin monthly no hay semáforo y datos hostiles no lo rompen', async () => {
    const a = await h.open({ prices: { updated_at: new Date().toISOString(), routes: [], calendar: [calOut()] } }); await a.page.waitForTimeout(400);
    assert.equal(await a.page.evaluate(() => document.querySelectorAll('.verdict').length), 0); await a.ctx.close();
    const t = await verdictOf(mon(500, '<img src=x onerror=window.__x=1>', [500, 1, 2, 3, 4])); assert.ok(t === null || !/img/.test(t[0]));
  });
});

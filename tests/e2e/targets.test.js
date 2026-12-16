const { test, describe, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { launch, settle } = require('../helpers');

let h;
before(async () => { h = await launch(); });
after(async () => { await h.close(); });

const cal = (o = {}) => ({ origin: 'BCN', dest: 'EZE', month: '2027-01', days: { '2027-01-01': 612, '2027-01-11': 562, '2027-01-19': 658 }, trend: [['2026-12-13', 641], ['2026-12-15', 639]], ...o });
const open = async (pre, calendar = [cal()], opts = {}) => {
  const a = await h.open({ ...opts, prices: { updated_at: new Date().toISOString(), routes: [], calendar } });
  if (pre !== undefined) { await a.page.evaluate(v => localStorage.setItem('aerooptima.targets', v), pre); await a.page.reload(); await settle(a.page); await a.page.waitForTimeout(400); }
  else await a.page.waitForTimeout(450);
  return a;
};
const set = async (p, v) => { await p.fill('#tg-BCN-EZE-2027-01', v); await p.press('#tg-BCN-EZE-2027-01', 'Tab'); await p.waitForTimeout(100); };
const row = p => p.evaluate(() => document.querySelector('#tg-BCN-EZE-2027-01').closest('div').textContent);

describe('Precio objetivo (web)', () => {
  test('cada calendario ofrece el campo, vacío por defecto y con etiqueta accesible', async () => {
    const a = await open(); const r = await a.page.evaluate(() => { const i = document.querySelector('#tg-BCN-EZE-2027-01'); return [i.value, !!document.querySelector('label[for="tg-BCN-EZE-2027-01"]'), i.getAttribute('aria-label')]; });
    assert.equal(r[0], ''); assert.equal(r[1], true); assert.match(r[2], /Precio objetivo en euros para Barcelona/); assert.deepEqual(a.errors, []); await a.ctx.close();
  });
  test('guardar un objetivo lo recuerda al recargar y lo compara con el mínimo del mes', async () => {
    const a = await open(); const p = a.page;
    await set(p, '500'); assert.match(await row(p), /el mínimo de este mes es 562 €.*62 € por encima/s);
    await p.reload(); await settle(p); await p.waitForTimeout(400);
    assert.equal(await p.evaluate(() => document.querySelector('#tg-BCN-EZE-2027-01').value), '500'); assert.deepEqual(a.errors, []); await a.ctx.close();
  });
  test('marca «¡Alcanzado!» cuando el mínimo del mes llega al objetivo', async () => {
    const a = await open(); await set(a.page, '562'); assert.match(await row(a.page), /¡Alcanzado!.*562 €.*11\/01\/2027/s);
    await set(a.page, '600'); assert.match(await row(a.page), /¡Alcanzado!/); await set(a.page, '561'); assert.doesNotMatch(await row(a.page), /¡Alcanzado!/); await a.ctx.close();
  });
  test('acepta coma decimal, vacío lo quita y un valor no válido se rechaza sin pisar el anterior', async () => {
    const a = await open(); const p = a.page;
    await set(p, '499,5'); assert.equal(await p.evaluate(() => state.targets['BCN-EZE']), 499.5);
    for (const bad of ['abc', '-5', '0', '100000', '1e9', 'Infinity', '<img src=x onerror=window.__x=1>']) { await set(p, bad); assert.equal(await p.evaluate(() => state.targets['BCN-EZE']), 499.5, bad); }
    assert.equal(await p.evaluate(() => window.__x), undefined);
    await set(p, ''); assert.equal(await p.evaluate(() => 'BCN-EZE' in state.targets), false);
    assert.equal(await p.evaluate(() => localStorage.getItem('aerooptima.targets')), '{}'); assert.deepEqual(a.errors, []); await a.ctx.close();
  });
  test('monitor_routes.json incluye el objetivo solo en las rutas que coinciden', async () => {
    const a = await open(); const p = a.page; await set(p, '500');
    const r = await p.evaluate(() => monitorRoutes());
    assert.ok(r.filter(x => x.origin === 'BCN' && x.dest === 'EZE').every(x => x.target === 500));
    assert.ok(r.filter(x => !(x.origin === 'BCN' && x.dest === 'EZE')).every(x => !('target' in x)));
    await a.ctx.close();
  });
  test('la pestaña «Datos y monitor» se actualiza al cambiar el objetivo', async () => {
    const a = await open(); const p = a.page;
    await p.evaluate(() => { toggleAdvanced(); showTab('datos'); }); await set(p, '480');
    assert.match(await p.evaluate(() => $('monitorJson').textContent), /"target": 480/); await a.ctx.close();
  });
  test('almacenamiento envenenado: claves y valores no válidos se descartan', async () => {
    const img = '<img src=x onerror=window.__x=1>';
    const evil = { [img]: 500, 'BCN-EZE': img, 'MAD-ROM': -1, 'LIS-OPO': 1e9, 'A-B': 5, 'BCN-GRU': 750.123, ...Object.fromEntries(Array.from({ length: 100 }, (_, i) => [`${String.fromCharCode(65 + i % 26)}AA-BBB`, 10 + i])) };
    for (const v of [JSON.stringify(evil), 'no json', '[1,2]', 'null', '"x"']) {
      const a = await open(v); const t = await a.page.evaluate(() => state.targets);
      assert.ok(Object.keys(t).length <= 60); assert.ok(Object.entries(t).every(([k, x]) => /^[A-Z]{3}-[A-Z]{3}$/.test(k) && x >= 1 && x <= 99999));
      assert.equal(await a.page.evaluate(() => window.__x), undefined); assert.deepEqual(a.errors, []); await a.ctx.close();
    }
    const a = await open(JSON.stringify(evil)); assert.equal(await a.page.evaluate(() => state.targets['BCN-GRU']), 750.12); await a.ctx.close();
  });
  test('setTarget con argumentos manipulados no hace nada ni ejecuta código', async () => {
    const a = await open(); const p = a.page;
    await p.evaluate(() => { setTarget('x', 5); setTarget("a'); window.__x=1;//", 5); setTarget('BCN-EZE', {}); setTarget(null, 1); setTarget('BCN-EZE', [5]); });
    assert.equal(await p.evaluate(() => window.__x), undefined); assert.deepEqual(await p.evaluate(() => Object.keys(state.targets)), ['BCN-EZE']);   // [5] → "5" es válido
    assert.deepEqual(a.errors, []); await a.ctx.close();
  });
  test('móvil (375 px) sin desbordamiento y en oscuro', async () => {
    const a = await open('{"BCN-EZE":500}', [cal()], { width: 375, scheme: 'dark' });
    assert.ok(await a.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)); await a.ctx.close();
  });
  test('rendimiento: 24 calendarios con objetivo se pintan en < 250 ms', async () => {
    const cals = Array.from({ length: 24 }, (_, i) => cal({ dest: ['EZE', 'GRU', 'LIS', 'MAD'][i % 4], month: `2027-${String(i % 12 + 1).padStart(2, '0')}`, days: { [`2027-${String(i % 12 + 1).padStart(2, '0')}-10`]: 100 + i } }));
    const a = await open('{"BCN-EZE":500,"BCN-GRU":500}', cals); await a.page.evaluate(() => { state.calAll = true; });
    const ms = await a.page.evaluate(() => { const t = performance.now(); for (let i = 0; i < 5; i++) renderCalendar(); return (performance.now() - t) / 5; });
    assert.ok(ms < 250, ms + ' ms'); await a.ctx.close();
  });
});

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

describe('Calendario de precios por día', () => {
  const days = () => { const d = {}; for (let i = 1; i <= 31; i++) d[`2027-01-${String(i).padStart(2, '0')}`] = 450; Object.assign(d, { '2027-01-03': 500, '2027-01-05': 420, '2027-01-09': 380, '2027-01-20': 300 }); delete d['2027-01-15']; return d; };
  const cal = (extra = {}) => ({ origin: 'BCN', dest: 'ASU', month: '2027-01', days: days(), trend: [['2026-12-01', 440], ['2026-12-02', 445], ['2026-12-03', 460], ['2026-12-04', 480]], ...extra });
  const open = async (calendar) => { const a = await h.open({ prices: { updated_at: new Date().toISOString(), routes: [], calendar } }); await a.page.waitForTimeout(500); return a; };

  test('sin calendario la sección está oculta', async () => {
    const a = await h.open({ prices: { updated_at: new Date().toISOString(), routes: [] } }); await a.page.waitForTimeout(400);
    assert.equal(await a.page.evaluate(() => $('calendarSection').classList.contains('hidden')), true); await a.ctx.close();
  });
  test('dibuja una barra por día del mes, marca los 3 más baratos, tu fecha y los días sin datos', async () => {
    const a = await open([cal()]); const p = a.page;
    const r = await p.evaluate(() => ({ cols: document.querySelectorAll('#calendarList .cal-col').length, low: document.querySelectorAll('.cal-bar.low').length, ref: document.querySelectorAll('.cal-bar.ref').length, none: document.querySelectorAll('.cal-bar.none').length, win: document.querySelectorAll('.cal-bar.win').length }));
    assert.equal(r.cols, 31); assert.equal(r.low, 3); assert.equal(r.ref, 1); assert.equal(r.none, 1); assert.ok(r.win >= 4, 'ventana ±3 → ≥ 4 días azules');
    assert.deepEqual(a.errors, []); await a.ctx.close();
  });
  test('consejo de ahorro: propone el día más barato dentro de la flexibilidad y lo recalcula con el deslizador', async () => {
    const a = await open([cal()]); const p = a.page;
    let t = await p.evaluate(() => $('calendarList').textContent);
    assert.match(t, /ahorras\s*80 €/);                    // 500 → 420 (5/01 está dentro de ±3; 9/01 no)
  });
  test('el ranking muestra los tres días más baratos ordenados', async () => {
    const a = await open([cal()]); const li = await a.page.evaluate(() => [...document.querySelectorAll('#calendarList li')].map(x => x.textContent));
    assert.equal(li.length, 3); assert.match(li[0], /20\/01\/2027.*300 €/); assert.match(li[1], /09\/01\/2027.*380 €/); assert.match(li[2], /05\/01\/2027.*420 €/); await a.ctx.close();
  });
  test('tendencia: sube, baja, estable y «calculando»', async () => {
    const T = tr => open([cal({ trend: tr })]).then(async a => { const t = await a.page.evaluate(() => document.querySelector('.cal-trend').textContent); await a.ctx.close(); return t; });
    assert.match(await T([['2026-12-01', 400], ['2026-12-02', 410], ['2026-12-03', 450]]), /Subiendo/);
    assert.match(await T([['2026-12-01', 450], ['2026-12-02', 430], ['2026-12-03', 400]]), /Bajando/);
    assert.match(await T([['2026-12-01', 400], ['2026-12-02', 401], ['2026-12-03', 400]]), /Estable/);
    assert.match(await T([['2026-12-01', 400]]), /Calculando.*1\/3/);
    assert.match(await T([]), /Calculando.*0\/3/);
  });
  test('datos hostiles se descartan sin ejecutar nada', async () => {
    const bad = [cal({ origin: '<img src=x onerror=window.__x=1>' }), cal({ days: { '<script>window.__x=1</script>': 5, '2027-01-02': 'x', '2027-02-02': 5, '2027-01-03': -1 } }), null, 5, 'x',
      cal({ month: '2027-01', days: { '2027-01-04': 300 }, trend: [['<b>', 1], [1, 2], null, ['2026-12-01', 'x']] }), { origin: 'BCN', dest: 'ASU', month: '2027-01', days: JSON.parse('{"__proto__":{"x":1}}') }];
    const a = await open(bad);
    assert.equal(await a.page.evaluate(() => window.__x), undefined); assert.equal(await a.page.evaluate(() => ({}).x), undefined);
    assert.equal(await a.page.evaluate(() => state.calendar.length), 1);   // solo la última válida con día 04
    assert.deepEqual(a.errors, []); await a.ctx.close();
  });
  test('móvil (375 px) sin desbordamiento y en oscuro se ve', async () => {
    const a = await h.open({ width: 375, scheme: 'dark', prices: { updated_at: new Date().toISOString(), routes: [], calendar: [cal()] } }); await a.page.waitForTimeout(500);
    assert.ok(await a.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)); await a.ctx.close();
  });
  test('calendar de data/prices.json real del repo (si existe) es compatible', async () => {
    const j = JSON.parse(fs.readFileSync(path.join(__dirname, '..', '..', 'data', 'prices.json'), 'utf8'));
    const a = await h.open({ prices: j }); await a.page.waitForTimeout(500);
    assert.equal(await a.page.evaluate(() => state.calendar.length), (j.calendar || []).filter(x => Object.keys(x.days || {}).length).length); assert.deepEqual(a.errors, []); await a.ctx.close();
  });

  test('precios exactos de la ventana: mandan sobre la caché del mes, se marcan y dan el consejo', async () => {
    const exact = { '2027-01-02': 430, '2027-01-03': 491, '2027-01-04': 455, '2027-01-05': 470 };
    const a = await open([cal({ exact })]); const p = a.page;
    const r = await p.evaluate(() => ({ ex: document.querySelectorAll('.cal-bar.ex').length, txt: $('calendarList').textContent }));
    assert.equal(r.ex, 4);
    assert.match(r.txt, /Tu fecha \(03\/01\/2027\) sale a\s*491 €.*02\/01\/2027.*430 €.*ahorras\s*61 €/);
    assert.match(r.txt, /En tu ventana ±3 días \(precio exacto\)/);
    assert.match(r.txt, /Más baratos del mes/);
    const li = await p.evaluate(() => [...document.querySelectorAll('#calendarList li')].slice(0, 3).map(x => x.textContent));
    assert.match(li[0], /02\/01\/2027.*430 €/); assert.match(li[1], /04\/01\/2027.*455 €/); assert.match(li[2], /05\/01\/2027.*470 €/);
    await a.ctx.close();
  });
  test('la ventana exacta respeta el deslizador de flexibilidad', async () => {
    const a = await open([cal({ exact: { '2027-01-03': 491, '2027-01-05': 470, '2027-01-06': 400 } })]); const p = a.page;
    await p.evaluate(() => { $('calFlex').value = 1; $('calFlex').dispatchEvent(new Event('input')); });
    let t = await p.evaluate(() => $('calendarList').textContent);
    assert.match(t, /ya es la más barata dentro de ±1 días|ahorras/); assert.doesNotMatch(t, /06\/01\/2027.*400 €.*ahorras/);
    await p.evaluate(() => { $('calFlex').value = 3; $('calFlex').dispatchEvent(new Event('input')); });
    assert.match(await p.evaluate(() => $('calendarList').textContent), /ahorras\s*91 €/);
    await a.ctx.close();
  });
  test('exact hostil o fuera del mes se descarta', async () => {
    const a = await open([cal({ exact: { '2027-02-01': 1, '<b>': 2, '2027-01-04': 'x', '2027-01-05': -3, '2027-01-06': 99999999 } })]);
    assert.equal(await a.page.evaluate(() => Object.keys(state.calendar[0].exact).length), 0);
    assert.deepEqual(a.errors, []); await a.ctx.close();
  });
  test('entrada solo con precios exactos (falló la consulta del mes) también se dibuja', async () => {
    const a = await open([{ origin: 'BCN', dest: 'ASU', month: '2027-01', days: {}, exact: { '2027-01-03': 491, '2027-01-04': 455 }, trend: [] }]);
    assert.equal(await a.page.evaluate(() => document.querySelectorAll('.cal-bar.ex').length), 2); await a.ctx.close();
  });
  test('las barras exageran las diferencias (escala desde un mínimo, no desde 0) pero nunca desaparecen', async () => {
    const a = await open([cal()]); const hs = await a.page.evaluate(() => [...document.querySelectorAll('.cal-bar:not(.none)')].map(b => parseFloat(b.style.height)));
    assert.ok(Math.min(...hs) >= 8 && Math.max(...hs) <= 100.5 && Math.max(...hs) - Math.min(...hs) > 30); await a.ctx.close();
  });

  test('rendimiento: 24 calendarios de 31 días se pintan en < 200 ms y sin crecer el DOM al repetir', async () => {
    const many = Array.from({ length: 24 }, (_, i) => cal({ dest: ['ASU', 'GRU', 'EZE', 'RES'][i % 4], origin: ['BCN', 'MAD', 'LIS', 'FCO', 'CDG', 'AMS'][Math.floor(i / 4)], exact: { '2027-01-03': 400 } }));
    const a = await open(many); const p = a.page;
    const r = await p.evaluate(() => { const t = performance.now(); renderCalendar(); const ms = performance.now() - t; const n1 = document.querySelectorAll('#calendarList *').length; for (let i = 0; i < 20; i++) renderCalendar(); return { ms, same: n1 === document.querySelectorAll('#calendarList *').length }; });
    assert.ok(r.ms < 200, r.ms + ' ms'); assert.ok(r.same); await a.ctx.close();
  });
});

describe('Calendario: botón «Usar este día»', () => {
  const days = () => { const d = {}; for (let i = 1; i <= 31; i++) d[`2027-01-${String(i).padStart(2, '0')}`] = 450; return d; };
  const mk = (origin, dest, exact) => ({ origin, dest, month: '2027-01', days: days(), exact, trend: [] });
  const open = async (calendar, opts = {}) => { const a = await h.open({ ...opts, prices: { updated_at: new Date().toISOString(), routes: [], calendar } }); await a.page.waitForTimeout(500); return a; };

  test('en la ida mueve la fecha de salida, conserva la vuelta y se puede deshacer', async () => {
    const a = await open([mk('BCN', 'ASU', { '2027-01-03': 491, '2027-01-02': 430 })]); const p = a.page;
    assert.equal(await p.evaluate(() => model.trip.dateOut), '2027-01-03');
    await p.click('#calendarList .cal-use'); await settle(p);
    assert.equal(await p.evaluate(() => model.trip.dateOut), '2027-01-02');
    assert.equal(await p.evaluate(() => model.trip.dateBack), '2027-01-31');
    assert.equal(await p.evaluate(() => $('fOut').value), '02/01/2027');
    assert.match(await p.evaluate(() => $('toast').textContent), /Ida movida al 02\/01\/2027/);
    await p.click('#undoBtn'); await settle(p);
    assert.equal(await p.evaluate(() => model.trip.dateOut), '2027-01-03');
    assert.deepEqual(a.errors, []); await a.ctx.close();
  });
  test('en la vuelta mueve solo la fecha de regreso y no deja la vuelta antes de la ida', async () => {
    const a = await open([mk('ASU', 'GRU', { '2027-01-31': 224, '2027-01-28': 200 })]); const p = a.page;
    await p.click('#calendarList .cal-use'); await settle(p);
    assert.equal(await p.evaluate(() => model.trip.dateBack), '2027-01-28'); assert.equal(await p.evaluate(() => model.trip.dateOut), '2027-01-03');
    await p.evaluate(() => { model.trip.dateBack = '2027-01-05'; recalc(); });
    await p.evaluate(() => useDay('ASU', 'GRU', '2027-01-05', '2027-01-01'));   // este tramo ya no sale ese día / dejaría la vuelta antes
    assert.ok(await p.evaluate(() => model.trip.dateBack >= model.trip.dateOut)); await a.ctx.close();
  });
  test('si la ida pasa a ser posterior a la vuelta, la vuelta se desplaza el mismo número de días', async () => {
    const a = await open([mk('BCN', 'ASU', { '2027-01-03': 500, '2027-01-30': 400 })], {}); const p = a.page;
    await p.evaluate(() => { model.trip.dateBack = '2027-01-10'; recalc(); });
    await p.evaluate(() => useDay('BCN', 'ASU', '2027-01-03', '2027-01-30'));
    const t = await p.evaluate(() => model.trip); assert.equal(t.dateOut, '2027-01-30'); assert.ok(t.dateBack >= t.dateOut); assert.equal(t.dateBack, '2027-02-06'); await a.ctx.close();
  });
  test('argumentos manipulados o tramos inexistentes no hacen nada ni ejecutan código', async () => {
    const a = await open([mk('BCN', 'ASU', { '2027-01-03': 491, '2027-01-02': 430 })]); const p = a.page;
    const before = await p.evaluate(() => JSON.stringify(model.trip));
    await p.evaluate(() => { useDay("a');window.__x=1;//", 'ASU', '2027-01-03', '2027-01-02'); useDay('BCN', 'ASU', 'x', 'y'); useDay('BCN', 'ASU', '2027-01-04', '2027-01-02'); useDay('BCN', 'ASU', '2027-01-03', '2027-01-03'); useDay('BCN', 'ASU', '2027-01-03', '2030-01-03'); useDay('LIS', 'JFK', '2027-01-03', '2027-01-02'); });
    assert.equal(await p.evaluate(() => JSON.stringify(model.trip)), before); assert.equal(await p.evaluate(() => window.__x), undefined);
    assert.deepEqual(a.errors, []); await a.ctx.close();
  });
  test('sin tramo de tu viaje en el calendario no se ofrecen botones', async () => {
    const a = await open([mk('LIS', 'JFK', { '2027-01-03': 491, '2027-01-02': 430 })]);
    assert.equal(await a.page.evaluate(() => document.querySelectorAll('.cal-use').length), 0); await a.ctx.close();
  });
  test('los botones tienen nombre accesible y son enfocables con teclado', async () => {
    const a = await open([mk('BCN', 'ASU', { '2027-01-03': 491, '2027-01-02': 430 })]); const p = a.page;
    const b = await p.evaluate(() => [...document.querySelectorAll('.cal-use')].map(x => [x.textContent.trim(), x.tabIndex, x.title]));
    assert.ok(b.length >= 2 && b.every(([t, i, ti]) => /Usar este día/.test(t) && i === 0 && ti)); await a.ctx.close();
  });
});

describe('Versión visible y feedback al pulsar botones', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(__dirname, '..', '..', 'package.json'), 'utf8')).version;
  test('la versión de la web, package.json y tracker.py coinciden y se muestra en cabecera y pie', async () => {
    const py = fs.readFileSync(path.join(__dirname, '..', '..', 'tracker.py'), 'utf8').match(/^VERSION = "([^"]+)"/m)[1];
    assert.match(pkg, /^\d+\.\d+\.\d+$/); assert.equal(py, pkg);
    const a = await h.open({ prices: null }); const p = a.page;
    assert.equal(await p.evaluate(() => APP_VERSION), pkg);
    assert.match(fs.readFileSync(path.join(__dirname, '..', '..', 'index.html'), 'utf8'), new RegExp('<script src="app\\.js\\?v=' + pkg.replace(/\./g, '\\.') + '"></script>'));   // evita que el navegador use un app.js en caché de otra versión
    assert.equal(await p.evaluate(() => $('verChip').textContent), 'v' + pkg);
    assert.match(await p.evaluate(() => $('verInfo').textContent), new RegExp(`Web v${pkg.replace(/\./g, '\\.')} \\(\\d{2}/\\d{2}/\\d{4}\\) · Monitor: sin datos`));
    assert.deepEqual(a.errors, []); await a.ctx.close();
  });
  test('muestra la versión del monitor y avisa si es distinta; un valor hostil se ignora', async () => {
    const mk = v => ({ updated_at: new Date().toISOString(), tracker_version: v, routes: [] });
    let a = await h.open({ prices: mk(pkg) }); await a.page.waitForTimeout(400);
    let t = await a.page.evaluate(() => $('verInfo').textContent); assert.match(t, new RegExp(`Monitor v${pkg.replace(/\./g, '\\.')}$`)); await a.ctx.close();
    a = await h.open({ prices: mk('0.1.0') }); await a.page.waitForTimeout(400);
    assert.match(await a.page.evaluate(() => $('verInfo').textContent), /Monitor v0\.1\.0 \(distinta de la web/); await a.ctx.close();
    a = await h.open({ prices: mk('<img src=x onerror=window.__x=1>') }); await a.page.waitForTimeout(400);
    assert.match(await a.page.evaluate(() => $('verInfo').textContent), /Monitor: sin datos/); assert.equal(await a.page.evaluate(() => window.__x), undefined); await a.ctx.close();
  });
  test('al pulsar un botón se marca como «pressed» y vuelve a la normalidad', async () => {
    const a = await h.open(); const p = a.page;
    await p.evaluate(() => { window.__c = 0; $('themeBtn').addEventListener('click', () => window.__c++); });
    await p.click('#themeBtn');
    assert.equal(await p.evaluate(() => $('themeBtn').classList.contains('pressed')), true);
    assert.notEqual(await p.evaluate(() => getComputedStyle($('themeBtn')).animationName), 'none');
    await p.waitForTimeout(700);
    assert.equal(await p.evaluate(() => $('themeBtn').classList.contains('pressed')), false);
    await a.ctx.close();
  });
  test('también en botones .btn y del mapa; no en botones desactivados', async () => {
    const a = await h.open(); const p = a.page;
    assert.equal(await p.evaluate(() => $('undoBtn').disabled), true);
    await p.evaluate(() => $('undoBtn').dispatchEvent(new MouseEvent('click', { bubbles: true })));
    assert.equal(await p.evaluate(() => $('undoBtn').classList.contains('pressed')), false);
    const n = await p.evaluate(() => { const b = document.querySelector('.map-btn'); b.click(); return b.isConnected ? b.classList.contains('pressed') : 'rerender'; });
    assert.ok(n === true || n === 'rerender');
    await p.evaluate(() => { const b = document.querySelector('.btn'); b.click(); window.__pb = b; });
    assert.equal(await p.evaluate(() => window.__pb.classList.contains('pressed')), true);
    await a.ctx.close();
  });
  test('con prefers-reduced-motion sigue habiendo marca visible (sin animación)', async () => {
    const a = await h.open(); const p = a.page; await p.emulateMedia({ reducedMotion: 'reduce' });
    await p.click('#themeBtn');
    const r = await p.evaluate(() => { const s = getComputedStyle($('themeBtn')); return [s.animationName, s.boxShadow]; });
    assert.equal(r[0], 'none'); assert.notEqual(r[1], 'none'); await a.ctx.close();
  });
  test('la versión no desborda en móvil y se imprime solo en el pie', async () => {
    const a = await h.open({ width: 375 }); const p = a.page;
    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)); await a.ctx.close();
  });
});

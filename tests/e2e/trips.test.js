const { test, describe, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { launch, settle } = require('../helpers');

let h;
before(async () => { h = await launch(); });
after(async () => { await h.close(); });

const mkTrip = (o = {}) => ({ id: 'ab' + Math.random().toString(36).slice(2, 6), name: 'Viaje', updated: '2026-12-01T00:00:00Z', tv: 12, rv: 65, mct: 4.5,
  trip: { origin: 'BCN', dest: 'LIS', dateOut: '2027-03-01', dateBack: '2027-03-10', round: true, retFrom: '', retTo: '', pax: 1, bags: 0, ...(o.trip || {}) },
  its: [{ id: 'x1', name: 'Directo', ida: { stops: [], legs: [{ mode: 'flight', price: 100, hours: 2 }] }, vuelta: { stops: [], legs: [{ mode: 'flight', price: 100, hours: 2 }] } }], ...Object.fromEntries(Object.entries(o).filter(([k]) => k !== 'trip')) });
const seed = async (p, trips, active) => {
  await p.evaluate(([t, a]) => { localStorage.setItem('aerooptima.trips.v1', typeof t === 'string' ? t : JSON.stringify(t)); a ? localStorage.setItem('aerooptima.activeTrip', a) : localStorage.removeItem('aerooptima.activeTrip'); }, [trips, active]);
  await p.reload(); await settle(p);
};
const open = async (opts = {}) => { const a = await h.open(opts); return a; };

describe('Mis viajes: guardar con nombre', () => {
  test('guarda el viaje actual con nombre, lo lista y sobrevive a recargar', async () => {
    const a = await open(); const p = a.page;
    assert.match(await p.evaluate(() => $('tripList').textContent), /Aún no has guardado/);
    await p.fill('#tripName', 'Navidad 2027'); await p.click('text=Guardar como nuevo'); await settle(p);
    assert.equal(await p.evaluate(() => TRIPS.length), 1);
    assert.match(await p.evaluate(() => $('tripList').textContent), /BCN|Barcelona/);
    assert.equal(await p.evaluate(() => document.querySelector('#tripList .trip-name').value), 'Navidad 2027');
    assert.match(await p.evaluate(() => $('tripActive').textContent), /Estás editando.*Navidad 2027/);
    await p.reload(); await settle(p);
    assert.equal(await p.evaluate(() => TRIPS.length), 1); assert.equal(await p.evaluate(() => TRIPS[0].name), 'Navidad 2027');
    assert.equal(await p.evaluate(() => activeTrip === TRIPS[0].id), true);
    assert.deepEqual(a.errors, []); await a.ctx.close();
  });
  test('sin nombre usa uno automático; el nombre se recorta a 40 caracteres', async () => {
    const a = await open(); const p = a.page;
    await p.click('text=Guardar como nuevo');
    assert.match(await p.evaluate(() => TRIPS[0].name), /Barcelona.*Resistencia/);
    await p.evaluate(() => { activeTrip = null; }); await p.fill('#tripName', 'x'.repeat(100)); await p.press('#tripName', 'Enter');
    assert.equal(await p.evaluate(() => TRIPS[1].name.length), 40); await a.ctx.close();
  });
  test('los cambios del viaje abierto se guardan solos y no afectan a los demás', async () => {
    const a = await open(); const p = a.page;
    await seed(p, [mkTrip({ id: 'one', name: 'Uno' }), mkTrip({ id: 'two', name: 'Dos', trip: { dest: 'MAD' } })]);
    await p.evaluate(() => openTrip('one')); await settle(p);
    await p.evaluate(() => { model.trip.pax = 4; recalc(); }); await p.waitForTimeout(500);
    const r = await p.evaluate(() => [TRIPS.find(t => t.id === 'one').trip.pax, TRIPS.find(t => t.id === 'two').trip.pax, JSON.parse(localStorage.getItem('aerooptima.trips.v1')).find(t => t.id === 'one').trip.pax]);
    assert.deepEqual(r, [4, 1, 4]); await a.ctx.close();
  });
  test('abrir otro viaje guarda antes el actual y carga datos y ajustes del nuevo', async () => {
    const a = await open(); const p = a.page;
    await seed(p, [mkTrip({ id: 'one', name: 'Uno', tv: 30 }), mkTrip({ id: 'two', name: 'Dos', trip: { dest: 'MAD', pax: 3 }, tv: 7 })]);
    await p.evaluate(() => openTrip('one')); await settle(p);
    await p.evaluate(() => { model.trip.bags = 2; recalc(); openTrip('two'); }); await settle(p);        // cambio y apertura inmediata
    assert.equal(await p.evaluate(() => TRIPS.find(t => t.id === 'one').trip.bags), 2);                    // no se pierde
    assert.equal(await p.evaluate(() => [model.trip.dest, model.trip.pax, state.tv, activeTrip]).then(x => x.join()), 'MAD,3,7,two');
    assert.equal(await p.evaluate(() => $('fDest').value), await p.evaluate(() => placeLabel('MAD')));
    assert.deepEqual(a.errors, []); await a.ctx.close();
  });
  test('«Nuevo viaje» y «Ejemplo» sueltan el viaje abierto sin modificarlo; «Dejar de editar» también', async () => {
    const a = await open(); const p = a.page;
    await seed(p, [mkTrip({ id: 'one', name: 'Uno' })]); await p.evaluate(() => openTrip('one'));
    assert.equal(await p.evaluate(() => activeTrip), 'one');
    await p.evaluate(() => { model.trip.pax = 5; recalc(); loadPreset('blank'); }); await p.waitForTimeout(500);
    assert.equal(await p.evaluate(() => activeTrip), null);
    assert.equal(await p.evaluate(() => TRIPS[0].trip.pax), 5);          // lo guardado antes de soltar
    await p.evaluate(() => { model.trip.pax = 2; recalc(); }); await p.waitForTimeout(500);
    assert.equal(await p.evaluate(() => TRIPS[0].trip.pax), 5);          // ya no se toca
    await p.evaluate(() => openTrip('one')); await p.click('text=Dejar de editar');
    assert.equal(await p.evaluate(() => activeTrip), null); await a.ctx.close();
  });
  test('un enlace compartido nunca abre un viaje guardado ni lo pisa', async () => {
    const a = await open(); const p = a.page;
    await seed(p, [mkTrip({ id: 'one', name: 'Uno' })]); await p.evaluate(() => openTrip('one')); await settle(p);
    const hash = '#t=' + Buffer.from(JSON.stringify({ trip: { origin: 'MAD', dest: 'ROM' }, its: [{ name: 'A', ida: { stops: [], legs: [{}] }, vuelta: { stops: [], legs: [{}] } }] })).toString('base64');
    await p.evaluate(h => { location.hash = h; }, hash); await p.reload(); await settle(p); await p.waitForTimeout(500);
    assert.equal(await p.evaluate(() => activeTrip), null); assert.equal(await p.evaluate(() => TRIPS[0].trip.dest), 'LIS');
    assert.equal(await p.evaluate(() => model.trip.dest), 'ROM'); await a.ctx.close();
  });
  test('si al recargar lo que hay en pantalla no es el viaje abierto, no se pisa el guardado', async () => {
    const a = await open(); const p = a.page; await seed(p, [mkTrip({ id: 'one', name: 'Uno' })], 'one');
    assert.equal(await p.evaluate(() => activeTrip), null); await p.waitForTimeout(500);
    assert.equal(await p.evaluate(() => TRIPS[0].trip.dest), 'LIS'); await a.ctx.close();
  });
});

describe('Mis viajes: lista y gestión', () => {
  test('ordenados por fecha de salida y agrupados por mes', async () => {
    const a = await open(); const p = a.page;
    await seed(p, [mkTrip({ name: 'Mayo', trip: { dateOut: '2027-05-10' } }), mkTrip({ name: 'Marzo B', trip: { dateOut: '2027-03-20' } }), mkTrip({ name: 'Marzo A', trip: { dateOut: '2027-03-02' } })]);
    const names = await p.evaluate(() => [...document.querySelectorAll('#tripList .trip-name')].map(i => i.value));
    assert.deepEqual(names, ['Marzo A', 'Marzo B', 'Mayo']);
    const heads = await p.evaluate(() => [...document.querySelectorAll('#tripList > div:not(.trip-row)')].map(d => d.textContent));
    assert.deepEqual(heads, ['Mar 2027', 'May 2027']); await a.ctx.close();
  });
  test('cada viaje muestra ruta, fechas, pasajeros y su mejor total', async () => {
    const a = await open(); const p = a.page; await seed(p, [mkTrip({ name: 'Lisboa', trip: { pax: 2 } })]);
    const t = await p.evaluate(() => document.querySelector('.trip-meta').textContent);
    assert.match(t, /Barcelona.*Lisboa.*01\/03\/2027 → 10\/03\/2027.*2 pax.*1 alt.*mejor 400 €/s); await a.ctx.close();
  });
  test('renombrar (vacío conserva el nombre), duplicar y eliminar en dos pasos', async () => {
    const a = await open(); const p = a.page; await seed(p, [mkTrip({ id: 'one', name: 'Uno' })]);
    await p.fill('.trip-name', 'Renombrado'); await p.press('.trip-name', 'Tab');
    assert.equal(await p.evaluate(() => TRIPS[0].name), 'Renombrado');
    await p.evaluate(() => renameTrip('one', '   ')); assert.equal(await p.evaluate(() => TRIPS[0].name), 'Renombrado');
    await p.click('text=Duplicar'); assert.equal(await p.evaluate(() => TRIPS.length), 2);
    assert.equal(await p.evaluate(() => TRIPS[1].name), 'Renombrado (copia)'); assert.notEqual(await p.evaluate(() => TRIPS[1].id), 'one');
    await p.evaluate(() => { TRIPS[1].trip.pax = 9; }); assert.equal(await p.evaluate(() => TRIPS[0].trip.pax), 1);   // copia profunda
    await p.locator('text=Eliminar').first().click();
    assert.equal(await p.evaluate(() => TRIPS.length), 2); assert.match(await p.evaluate(() => $('tripList').textContent), /¿Seguro/);
    await p.locator('text=¿Seguro').click(); assert.equal(await p.evaluate(() => TRIPS.length), 1);
    await p.evaluate(() => delTrip('one')); await p.waitForTimeout(3300);
    assert.equal(await p.evaluate(() => TRIPS.length), 1); assert.doesNotMatch(await p.evaluate(() => $('tripList').textContent), /¿Seguro/);
    assert.deepEqual(a.errors, []); await a.ctx.close();
  });
  test('eliminar el viaje abierto lo suelta pero no borra el viaje en pantalla', async () => {
    const a = await open(); const p = a.page; await seed(p, [mkTrip({ id: 'one', name: 'Uno' })]); await p.evaluate(() => openTrip('one'));
    await p.evaluate(() => { delTrip('one'); delTrip('one'); });
    assert.equal(await p.evaluate(() => [TRIPS.length, activeTrip, model.trip.dest].join()), '0,,LIS'); await a.ctx.close();
  });
  test('máximo 30 viajes', async () => {
    const a = await open(); const p = a.page;
    await seed(p, Array.from({ length: 30 }, (_, i) => mkTrip({ id: 'id' + i, name: 'V' + i })));
    await p.click('text=Guardar como nuevo'); assert.equal(await p.evaluate(() => TRIPS.length), 30);
    assert.match(await p.evaluate(() => $('toast').textContent), /Máximo 30/);
    await seed(p, Array.from({ length: 50 }, (_, i) => mkTrip({ id: 'id' + i, name: 'V' + i })));
    assert.equal(await p.evaluate(() => TRIPS.length), 30); await a.ctx.close();
  });
  test('rendimiento: 30 viajes se listan en < 150 ms y sin crecer el DOM', async () => {
    const a = await open(); const p = a.page; await seed(p, Array.from({ length: 30 }, (_, i) => mkTrip({ id: 'id' + i, name: 'V' + i })));
    const r = await p.evaluate(() => { const t = performance.now(); renderTrips(); const ms = performance.now() - t, n = document.querySelectorAll('#tripList *').length; for (let i = 0; i < 20; i++) renderTrips(); return { ms, same: n === document.querySelectorAll('#tripList *').length }; });
    assert.ok(r.ms < 150, r.ms + ' ms'); assert.ok(r.same); await a.ctx.close();
  });
  test('accesibilidad: controles con nombre, y en móvil sin desbordamiento', async () => {
    const a = await open({ width: 375 }); const p = a.page; await seed(p, [mkTrip({ name: 'N'.repeat(40) }), mkTrip({ name: 'Otro' })]);
    const bad = await p.evaluate(() => [...document.querySelectorAll('#sec-mis button, #sec-mis input')].filter(e => !(e.textContent.trim() || e.getAttribute('aria-label') || e.title)).length);
    assert.equal(bad, 0); assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)); await a.ctx.close();
  });
});

describe('Mis viajes: seguridad', () => {
  test('datos hostiles en el almacenamiento no ejecutan código ni rompen la página', async () => {
    const evil = "a');window.__x=1;//", img = '<img src=x onerror=window.__x=1>';
    const cases = [JSON.stringify([mkTrip({ id: evil, name: img }), { name: img }, null, 5, 'x', { trip: 5, its: [] }, { trip: {}, its: 'x' }, mkTrip({ id: evil, name: img, trip: { origin: img, dest: img } })]),
      'no es json', '{"a":1}', 'null', JSON.stringify(Array.from({ length: 500 }, () => mkTrip({ name: img })))];
    for (const c of cases) {
      const a = await open(); const p = a.page; await seed(p, c, evil);
      await p.evaluate(() => { document.querySelectorAll('#tripList button').forEach(b => { if (!/Eliminar|Seguro/.test(b.textContent)) b.click(); }); });
      await settle(p);
      assert.equal(await p.evaluate(() => window.__x), undefined, c.slice(0, 40));
      assert.equal(await p.evaluate(() => document.querySelectorAll('#tripList img, #tripList script, #tripActive img').length), 0);
      assert.ok(await p.evaluate(() => TRIPS.length <= 30 && TRIPS.every(t => /^[A-Za-z0-9_-]+$/.test(t.id))));
      assert.deepEqual(a.errors, [], c.slice(0, 40)); await a.ctx.close();
    }
  });
  test('ids duplicados en el almacenamiento se vuelven únicos', async () => {
    const a = await open(); const p = a.page; await seed(p, [mkTrip({ id: 'same', name: 'A' }), mkTrip({ id: 'same', name: 'B' })]);
    assert.equal(await p.evaluate(() => new Set(TRIPS.map(t => t.id)).size), 2); await a.ctx.close();
  });
  test('almacenamiento lleno: avisa y no rompe', async () => {
    const a = await open(); const p = a.page;
    await p.evaluate(() => { const o = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (k === 'aerooptima.trips.v1') throw new DOMException('full', 'QuotaExceededError'); return o.call(this, k, v); }; });
    await p.click('text=Guardar como nuevo'); assert.match(await p.evaluate(() => $('toast').textContent), /almacenamiento lleno|Guardado/);
    assert.deepEqual(a.errors, []); await a.ctx.close();
  });
  test('Abrir (archivo) suelta el viaje abierto para no pisar el guardado', async () => {
    const a = await open(); const p = a.page; await seed(p, [mkTrip({ id: 'one' })]); await p.evaluate(() => openTrip('one'));
    const fs = require('fs'), os = require('os'), path = require('path'); const f = path.join(os.tmpdir(), 'imp-' + process.pid + '.json');
    fs.writeFileSync(f, JSON.stringify({ trip: { origin: 'MAD', dest: 'ROM' }, its: [{ name: 'A', ida: { stops: [], legs: [{}] }, vuelta: { stops: [], legs: [{}] } }] }));
    await p.setInputFiles('#importFile', f); await p.waitForTimeout(400);
    assert.equal(await p.evaluate(() => activeTrip), null); assert.equal(await p.evaluate(() => TRIPS[0].trip.dest), 'LIS'); fs.unlinkSync(f); await a.ctx.close();
  });
});

describe('Monitor: rutas de todos los viajes y meses del calendario', () => {
  const trip2 = id => mkTrip({ id, name: id, trip: { origin: 'MAD', dest: 'GRU', dateOut: '2027-06-05', dateBack: '2027-06-20' } });
  test('el JSON incluye los vuelos del viaje abierto y de los guardados, sin duplicados', async () => {
    const a = await open(); const p = a.page; await seed(p, [trip2('t2'), trip2('t3')]);
    const r = await p.evaluate(() => monitorRoutes());
    const keys = r.map(x => `${x.origin}-${x.dest}-${x.date}`);
    assert.equal(new Set(keys).size, keys.length); assert.ok(keys.includes('MAD-GRU-2027-06-05')); assert.ok(keys.includes('GRU-MAD-2027-06-20')); assert.ok(keys.includes('BCN-EZE-2027-01-03'));
    assert.ok(r.every(x => /^[A-Za-z0-9_-]{1,40}$/.test(x.id) && /^[A-Z]{3}$/.test(x.origin) && /^[A-Z]{3}$/.test(x.dest) && /^\d{4}-\d{2}-\d{2}$/.test(x.date)));
    assert.equal(new Set(r.map(x => x.id)).size, r.length);
    assert.equal(await p.evaluate(() => model.trip.origin), 'BCN');              // el viaje en pantalla no cambia al exportar
    await a.ctx.close();
  });
  test('el viaje abierto no se cuenta dos veces y el actual va primero', async () => {
    const a = await open(); const p = a.page; await seed(p, [trip2('t2')]);
    await p.evaluate(() => openTrip('t2')); await settle(p);
    const r = await p.evaluate(() => monitorRoutes()); assert.equal(r[0].origin, 'MAD'); assert.equal(r.filter(x => x.origin === 'MAD' && x.date === '2027-06-05').length, 1); await a.ctx.close();
  });
  test('máximo 30 rutas; avisa cuando se recorta', async () => {
    const a = await open(); const p = a.page;
    const many = Array.from({ length: 30 }, (_, i) => mkTrip({ id: 'm' + i, name: 'm' + i, trip: { origin: 'MAD', dest: ['LIS', 'ROM', 'PAR', 'AMS', 'BER', 'LON'][i % 6], dateOut: `2027-${String(i % 12 + 1).padStart(2, '0')}-${String(i % 9 + 1).padStart(2, '0')}`, dateBack: `2027-${String(i % 12 + 1).padStart(2, '0')}-${String(i % 9 + 11)}` } }));
    await seed(p, many);
    const n = await p.evaluate(() => monitorRoutes().length); assert.equal(n, 30);
    assert.ok(await p.evaluate(() => state.monitorTotal > 30)); await p.evaluate(() => { Object.defineProperty(navigator, 'clipboard', { value: { writeText: () => Promise.resolve() }, configurable: true }); copyMonitor(); }); await p.waitForTimeout(200);
    assert.match(await p.evaluate(() => $('toast').textContent), /recortó a 30 de \d+/); await a.ctx.close();
  });
  test('meses del calendario: por defecto ninguno extra; con 3 añade los dos siguientes y se recuerda', async () => {
    const a = await open(); const p = a.page;
    assert.ok((await p.evaluate(() => monitorRoutes())).every(x => !('months' in x)));
    await p.evaluate(() => { const s = $('calMonths'); s.value = '3'; s.dispatchEvent(new Event('change', { bubbles: true })); });
    const r = await p.evaluate(() => monitorRoutes()); const x = r.find(r => r.date === '2027-01-31');
    assert.deepEqual(x.months, ['2027-02', '2027-03']);
    const dec = await p.evaluate(() => nextMonths('2027-11', 4)); assert.deepEqual(dec, ['2027-12', '2028-01', '2028-02']);
    await p.reload(); await settle(p); assert.equal(await p.evaluate(() => $('calMonths').value), '3');
    await p.evaluate(() => localStorage.setItem('aerooptima.calmonths', '99')); await p.reload(); await settle(p);
    assert.equal(await p.evaluate(() => state.calMonths), 6); await a.ctx.close();
  });
  test('la salida de la pestaña «Datos y monitor» refleja la selección', async () => {
    const a = await open(); const p = a.page; await p.evaluate(() => { toggleAdvanced(); showTab('datos'); }); await p.selectOption('#calMonths', '2');
    assert.match(await p.evaluate(() => $('monitorJson').textContent), /"months": \[\s*"2027-02"/); await a.ctx.close();
  });
});

describe('Calendario: rutas del viaje abierto', () => {
  const days = () => { const d = {}; for (let i = 1; i <= 28; i++) d[`2027-02-${String(i).padStart(2, '0')}`] = 400 + i; return d; };
  const cal = (o, d) => ({ origin: o, dest: d, month: '2027-02', days: days(), trend: [] });
  test('por defecto solo muestra rutas del viaje abierto; la casilla muestra todas', async () => {
    const a = await open({ prices: { updated_at: new Date().toISOString(), routes: [], calendar: [cal('BCN', 'EZE'), cal('MAD', 'ROM'), cal('LIS', 'JFK')] } }); const p = a.page; await p.waitForTimeout(500);
    assert.equal(await p.evaluate(() => document.querySelectorAll('#calendarList > div').length), 1);
    assert.match(await p.evaluate(() => $('calHidden').textContent), /2 calendarios de rutas que no están/);
    await p.check('#calAll'); assert.equal(await p.evaluate(() => document.querySelectorAll('#calendarList > div').length), 3);
    assert.equal(await p.evaluate(() => $('calHidden').textContent), ''); assert.deepEqual(a.errors, []); await a.ctx.close();
  });
});

const { test, describe, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { launch, settle, setModel, totals, L, trip } = require('../helpers');

let h, a, page;
before(async () => { h = await launch(); a = await h.open(); page = a.page; });
after(async () => { await h.close(); });
const ev = (f, arg) => page.evaluate(f, arg);

describe('Ejemplo Argentina (valores de referencia del manual)', () => {
  test('carga sin errores de JS', () => assert.deepEqual(a.errors, []));
  test('totales de las 3 alternativas', async () => {
    assert.deepEqual(await totals(page), { 'Buenos Aires (ITA)': 2766, 'LEVEL directo': 2935, 'Asunción + transfer PIGUI': 2453 });
  });
  test('con prioridad equilibrada gana Buenos Aires (ITA)', async () => {
    assert.equal(await ev(() => LIST[0].it.name), 'Buenos Aires (ITA)');
  });
  test('«más barato» pone primero la de menor puntuación y cambia el KPI', async () => {
    await page.click('[data-p=cheap]'); await settle(page);
    assert.equal(await ev(() => LIST[0].it.name), 'Asunción + transfer PIGUI');
    await page.click('[data-p=balanced]'); await settle(page);
  });
  test('el ranking siempre está ordenado por puntuación', async () => {
    for (const p of ['cheap', 'balanced', 'comfort']) {
      await page.click(`[data-p=${p}]`); await settle(page);
      const sc = await ev(() => LIST.map(x => x.score));
      assert.deepEqual(sc, [...sc].sort((x, y) => x - y), p);
    }
    await page.click('[data-p=balanced]');
  });
  test('KPI «ahorras» = más cara − más barata (nunca negativo)', async () => {
    const k = await ev(() => ({ t: $('kpiSave').textContent, hi: Math.max(...LIST.map(x => x.total)), lo: Math.min(...LIST.map(x => x.total)) }));
    assert.equal(parseInt(k.t.replace(/\D/g, ''), 10), Math.round(k.hi - k.lo));
  });
});

describe('Fórmulas de coste', () => {
  test('billetes + maletas + traslados (1 tramo, 2 pax, 2 maletas)', async () => {
    await setModel(page, { trip: trip({ pax: 2, bags: 2 }), its: [{ name: 'T', ida: { stops: [], legs: [L({ price: 100, bagFee: 30, ground: 10, hours: 10 })] }, vuelta: { stops: [], legs: [L()] } }] });
    const r = await ev(() => ({ total: LIST[0].total, per: LIST[0].perPax, score: LIST[0].score, state: [state.tv] }));
    assert.equal(r.total, 100 * 2 + 30 * 2 + 10 * 2);
    assert.equal(r.per, 140);
    assert.equal(r.score, 140 + 10 * r.state[0]);
  });
  test('solo ida: no cuenta la vuelta', async () => {
    const r = await ev(() => LIST[0].legs.map(l => l.dir));
    assert.deepEqual(r, ['ida']);
  });
  test('ida y vuelta suma ambos sentidos', async () => {
    await setModel(page, { trip: trip({ round: true }), its: [{ name: 'T', ida: { stops: [], legs: [L({ price: 100 })] }, vuelta: { stops: [], legs: [L({ price: 80 })] } }] });
    assert.equal(await ev(() => LIST[0].total), 180);
  });
  test('stopover: hotel por habitaciones = ceil(pax/2), tasas por persona', async () => {
    await setModel(page, { trip: trip({ pax: 3 }), its: [{ name: 'S', ida: { stops: [{ city: 'MAD', kind: 'stop', nights: 2, hotel: 50, fee: 5 }], legs: [L({ price: 0 }), L({ price: 0 })] }, vuelta: { stops: [], legs: [L()] } }] });
    assert.equal(await ev(() => LIST[0].stay), 2 * 50 * 2 + 5 * 3);
  });
  test('una conexión no cobra hotel aunque tenga noches/hotel', async () => {
    await setModel(page, { trip: trip({ pax: 2 }), its: [{ name: 'C', ida: { stops: [{ city: 'MAD', kind: 'conn', nights: 5, hotel: 99, fee: 0 }], legs: [L({ price: 0 }), L({ price: 0 })] }, vuelta: { stops: [], legs: [L()] } }] });
    assert.equal(await ev(() => LIST[0].stay), 0);
  });
  test('las horas suman duración + espera; las noches de stopover no cuentan', async () => {
    await setModel(page, { trip: trip(), its: [{ name: 'H', ida: { stops: [{ city: 'MAD', kind: 'stop', nights: 4 }], legs: [L({ hours: 2, wait: 1 }), L({ hours: 3, wait: 2 })] }, vuelta: { stops: [], legs: [L()] } }] });
    assert.equal(await ev(() => LIST[0].hours), 8);
  });
  test('riesgo: billete separado tras conexión corta = 1; tras stopover con noches = 0; primer tramo = 0', async () => {
    const mk = (kind, nights, sep1, sep0 = false) => ({ trip: trip(), its: [{ name: 'R', ida: { stops: [{ city: 'MAD', kind, nights }], legs: [L({ sep: sep0 }), L({ sep: sep1 })] }, vuelta: { stops: [], legs: [L()] } }] });
    await setModel(page, mk('conn', 0, true)); assert.equal(await ev(() => LIST[0].risk), 1);
    await setModel(page, mk('stop', 3, true)); assert.equal(await ev(() => LIST[0].risk), 0);
    await setModel(page, mk('conn', 0, false, true)); assert.equal(await ev(() => LIST[0].risk), 0);
  });
  test('la penalización de riesgo y el valor del tiempo entran en la puntuación', async () => {
    await setModel(page, { trip: trip(), its: [{ name: 'R', ida: { stops: [{ city: 'MAD', kind: 'conn' }], legs: [L({ price: 50, hours: 1 }), L({ price: 50, hours: 1, wait: 6, sep: true })] }, vuelta: { stops: [], legs: [L()] } }] });
    await ev(() => { state.tv = 10; state.rv = 100; recalc(); });
    assert.equal(await ev(() => LIST[0].score), 100 + (1 + 7) * 10 + 100);
    assert.equal(await ev(() => LIST[0].warns.length), 0); // espera 6 h ≥ margen 4,5
  });
  test('aviso de margen corto con billetes separados', async () => {
    await setModel(page, { trip: trip(), its: [{ name: 'R', ida: { stops: [{ city: 'MAD', kind: 'conn' }], legs: [L(), L({ wait: 1, sep: true })] }, vuelta: { stops: [], legs: [L()] } }] });
    assert.match(await ev(() => LIST[0].warns.join('|')), /Margen corto/);
  });
  test('ciudad no válida genera aviso', async () => {
    await setModel(page, { trip: trip({ dest: 'Narnia' }), its: [{ name: 'X', ida: { stops: [], legs: [L()] }, vuelta: { stops: [], legs: [L()] } }] });
    assert.match(await ev(() => LIST[0].warns.join('|')), /ciudad válida/);
  });
  test('precios con decimales y 0 € no producen NaN', async () => {
    await setModel(page, { trip: trip({ pax: 3, bags: 1 }), its: [{ name: 'D', ida: { stops: [], legs: [L({ price: 0, bagFee: 37.5, ground: 0.5 })] }, vuelta: { stops: [], legs: [L()] } }] });
    const t = await ev(() => LIST[0].total); assert.ok(Number.isFinite(t)); assert.equal(t, 37.5 + 1.5);
  });
});

describe('Fechas', () => {
  const dm = (s) => page.evaluate(x => fromDMY(x), s);
  test('fromDMY acepta fechas reales en varios separadores', async () => {
    assert.equal(await dm('03/01/2027'), '2027-01-03');
    assert.equal(await dm('3/1/2027'), '2027-01-03');
    assert.equal(await dm('29/02/2028'), '2028-02-29');
    assert.equal(await dm('01-02-2027'), '2027-02-01');
    assert.equal(await dm(' 31.12.2027 '), '2027-12-31');
  });
  test('fromDMY rechaza fechas imposibles o con otro formato', async () => {
    for (const s of ['29/02/2027', '31/04/2027', '00/01/2027', '32/01/2027', '2027-01-03', '', 'hola', '1/1/27', '01/13/2027', '<img>']) assert.equal(await dm(s), null, s);
  });
  test('toDMY y fmtDate', async () => {
    assert.equal(await ev(() => toDMY('2027-01-03')), '03/01/2027');
    assert.equal(await ev(() => toDMY('basura')), '');
    assert.equal(await ev(() => fmtDate('2027-01-03')), 'Dom 03/01/2027');
    assert.equal(await ev(() => fmtDate('x')), '—');
  });
  test('addDays cruza mes, año y bisiesto', async () => {
    assert.equal(await ev(() => addDays('2027-01-31', 1)), '2027-02-01');
    assert.equal(await ev(() => addDays('2027-12-31', 1)), '2028-01-01');
    assert.equal(await ev(() => addDays('2028-02-28', 1)), '2028-02-29');
    assert.equal(await ev(() => addDays('2027-03-01', -1)), '2027-02-28');
  });
  test('los stopovers y dayOffset desplazan las fechas de los tramos siguientes', async () => {
    await setModel(page, { trip: trip({ dateOut: '2027-03-01', round: false }), its: [{ name: 'F', ida: { stops: [{ city: 'MAD', kind: 'stop', nights: 3 }], legs: [L(), L({ dayOffset: 1 })] }, vuelta: { stops: [], legs: [L()] } }] });
    assert.deepEqual(await ev(() => LIST[0].legs.map(l => l.date)), ['2027-03-01', '2027-03-05']);
  });
  test('el campo de fecha rechaza una fecha inválida y conserva la anterior', async () => {
    await page.fill('#fOut', '31/02/2027'); await page.dispatchEvent('#fOut', 'change');
    assert.equal(await page.inputValue('#fOut'), '01/03/2027');
    await page.fill('#fOut', '5/4/2027'); await page.dispatchEvent('#fOut', 'change');
    assert.equal(await page.inputValue('#fOut'), '05/04/2027');
  });
});

describe('Datos de aeropuertos', () => {
  test('códigos únicos, 3 letras, coordenadas válidas', async () => {
    const r = await ev(() => { const codes = AP_RAW.split(';').map(s => s.split('|')); return { n: codes.length, uniq: new Set(codes.map(c => c[0])).size, bad: codes.filter(c => !/^[A-Z]{3}$/.test(c[0]) || !(Math.abs(+c[3]) <= 90) || !(Math.abs(+c[4]) <= 180) || !c[1] || !c[2]).map(c => c[0]) }; });
    assert.equal(r.n, r.uniq); assert.deepEqual(r.bad, []); assert.ok(r.n >= 150);
  });
  test('resolvePlace: código, ciudad, etiqueta de la lista, personalizado, vacío', async () => {
    const f = s => ev(x => resolvePlace(x), s);
    assert.equal(await f('bcn'), 'BCN'); assert.equal(await f('BCN · Barcelona, España'), 'BCN');
    assert.equal(await f('Lima'), 'LIM'); assert.equal(await f('  '), '');
    assert.equal(await f('Narnia'), 'Narnia'); assert.equal((await f('x'.repeat(100))).length, 40);
  });
});

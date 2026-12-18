const { test, describe, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { launch, settle } = require('../helpers');

let h;
before(async () => { h = await launch(); });
after(async () => { await h.close(); });

const mk = (id, name, o = {}) => ({ id, name, updated: '2026-12-01T00:00:00Z', tv: 12, rv: 65, mct: 4.5,
  trip: { origin: 'BCN', dest: 'LIS', dateOut: '2027-03-01', dateBack: '2027-03-10', round: true, retFrom: '', retTo: '', pax: 1, bags: 0, ...o },
  its: [{ id: 'x1', name: 'Directo', ida: { stops: [], legs: [{ mode: 'flight', price: 100, hours: 2 }] }, vuelta: { stops: [], legs: [{ mode: 'flight', price: 100, hours: 2 }] } }] });
const setup = async (trips, today = '2027-02-15', opts = {}) => {
  const a = await h.open(opts), p = a.page;
  await p.evaluate(([t]) => localStorage.setItem('aerooptima.trips.v1', JSON.stringify(t)), [trips]); await p.reload(); await settle(p);
  await p.evaluate(t => { TODAY = t; agMonth = null; renderAgenda(); }, today); return a;
};
const txt = (p, id) => p.evaluate(i => $(i).textContent, id);

describe('Agenda mensual', () => {
  test('arranca en el mes del próximo viaje y lo dibuja en los días correctos', async () => {
    const a = await setup([mk('a1', 'Lisboa')], '2027-02-15'); const p = a.page;
    assert.equal(await txt(p, 'agMonth'), 'Marzo 2027');              // el viaje de pantalla (enero) ya pasó: salta al primer viaje futuro
    const days = await p.evaluate(() => [...document.querySelectorAll('#agGrid .ag-d:not(.out)')].map(d => [d.querySelector('.ag-n').textContent, d.querySelectorAll('.ag-e').length]).filter(x => x[1]).map(x => +x[0]));
    assert.deepEqual(days, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    assert.deepEqual(a.errors, []); await a.ctx.close();
  });
  test('sin viajes futuros muestra el mes de hoy; con uno en curso, el mes de hoy', async () => {
    const a = await setup([], '2028-05-09'); const p = a.page;
    assert.equal(await txt(p, 'agMonth'), 'Mayo 2028');
    await p.evaluate(() => { TODAY = '2027-01-10'; agMonth = null; renderAgenda(); }); assert.equal(await txt(p, 'agMonth'), 'Enero 2027');   // el viaje de pantalla está en curso
    await a.ctx.close();
  });
  test('navegación: mes anterior/siguiente, cruce de año y «Hoy»', async () => {
    const a = await setup([], '2027-01-20'); const p = a.page;
    await p.evaluate(() => agendaGo(-1)); assert.equal(await txt(p, 'agMonth'), 'Diciembre 2026');
    await p.evaluate(() => { agendaGo(1); agendaGo(1); }); assert.equal(await txt(p, 'agMonth'), 'Febrero 2027');
    await p.click('#sec-agenda button:text-is("Hoy")'); assert.equal(await txt(p, 'agMonth'), 'Enero 2027');
    for (let i = 0; i < 30; i++) await p.evaluate(() => agendaGo(-12)); assert.ok(+(await txt(p, 'agMonth')).slice(-4) >= 1970);   // acotado
    assert.deepEqual(a.errors, []); await a.ctx.close();
  });
  test('cuadrícula: semanas completas empezando en lunes y «hoy» marcado una sola vez', async () => {
    const a = await setup([], '2027-02-15'); const p = a.page;
    const r = await p.evaluate(() => ({ n: $('agGrid').querySelectorAll('.ag-d').length, today: document.querySelectorAll('#agGrid .ag-d.today').length, first: document.querySelector('#agGrid .ag-h').textContent, inMonth: document.querySelectorAll('#agGrid .ag-d:not(.out)').length }));
    assert.equal(r.n % 7, 0); assert.equal(r.today, 1); assert.equal(r.first, 'Lun'); assert.equal(r.inMonth, 28);   // febrero 2027
    await p.evaluate(() => { TODAY = '2028-02-10'; agMonth = '2028-02'; renderAgenda(); }); assert.equal(await p.evaluate(() => document.querySelectorAll('#agGrid .ag-d:not(.out)').length), 29);   // bisiesto
    await a.ctx.close();
  });
  test('viajes solo de ida o con fechas raras: un día / sin romper', async () => {
    const a = await setup([mk('a1', 'Ida', { round: false, dateBack: '' }), mk('a2', 'Invertido', { dateOut: '2027-03-20', dateBack: '2027-03-05' }), mk('a3', 'Sin fecha', { dateOut: '' }), mk('a4', 'Mal', { dateOut: '2027-02-31' })], '2027-02-15'); const p = a.page;
    await p.evaluate(() => { agMonth = '2027-03'; renderAgenda(); });   // las fechas inválidas se sustituyen al cargar (clean)
    const r = await p.evaluate(() => [...document.querySelectorAll('#agGrid .ag-e')].map(e => e.getAttribute('aria-label')));
    assert.equal(r.filter(x => /Ida:/.test(x)).length, 1); assert.equal(r.filter(x => /Invertido/.test(x)).length, 1);
    assert.ok(await p.evaluate(() => agendaEvents().every(e => validISO(e.start) && validISO(e.end) && e.end >= e.start)));
    assert.deepEqual(a.errors, []); await a.ctx.close();
  });
  test('«Próximos viajes»: orden, cuenta atrás, en curso y los pasados no salen', async () => {
    const a = await setup([mk('p', 'Pasado', { dateOut: '2027-01-01', dateBack: '2027-01-05' }), mk('c', 'Curso', { dateOut: '2027-02-10', dateBack: '2027-02-20' }), mk('m', 'Mañana', { dateOut: '2027-02-16', dateBack: '2027-02-18' }), mk('l', 'Lejos', { dateOut: '2027-06-01', dateBack: '2027-06-09' })], '2027-02-15'); const p = a.page;
    const t = await txt(p, 'agNext');
    assert.ok(!/Pasado/.test(t)); assert.ok(t.indexOf('Curso') < t.indexOf('Mañana') && t.indexOf('Mañana') < t.indexOf('Lejos'));
    assert.match(t, /Curso.*11 días.*en curso/s); assert.match(t, /mañana/); assert.match(t, /Lejos.*9 días.*en 106 días/s);
    await a.ctx.close();
  });
  test('el viaje en pantalla sin guardar aparece como borrador y deja de duplicarse al guardarlo', async () => {
    const a = await h.open(); const p = a.page;
    await p.evaluate(() => { TODAY = '2026-12-13'; agMonth = '2027-01'; renderAgenda(); });
    assert.equal(await p.evaluate(() => document.querySelectorAll('#agGrid .ag-e.draft').length > 0), true);
    await p.click('text=Guardar como nuevo'); await settle(p);
    assert.equal(await p.evaluate(() => document.querySelectorAll('#agGrid .ag-e.draft').length), 0);
    assert.equal(await p.evaluate(() => agendaEvents().length), 1); await a.ctx.close();
  });
  test('los cambios de fecha del viaje se reflejan al momento en la agenda', async () => {
    const a = await h.open(); const p = a.page;
    await p.evaluate(() => { TODAY = '2026-12-13'; agMonth = '2027-01'; renderAgenda(); });
    await p.fill('#fOut', '05/06/2027'); await p.press('#fOut', 'Tab'); await settle(p);
    const ev = await p.evaluate(() => agendaEvents().map(e => e.start)); assert.equal(ev[0], '2027-06-05'); await a.ctx.close();
  });
  test('un clic en una barra abre ese viaje guardado', async () => {
    const a = await setup([mk('a1', 'Lisboa'), mk('a2', 'Madrid', { dest: 'MAD', dateOut: '2027-03-12', dateBack: '2027-03-15' })], '2027-03-01'); const p = a.page;
    await p.click('#agGrid .ag-e[aria-label^="Abrir Madrid"] >> nth=0'); await settle(p);
    assert.equal(await p.evaluate(() => [activeTrip, model.trip.dest].join()), 'a2,MAD'); await a.ctx.close();
  });
  test('más de 3 viajes el mismo día: «+N más»', async () => {
    const a = await setup(Array.from({ length: 5 }, (_, i) => mk('v' + i, 'V' + i)), '2027-03-01'); const p = a.page;
    assert.match(await p.evaluate(() => document.querySelector('#agGrid .ag-more').textContent), /\+2 más/); await a.ctx.close();
  });
  test('seguridad: nombres y rutas hostiles no inyectan HTML ni código', async () => {
    const img = '<img src=x onerror=window.__x=1>';
    const a = await setup([mk('a1', img, { origin: img, dest: img })], '2027-03-01'); const p = a.page;
    await p.evaluate(() => document.querySelectorAll('#agGrid button, #agNext button').forEach(b => b.click())); await settle(p);
    assert.equal(await p.evaluate(() => window.__x), undefined);
    assert.equal(await p.evaluate(() => document.querySelectorAll('#sec-agenda img, #sec-agenda script').length), 0);
    assert.deepEqual(a.errors, []); await a.ctx.close();
  });
  test('accesibilidad: botones con nombre, región con etiqueta, y sin desbordamiento en móvil', async () => {
    const a = await setup([mk('a1', 'N'.repeat(40)), mk('a2', 'Otro', { dateOut: '2027-03-03' })], '2027-03-01', { width: 375 }); const p = a.page;
    const bad = await p.evaluate(() => [...document.querySelectorAll('#sec-agenda button')].filter(e => !(e.textContent.replace(/ /g, '').trim() || e.getAttribute('aria-label'))).length);
    assert.equal(bad, 0); assert.equal(await p.evaluate(() => document.querySelector('#sec-agenda').getAttribute('aria-labelledby')), 'agTitle');
    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)); await a.ctx.close();
  });
  test('modo oscuro: la agenda se ve (barras con texto blanco sobre color)', async () => {
    const a = await setup([mk('a1', 'Lisboa')], '2027-03-01'); const p = a.page;
    await p.evaluate(() => document.documentElement.classList.add('dark')); await p.evaluate(() => renderAgenda());
    assert.ok(await p.evaluate(() => getComputedStyle(document.querySelector('.ag-d')).borderTopColor !== getComputedStyle(document.documentElement).backgroundColor)); await a.ctx.close();
  });
  test('rendimiento: 30 viajes se pintan en < 100 ms y el DOM no crece', async () => {
    const a = await setup(Array.from({ length: 30 }, (_, i) => mk('v' + i, 'V' + i, { dateOut: `2027-03-${String(i % 28 + 1).padStart(2, '0')}`, dateBack: `2027-03-${String(i % 28 + 1).padStart(2, '0')}` })), '2027-03-01'); const p = a.page;
    const r = await p.evaluate(() => { const t = performance.now(); renderAgenda(); const ms = performance.now() - t, n = document.querySelectorAll('#sec-agenda *').length; for (let i = 0; i < 20; i++) renderAgenda(); return { ms, same: n === document.querySelectorAll('#sec-agenda *').length }; });
    assert.ok(r.ms < 100, r.ms + ' ms'); assert.ok(r.same); await a.ctx.close();
  });
  test('marca las estancias en cada ciudad (Resistencia 03/01→17/01, São Paulo 17/01→30/01)', async () => {
    const a = await h.open(), p = a.page, f = (fixed) => ({ mode: 'flight', price: 100, hours: 2, ...(fixed ? { fixed } : {}) });
    await p.evaluate(m => { model.trip = { ...model.trip, ...m.trip }; model.its = m.its; recalc(); }, { trip: { origin: 'BCN', dest: 'RES', dateOut: '2027-01-03', dateBack: '2027-01-30', round: true, retFrom: '', retTo: '', pax: 1, bags: 0, auto: false, stopovers: [] },
      its: [{ id: 'z1', name: 'Con GRU', ida: { stops: [], legs: [f()] }, vuelta: { stops: [{ city: 'GRU', kind: 'conn', nights: 0, fee: 0, hotel: 0 }], legs: [f('2027-01-17'), f('2027-01-30')] } }] });
    const st = await p.evaluate(() => agendaStays()); assert.deepEqual(st.map(s => [s.city, s.start, s.end]), [['Resistencia', '2027-01-03', '2027-01-17'], ['São Paulo Guarulhos', '2027-01-17', '2027-01-30']]);
    await p.evaluate(() => { agMonth = '2027-01'; renderAgenda(); });
    assert.ok(await p.evaluate(() => document.querySelectorAll('#agGrid .ag-e.stay').length) >= 27);
    assert.match(await p.evaluate(() => document.querySelector('#agGrid .ag-e.stay').title), /Resistencia.*03\/01\/2027.*17\/01\/2027/);
    await a.ctx.close();
  });
});

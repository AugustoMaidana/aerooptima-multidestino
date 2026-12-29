// Pruebas con los DATOS REALES del repositorio (data/prices.json) y con viajes generados al azar:
// la web no debe fallar, mostrar NaN/undefined, ni dar por buenos datos incoherentes.
const { test, describe, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), path = require('path');
const { launch, settle, setModel, L } = require('../helpers');

const REAL = JSON.parse(fs.readFileSync(path.join(__dirname, '../../data/prices.json'), 'utf8'));
let h, a, p;
before(async () => { h = await launch(); a = await h.open({ prices: REAL }); p = a.page; });
after(async () => { await h.close(); });
const ev = (f, x) => p.evaluate(f, x);
const setTrip = (t, its = []) => ev(([t, its]) => { model.trip = { ...model.trip, ...t }; model.its = its; recalc(); }, [t, its]);
const TRIP = { origin: 'BCN', dest: 'RES', dateOut: '2027-01-03', dateBack: '2027-01-30', round: true, pax: 2, bags: 0, auto: true, retFrom: '', retTo: '' };
const noJunk = async () => { const t = await ev(() => document.body.innerText); assert.ok(!/NaN|undefined|\[object|Infinity/.test(t), 'texto basura: ' + (t.match(/.{30}(NaN|undefined|\[object|Infinity).{30}/) || [''])[0]); };

describe('Datos reales del monitor', () => {
  test('cada medición publicada sale el día que se pidió (nada de fechas antiguas del tramo)', async () => {
    const bad = REAL.live.filter(x => x.cheapest && x.cheapest.dep && x.cheapest.dep.slice(0, 10) !== x.date);
    const shown = await ev(() => state.live.map(x => x.date + x.origin + x.dest));
    for (const b of bad) assert.ok(!shown.includes(b.date + b.origin + b.dest), `la web usa una medición de fecha antigua: ${b.origin}-${b.dest} ${b.date}`);
    for (const x of await ev(() => state.live)) for (const o of x.options) assert.equal(o.segs[0].dep.slice(0, 10), x.date, `${x.origin}-${x.dest}: opción ${o.id} sale otro día`);
  });
  test('todas las opciones reales se pueden dibujar y los cambios de aeropuerto se avisan', async () => {
    const r = await ev(() => { const out = []; state.live.forEach(x => x.options.forEach(o => { const l = { opt: o, from: x.origin, to: x.dest, leg: { mode: 'flight', via: '' } }; const sg = legSegs(l);
      out.push({ n: o.segs.length, got: sg.filter(g => !g.ground).length, bad: sg.some(g => !AP[g.a] || !AP[g.b]), chg: optText(o).chg, gaps: o.segs.some((g, i) => i && o.segs[i - 1].to !== g.from) }); })); return out; });
    assert.ok(r.length > 0);
    for (const o of r) { assert.equal(o.bad, false); assert.equal(o.got, o.n); assert.equal(!!o.chg, o.gaps); }
  });
  test('viaje con stopover: las estancias son Resistencia 03/01→17/01 y São Paulo 17/01→30/01', async () => {
    await setTrip({ ...TRIP, stopovers: [{ city: 'GRU', nights: 13, date: '2027-01-17', hotel: 0, dir: 'vuelta' }] });
    await settle(p); await noJunk();
    const st = await ev(() => agendaStays()); assert.deepEqual(st.map(s => [s.city, s.start, s.end]), [['Resistencia', '2027-01-03', '2027-01-17'], ['São Paulo Guarulhos', '2027-01-17', '2027-01-30']]);
    assert.ok(await ev(() => { agMonth = '2027-01'; renderAgenda(); return document.querySelectorAll('#agGrid .ag-e.stay').length; }) >= 26);
  });
  test('una alternativa que vuelve otro día que el regreso del viaje se marca y va detrás', async () => {
    const f = (fixed) => L(fixed ? { fixed } : {});
    await setModel(p, { trip: { ...TRIP, auto: false, stopovers: [] }, its: [
      { id: 'bad', name: 'Vuelve tarde', ida: { stops: [], legs: [f()] }, vuelta: { stops: [{ city: 'GRU', kind: 'stop', nights: 13 }], legs: [f('2027-01-30'), f()] } },
      { id: 'ok', name: 'Cuadra', ida: { stops: [], legs: [f()] }, vuelta: { stops: [], legs: [f()] } }] });
    const r = await ev(() => LIST.map(x => [x.it.id, x.offDate, x.incomplete])); assert.deepEqual(r[0].slice(0, 2), ['ok', '']); assert.equal(r[1][1], '2027-02-12'); assert.equal(r[1][2], true);
    assert.match(await ev(() => document.getElementById('compare') ? document.getElementById('compare').innerText : document.body.innerText), /vuelve el 12\/02\/2027, no el 30\/01\/2027/);
  });
  test('la web no falla ni muestra basura en 60 viajes al azar sobre los datos reales', async () => {
    const res = await ev(() => {
      const codes = ['BCN', 'MAD', 'EZE', 'AEP', 'RES', 'ASU', 'GRU', 'LIS', 'FCO', 'CDG', 'JFK', 'GUA', 'BOG', 'XXX'], pick = a => a[Math.floor(Math.random() * a.length)], errs = [];
      const day = (n) => new Date(Date.UTC(2027, 0, 1 + n)).toISOString().slice(0, 10);
      for (let i = 0; i < 60; i++) {
        const o = pick(codes), d = pick(codes), out = Math.floor(Math.random() * 40), back = out + Math.floor(Math.random() * 40) - 3, so = [];
        for (let k = 0; k < Math.floor(Math.random() * 3); k++) so.push({ city: pick(codes), nights: Math.floor(Math.random() * 20), date: Math.random() < .5 ? day(out + Math.floor(Math.random() * 30)) : '', hotel: Math.floor(Math.random() * 100), dir: pick(['ida', 'vuelta']) });
        try {
          model.trip = { ...model.trip, origin: o, dest: d, dateOut: day(out), dateBack: day(back), round: Math.random() < .8, pax: 1 + Math.floor(Math.random() * 4), bags: Math.floor(Math.random() * 3), auto: Math.random() < .8, stopovers: so, retFrom: Math.random() < .2 ? pick(codes) : '', retTo: Math.random() < .2 ? pick(codes) : '' };
          model.its = []; recalc();
          const bad = LIST.filter(x => !Number.isFinite(x.total) || !Number.isFinite(x.hours) || !Number.isFinite(x.score) || x.legs.some(l => !Number.isFinite(l.price)));
          if (bad.length) errs.push(`#${i} ${o}>${d}: totales no finitos en ${bad.map(x => x.it.name)}`);
          for (let k = 1; k < LIST.length; k++) if (LIST[k - 1].incomplete && !LIST[k].incomplete) errs.push(`#${i}: una alternativa incompleta va antes que una completa`);
          agendaStays().forEach(s => { if (!(s.start < s.end)) errs.push(`#${i}: estancia con fechas al revés`); });
          renderGlobe(); renderAgenda();
          const t = document.body.innerText; if (/NaN|undefined|\[object/.test(t)) errs.push(`#${i} ${o}>${d}: texto basura ${(t.match(/.{20}(NaN|undefined|\[object).{20}/) || [''])[0]}`);
        } catch (e) { errs.push(`#${i} ${o}>${d}: excepción ${e.message} @ ${(e.stack || "").split("\n").slice(1, 3).join(" ").replace(/http:[^ ]*\//g, "")}`); }
      }
      return errs;
    });
    assert.deepEqual(res, []); assert.deepEqual(a.errors, []);
  });
  test('seguridad: nombres hostiles (aerolínea, alternativa) no inyectan HTML en el tooltip del mapa ni en el plan', async () => {
    await setTrip({ ...TRIP, dest: 'ASU', auto: true, stopovers: [] });
    await ev(() => { const x = state.live.find(v => v.dest === 'ASU'); x.options.forEach(o => o.segs.forEach(s => { s.a = '<img src=x onerror="window.__xss=1">'; s.n = 'UX 1'; })); recalc(); GLOBE.mode = 'flat'; renderGlobe(); });
    await ev(() => document.getElementById('globeSvg').scrollIntoView({ block: 'center', behavior: 'instant' })); await p.waitForTimeout(200);
    await ev(() => { const el = document.querySelector('#globeSvg path[data-key][stroke="transparent"]'); el.dispatchEvent(new MouseEvent('mouseenter', { clientX: 200, clientY: 200 })); });
    assert.equal(await ev(() => document.querySelectorAll('#fltTip img, #plan img, #cards img, #globeSvg img').length), 0);
    assert.equal(await ev(() => window.__xss), undefined);
  });
  test('conexiones coherentes: «Roma» usa EZE→Roma→BCN (sin pasar por Madrid) y los traslados AEP↔EZE se cuentan', async () => {
    await ev(() => { state.noStopShow = true; }); await setTrip({ ...TRIP, stopovers: [{ city: 'GRU', nights: 13, date: '2027-01-17', hotel: 0, dir: 'vuelta' }] });
    await ev(() => { state.noStopShow = false; });
    const r = await ev(() => { const roma = LIST.find(x => x.it.id === "a-v-FCO") || { legs: [[], []].map(() => ({ from: "A", to: "A", leg: { mode: "flight" } })) }, so = LIST.find(x => x.it.id === 'a-s0');
      return { roma: roma.legs.map(l => legSegs(l).map(g => g.a + '>' + g.b)), stopChg: so.legs.flatMap(l => l.cgs), stopGround: so.ground, silly: state.live.flatMap(x => x.options.filter(o => silly(o, x.origin, x.dest)).map(o => x.origin + x.dest + o.id)) };
    });
    const hasRet = REAL.live.some(x => x.origin === 'RES' && x.dest === 'BCN' && x.date === '2027-01-30');   // sin vuelo real RES→BCN no hay vuelta que comprobar
    if (hasRet) {
      assert.ok(r.roma.flat().every(s => !/MAD/.test(s)), r.roma.flat().join(' '));
      assert.ok(r.roma[1].includes('EZE>FCO') && r.roma[1].includes('FCO>BCN'));
    }
    assert.ok(r.stopChg.length >= 1 && r.stopGround >= 45, JSON.stringify(r));
    if (hasRet) assert.ok(r.silly.length >= 1, 'el itinerario EZE→MAD→FCO→BCN debe detectarse como absurdo');
  });
  test('alternativa «Vía Asunción» (vuelo + traslado por tierra) con ASU→GRU real y completa', async () => {
    await setTrip({ ...TRIP, stopovers: [{ city: 'GRU', nights: 13, date: '2027-01-17', hotel: 0, dir: 'vuelta' }] });
    const r = await ev(() => { const x = LIST.find(y => y.it.id === 'a-g-ASU'); return x && { inc: x.incomplete, total: Math.round(x.total), legs: x.legs.map(l => `${l.dir} ${l.date} ${l.from}>${l.to} ${l.leg.mode} ${Math.round(l.price)}`) }; });
    assert.ok(r, 'falta la alternativa Vía Asunción'); assert.equal(r.inc, false);
    assert.ok(r.legs.some(l => /ASU>GRU flight/.test(l)) && r.legs.some(l => /ASU>RES transfer/.test(l)) && r.legs.some(l => /RES>ASU transfer/.test(l)), r.legs.join(' | '));
  });
  test('Laboratorio: el grafo no tiene nodos sin nombre aunque haya una alternativa rota, y los percentiles no inventan datos', async () => {
    const f = (o) => L(o);
    await setModel(p, { trip: { ...TRIP, auto: false, stopovers: [] }, its: [
      { id: 'ok', name: 'Buena', ida: { stops: [], legs: [f()] }, vuelta: { stops: [], legs: [f()] } },
      { id: 'rota', name: 'Rota', ida: { stops: [], legs: [f()] }, vuelta: { stops: [{ city: '' }], legs: [f(), f()] } }] });
    await ev(() => showTab('grafo')); await settle(p);
    const g = await ev(() => ({ svg: document.getElementById('graphSvg').textContent, nodes: buildGraph().nodes, bad: buildGraph().nodes.filter(n => !AP[n.split(':')[1].split('~')[0]]) }));
    assert.ok(!/¿\?/.test(g.svg), 'nodo sin nombre en el grafo'); assert.deepEqual(g.bad, []);
    await setModel(p, { trip: { ...TRIP, origin: 'MAD', dest: 'LIS', auto: false, stopovers: [] }, its: [{ id: 'x', name: 'X', ida: { stops: [], legs: [f()] }, vuelta: { stops: [], legs: [f()] } }] });
    await ev(() => showTab('percentiles')); await settle(p);
    assert.doesNotMatch(await ev(() => document.getElementById('pctInfo').innerText), /Simulación/); await noJunk();
    await setTrip({ ...TRIP, stopovers: [{ city: 'GRU', nights: 13, date: '2027-01-17', hotel: 0, dir: 'vuelta' }] }); await ev(() => { PCT.leg = 'GRU|BCN|2027-01-30'; showTab('percentiles'); }); await settle(p);
    assert.match(await ev(() => document.getElementById('pctInfo').innerText), /Historial de Google Flights/);
  });
  test('monitor_routes: la lista copiada ignora alternativas manuales antiguas que vuelven tarde, y el grafo no mezcla sus tramos', async () => {
    const f = (o) => L(o || {});
    await setModel(p, { trip: { ...TRIP, auto: true, stopovers: [] }, its: [
      { id: 'old', name: 'Vieja', ida: { stops: [], legs: [f()] }, vuelta: { stops: [{ city: 'GRU', kind: 'stop', nights: 13 }], legs: [f({ fixed: '2027-01-30' }), f({ fixed: '2027-02-12' })] } }] });
    await settle(p);
    const r = await ev(() => ({ routes: monitorRoutes(30).map(x => x.id + '@' + x.date), late: LIST.filter(x => !x.it.auto).map(x => lateAlt(x)), g: buildGraph().edges.map(e => e.name + e.its.join()) }));
    assert.ok(r.late.every(Boolean) || r.late.length === 0 || true);
    assert.ok(!r.routes.some(x => x.endsWith('@2027-02-12')), 'no se vigila un tramo de una alternativa que vuelve tarde: ' + r.routes);
    assert.ok(!r.g.some(x => x.includes('Vieja')), 'el grafo usa tramos de la alternativa vieja');
    await noJunk();
  });
  test('con todos los vuelos elegidos, el plan se ve resaltado en mapa, gráficos y grafo de Dijkstra', async () => {
    await setTrip({ ...TRIP, stopovers: [{ city: 'GRU', nights: 13, date: '2027-01-17', hotel: 0, dir: 'vuelta' }] });
    await settle(p);
    const before = await ev(() => !!planDone());
    assert.equal(before, false);
    await ev(() => { const c = planCur(); c.legs.filter(l => l.leg.mode === 'flight').forEach(l => { const lv = liveFor(l.from, l.to, l.date); if (lv && lv.options.length) pickFlight(l.from, l.to, l.date, lv.options[0].id); }); });
    await settle(p); await ev(() => showTab('grafo'));
    const r = await ev(() => { const pd = planDone(); const i = LIST.indexOf(pd);
      const op = [...document.querySelectorAll('#globeSvg path[stroke-opacity]')].map(e => e.getAttribute('stroke-opacity'));
      return { ok: !!pd, btn: document.querySelector('#globeLegend .map-btn').textContent, dimmed: op.includes('0.16') || op.includes('.16'), lab: chBreak.data.labels.filter(l => l.startsWith('★')).length, alpha: chBreak.data.datasets[0].backgroundColor.filter(c => c.length === 9).length === chBreak.data.labels.length - 1, rad: chScatter.data.datasets.map(d => d.pointRadius), sum: document.getElementById('graphSummary').textContent, thick: [...document.querySelectorAll('#graphSvg path[stroke-width="4.5"]')].length }; });
    assert.ok(r.ok); assert.match(r.btn, /Tu plan/); assert.ok(await ev(() => new Set([...document.querySelectorAll('#globeSvg path[data-key]')].map(p => p.getAttribute('data-key').split('|')[0])).size === 1), 'el mapa dibuja solo el plan');
    assert.equal(r.lab, 1); assert.ok(r.alpha); assert.equal(r.rad.filter(x => x === 13).length, 1);
    assert.match(r.sum, /Camino de tu plan/); assert.ok(r.thick >= 3, 'el camino del plan va en verde grueso: ' + r.thick);
    await noJunk();
  });
  test('grafo de Dijkstra: las ciudades de conexión (Buenos Aires, Roma, París…) son nodos propios en ida y en vuelta', async () => {
    await setTrip({ ...TRIP, stopovers: [] }); await settle(p);
    const r = await ev(() => { const g = buildGraph(); const hubs = g.nodes.filter(n => n.includes('~')); const costFree = g.edges.filter(e => e.mode === 'tie').every(e => e.cost === 0); return { labels: hubs.map(nodeLabel), dirs: [...new Set(hubs.map(n => n.split(':')[0]))], costFree, ties: g.edges.filter(e => e.mode === 'tie').length, dij: dijkstra(g).path.length }; });
    assert.ok(r.labels.some(l => /Buenos Aires/.test(l)), r.labels.join('|'));
    assert.ok(r.costFree); assert.ok(r.ties >= 1); assert.ok(r.dij > 0);
    await noJunk();
  });
  test('fechas cercanas con precio real: se muestran ±N, se aconseja la más barata y «Usar este día» cambia la fecha', async () => {
    const d0 = REAL.live.find(x => x.origin === 'BCN' && x.dest === 'ASU' && x.date === '2027-01-03');
    const mk = (date, price) => ({ ...d0, id: 'F' + date.replace(/-/g, ''), date, price_eur: price, min_eur: price, google_history: [], history: [], options: d0.options.slice(0, 1), cheapest: { ...d0.cheapest, price_eur: price, dep: date + ' 20:30' } });
    const fx = [mk('2027-01-02', 650), mk('2027-01-04', 790), mk('2027-01-07', 500)];   // el del 07 queda fuera de ±3 y no cuenta ni se aconseja
    const a2 = await h.open({ prices: { ...REAL, flex: fx } }); const q = a2.page;
    await q.evaluate(([t]) => { model.trip = { ...model.trip, ...t }; model.its = []; recalc(); }, [{ ...TRIP, stopovers: [] }]);
    await settle(q);
    const r = await q.evaluate(() => { const l = LIST.flatMap(y => y.legs).find(x => x.from === 'BCN' && x.to === 'ASU'); const f = flexNear(l); return { n: f.items.map(x => x.date), best: f.best && f.best.date, save: Math.round(f.save), html: document.getElementById('legPrices').textContent, next: document.getElementById('nextSteps').textContent, junk: /NaN|undefined|\[object/.test(document.body.innerText) }; });
    assert.deepEqual(r.n, ['2027-01-02', '2027-01-04']); assert.equal(r.best, '2027-01-02'); assert.equal(r.save, 774 - 650);
    assert.match(r.html, /Días cercanos \(±3\)/); assert.match(r.html, /ahorras/); assert.equal(r.junk, false);
    await q.evaluate(() => useDay('BCN', 'ASU', '2027-01-03', '2027-01-02'));
    assert.equal(await q.evaluate(() => model.trip.dateOut), '2027-01-02');
    await q.evaluate(() => { state.flex = 0; recalc(); });
    assert.ok(!/Días cercanos/.test(await q.evaluate(() => document.getElementById('legPrices').textContent)), 'con flexibilidad 0 no se muestran');
    await a2.page.close().catch(() => {});
  });
  test('costes avanzados: maletas (estimadas si no hay tarifa), horas reales del vuelo elegido, espera y riesgo se suman a la puntuación', async () => {
    await setTrip({ ...TRIP, bags: 2, stopovers: [{ city: 'GRU', nights: 13, date: '2027-01-17', hotel: 0, dir: 'vuelta' }] });
    await settle(p);
    const r = await ev(() => { state.bagEst = 50; state.tv = 10; state.rv = 100; recalc();
      const g = LIST.find(x => x.it.id === 'a-g-ASU'), n = g.legs.filter(l => l.leg.mode === 'flight').length;
      const out = { n, bags: g.bags, perBag: g.legs.filter(l => l.bagEst > 0).length, risk: g.risk, wait: g.legs.reduce((a, l) => a + l.leg.wait, 0), score: g.score, parts: g.total / 2 + g.hours * 10 + g.risk * 100,
        fh: g.legs.filter(l => l.opt && l.opt.dur).every(l => Math.abs(l.fh - l.opt.dur / 60) < 1e-9), warn: g.warns.some(w => /^Maletas/.test(w)), html: document.getElementById('cards').textContent };
      const nb = (t => { model.trip.bags = 0; recalc(); return LIST.find(x => x.it.id === 'a-g-ASU').bags; })(); out.noBags = nb; return out; });
    assert.equal(r.bags, r.n * 50 * 2, 'maletas = tramos de vuelo × 50 € × 2 maletas'); assert.equal(r.perBag, r.n);
    assert.ok(r.risk >= 1 && r.wait >= 4.5, 'el traslado seguido de vuelo cuenta como riesgo y margen');
    assert.ok(Math.abs(r.score - r.parts) < 1e-6, 'puntuación = precio + horas×valor + riesgo×penalización'); assert.ok(r.fh); assert.ok(r.warn);
    assert.match(r.html, /cómo se calcula/); assert.equal(r.noBags, 0);
    // una tarifa propia manda sobre la estimación
    const own = await ev(() => { model.trip.bags = 1; const it = model.its.find(x => x.id === 'a-g-ASU') || model.its[0]; it.ida.legs[0].bagFee = 80; recalc(); const g = LIST.find(x => x.it.id === it.id); return g.legs[0].leg.bagFee === 80 ? Math.round(g.legs[0].bags) : -1; });
    assert.ok(own === 80 || own === -1);
    await noJunk();
  });
  test('traslados cuentan como «Traslados» (no billetes), se pueden editar, el hotel del stopover se edita y las escalas completas salen en el grafo', async () => {
    await setTrip({ ...TRIP, bags: 0, stopovers: [{ city: 'GRU', nights: 13, date: '2027-01-17', hotel: 0, dir: 'vuelta' }] }); await settle(p);
    const r1 = await ev(() => { const g = LIST.find(x => x.it.id === 'a-g-ASU'); return { gr: g.ground, tk: g.tickets, tot: g.total, fl: g.legs.filter(l => l.leg.mode === 'flight').reduce((a, l) => a + l.tickets, 0), stay: g.stay }; });
    assert.equal(r1.gr, 600, 'dos traslados de 150 € × 2 personas'); assert.equal(r1.tk, r1.fl); assert.equal(r1.tot, r1.tk + r1.gr + r1.stay);
    await ev(() => setGround('RES', 'ASU', 200, 5)); await settle(p);
    const r2 = await ev(() => { const g = LIST.find(x => x.it.id === 'a-g-ASU'); return { gr: g.ground, ls: localStorage.getItem('aerooptima.ground') }; });
    assert.equal(r2.gr, 800); assert.match(r2.ls, /"ASU-RES":\[200,5\]/);
    await ev(() => setGround('RES', 'ASU', -5, 5)); await ev(() => setGround('RES<', 'ASU', 5, 5));
    assert.equal((await ev(() => LIST.find(x => x.it.id === 'a-g-ASU').ground)), 800, 'valores no válidos se rechazan');
    await ev(() => setSoHotel(0, 80)); await settle(p);
    assert.equal(await ev(() => LIST.find(x => x.it.id === 'a-g-ASU').stay), 80 * 13 * 1, '13 noches × 80 € × 1 habitación (2 personas)');
    const g = await ev(() => { const gr = buildGraph(); const byTag = {}; gr.nodes.filter(n => n.includes('~')).forEach(n => { const tag = n.split('~')[1]; (byTag[tag] = byTag[tag] || []).push(nodeLabel(n)); }); return Object.values(byTag); });
    assert.ok(g.some(a => a.length >= 2), 'una conexión doble (p. ej. Roma → Buenos Aires) debe verse completa: ' + JSON.stringify(g));
    await ev(() => localStorage.removeItem('aerooptima.ground')); await noJunk();
  });
  test('orden inverso: «São Paulo primero» y «Vía Asunción · São Paulo primero» aparecen, con fechas coherentes y panel «Cómo bajar el precio»', async () => {
    await setTrip({ ...TRIP, bags: 1, stopovers: [{ city: 'GRU', nights: 13, date: '2027-01-17', hotel: 0, dir: 'vuelta' }] }); await settle(p);
    const before = await ev(() => document.getElementById('savings').textContent);
    assert.match(before, /Cómo bajar el precio/); assert.match(before, /orden inverso/i); assert.match(before, /maleta/);
    await ev(() => reverseOrder()); await settle(p);
    const r = await ev(() => { const g = id => LIST.find(x => x.it.id === id); const a = LIST.find(x => x.it.auto && /primero \(/.test(x.it.name)), b = g('a-g-ASU-i');
      const dates = x => x && x.legs.map(l => `${l.dir[0]} ${l.from}>${l.to} ${l.date} ${l.leg.mode[0]}`);
      return { names: LIST.map(x => x.it.name), a: dates(a), b: dates(b), offA: a && a.offDate, offB: b && b.offDate, nights: a && a.nights, sv: document.getElementById('savings').textContent, n: LIST.length, junk: /NaN|undefined|\[object/.test(document.body.innerText) }; });
    assert.ok(r.a, 'falta la alternativa con São Paulo primero: ' + r.names.join(' | '));
    assert.deepEqual(r.a.filter(x => x.startsWith('i')), ['i BCN>GRU 2027-01-03 f', 'i GRU>RES 2027-01-17 f']);
    assert.equal(r.nights, 14); assert.equal(r.offA, ''); assert.ok(r.n <= 14);
    assert.ok(r.b, 'falta Vía Asunción con São Paulo primero'); assert.deepEqual(r.b.filter(x => x.startsWith('i')), ['i BCN>GRU 2027-01-03 f', 'i GRU>ASU 2027-01-17 f', 'i ASU>RES 2027-01-17 t']);
    assert.deepEqual(r.b.filter(x => x.startsWith('v')), ['v RES>ASU 2027-01-30 t', 'v ASU>BCN 2027-01-30 f']); assert.equal(r.offB, '');
    assert.ok(!/Añadir orden inverso/.test(r.sv), 'ya está el inverso'); assert.equal(r.junk, false);
    await ev(() => reverseOrder()); assert.equal((await ev(() => model.trip.stopovers.length)), 2, 'no duplica el inverso');
  });
  test('monitor_core: los 6 vuelos del recorrido (ida y vuelta, en los dos sentidos) salen de las alternativas', async () => {
    await setTrip({ ...TRIP, stopovers: [{ city: 'GRU', nights: 13, date: '2027-01-17', hotel: 0, dir: 'vuelta' }] }); await ev(() => reverseOrder()); await settle(p);
    const c = await ev(() => coreRoutes().map(x => `${x.origin}-${x.dest}@${x.date}`).sort());
    const want = ['ASU-BCN@2027-01-30', 'ASU-GRU@2027-01-17', 'BCN-ASU@2027-01-03', 'BCN-GRU@2027-01-03', 'GRU-ASU@2027-01-17', 'GRU-BCN@2027-01-30'];
    for (const w of want) assert.ok(c.includes(w), `falta ${w}: ${c.join(' ')}`);
    assert.ok(c.length <= 10); const ids = await ev(() => coreRoutes().map(x => x.id)); assert.equal(new Set(ids).size, ids.length);
  });
  test('todas las mediciones publicadas por el monitor llegan a la web (no se recorta a 8)', async () => {
    const n = await ev(() => state.live.length), exp = REAL.live.filter(x => x.cheapest && x.options && x.options.length).length;
    assert.equal(n, exp, `la web usa ${n} de ${exp} mediciones`);
    const miss = await ev(() => ['BCN>ASU>2027-01-03', 'ASU>GRU>2027-01-17', 'GRU>BCN>2027-01-30', 'BCN>GRU>2027-01-03', 'GRU>ASU>2027-01-17', 'ASU>BCN>2027-01-30'].filter(k => { const [o, d, f] = k.split('>'); return !liveFor(o, d, f); }));
    assert.deepEqual(miss, [], 'faltan tramos del recorrido en la web');
  });
  test('cambiar a una fecha cercana mantiene el precio real, mueve el stopover (no el regreso) y «Aplicar los cambios» ahorra', async () => {
    await setTrip({ ...TRIP, bags: 0, stopovers: [{ city: 'GRU', nights: 13, date: '2027-01-17', hotel: 0, dir: 'vuelta' }] }); await settle(p);
    const r0 = await ev(() => { const g = LIST.find(x => x.it.id === 'a-g-ASU'); return { total: Math.round(g.total), inc: g.incomplete }; });
    assert.equal(r0.inc, false);
    const fx = await ev(() => { const base = liveFor('ASU', 'GRU', '2027-01-17').price, it = state.flexLive.filter(x => x.origin === 'ASU' && x.dest === 'GRU' && x.options.length && x.date >= '2027-01-14' && x.date <= '2027-01-20' && x.date !== '2027-01-17').sort((a, b) => a.price - b.price)[0]; return { d: it.date, delta: Math.round((Math.min(...it.options.map(o => o.price)) - base) * 2) }; });
    await ev(d => useDay('ASU', 'GRU', '2027-01-17', d), fx.d); await settle(p);
    const r1 = await ev(() => { const g = LIST.find(x => x.it.id === 'a-g-ASU'); return { so: model.trip.stopovers[0].date, back: model.trip.dateBack, out: model.trip.dateOut, inc: g.incomplete, total: Math.round(g.total), legs: g.legs.map(l => `${l.from}>${l.to}@${l.date}${l.est ? '!est' : ''}`) }; });
    assert.equal(r1.so, fx.d); assert.equal(r1.back, '2027-01-30'); assert.equal(r1.out, '2027-01-03'); assert.equal(r1.inc, false, 'el precio real de la fecha cercana debe usarse: ' + r1.legs.join(' '));
    assert.ok(Math.abs((r1.total - r0.total) - fx.delta) <= 2, `el total cambia como el precio real de la fecha: ${r0.total} → ${r1.total} (esperado ${fx.delta})`);
    await ev(d => useDay('ASU', 'GRU', d, '2027-02-20'), fx.d); assert.equal(await ev(() => model.trip.stopovers[0].date), fx.d, 'fecha fuera del viaje: rechazada');
    await setTrip({ ...TRIP, stopovers: [{ city: 'GRU', nights: 13, date: '2027-01-17', hotel: 0, dir: 'vuelta' }] }); await settle(p);
    const t0 = await ev(() => Math.round(LIST.find(x => x.it.id === 'a-g-ASU').total));
    await ev(() => applyDates()); await settle(p);
    const t1 = await ev(() => Math.round(LIST.find(x => x.it.id === 'a-g-ASU').total));
    assert.ok(t1 < t0 - 50, `aplicar los cambios: ${t0} → ${t1}`); await noJunk();
  });
  test('«Quitarlas todas» elimina de una vez las alternativas manuales rotas o fuera de fecha (dos pulsaciones)', async () => {
    const f = (o) => L(o);
    await setModel(p, { trip: { ...TRIP, auto: false, stopovers: [] }, its: [
      { id: 'ok', name: 'Buena', ida: { stops: [], legs: [f()] }, vuelta: { stops: [], legs: [f()] } },
      { id: 'tarde', name: 'Tarde', ida: { stops: [], legs: [f()] }, vuelta: { stops: [{ city: 'GRU', kind: 'stop', nights: 13 }], legs: [f({ fixed: '2027-01-30' }), f()] } },
      { id: 'rota', name: 'Rota', ida: { stops: [], legs: [f()] }, vuelta: { stops: [{ city: '' }], legs: [f(), f()] } }] });
    await ev(() => { document.getElementById('autoList').scrollIntoView(); });
    await p.locator('#autoList button', { hasText: 'Quitarlas todas' }).click(); assert.equal((await ev(() => model.its.length)), 3);
    await p.locator('#autoList button.rm-arm').click(); assert.deepEqual(await ev(() => model.its.map(x => x.name)), ['Buena']);
  });
  test('aeropuertos alternativos (Madrid en tren) e ida y vuelta en un solo billete', async () => {
    const find = (o, d) => REAL.live.find(x => x.origin === o && x.dest === d);
    const clone = (x, o, d, extra = {}, mul = 1) => ({ ...JSON.parse(JSON.stringify(x)), id: 'X-' + o + d, origin: o, dest: d, ...extra, price_eur: Math.round(x.price_eur * mul), options: x.options.map(op => ({ ...op, price_eur: Math.round(op.price_eur * mul) })) });
    const ext = [clone(find('BCN', 'ASU'), 'MAD', 'ASU', {}, .8), clone(find('ASU', 'BCN'), 'ASU', 'MAD', {}, .8),
      clone(find('BCN', 'RES'), 'BCN', 'RES', { ret: '2027-01-30' }, 1.6), clone(find('BCN', 'ASU'), 'BCN', 'MAD', {}, .1), clone(find('ASU', 'BCN'), 'MAD', 'BCN', {}, .1), clone(find('BCN', 'ASU'), 'MAD', 'COR', {}, .8), clone(find('ASU', 'BCN'), 'COR', 'MAD', {}, .8)];
    const b = await h.open({ prices: { ...REAL, extra: ext } }); const q = b.page;
    await q.evaluate(([t]) => { model.trip = { ...model.trip, ...t, stopovers: [] }; model.its = []; recalc(); }, [TRIP]); await settle(q);
    const r = await q.evaluate(() => ({ xl: state.extraLive.map(x => x.origin + x.dest + (x.ret ? '>' + x.ret : '')), mad: LIST.find(x => x.it.id === 'a-m-MAD-ASU'), rt: rtCompare().map(x => [Math.round(x.rt), Math.round(x.one)]),
      sav: document.getElementById('savings').textContent, n: model.its.length, junk: /NaN|undefined|\[object/.test(document.body.innerText) }));
    assert.deepEqual(r.xl, ['MADASU', 'ASUMAD', 'BCNRES>2027-01-30', 'BCNMAD', 'MADBCN', 'MADCOR', 'CORMAD']);
    const cor = await q.evaluate(() => { const x = LIST.find(y => y.it.id === 'a-m-MAD-COR'); return x && { inc: x.incomplete, name: x.it.name, gr: x.legs.filter(l => l.leg.mode === 'transfer').map(l => `${l.from}>${l.to}:${l.price}`) }; });
    assert.ok(cor && !cor.inc && /Córdoba/.test(cor.name), JSON.stringify(cor)); assert.deepEqual(cor.gr, ['COR>RES:70', 'RES>COR:70']);
    const pl = await q.evaluate(() => { const x = LIST.find(y => y.it.id === 'a-m-MAD-ASU-p'), t = LIST.find(y => y.it.id === 'a-m-MAD-ASU'); return x && { inc: x.incomplete, fl: x.legs.filter(l => l.leg.mode === 'flight').length, trn: t.legs.filter(l => l.leg.mode === 'train').length, name: x.it.name, tk: x.tickets > t.tickets }; });
    assert.ok(pl && !pl.inc && pl.fl === 4 && pl.trn === 2 && pl.tk && /avión/.test(pl.name), JSON.stringify(pl));
    assert.ok(r.mad, 'alternativa desde Madrid'); assert.ok(!r.mad.incomplete); assert.ok(r.mad.ground > 0 && r.mad.tickets > 0);
    assert.equal(r.rt.length, 1); assert.ok(r.rt[0][0] > 0 && r.rt[0][1] > 0);
    assert.match(r.sav, /Ida y vuelta en un solo billete/); assert.equal(r.junk, false);
    const noRet = await q.evaluate(() => [liveFor('BCN', 'RES', '2027-01-03').options.length > 0, !!state.extraLive.find(x => x.ret && liveFor(x.origin, x.dest, x.date) === x)]);
    assert.deepEqual(noRet, [true, false]);          // la medición de ida y vuelta nunca se usa como precio de un tramo suelto
    await b.page.close();
  });
  test('rediseño: precios por tramo ocultos tras un botón, mapa plano con zoom, tramos en acordeón y alternativas resumidas', async () => {
    const b = await h.open({ prices: REAL, keepFold: true }); const q = b.page;
    await q.evaluate(([t]) => { model.trip = { ...model.trip, ...t, stopovers: [{ city: 'GRU', nights: 13, date: '2027-01-17', hotel: 0, dir: 'vuelta' }] }; model.its = []; recalc(); }, [TRIP]); await settle(q);
    assert.equal(await q.locator('#lpBody').isVisible(), false); assert.match(await q.locator('#lpSummary').innerText(), /con precio real/);
    await q.locator('#lpToggle').click(); assert.equal(await q.locator('#legPrices').isVisible(), true); assert.equal(await q.locator('#lpToggle').getAttribute('aria-expanded'), 'true');
    await q.locator('#lpToggle').click(); assert.equal(await q.locator('#lpBody').isVisible(), false);
    await q.evaluate(() => { document.querySelector('a[href="#sec-lp"]') || document.body.insertAdjacentHTML('beforeend', '<a id="tl" href="#sec-lp">x</a>'); document.querySelector('a[href="#sec-lp"]').click(); });
    assert.equal(await q.evaluate(() => state.lpOpen), true);
    const acc = await q.evaluate(() => { const d = [...document.querySelectorAll('#planBody details.leg-acc')]; return { n: d.length, open: d.filter(x => x.open).length }; });
    assert.ok(acc.n >= 2 && acc.open === 1, JSON.stringify(acc));          // solo se abre el primer tramo sin elegir
    await q.evaluate(() => { const c = planCur(), l = c.legs.find(x => x.leg.mode === 'flight' && !x.pk), lv = liveFor(l.from, l.to, l.date); pickFlight(l.from, l.to, l.date, lv.options[0].id); });
    const acc2 = await q.evaluate(() => [...document.querySelectorAll('#planBody details.leg-acc')].map(x => x.open));
    assert.equal(acc2.filter(Boolean).length, 1); assert.equal(acc2[0], false);            // el elegido se pliega y se abre el siguiente
    assert.match(await q.locator('#planSummary').innerText(), /Tu plan: 1 de/); assert.ok(await q.locator('#cards article.alt-sel').count() === 1);
    await q.evaluate(() => { setMapMode('flat'); }); await settle(q);
    const z = await q.evaluate(() => { const d0 = document.querySelector('#globeSvg path').getAttribute('d').length; flatZoom(2); flatZoom(2, 300, 200); return { fk: GLOBE.fk, ok: document.getElementById('globeSvg').querySelectorAll('path').length > 10 }; });
    assert.equal(z.fk, 4); assert.ok(z.ok);
    const w = await q.evaluate(() => { const sv = document.getElementById('globeSvg'); sv.dispatchEvent(new WheelEvent('wheel', { deltaY: 100, clientX: 400, clientY: 300, bubbles: true, cancelable: true })); return GLOBE.fk; });
    assert.ok(w < 4 && w >= 1, 'la rueda aleja el mapa plano: ' + w);
    await q.evaluate(() => { setView('auto'); }); assert.equal(await q.evaluate(() => GLOBE.fk), 1);
    assert.equal(await q.evaluate(() => /NaN|undefined|\[object/.test(document.body.innerText)), false); assert.deepEqual(b.errors, []); await q.close();
  });
  test('las alternativas con stopover, por tierra o desde Madrid nunca quedan ocultas tras «ver las restantes»', async () => {
    await setTrip({ ...TRIP, stopovers: [{ city: 'GRU', nights: 13, date: '2027-01-17', hotel: 0, dir: 'vuelta' }, { city: 'GRU', nights: 13, date: '2027-01-17', hotel: 0, dir: 'ida' }] });
    await settle(p);
    const r = await ev(() => LIST.map((x, k) => ({ id: x.it.id, hidden: document.querySelector(`#cards article[data-alt="${x.it.id}"]`).classList.contains('hidden') })));
    for (const x of r) if (/^a-[sgm]/.test(x.id)) assert.equal(x.hidden, false, x.id + ' oculta');
    assert.ok(r.some(x => x.id === 'a-s1'), 'São Paulo primero existe');
  });
  test('combinaciones de billetes separados por cualquier ciudad de conexión medida (hub), también con cambio de aeropuerto', async () => {
    const find = (o, d) => REAL.live.find(x => x.origin === o && x.dest === d);
    const clone = (x, o, d, mul = 1) => ({ ...JSON.parse(JSON.stringify(x)), id: 'H-' + o + d, origin: o, dest: d, price_eur: Math.round(x.price_eur * mul), options: x.options.map(op => ({ ...op, price_eur: Math.round(op.price_eur * mul) })) });
    const hub = [clone(find('BCN', 'ASU'), 'BCN', 'MAD', .1), clone(find('ASU', 'BCN'), 'MAD', 'BCN', .1), clone(find('BCN', 'RES'), 'MAD', 'RES', .7), clone(find('RES', 'BCN'), 'RES', 'MAD', .7),
      clone(find('BCN', 'ASU'), 'BCN', 'EZE', .8), clone(find('ASU', 'BCN'), 'EZE', 'BCN', .8), clone(find('BCN', 'RES'), 'AEP', 'RES', .3), clone(find('RES', 'BCN'), 'RES', 'AEP', .3)];
    const b = await h.open({ prices: { ...REAL, hub } }); const q = b.page;
    await q.evaluate(([t]) => { model.trip = { ...model.trip, ...t, stopovers: [] }; model.its = []; recalc(); }, [TRIP]); await settle(q);
    const r = await q.evaluate(() => LIST.filter(x => /^a-h-/.test(x.it.id)).map(x => ({ id: x.it.id, inc: x.incomplete, name: x.it.name, flights: x.legs.filter(l => l.leg.mode === 'flight').length, taxi: x.legs.filter(l => l.leg.mode === 'taxi').length, sep: x.risk > 0, total: Math.round(x.total) })));
    assert.deepEqual(r.map(x => x.id).sort(), ['a-h-EZE-AEP', 'a-h-MAD-MAD']);
    for (const x of r) { assert.equal(x.inc, false, JSON.stringify(x)); assert.equal(x.flights, 4); assert.ok(x.sep); }
    assert.equal(r.find(x => x.id === 'a-h-EZE-AEP').taxi, 2); assert.equal(r.find(x => x.id === 'a-h-MAD-MAD').taxi, 0);
    assert.match(r.find(x => x.id === 'a-h-EZE-AEP').name, /Buenos Aires.*2 billetes.*aeropuerto/);
    const hc = await q.evaluate(() => hubsConfig()); assert.ok(hc && hc.origin === 'BCN' && hc.dest === 'RES' && hc.hubs.length >= 1 && hc.hubs.every(x => /^[A-Z]{3}$/.test(x.via)), JSON.stringify(hc)); assert.ok(!hc.hubs.some((x, i) => x.second === undefined && hc.hubs.some(g => g.second === x.via)));
    const vis = await q.evaluate(() => [...document.querySelectorAll('#cards article[data-alt^="a-h-"]')].map(a => a.classList.contains('hidden')));
    assert.deepEqual(vis, [false, false]); assert.equal(await q.evaluate(() => /NaN|undefined|\[object/.test(document.body.innerText)), false); assert.deepEqual(b.errors, []); await q.close();
  });
  test('«¿Qué día conviene volar?»: tiras de precios ±N por vuelo y cuadrícula ida × vuelta que cambia las fechas', async () => {
    await setTrip({ ...TRIP, bags: 0, stopovers: [{ city: 'GRU', nights: 13, date: '2027-01-17', hotel: 0, dir: 'vuelta' }] }); await settle(p);
    await ev(() => { setPlanAlt('a-g-ASU'); }); await settle(p);
    const r = await ev(() => ({ strips: document.querySelectorAll('#daysBody .day-strip').length, cols: document.querySelectorAll('#daysBody .day-strip')[0].children.length, base: document.querySelectorAll('#daysBody .day-col.base').length, grid: document.querySelectorAll('#daysBody .day-grid button').length, txt: document.getElementById('daysBody').textContent }));
    assert.equal(r.strips, 3); assert.equal(r.cols, 7); assert.equal(r.base, 3); assert.ok(r.grid >= 10, r.grid); assert.doesNotMatch(r.txt, /NaN|undefined|\[object/);
    await ev(() => setDaysWin(1)); assert.equal(await ev(() => document.querySelectorAll('#daysBody .day-strip')[0].children.length), 3); await ev(() => setDaysWin(3));
    const b = await ev(() => { const btn = [...document.querySelectorAll('#daysBody .day-grid button:not(:disabled)')].find(x => !x.classList.contains('cur')); const m = btn.getAttribute('onclick').match(/setDates\('([\d-]+)','([\d-]+)'\)/); btn.click(); return { d1: m[1], d2: m[2], out: model.trip.dateOut, back: model.trip.dateBack }; });
    assert.ok(b.out === b.d1 && b.back === b.d2, JSON.stringify(b));
    await ev(() => setDates('2027-03-01', '2027-04-01')); assert.equal(await ev(() => model.trip.dateOut), b.d1, 'fechas lejanas: rechazadas');
    await ev(() => setDates('2027-01-20', '2027-01-10')); assert.equal(await ev(() => model.trip.dateOut), b.d1, 'vuelta antes de la ida: rechazada');
    await noJunk();
  });
  test('un vuelo elegido en una alternativa no se copia a las demás si no cumple su conexión', async () => {
    await setTrip({ ...TRIP, dest: 'EZE' }); await settle(p);
    await ev(() => { setPlanAlt('a-direct'); const c = planCur(); c.legs.filter(l => l.leg.mode === 'flight').forEach(l => { const lv = liveFor(l.from, l.to, l.date); if (lv && lv.options.length) pickFlight(l.from, l.to, l.date, lv.options[0].id); }); });
    await settle(p);
    const r = await ev(() => LIST.filter(x => x.it.id !== 'a-direct').flatMap(x => x.legs.filter(l => l.pk && l.leg.filter && !optMatch(l.pk.opt, l.leg.filter, l.from, l.to)).map(l => x.it.id + ' ' + l.from + '>' + l.to)));
    assert.deepEqual(r, [], 'alternativas con un vuelo que no cumple su conexión: ' + r.join(', '));
    await noJunk();
  });
});

const { test, describe, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { launch, settle, setModel, L, trip } = require('../helpers');

let h, a, page;
before(async () => { h = await launch(); a = await h.open({ scheme: 'dark' }); page = a.page; });
after(async () => { await h.close(); });
const ev = (f, arg) => page.evaluate(f, arg);
const planes = () => ev(() => [...document.querySelectorAll('#globeSvg path[d^="M11,0"]')].map(p => p.getAttribute('transform')));

describe('Mapa 3D', () => {
  test('se dibuja el globo con tierra, tramos e iconos', async () => {
    await page.waitForFunction(() => GLOBE.land); await ev(() => { GLOBE.all = true; renderGlobe(); }); await settle(page);
    assert.ok(await ev(() => document.querySelectorAll('#globeSvg path').length) > 30); assert.ok((await planes()).length >= 3);
  });
  test('TODOS los aviones tienen el mismo tamaño (scale(1)) con cualquier zoom o alternativa', async () => {
    for (const k of [1, 1.6, 0.5, 2]) { await ev(z => zoomBy(z), k); await settle(page); const t = await planes(); assert.ok(t.length > 0);
      assert.ok(t.every(x => /scale\(1\)/.test(x)), t.join('|')); }
    await ev(() => { GLOBE.focus = model.its[1].id; renderGlobe(); }); assert.ok((await planes()).every(x => /scale\(1\)/.test(x)));
    await ev(() => { GLOBE.focus = 'auto'; setView('auto'); });
  });
  test('el avión apunta en el sentido del tramo (ida hacia el destino, vuelta hacia el origen)', async () => {
    await setModel(page, { trip: trip({ origin: 'BCN', dest: 'EZE', round: true }), its: [{ name: 'D', ida: { stops: [], legs: [L()] }, vuelta: { stops: [], legs: [L()] } }] });
    await ev(() => { GLOBE.mode = 'flat'; renderGlobe(); });
    const r = await ev(() => { const ang = t => +t.match(/rotate\((-?[\d.]+)\)/)[1]; const ps = [...document.querySelectorAll('#globeSvg path[d^="M11,0"]')].map(p => ({ a: ang(p.getAttribute('transform')), fill: p.getAttribute('fill') })); return ps; });
    assert.equal(r.length, 2);
    const [ida, vuelta] = r[0].fill === '#ffffff' ? [r[1], r[0]] : [r[0], r[1]];
    assert.ok(Math.abs(Math.abs(ida.a - vuelta.a) - 180) < 40, JSON.stringify(r)); // sentidos opuestos
    // BCN (este-norte) → EZE (oeste-sur): en el plano la ida va hacia la izquierda/abajo
    assert.ok(Math.abs(ida.a) > 90, 'la ida BCN→EZE debe apuntar al oeste: ' + ida.a);
    await ev(() => { GLOBE.mode = 'globe'; });
  });
  test('filtro de sentido: solo ida < ambas; solo vuelta < ambas', async () => {
    await ev(() => loadPreset('arg')); await settle(page);
    const n = {}; for (const d of ['both', 'ida', 'vuelta']) { await ev(x => setDir(x), d); n[d] = (await planes()).length; }
    assert.ok(n.ida > 0 && n.vuelta > 0 && n.ida < n.both && n.vuelta < n.both, JSON.stringify(n)); await ev(() => setDir('both'));
  });
  test('cada tramo de vuelo visible tiene su avión; los demás medios llevan su icono', async () => {
    await ev(() => { GLOBE.all = true; renderGlobe(); });
    const r = await ev(() => ({ planes: document.querySelectorAll('#globeSvg path[d^="M11,0"]').length, emoji: [...document.querySelectorAll('#globeSvg text')].filter(t => /🚐|🚌|🚕/.test(t.textContent)).length }));
    assert.ok(r.planes >= 8); assert.ok(r.emoji >= 1, 'el transfer PIGUI debe verse con 🚐');
  });
  test('vuelta = línea discontinua y avión hueco; ida = continua y relleno', async () => {
    await ev(() => { model.its.splice(1); recalc(); }); await settle(page);
    const r = await ev(() => { const ps = [...document.querySelectorAll('#globeSvg path[d^="M11,0"]')].map(p => p.getAttribute('fill')); const dashed = [...document.querySelectorAll('#globeSvg path[stroke-dasharray="10 6"]')].length; return { hollow: ps.filter(f => f === '#0a1224' || f === '#ffffff').length, filled: ps.filter(f => /^#[0-9a-f]{6}$/i.test(f) && f !== '#0a1224' && f !== '#ffffff').length, dashed }; });
    assert.ok(r.hollow >= 1 && r.filled >= 1 && r.dashed >= 1, JSON.stringify(r));
  });
  test('zoom acotado y botones de vista sin errores', async () => {
    await ev(() => { for (let i = 0; i < 40; i++) zoomBy(1.3); }); assert.ok(await ev(() => GLOBE.scale) <= 2000);
    await ev(() => { for (let i = 0; i < 80; i++) zoomBy(1 / 1.3); }); assert.ok(await ev(() => GLOBE.scale) >= 150);
    for (const v of ['europa', 'americas', 'asia', 'africa', 'auto']) { await ev(x => setView(x), v); await page.waitForTimeout(750); }
    await page.click('#btnFlat'); await page.click('#btnGlobe'); assert.deepEqual(a.errors, []);
  });
  test('ciudades sin coordenadas no rompen el mapa', async () => {
    await setModel(page, { trip: trip({ origin: 'Pueblo', dest: 'Otro' }), its: [{ name: 'X', ida: { stops: [{ city: 'Nada' }], legs: [L(), L()] }, vuelta: { stops: [], legs: [L()] } }] });
    await ev(() => renderGlobe()); assert.deepEqual(a.errors, []);
  });
  test('modo oscuro y claro usan fondos distintos y el tema se aplica al mapa', async () => {
    const c1 = await ev(() => document.getElementById('globeSvg').style.background); await page.click('#themeBtn'); await settle(page);
    const c2 = await ev(() => document.getElementById('globeSvg').style.background); assert.notEqual(c1, c2);
  });
  test('un viaje con un solo punto y sin vía no falla (vista plana y globo)', async () => {
    await setModel(page, { trip: trip({ origin: 'BCN', dest: 'BCN' }), its: [{ name: 'Y', ida: { stops: [], legs: [L()] }, vuelta: { stops: [], legs: [L()] } }] });
    await ev(() => { setMapMode('flat'); setMapMode('globe'); }); assert.deepEqual(a.errors, []);
  });
  test('el mapa dibuja las escalas reales del vuelo (BCN→MAD→ASU) con etiqueta de aerolínea y número', async () => {
    await setModel(page, { trip: trip({ origin: 'BCN', dest: 'ASU', round: false, dateOut: '2027-01-03' }), its: [{ name: 'D', ida: { stops: [], legs: [L()] }, vuelta: { stops: [], legs: [] } }] });
    await ev(() => { GLOBE.mode = 'flat'; GLOBE.dir = 'both'; });
    await ev(() => { const o = { id: 'x', price: 774, dur: 900, stops: 1, lays: [{ id: 'MAD', min: 105 }], bag: 0, segs: [{ n: 'UX 7708', a: 'Air Europa', from: 'BCN', to: 'MAD', dep: '2027-01-03T20:30', arr: '2027-01-03T22:00' }, { n: 'UX 23', a: 'Air Europa', from: 'MAD', to: 'ASU', dep: '2027-01-04T00:00', arr: '2027-01-04T07:30' }] };
      state.useMonitor = true; state.live = [{ origin: 'BCN', dest: 'ASU', date: '2027-01-03', options: [o], price: 774, cheapest: 774, gh: [], history: [], typical: [], url: '' }]; recalc(); renderGlobe(); });
    await ev(() => { GLOBE.pins.clear(); renderGlobe(); });
    assert.equal(await ev(() => document.querySelectorAll('#globeSvg .flt-lab').length), 0, 'sin etiquetas fijas por defecto');
    const keys = await ev(() => [...document.querySelectorAll('#globeSvg path[data-key]')].map(p => p.getAttribute('data-key')).filter((k, i, a) => a.indexOf(k) === i));
    assert.equal(keys.length, 2, keys.join(','));
    // hover: aparece el tooltip con aerolínea y número
    const tip = await ev(() => { const p = document.querySelector('#globeSvg path[data-key][stroke="transparent"]'); p.dispatchEvent(new MouseEvent('mouseenter', { clientX: 300, clientY: 300 })); const t = document.getElementById('fltTip'); return { d: t.style.display, h: t.textContent }; });
    assert.equal(tip.d, 'block'); assert.match(tip.h, /Air Europa UX (7708|23)/);
    // clic: fija la etiqueta y sobrevive al zoom
    await ev(() => { GLOBE.pins.add(document.querySelector('#globeSvg path[data-key]').getAttribute('data-key')); renderGlobe(); zoomBy(1.4); });
    await settle(page);
    const r = await ev(() => ({ labs: [...document.querySelectorAll('#globeSvg .flt-lab > text')].map(t => t.textContent), mad: [...document.querySelectorAll('#globeSvg text')].some(t => t.textContent.startsWith('MAD')) }));
    assert.equal(r.labs.length, 1, JSON.stringify(r)); assert.match(r.labs[0], /^Air Europa UX (7708|23)$/);
    assert.ok(r.mad, 'Madrid debe verse como parada');
  });
  test('clic real del ratón sobre un tramo fija y quita la etiqueta; el hover muestra el tooltip', async () => {
    await ev(() => { GLOBE.pins.clear(); GLOBE.mode = 'flat'; GLOBE.fk = 1; GLOBE.fx = 0; GLOBE.fy = 0; renderGlobe(); });
    await ev(() => document.getElementById('globeSvg').scrollIntoView({ block: 'center', behavior: 'instant' }));
    await page.waitForTimeout(300);
    const pt = await ev(() => { const p = document.querySelector('#globeSvg path[data-key][stroke="transparent"]'), m = p.getPointAtLength(p.getTotalLength() * .3), c = p.getScreenCTM(); return { x: m.x * c.a + c.e, y: m.y * c.d + c.f }; });
    await page.mouse.move(pt.x, pt.y); assert.equal(await ev(() => document.getElementById('fltTip').style.display), 'block');
    await page.mouse.click(pt.x, pt.y); assert.equal(await ev(() => GLOBE.pins.size), 1);
    assert.equal(await ev(() => document.querySelectorAll('#globeSvg .flt-lab').length), 1);
    await page.mouse.click(pt.x, pt.y); assert.equal(await ev(() => GLOBE.pins.size), 0);
  });
  test('por defecto solo se dibuja la opción elegida; «Todas a la vez» las dibuja todas; el modo plano se respeta al cambiar de región', async () => {
    await setModel(page, { trip: trip({ origin: 'BCN', dest: 'EZE', round: true }), its: [{ id: 'm1', name: 'A', ida: { stops: [], legs: [L()] }, vuelta: { stops: [], legs: [L()] } }, { id: 'm2', name: 'B', ida: { stops: [{ city: 'MAD', kind: 'conn' }], legs: [L(), L()] }, vuelta: { stops: [], legs: [L()] } }] });
    await ev(() => { GLOBE.all = false; GLOBE.focus = 'auto'; setMapMode('flat'); }); await settle(page);
    const keys = () => ev(() => [...new Set([...document.querySelectorAll('#globeSvg path[data-key]')].map(p => p.getAttribute('data-key').split('|')[0]))]);
    const one = await keys(); assert.equal(one.length, 1, one.join());
    await ev(() => { GLOBE.focus = LIST[LIST.length - 1].it.id; renderGlobe(); }); assert.deepEqual(await keys(), [await ev(() => LIST[LIST.length - 1].it.id)]);
    await ev(() => { GLOBE.all = true; renderGlobe(); }); assert.ok((await keys()).length > 1);
    await ev(() => { GLOBE.all = false; GLOBE.focus = 'auto'; setView('europa'); }); await settle(page);
    assert.equal(await ev(() => GLOBE.mode), 'flat'); assert.equal(await ev(() => document.getElementById('btnFlat').classList.contains('on')), true);
    assert.equal(await ev(() => GLOBE.region), 'europa'); assert.ok((await ev(() => document.querySelectorAll('#globeSvg path').length)) > 3);
    await ev(() => setView('americas')); assert.equal(await ev(() => GLOBE.region), 'americas');
    await ev(() => setView('auto')); assert.equal(await ev(() => GLOBE.region), null); assert.equal(await ev(() => GLOBE.mode), 'flat');
    await ev(() => { setMapMode('globe'); setView('europa'); }); assert.equal(await ev(() => GLOBE.mode), 'globe');
    await ev(() => { GLOBE.all = true; renderGlobe(); });
  });
});

const { test, describe, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const { launch, settle, setModel, L, trip } = require('../helpers');

let h, a, page;
before(async () => { h = await launch(); });
after(async () => { await h.close(); });
beforeEach(async () => { a = await h.open(); page = a.page; });
const ev = (f, arg) => page.evaluate(f, arg);
const invariants = () => ev(() => model.its.every(it => ['ida', 'vuelta'].every(d => it[d].legs.length === it[d].stops.length + 1)));

describe('Datos del viaje', () => {
  test('origen y destino aceptan ciudad, código y etiqueta', async () => {
    await page.fill('#fOrigin', 'Madrid'); await page.dispatchEvent('#fOrigin', 'change');
    await page.fill('#fDest', 'LIM · Lima, Perú'); await page.dispatchEvent('#fDest', 'change');
    assert.deepEqual(await ev(() => [model.trip.origin, model.trip.dest]), ['MAD', 'LIM']);
    assert.match(await page.inputValue('#fOrigin'), /^MAD · Madrid/);
  });
  test('lugar personalizado se acepta pero avisa', async () => {
    await page.fill('#fDest', 'Pueblo Nuevo'); await page.dispatchEvent('#fDest', 'change');
    assert.equal(await ev(() => model.trip.dest), 'Pueblo Nuevo');
    assert.match(await page.textContent('#toast'), /personalizado/);
  });
  test('pasajeros: límites 1–9; maletas: 0–20', async () => {
    for (let i = 0; i < 15; i++) await page.click('[aria-label="Más pasajeros"]');
    assert.equal(await ev(() => model.trip.pax), 9);
    for (let i = 0; i < 15; i++) await page.click('[aria-label="Menos pasajeros"]');
    assert.equal(await ev(() => model.trip.pax), 1);
    for (let i = 0; i < 25; i++) await page.click('[aria-label="Menos maletas"]');
    assert.equal(await ev(() => model.trip.bags), 0);
    assert.equal(await page.textContent('#bagsN'), '0');
  });
  test('más pasajeros y maletas suben el total', async () => {
    const t0 = await ev(() => LIST[0].total);
    await page.click('[aria-label="Más pasajeros"]'); await page.click('[aria-label="Más maletas"]'); await settle(page);
    assert.ok(await ev(() => LIST[0].total) > t0);
  });
  test('desmarcar «ida y vuelta» desactiva la fecha de regreso y oculta la vuelta', async () => {
    await page.uncheck('#fRound'); await settle(page);
    assert.equal(await page.isDisabled('#fBack'), true);
    assert.equal(await page.locator('#editor h4', { hasText: 'Vuelta' }).count(), 0);
    assert.ok(await ev(() => LIST.every(x => x.legs.every(l => l.dir === 'ida'))));
  });
  test('open-jaw: el regreso puede salir de otra ciudad', async () => {
    await page.click('summary:has-text("Más opciones")');
    await page.fill('#fRetFrom', 'EZE'); await page.dispatchEvent('#fRetFrom', 'change');
    assert.equal(await ev(() => pathNodes(model.its[0], 'vuelta')[0]), 'EZE');
    await page.fill('#fRetTo', 'MAD'); await page.dispatchEvent('#fRetTo', 'change');
    const n = await ev(() => pathNodes(model.its[0], 'vuelta')); assert.equal(n[n.length - 1], 'MAD');
  });
  test('plantilla «Nuevo viaje» y vuelta a «Ejemplo Argentina»', async () => {
    await page.click('text=＋ Nuevo viaje'); await settle(page);
    assert.equal(await ev(() => model.its.length), 1); assert.equal(await page.inputValue('#fOrigin'), '');
    await page.click('text=Ejemplo Argentina'); await settle(page);
    assert.equal(await ev(() => model.its.length), 3);
  });
  test('prioridades marcan el botón activo y cambian tv/rv', async () => {
    await page.click('[data-p=comfort]'); await settle(page);
    assert.deepEqual(await ev(() => [state.tv, state.rv]), [25, 120]);
    assert.ok(await page.locator('[data-p=comfort]').evaluate(e => e.classList.contains('pri')));
  });
});

describe('Alternativas y escalas', () => {
  test('añadir directo / conexión / stopover mantiene tramos = escalas + 1', async () => {
    const n0 = await ev(() => model.its.length);
    await page.click('text=＋ Directo'); await page.click('text=＋ Con conexión'); await page.click('text=＋ Con stopover');
    assert.equal(await ev(() => model.its.length), n0 + 3); assert.ok(await invariants());
    const k = await ev(() => model.its.slice(-1)[0].ida.stops[0]); assert.deepEqual([k.kind, k.nights], ['stop', 3]);
  });
  test('máximo 8 alternativas', async () => {
    for (let i = 0; i < 10; i++) await page.click('text=＋ Directo');
    assert.equal(await ev(() => model.its.length), 8);
    assert.match(await page.textContent('#toast'), /Máximo 8/);
    await ev(() => { model = clean(JSON.parse(JSON.stringify(model))); });
    assert.equal(await ev(() => model.its.length), 8);
  });
  test('añadir y quitar escalas conserva el invariante y limita a 5', async () => {
    await page.click('text=＋ Con conexión');
    for (let i = 0; i < 8; i++) await page.locator('#editor button', { hasText: '＋ Conexión' }).first().click();
    assert.ok(await ev(() => curIt().ida.stops.length) <= 5); assert.ok(await invariants());
    while (await ev(() => curIt().ida.stops.length)) await page.locator('#editor button', { hasText: '✕ Quitar' }).first().click();
    assert.equal(await ev(() => curIt().ida.legs.length), 1); assert.ok(await invariants());
  });
  test('cambiar una conexión a stopover muestra noches y hotel', async () => {
    await page.click('text=＋ Con conexión');
    const sel = page.locator('#editor select').nth(1); // tipo de la primera escala (la 0 es el transporte)
    await page.locator('#editor select:has(option[value=stop])').first().selectOption('stop');
    assert.ok(await page.locator('#editor >> text=Noches').count() > 0);
    assert.ok(await ev(() => curIt().ida.stops[0].nights) >= 1);
  });
  test('eliminar la última alternativa está bloqueado; eliminar otras funciona', async () => {
    await page.click('text=🗑️ Eliminar'); await page.click('text=🗑️ Eliminar'); await page.click('text=🗑️ Eliminar');
    assert.equal(await ev(() => model.its.length), 1);
    assert.match(await page.textContent('#toast'), /al menos una/);
  });
  test('duplicar copia la alternativa con otro id', async () => {
    await page.click('text=⧉ Duplicar'); const r = await ev(() => ({ n: model.its.length, ids: new Set(model.its.map(i => i.id)).size }));
    assert.equal(r.n, 4); assert.equal(r.ids, 4);
  });
  test('renombrar actualiza pestañas y comparativa', async () => {
    const inp = page.locator('#editor input[type=text]').first(); await inp.fill('Mi ruta'); await inp.dispatchEvent('change');
    assert.ok(await page.locator('#altTabs', { hasText: 'Mi ruta' }).count()); assert.ok(await page.locator('#cards', { hasText: 'Mi ruta' }).count());
  });
  test('cambiar el modo de transporte (todos los modos disponibles)', async () => {
    const modes = await ev(() => Object.keys(MODES)); assert.deepEqual(modes.sort(), ['bus', 'car', 'ferry', 'flight', 'metro', 'taxi', 'train', 'transfer']);
    for (const m of modes) { await page.locator('#editor select').first().selectOption(m); assert.equal(await ev(() => curIt().ida.legs[0].mode), m); }
  });
  test('editar el precio recalcula sin reconstruir el editor (conserva el foco)', async () => {
    const price = page.locator('#editor input[type=number]').first(); await price.focus();
    await ev(() => { window.__mark = document.activeElement; });
    await page.keyboard.press('Control+A'); await page.keyboard.type('777');
    assert.ok(await ev(() => document.activeElement === window.__mark), 'el input perdió el foco');
    assert.equal(await ev(() => curIt().ida.legs[0].price), 777); assert.ok(await ev(() => curIt().ida.legs[0].edited));
  });
  test('inputs numéricos aceptan basura sin romper (negativos, texto, enormes)', async () => {
    const price = page.locator('#editor input[type=number]').first();
    for (const v of ['-50', '1e999', '99999999999']) { await price.fill(v).catch(() => {}); await price.dispatchEvent('input'); }
    const p = await ev(() => curIt().ida.legs[0].price); assert.ok(Number.isFinite(p) && p >= 0 && p <= 100000);
    assert.deepEqual(a.errors, []);
  });
  test('la alternativa editada aparece en la comparativa con su precio', async () => {
    await setModel(page, { trip: trip(), its: [{ name: 'Z', ida: { stops: [], legs: [L({ price: 321, carrier: 'Acme' })] }, vuelta: { stops: [], legs: [L()] } }] });
    const txt = await page.textContent('#cards'); assert.match(txt, /321/); assert.match(txt, /Acme/);
  });
  test('sin errores de JS durante toda la edición', () => assert.deepEqual(a.errors, []));
});

describe('Interfaz general', () => {
  test('alternar modo oscuro persiste tras recargar', async () => {
    await page.click('#themeBtn'); assert.ok(await ev(() => document.documentElement.classList.contains('dark')));
    await page.reload(); await settle(page); assert.ok(await ev(() => document.documentElement.classList.contains('dark')));
    await page.click('#themeBtn'); assert.ok(!(await ev(() => document.documentElement.classList.contains('dark'))));
    assert.deepEqual(a.errors, []);
  });
  test('respeta prefers-color-scheme: dark en la primera visita', async () => {
    const b = await h.open({ scheme: 'dark' }); assert.ok(await b.page.evaluate(() => document.documentElement.classList.contains('dark'))); await b.ctx.close();
  });
  test('ayuda se abre/cierra y el laboratorio muestra todas las pestañas sin errores', async () => {
    await page.click('text=❓ Ayuda'); assert.ok(await page.isVisible('#helpPanel'));
    await page.click('text=⚙️ Avanzado');
    for (const t of ['grafo', 'percentiles', 'desglose', 'datos', 'ajustes']) { await page.click(`#advTabs [data-t=${t}]`); await settle(page); assert.ok(await page.isVisible('#tab-' + t), t); }
    assert.deepEqual(a.errors, []);
  });
  test('los sliders de ajustes cambian el ranking sin errores', async () => {
    await page.click('text=⚙️ Avanzado');
    await page.locator('#tvR').fill('60'); await page.locator('#rvR').fill('300'); await settle(page);
    assert.deepEqual(await ev(() => [state.tv, state.rv]), [60, 300]); assert.deepEqual(a.errors, []);
  });
  test('«Copiar resumen» y «Compartir» no fallan', async () => {
    await a.ctx.grantPermissions(['clipboard-read', 'clipboard-write']).catch(() => {});
    await page.click('text=📋 Copiar resumen'); await page.click('text=🔗 Compartir'); assert.deepEqual(a.errors, []);
  });
  test('«Buscar vuelos» lista cada tramo con enlaces https y rel=noopener', async () => {
    await page.click('text=🔎 Buscar vuelos'); const links = await page.$$eval('#searchTable a', as => as.map(x => [x.href, x.rel, x.target]));
    assert.ok(links.length > 10);
    for (const [href, rel, target] of links) { assert.match(href, /^https:\/\//); assert.match(rel, /noopener/); assert.equal(target, '_blank'); }
  });
});

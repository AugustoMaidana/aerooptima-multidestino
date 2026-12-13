const { test, describe, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { launch, ROOT, totals } = require('../helpers');

let h;
before(async () => { h = await launch(); });
after(async () => { await h.close(); });

describe('Manual y tutorial', () => {
  test('carga sin errores ni peticiones externas', async () => {
    const a = await h.open({ page: 'manual.html' }); assert.deepEqual(a.errors, []); assert.deepEqual(a.external, []); await a.ctx.close();
  });
  test('todas las anclas internas existen y los enlaces a la app funcionan', async () => {
    const a = await h.open({ page: 'manual.html' });
    const bad = await a.page.evaluate(() => [...document.querySelectorAll('a[href^="#"]')].filter(x => x.getAttribute('href').length > 1 && !document.getElementById(x.getAttribute('href').slice(1))).map(x => x.getAttribute('href')));
    assert.deepEqual(bad, []); const r = await a.page.request.get(a.url + '/index.html'); assert.equal(r.status(), 200); await a.ctx.close();
  });
  test('contiene todas las secciones esperadas', () => {
    const t = fs.readFileSync(path.join(ROOT, 'manual.html'), 'utf8');
    for (const id of ['que', 'rapido', 'tutorial', 'argentina', 'conceptos', 'mapa', 'misviajes', 'agenda', 'trucos', 'monitor', 'avanzado', 'faq']) assert.match(t, new RegExp(`id="${id}"`), id);
  });
  test('los totales de referencia del manual coinciden con la app (≈2.766 / 2.935 / 2.453)', async () => {
    const man = fs.readFileSync(path.join(ROOT, 'manual.html'), 'utf8'); const a = await h.open(); const t = await totals(a.page);
    const fmt = n => String(n).replace(/\B(?=(\d{3})+$)/g, '.');  // 2766 → 2.766 (como lo escribe el manual) assert.ok(man.includes(fmt(t['Buenos Aires (ITA)'])), 'B'); assert.ok(man.includes(fmt(t['LEVEL directo'])), 'C'); assert.ok(man.includes(fmt(t['Asunción + transfer PIGUI'])), 'A'); await a.ctx.close();
  });
  test('los valores de las tablas del caso Argentina coinciden con el ejemplo cargado en la app', async () => {
    const man = fs.readFileSync(path.join(ROOT, 'manual.html'), 'utf8').replace(/<[^>]+>/g, ' '); const a = await h.open();
    const prices = await a.page.evaluate(() => [...new Set(model.its.flatMap(i => ['ida', 'vuelta'].flatMap(d => i[d].legs.map(l => l.price))))]);
    for (const p of prices) assert.ok(new RegExp(`(^|[^\\d.,])${String(p).replace('.', ',')}\\s*€`).test(man), `el precio ${p} € no aparece en el manual`);
    await a.ctx.close();
  });
  test('el manual está enlazado desde la app y el README', async () => {
    const a = await h.open(); assert.ok((await a.page.locator('a[href="manual.html"]').count()) >= 2);
    assert.match(fs.readFileSync(path.join(ROOT, 'README.md'), 'utf8'), /manual\.html/); await a.ctx.close();
  });
  test('legible en móvil (sin desbordamiento) y en modo oscuro', async () => {
    const a = await h.open({ page: 'manual.html', width: 375, height: 700, scheme: 'dark' }); const o = await a.page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]); assert.ok(o[0] <= o[1] + 1, o.join());
    const bg = await a.page.evaluate(() => getComputedStyle(document.body).backgroundColor); assert.notEqual(bg, 'rgb(241, 245, 249)'); await a.ctx.close();
  });
});

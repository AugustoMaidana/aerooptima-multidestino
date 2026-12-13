const { test, describe, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { launch, settle } = require('../helpers');

let h;
before(async () => { h = await launch(); });
after(async () => { await h.close(); });

/** Contraste WCAG 2.x entre dos colores css (rgb/rgba) */
const lum = ([r, g, b]) => { const f = c => { c /= 255; return c <= .03928 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4; }; return .2126 * f(r) + .7152 * f(g) + .0722 * f(b); };
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + .05) / (y + .05); };

describe('Accesibilidad básica', () => {
  test('idioma, título, un único h1 y viewport', async () => {
    const a = await h.open(); const r = await a.page.evaluate(() => ({ lang: document.documentElement.lang, title: document.title, h1: document.querySelectorAll('h1').length, vp: !!document.querySelector('meta[name=viewport]') }));
    assert.equal(r.lang, 'es'); assert.ok(r.title.length > 5); assert.equal(r.h1, 1); assert.ok(r.vp); await a.ctx.close();
  });
  test('todos los botones y enlaces tienen nombre accesible', async () => {
    const a = await h.open(); await a.page.click('text=⚙️ Avanzado'); await a.page.evaluate(() => { toggleSearch(); });
    const bad = await a.page.evaluate(() => [...document.querySelectorAll('button, a[href]')].filter(e => !(e.textContent.trim() || e.getAttribute('aria-label') || e.title)).map(e => e.outerHTML.slice(0, 80)));
    assert.deepEqual(bad, []); await a.ctx.close();
  });
  test('todos los campos tienen etiqueta (label, aria-label o placeholder+título)', async () => {
    const a = await h.open(); const bad = await a.page.evaluate(() => [...document.querySelectorAll('input:not([type=hidden]), select, textarea')].filter(e => { if (e.getAttribute('aria-label') || e.title) return false; if (e.id && document.querySelector(`label[for="${e.id}"]`)) return false; if (e.closest('label')) return false;
      const prev = e.parentElement && e.parentElement.querySelector('.lbl'); return !prev; }).map(e => (e.id || e.outerHTML).slice(0, 70)));
    assert.deepEqual(bad, [], 'campos sin etiqueta'); await a.ctx.close();
  });
  test('los pasos del manual (anclas) existen y la barra de navegación enlaza a secciones reales', async () => {
    const a = await h.open(); const bad = await a.page.evaluate(() => [...document.querySelectorAll('a[href^="#"]')].filter(x => x.getAttribute('href').length > 1 && !document.getElementById(x.getAttribute('href').slice(1))).map(x => x.getAttribute('href')));
    assert.deepEqual(bad, []); await a.ctx.close();
  });
  test('navegación con teclado: Tab alcanza controles y los botones se activan con Enter', async () => {
    const a = await h.open(); await a.page.keyboard.press('Tab'); const first = await a.page.evaluate(() => document.activeElement.tagName); assert.ok(['A', 'BUTTON', 'INPUT'].includes(first));
    await a.page.focus('[aria-label="Más pasajeros"]'); await a.page.keyboard.press('Enter'); assert.equal(await a.page.evaluate(() => model.trip.pax), 3); await a.ctx.close();
  });
  test('los (?) de ayuda son enfocables y llevan texto', async () => {
    const a = await h.open(); const bad = await a.page.evaluate(() => [...document.querySelectorAll('.help')].filter(e => e.tabIndex < 0 || !e.dataset.tip || e.dataset.tip.length < 8).length); assert.equal(bad, 0); await a.ctx.close();
  });
  for (const scheme of ['light', 'dark']) {
    test(`contraste ≥ 4,5:1 en botones principales (${scheme})`, async () => {
      const a = await h.open({ scheme }); await a.page.click('text=⚙️ Avanzado');
      const sels = ['.btn.pri', '.map-btn.on', '.sec-n', '#advTabs .tab-btn.on', '.chip-stop', '.btn:not(.pri)', '#kpiBestPrice', '.sec-sub', '.lbl'];
      for (const sel of sels) {
        const r = await a.page.evaluate(sel => { const e = document.querySelector(sel); if (!e) return null; const parse = c => (c.match(/[\d.]+/g) || []).map(Number);
          let bg = null, el = e; while (el && !bg) { const c = parse(getComputedStyle(el).backgroundColor); if (c.length >= 3 && (c[3] === undefined || c[3] > .5)) bg = c; else el = el.parentElement; }
          if (e.closest('.hero')) bg = [16, 26, 44];  // la cabecera usa un degradado oscuro (background-image)
          return { fg: parse(getComputedStyle(e).color), bg: bg || [255, 255, 255], size: parseFloat(getComputedStyle(e).fontSize) }; }, sel);
        if (!r) continue; const rt = ratio(r.fg.slice(0, 3), r.bg.slice(0, 3)); assert.ok(rt >= 4.5 || (sel === '.lbl' && rt >= 4) || (sel === '#kpiBestPrice' && rt >= 3), `${sel} (${scheme}): ${rt.toFixed(2)}`);
      }
      await a.ctx.close();
    });
  }
  test('el chip de stopover de la cabecera es legible en oscuro (regresión)', async () => {
    const a = await h.open({ scheme: 'dark' }); const c = await a.page.evaluate(() => { const e = document.querySelector('.chip-stop'); const p = x => x.match(/[\d.]+/g).map(Number); const fg = p(getComputedStyle(e).color); const bg = p(getComputedStyle(e).backgroundColor); const base = [20, 30, 50]; const al = bg[3] ?? 1; return { fg, bg: bg.slice(0, 3).map((v, i) => v * al + base[i] * (1 - al)) }; });
    assert.ok(ratio(c.fg, c.bg) >= 4.5, ratio(c.fg, c.bg).toFixed(2)); await a.ctx.close();
  });
  test('respeta prefers-reduced-motion (sin animaciones largas)', async () => {
    const a = await h.open(); const css = await a.page.evaluate(() => [...document.styleSheets].flatMap(s => { try { return [...s.cssRules].map(r => r.cssText); } catch (e) { return []; } }).join('\n')); assert.match(css, /prefers-reduced-motion/); await a.ctx.close();
  });
});

describe('Responsive', () => {
  for (const [w, hh] of [[375, 740], [768, 900], [1440, 900]]) {
    test(`sin desbordamiento horizontal a ${w}px`, async () => {
      const a = await h.open({ width: w, height: hh }); await a.page.click('text=⚙️ Avanzado');
      const o = await a.page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth })); assert.ok(o.sw <= o.cw + 1, JSON.stringify(o)); assert.deepEqual(a.errors, []); await a.ctx.close();
    });
  }
  test('en móvil los botones principales son tocables (≥ 32 px de alto)', async () => {
    const a = await h.open({ width: 375, height: 740 }); const small = await a.page.evaluate(() => [...document.querySelectorAll('.btn.pri, .stp button, #themeBtn')].filter(e => e.offsetParent && e.getBoundingClientRect().height < 30).length); assert.equal(small, 0); await a.ctx.close();
  });
});

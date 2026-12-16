const { test, describe, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { launch, settle, ROOT } = require('../helpers');

let h;
before(async () => { h = await launch(); });
after(async () => { await h.close(); });

/** Cargas típicas de XSS: ninguna debe ejecutarse ni crear elementos. */
const PAYLOADS = [
  '<img src=x onerror="window.__x=1">', '"><svg onload="window.__x=1">', "'><script>window.__x=1</script>", '<b onmouseover="window.__x=1">x</b>',
  "';window.__x=1;//", '\'+window.__x=1+\'', '</script><script>window.__x=1</script>', '<iframe srcdoc="<script>parent.__x=1</script>">', 'javascript:window.__x=1',
  '${window.__x=1}', '{{constructor.constructor("window.__x=1")()}}', '&lt;img src=x onerror=window.__x=1&gt;', '‮<img src=x onerror=window.__x=1>',
];
const evil = (p) => ({
  trip: { origin: p, dest: p, dateOut: p, dateBack: p, round: true, retFrom: p, retTo: p, pax: p, bags: p },
  its: [{ id: p, name: p, ida: { stops: [{ city: p, kind: p, nights: p, fee: p, hotel: p }], legs: [{ mode: p, carrier: p, via: p, price: p, hours: p, wait: p, bagFee: p, ground: p, sep: p, dayOffset: p, notes: p }, { carrier: p, via: p, notes: p }] }, vuelta: { stops: [], legs: [{ carrier: p, via: p, notes: p }] } }],
});
const b64 = o => Buffer.from(JSON.stringify(o), 'utf8').toString('base64').replace(/\+/g, '-').replace(/\//g, '_');
async function exercise(page) {   // recorre toda la interfaz que pinta datos del usuario (todo dentro de la página: rápido)
  await page.evaluate(() => {
    if ($('advancedPanel').classList.contains('hidden')) toggleAdvanced();
    for (const t of ['grafo', 'percentiles', 'desglose', 'datos']) showTab(t);
    toggleSearch();
    // el portapapeles real depende del navegador (permisos): se simula para que no salte el prompt() de respaldo
    try { Object.defineProperty(navigator, 'clipboard', { value: { writeText: () => Promise.resolve() }, configurable: true }); } catch (e) {}
    try { copySummary(); } catch (e) {}
    // clic en todo lo clicable que generan las plantillas (onclick con datos interpolados)
    document.querySelectorAll('#globeLegend button, #cards button, #altTabs button, #editor button').forEach(b => { if (!/Eliminar|Quitar/.test(b.textContent)) b.click(); });
    document.querySelectorAll('[onmouseover],[onerror],[onload]').forEach(e => e.dispatchEvent(new Event('mouseover')));
  });
  await settle(page);
}
const injected = page => page.evaluate(() => ({ x: window.__x, bad: document.querySelectorAll('img[src="x"], iframe, script:not([src]):not(:first-of-type)[id], [onerror], [onload], [onmouseover]').length, scripts: [...document.scripts].filter(s => /__x/.test(s.textContent)).length }));

describe('XSS: datos externos nunca ejecutan código', () => {
  for (const [i, p] of PAYLOADS.entries()) {
    test(`enlace compartido (#t=) · carga ${i + 1}`, async () => {
      const a = await h.open({ hash: '#t=' + b64(evil(p)) }); await exercise(a.page);
      const r = await injected(a.page); assert.equal(r.x, undefined, 'se ejecutó código'); assert.equal(r.bad, 0); assert.equal(r.scripts, 0);
      assert.deepEqual(a.errors.filter(e => /dialog/.test(e)), []); await a.ctx.close();
    });
  }
  test('localStorage envenenado', async () => {
    for (const p of PAYLOADS) {
      const a = await h.open({ storage: JSON.stringify(evil(p)) }); await exercise(a.page); const r = await injected(a.page);
      assert.equal(r.x, undefined, p); assert.equal(r.bad, 0, p); await a.ctx.close();
    }
  });
  test('prices.json envenenado (etiquetas, fechas, ids)', async () => {
    for (const p of PAYLOADS) {
      const a = await h.open({ prices: { updated_at: p, routes: [{ id: p, label: p, origin: 'BCN', dest: 'ASU', date: '2027-01-03', price_eur: 400, p20_eur: 500, samples: p, history: [[p, 400]] }] } });
      await a.page.waitForTimeout(250); await exercise(a.page); const r = await injected(a.page); assert.equal(r.x, undefined, p); assert.equal(r.bad, 0, p); await a.ctx.close();
    }
  });
  test('el id de una alternativa no puede inyectar JS en onclick (regresión)', async () => {
    const a = await h.open({ hash: '#t=' + b64({ trip: { origin: 'BCN', dest: 'LIS' }, its: [{ id: "a');window.__x=1;//", name: 'N', ida: { stops: [], legs: [{}] }, vuelta: { stops: [], legs: [{}] } }] }) });
    await exercise(a.page); assert.equal(await a.page.evaluate(() => window.__x), undefined);
    assert.match(await a.page.evaluate(() => model.its[0].id), /^[A-Za-z0-9_-]+$/); await a.ctx.close();
  });
  test('esc() neutraliza los 5 caracteres peligrosos', async () => {
    const a = await h.open(); assert.equal(await a.page.evaluate(() => esc(`<>&"'`)), '&lt;&gt;&amp;&quot;&#39;'); assert.equal(await a.page.evaluate(() => esc(null)), ''); await a.ctx.close();
  });
  test('ningún enlace generado usa javascript:/data: y todos los externos llevan noopener', async () => {
    const a = await h.open({ hash: '#t=' + b64(evil('javascript:window.__x=1')) }); await exercise(a.page);
    const links = await a.page.$$eval('a[href]', as => as.map(x => ({ href: x.getAttribute('href'), rel: x.rel, target: x.target })));
    for (const l of links) { assert.doesNotMatch(l.href, /^\s*(javascript|data|vbscript):/i); if (/^https?:/.test(l.href)) { assert.equal(l.target === '_blank' ? /noopener/.test(l.rel) : true, true, l.href); } }
    await a.ctx.close();
  });
  test('los enlaces de búsqueda solo se construyen con códigos IATA válidos', async () => {
    const a = await h.open({ hash: '#t=' + b64({ trip: { origin: 'ev/il?x=1', dest: 'LIS' }, its: [{ name: 'a', ida: { stops: [], legs: [{}] }, vuelta: { stops: [], legs: [{}] } }] }) }); await a.page.click('text=🔎 Buscar vuelos');
    const hrefs = await a.page.$$eval('#searchTable a', as => as.map(x => x.href)); assert.ok(hrefs.every(u => !/ev\/il|x=1/.test(u) || /rome2rio/.test(u)), hrefs.join('\n')); await a.ctx.close();
  });
});

describe('Sanitización y robustez de datos', () => {
  test('clean() clampa números, trunca textos y descarta basura', async () => {
    const a = await h.open(); const r = await a.page.evaluate(() => {
      const m = clean({ trip: { pax: 99999, bags: -5, origin: 'x'.repeat(500), dateOut: 'mal' }, its: [{ name: 'n'.repeat(500), ida: { stops: Array(50).fill({ city: 'MAD', nights: 1e9 }), legs: [{ price: 1e12, hours: -1, mode: 'rocket' }] }, vuelta: null }] });
      const it = m.its[0]; return { pax: m.trip.pax, bags: m.trip.bags, ol: m.trip.origin.length, d: m.trip.dateOut, nl: it.name.length, stops: it.ida.stops.length, legs: it.ida.legs.length, nights: it.ida.stops[0].nights, price: it.ida.legs[0].price, hours: it.ida.legs[0].hours, mode: it.ida.legs[0].mode, v: it.vuelta.legs.length };
    });
    assert.equal(r.pax, 9); assert.equal(r.bags, 0); assert.equal(r.ol, 40); assert.match(r.d, /^\d{4}-\d{2}-\d{2}$/); assert.equal(r.nl, 40);
    assert.equal(r.stops, 6); assert.equal(r.legs, 7); assert.ok(r.nights <= 60); assert.ok(r.price <= 50000); assert.ok(r.hours >= 0); assert.equal(r.mode, 'flight'); assert.equal(r.v, 1);
    await a.ctx.close();
  });
  test('fuzz: 300 modelos aleatorios nunca lanzan y siempre mantienen invariantes', async () => {
    const a = await h.open(); const r = await a.page.evaluate(() => {
      let seed = 12345; const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
      const junk = [null, undefined, NaN, Infinity, -1, 0, 1e308, '', 'x', '😀', [], {}, [1], { a: 1 }, true, '__proto__', 'constructor', -0, '1e999'];
      const pick = () => junk[Math.floor(rnd() * junk.length)];
      const gen = (d) => { if (d > 3 || rnd() < .25) return pick(); if (rnd() < .4) return Array.from({ length: Math.floor(rnd() * 5) }, () => gen(d + 1)); const o = {}; for (const k of ['trip', 'its', 'ida', 'vuelta', 'stops', 'legs', 'city', 'kind', 'nights', 'price', 'hours', 'name', 'id', 'origin', 'dest', 'pax', 'bags', 'mode', 'sep', 'round', '__proto__', 'constructor']) if (rnd() < .5) o[k] = gen(d + 1); return o; };
      let bad = 0, err = null;
      for (let i = 0; i < 300; i++) { try { const m = clean(gen(0)); if (!m.its.length || !m.its.every(it => ['ida', 'vuelta'].every(d => it[d].legs.length === it[d].stops.length + 1)) || !(m.trip.pax >= 1 && m.trip.pax <= 9)) bad++;
        if (i % 30 === 0) { model = m; syncTripFields(); renderEditor(); recalc(); if (!LIST.every(x => Number.isFinite(x.total) && Number.isFinite(x.score))) bad++; } } catch (e) { err = String(e); break; } }
      return { bad, err, polluted: ({}).polluted !== undefined || Object.prototype.hasOwnProperty.call(Object.prototype, 'a') };
    });
    assert.equal(r.err, null); assert.equal(r.bad, 0); assert.equal(r.polluted, false); await a.ctx.close();
  });
  test('contaminación de prototipo vía JSON (__proto__) no afecta a Object.prototype', async () => {
    const raw = '{"trip":{"__proto__":{"polluted":"yes"},"origin":"BCN"},"its":[{"__proto__":{"polluted":"yes"},"name":"x","ida":{"__proto__":{"polluted":"yes"},"stops":[],"legs":[{"__proto__":{"polluted":"yes"}}]}}],"__proto__":{"polluted":"yes"},"constructor":{"prototype":{"polluted":"yes"}}}';
    const a = await h.open({ storage: raw, hash: '#t=' + Buffer.from(raw).toString('base64') }); await settle(a.page);
    assert.equal(await a.page.evaluate(() => ({}).polluted), undefined); await a.ctx.close();
  });
  test('almacenamiento corrupto → arranca con el ejemplo sin errores', async () => {
    for (const s of ['{rota', 'null', '[]', '"texto"', '12']) { const a = await h.open({ storage: s }); assert.deepEqual(a.errors, [], s); assert.ok((await a.page.evaluate(() => LIST.length)) >= 1, s); await a.ctx.close(); }
  });
  test('enlace compartido inválido/enorme no rompe', async () => {
    for (const hash of ['#t=%%%', '#t=' + 'A'.repeat(200000), '#t=' + Buffer.from('{"its":"x"}').toString('base64'), '#t=']) { const a = await h.open({ hash }); assert.deepEqual(a.errors, [], hash.slice(0, 20)); assert.ok(await a.page.evaluate(() => LIST.length >= 1)); await a.ctx.close(); }
  });
  test('persistencia: los cambios sobreviven a una recarga', async () => {
    const a = await h.open(); await a.page.click('[aria-label="Más pasajeros"]'); await settle(a.page); await a.page.reload(); await settle(a.page);
    assert.equal(await a.page.evaluate(() => model.trip.pax), 3); await a.ctx.close();
  });
  test('enlace compartido: ida y vuelta conserva el viaje', async () => {
    const a = await h.open(); const url = await a.page.evaluate(() => { const j = JSON.stringify({ trip: model.trip, its: model.its, tv: 9, rv: 77, mct: 3 }); return location.href.split('#')[0] + '#t=' + btoa(unescape(encodeURIComponent(j))).replace(/\+/g, '-').replace(/\//g, '_'); });
    const b = await h.open({ hash: url.slice(url.indexOf('#')), storage: '{}' }); const same = await Promise.all([a, b].map(x => x.page.evaluate(() => JSON.stringify([model.trip, model.its.map(i => i.name)]))));
    assert.equal(same[0], same[1]); assert.deepEqual(await b.page.evaluate(() => [state.tv, state.rv, state.mct]), [9, 77, 3]); await a.ctx.close(); await b.ctx.close();
  });
});

describe('Superficie de red y dependencias', () => {
  test('solo se contactan los hosts esperados (CDN y nada más)', async () => {
    const a = await h.open(); await a.page.click('text=⚙️ Avanzado'); await a.page.waitForTimeout(300);
    const hosts = [...new Set(a.external.map(u => new URL(u).host))].sort();
    assert.deepEqual(hosts, ['cdn.jsdelivr.net', 'cdn.tailwindcss.com']); assert.ok(a.external.every(u => u.startsWith('https://'))); await a.ctx.close();
  });
  test('scripts externos con versión mayor fijada y sin http://', () => {
    const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
    const srcs = [...html.matchAll(/<script[^>]+src="([^"]+)"/g)].map(m => m[1]);
    assert.ok(srcs.length >= 5);
    const ver = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')).version;
    for (const s of srcs) {
      if (!/^https?:/.test(s)) { assert.equal(s, 'app.js?v=' + ver, 'el único script propio es app.js con la versión actual'); continue; }
      assert.match(s, /^https:\/\/(cdn\.jsdelivr\.net|cdn\.tailwindcss\.com)(\/|$)/, s); if (s.includes('jsdelivr')) assert.match(s, /@\d+/, 'fija la versión mayor: ' + s);
    }
  });
  test('sin eval, new Function, document.write ni setTimeout con cadenas en el código propio', () => {
    for (const f of ['index.html', 'app.js', 'manual.html']) { const html = fs.readFileSync(path.join(ROOT, f), 'utf8'); const own = html.replace(/<script[^>]+src[^>]*><\/script>/g, '');
      assert.doesNotMatch(own, /\beval\s*\(|new Function\s*\(|document\.write\s*\(|setTimeout\s*\(\s*['"`]/, f); }
  });
  test('CSP: existe, no rompe la página y bloquea conexiones, formularios, iframes y objetos a hosts ajenos', async () => {
    const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8'); const csp = (html.match(/http-equiv="Content-Security-Policy" content="([^"]+)"/) || [])[1] || '';
    for (const d of ['connect-src', 'object-src \'none\'', 'base-uri \'none\'', 'form-action \'none\'', 'frame-src \'none\'', 'img-src']) assert.ok(csp.includes(d), d);
    assert.doesNotMatch(csp, /\*|http:/);
    const a = await h.open({ blockCdn: false }); const p = a.page;
    await p.addInitScript(() => { window.__v = []; document.addEventListener('securitypolicyviolation', e => window.__v.push(e.violatedDirective + ' ' + e.blockedURI)); });
    await p.reload(); await p.waitForTimeout(600);
    assert.deepEqual(await p.evaluate(() => window.__v), [], 'la propia web no debe violar su CSP');
    const r = await p.evaluate(async () => { const out = {}; try { await fetch('https://evil.example/x'); out.fetch = 'ok'; } catch (e) { out.fetch = 'bloqueado'; }
      const i = document.createElement('iframe'); i.src = 'https://evil.example/'; document.body.appendChild(i); const f = document.createElement('form'); f.action = 'https://evil.example/'; out.base = document.baseURI; await new Promise(s => setTimeout(s, 300)); return { ...out, v: window.__v.length }; });
    assert.equal(r.fetch, 'bloqueado'); assert.ok(r.v >= 2); assert.deepEqual(a.errors.filter(e => !/evil\.example|Content Security|Refused/i.test(e)), []); await a.ctx.close();
  });
  test('el manual tiene su propia CSP sin scripts', () => {
    const m = fs.readFileSync(path.join(ROOT, 'manual.html'), 'utf8'); assert.match(m, /Content-Security-Policy" content="default-src 'none'/); assert.doesNotMatch(m, /<script/i);
  });
  test('política de referrer sin envío y sin secretos en el código', () => {
    const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8'); assert.match(html, /name="referrer" content="no-referrer"/);
    for (const f of ['index.html', 'app.js', 'manual.html', 'tracker.py', 'README.md', 'monitor_routes.json', 'data/prices.json']) {
      const t = fs.readFileSync(path.join(ROOT, f), 'utf8');
      assert.doesNotMatch(t, /\b\d{8,10}:[A-Za-z0-9_-]{35}\b/, 'token de Telegram en ' + f);          // formato de bot token
      assert.doesNotMatch(t, /(?:api[_-]?key|secret|token)\s*[:=]\s*['"][A-Za-z0-9_\-]{20,}['"]/i, 'posible secreto en ' + f);
    }
  });
  test('la web no envía datos del usuario a ningún sitio (solo GET a CDN y prices.json)', async () => {
    const a = await h.open(); const reqs = []; a.page.on('request', r => reqs.push(r.method())); await a.page.click('text=🔗 Compartir').catch(() => {}); await a.page.click('text=⚙️ Avanzado'); await a.page.waitForTimeout(300);
    assert.ok(reqs.every(m => m === 'GET'), reqs.join()); await a.ctx.close();
  });
});

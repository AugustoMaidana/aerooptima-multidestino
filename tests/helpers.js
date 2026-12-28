// Utilidades compartidas por los tests E2E: servidor estático local + navegador con las CDN sustituidas
// por copias de node_modules (los tests no necesitan internet y son deterministas).
const http = require('http');
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const ROOT = path.resolve(__dirname, '..');
const NM = (...p) => path.join(ROOT, 'node_modules', ...p);
const CDN = {
  'cdn.tailwindcss.com': NM('@tailwindcss/browser/dist/index.global.js'),
  'npm/chart.js': NM('chart.js/dist/chart.umd.js'),
  'd3@7': NM('d3/dist/d3.min.js'),
  'topojson-client': NM('topojson-client/dist/topojson-client.min.js'),
  'countries-110m': NM('world-atlas/countries-110m.json'),
};
const TYPES = { '.html': 'text/html; charset=utf-8', '.json': 'application/json', '.js': 'text/javascript', '.md': 'text/plain', '.db': 'application/octet-stream' };

function startServer() {
  const hits = [];
  const server = http.createServer((req, res) => {
    const u = decodeURIComponent(req.url.split('?')[0].split('#')[0]);
    hits.push(u);
    const f = path.join(ROOT, u === '/' ? 'index.html' : u);
    if (!f.startsWith(ROOT) || /node_modules|\.git/.test(u) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end('no'); }
    res.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'text/plain' });
    fs.createReadStream(f).pipe(res);
  });
  return new Promise(r => server.listen(0, '127.0.0.1', () => r({ server, hits, url: `http://127.0.0.1:${server.address().port}` })));
}

async function launch() {
  const srv = await startServer();
  const browser = await chromium.launch(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM, args: ['--no-sandbox'] } : {});
  return {
    srv, browser,
    async close() { await browser.close(); srv.server.close(); },
    /** Abre la app. opts: prices (objeto | null=404), storage (string JSON), hash, width, height, scheme, page */
    async open(opts = {}) {
      const ctx = await browser.newContext({ viewport: { width: opts.width || 1200, height: opts.height || 900 }, colorScheme: opts.scheme || 'light', serviceWorkers: 'block' });
      const page = await ctx.newPage();
      const errors = [], external = [];
      page.on('pageerror', e => errors.push(e.message));
      page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push('console: ' + m.text()); });
      page.on('dialog', d => { errors.push('dialog: ' + d.message()); d.dismiss(); });
      await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, route => {
        const u = route.request().url(); external.push(u); if (opts.blockCdn) return route.abort();
        const k = Object.keys(CDN).find(k => u.includes(k));
        if (!k) return route.abort();
        route.fulfill({ body: fs.readFileSync(CDN[k]), contentType: u.endsWith('.json') ? 'application/json' : 'text/javascript' });
      });
      if (opts.prices !== undefined) await ctx.route('**/data/prices.json*', r => opts.prices === null ? r.fulfill({ status: 404, body: 'no' }) : r.fulfill({ contentType: 'application/json', body: typeof opts.prices === 'string' ? opts.prices : JSON.stringify(opts.prices) }));
      else await ctx.route('**/data/prices.json*', r => r.fulfill({ status: 404, body: 'no' }));
      if (opts.storage !== undefined) await ctx.addInitScript(v => { if (!sessionStorage.getItem('__seed')) { sessionStorage.setItem('__seed', '1'); localStorage.setItem('aerooptima.v6', v); } }, opts.storage);
      await ctx.addInitScript(() => { try { localStorage.setItem('aerooptima.help6', '1'); } catch (e) {} });
      await page.goto(srv.url + '/' + (opts.page || 'index.html') + (opts.hash || ''));
      if (!opts.page || opts.page === 'index.html') await settle(page);
      if (!opts.keepFold) await page.evaluate(() => { if (typeof toggleLP === 'function') toggleLP(true); for (const id of ['srcDetails', 'altAdvanced']) { const d = document.getElementById(id); if (d) d.open = true; } });
      return { page, ctx, errors, external, url: srv.url };
    },
  };
}
const settle = async (page) => { await page.waitForFunction(() => typeof LIST !== 'undefined' && LIST.length > 0); await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))); };
/** Sustituye el viaje por uno definido a mano (pasa por clean() como cualquier dato externo). */
async function setModel(page, obj) { await page.evaluate(o => { model = clean(o); state.sel = 0; syncTripFields(); renderEditor(); recalc(); }, obj); await settle(page); }
const totals = page => page.evaluate(() => Object.fromEntries(LIST.map(x => [x.it.name, Math.round(x.total)])));
const L = (o = {}) => Object.assign({ mode: 'flight', carrier: 'X', price: 100, hours: 5, wait: 0, bagFee: 0, ground: 0, sep: false }, o);
const trip = (o = {}) => Object.assign({ origin: 'BCN', dest: 'LIS', dateOut: '2027-03-01', dateBack: '2027-03-10', round: false, pax: 1, bags: 0 }, o);
module.exports = { launch, settle, setModel, totals, L, trip, ROOT };

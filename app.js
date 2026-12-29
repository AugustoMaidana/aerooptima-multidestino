const APP_VERSION = '1.33.2', APP_DATE = '2026-12-19';   // súbela junto con package.json y tracker.py (un test lo comprueba)
/* ===== Aeropuertos / ciudades: código|ciudad|país|lat|lon ===== */
const AP_RAW = `BCN|Barcelona|España|41.30|2.08;MAD|Madrid|España|40.47|-3.56;VLC|Valencia|España|39.49|-0.48;AGP|Málaga|España|36.67|-4.50;SVQ|Sevilla|España|37.42|-5.90;BIO|Bilbao|España|43.30|-2.91;PMI|Palma de Mallorca|España|39.55|2.74;LPA|Gran Canaria|España|27.93|-15.39;TFN|Tenerife Norte|España|28.48|-16.34;IBZ|Ibiza|España|38.87|1.37;LIS|Lisboa|Portugal|38.77|-9.13;OPO|Oporto|Portugal|41.24|-8.68;LHR|Londres Heathrow|Reino Unido|51.47|-0.45;LGW|Londres Gatwick|Reino Unido|51.15|-0.18;MAN|Mánchester|Reino Unido|53.35|-2.27;EDI|Edimburgo|Reino Unido|55.95|-3.37;DUB|Dublín|Irlanda|53.43|-6.25;CDG|París|Francia|49.01|2.55;ORY|París Orly|Francia|48.72|2.38;NCE|Niza|Francia|43.66|7.22;LYS|Lyon|Francia|45.73|5.08;AMS|Ámsterdam|Países Bajos|52.31|4.76;BRU|Bruselas|Bélgica|50.90|4.48;FRA|Fráncfort|Alemania|50.03|8.57;MUC|Múnich|Alemania|48.35|11.79;BER|Berlín|Alemania|52.36|13.50;HAM|Hamburgo|Alemania|53.63|9.99;ZRH|Zúrich|Suiza|47.46|8.55;GVA|Ginebra|Suiza|46.24|6.11;VIE|Viena|Austria|48.11|16.57;PRG|Praga|Chequia|50.10|14.26;WAW|Varsovia|Polonia|52.17|20.97;BUD|Budapest|Hungría|47.44|19.26;FCO|Roma|Italia|41.80|12.24;MXP|Milán Malpensa|Italia|45.63|8.72;VCE|Venecia|Italia|45.51|12.35;NAP|Nápoles|Italia|40.89|14.29;ATH|Atenas|Grecia|37.94|23.94;IST|Estambul|Turquía|41.26|28.74;CPH|Copenhague|Dinamarca|55.62|12.66;ARN|Estocolmo|Suecia|59.65|17.92;OSL|Oslo|Noruega|60.19|11.10;HEL|Helsinki|Finlandia|60.32|24.96;KEF|Reikiavik|Islandia|63.99|-22.61;SVO|Moscú|Rusia|55.97|37.41;DXB|Dubái|EAU|25.25|55.36;AUH|Abu Dabi|EAU|24.43|54.65;DOH|Doha|Catar|25.27|51.61;TLV|Tel Aviv|Israel|32.01|34.88;CAI|El Cairo|Egipto|30.12|31.41;CMN|Casablanca|Marruecos|33.37|-7.59;RAK|Marrakech|Marruecos|31.61|-8.04;ALG|Argel|Argelia|36.69|3.22;TUN|Túnez|Túnez|36.85|10.23;DKR|Dakar|Senegal|14.74|-17.49;ACC|Acra|Ghana|5.61|-0.17;LOS|Lagos|Nigeria|6.58|3.32;ADD|Adís Abeba|Etiopía|8.98|38.80;NBO|Nairobi|Kenia|-1.32|36.93;DAR|Dar es Salaam|Tanzania|-6.88|39.20;JNB|Johannesburgo|Sudáfrica|-26.14|28.25;CPT|Ciudad del Cabo|Sudáfrica|-33.97|18.60;LAD|Luanda|Angola|-8.86|13.23;DEL|Delhi|India|28.56|77.10;BOM|Bombay|India|19.09|72.87;BLR|Bangalore|India|13.20|77.71;CMB|Colombo|Sri Lanka|7.18|79.88;BKK|Bangkok|Tailandia|13.69|100.75;HKT|Phuket|Tailandia|8.11|98.32;SIN|Singapur|Singapur|1.36|103.99;KUL|Kuala Lumpur|Malasia|2.75|101.71;CGK|Yakarta|Indonesia|-6.13|106.66;DPS|Bali|Indonesia|-8.75|115.17;MNL|Manila|Filipinas|14.51|121.02;SGN|Ho Chi Minh|Vietnam|10.82|106.65;HAN|Hanói|Vietnam|21.22|105.81;HKG|Hong Kong|China|22.31|113.91;PEK|Pekín|China|40.08|116.58;PVG|Shanghái|China|31.14|121.81;CAN|Cantón|China|23.39|113.30;TPE|Taipéi|Taiwán|25.08|121.23;ICN|Seúl|Corea del Sur|37.46|126.44;NRT|Tokio Narita|Japón|35.77|140.39;HND|Tokio Haneda|Japón|35.55|139.78;KIX|Osaka|Japón|34.43|135.24;SYD|Sídney|Australia|-33.95|151.18;MEL|Melbourne|Australia|-37.67|144.84;BNE|Brisbane|Australia|-27.38|153.12;PER|Perth|Australia|-31.94|115.97;AKL|Auckland|Nueva Zelanda|-37.01|174.79;NAN|Nadi|Fiyi|-17.76|177.44;PPT|Papeete|Polinesia Francesa|-17.56|-149.61;HNL|Honolulu|EE. UU.|21.32|-157.92;JFK|Nueva York JFK|EE. UU.|40.64|-73.78;EWR|Nueva York Newark|EE. UU.|40.69|-74.17;BOS|Boston|EE. UU.|42.36|-71.01;IAD|Washington|EE. UU.|38.95|-77.46;ATL|Atlanta|EE. UU.|33.64|-84.43;MIA|Miami|EE. UU.|25.80|-80.29;MCO|Orlando|EE. UU.|28.43|-81.31;ORD|Chicago|EE. UU.|41.98|-87.90;DFW|Dallas|EE. UU.|32.90|-97.04;IAH|Houston|EE. UU.|29.98|-95.34;DEN|Denver|EE. UU.|39.86|-104.67;LAS|Las Vegas|EE. UU.|36.08|-115.15;LAX|Los Ángeles|EE. UU.|33.94|-118.41;SFO|San Francisco|EE. UU.|37.62|-122.38;SEA|Seattle|EE. UU.|47.45|-122.31;YYZ|Toronto|Canadá|43.68|-79.63;YUL|Montreal|Canadá|45.47|-73.74;YVR|Vancouver|Canadá|49.19|-123.18;MEX|Ciudad de México|México|19.44|-99.07;CUN|Cancún|México|21.04|-86.87;GDL|Guadalajara|México|20.52|-103.31;HAV|La Habana|Cuba|22.99|-82.41;SJU|San Juan|Puerto Rico|18.44|-66.00;SDQ|Santo Domingo|Rep. Dominicana|18.43|-69.67;PUJ|Punta Cana|Rep. Dominicana|18.57|-68.36;PTY|Panamá|Panamá|9.07|-79.38;SJO|San José|Costa Rica|9.99|-84.21;GUA|Guatemala|Guatemala|14.58|-90.53;BOG|Bogotá|Colombia|4.70|-74.15;MDE|Medellín|Colombia|6.16|-75.42;CTG|Cartagena|Colombia|10.44|-75.51;UIO|Quito|Ecuador|-0.14|-78.49;GYE|Guayaquil|Ecuador|-2.16|-79.88;LIM|Lima|Perú|-12.02|-77.11;CUZ|Cusco|Perú|-13.54|-71.94;LPB|La Paz|Bolivia|-16.51|-68.19;VVI|Santa Cruz (Bolivia)|Bolivia|-17.64|-63.14;CCS|Caracas|Venezuela|10.60|-66.99;SCL|Santiago de Chile|Chile|-33.39|-70.79;PUQ|Punta Arenas|Chile|-53.00|-70.85;ASU|Asunción|Paraguay|-25.24|-57.52;MVD|Montevideo|Uruguay|-34.84|-56.03;EZE|Buenos Aires Ezeiza|Argentina|-34.82|-58.54;AEP|Buenos Aires Aeroparque|Argentina|-34.56|-58.42;COR|Córdoba|Argentina|-31.32|-64.21;MDZ|Mendoza|Argentina|-32.83|-68.80;ROS|Rosario|Argentina|-32.90|-60.78;IGR|Iguazú|Argentina|-25.74|-54.47;RES|Resistencia|Argentina|-27.45|-59.06;CNQ|Corrientes|Argentina|-27.45|-58.76;SLA|Salta|Argentina|-24.86|-65.49;TUC|Tucumán|Argentina|-26.84|-65.10;BRC|Bariloche|Argentina|-41.15|-71.16;USH|Ushuaia|Argentina|-54.84|-68.31;FTE|El Calafate|Argentina|-50.28|-72.05;GRU|São Paulo Guarulhos|Brasil|-23.43|-46.47;CGH|São Paulo Congonhas|Brasil|-23.63|-46.66;GIG|Río de Janeiro|Brasil|-22.81|-43.25;BSB|Brasilia|Brasil|-15.87|-47.92;SSA|Salvador de Bahía|Brasil|-12.91|-38.33;REC|Recife|Brasil|-8.13|-34.92;FOR|Fortaleza|Brasil|-3.78|-38.53;POA|Porto Alegre|Brasil|-29.99|-51.17;FLN|Florianópolis|Brasil|-27.67|-48.55;CWB|Curitiba|Brasil|-25.53|-49.18;IGU|Foz do Iguaçu|Brasil|-25.60|-54.49;MAO|Manaos|Brasil|-3.04|-60.05`;
const AP = {}; AP_RAW.split(';').forEach(s => { const [c, n, p, la, lo] = s.split('|'); AP[c] = { code: c, city: n, country: p, c: [+lo, +la] }; });
const PLACES = Object.values(AP);
const pad = n => String(n).padStart(2, '0');
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const eur = n => Math.round(n).toLocaleString('es-ES') + ' €';
const num = n => String(Math.round(n * 10) / 10).replace('.', ',');
const help = (t, cls = '') => `<span class="help ${cls}" tabindex="0" data-tip="${esc(t)}">?</span>`;
const DOW = ['Dom','Lun','Mar','Mié','Jue','Vie','Sáb'], MON = ['Ene','Feb','Mar','Abr','May','Jun','Jul','Ago','Sep','Oct','Nov','Dic'];
const addDays = (iso, n) => { const d = new Date(iso + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const toDMY = iso => /^\d{4}-\d{2}-\d{2}$/.test(iso || '') ? iso.slice(8, 10) + '/' + iso.slice(5, 7) + '/' + iso.slice(0, 4) : '';
const fromDMY = s => { const m = String(s).trim().match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})$/); if (!m) return null; const iso = `${m[3]}-${pad(+m[2])}-${pad(+m[1])}`, d = new Date(iso + 'T00:00:00Z'); return isNaN(d) || d.toISOString().slice(0, 10) !== iso ? null : iso; };
const fmtDate = iso => { if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return '—'; const d = new Date(iso + 'T00:00:00Z'); return `${DOW[d.getUTCDay()]} ${toDMY(iso)}`; };
const nm = c => AP[c] ? AP[c].city : (c || '¿?');
const placeLabel = c => AP[c] ? `${AP[c].code} · ${AP[c].city}, ${AP[c].country}` : (c || '');
const MODES = { flight: ['✈️', 'Vuelo'], train: ['🚆', 'Tren'], bus: ['🚌', 'Bus'], transfer: ['🚐', 'Transfer privado'], taxi: ['🚕', 'Taxi / VTC'], car: ['🚗', 'Coche de alquiler'], ferry: ['⛴️', 'Ferry / barco'], metro: ['🚇', 'Metro / tranvía'] };
const COLS_L = ['#0b8a6a', '#3f6fc4', '#7a58b8', '#b97a1c', '#b9494a', '#23869f', '#b05488', '#6a8a22'], COLS_D = ['#3ecf9f', '#74a5f5', '#b396ec', '#e8b65e', '#ee8c88', '#62c6dc', '#e592bd', '#a8c95f'];
const colorOf = k => (document.documentElement.classList.contains('dark') ? COLS_D : COLS_L)[k % 8];
const uid = () => Math.random().toString(36).slice(2, 8);

function resolvePlace(txt) {
  const t = String(txt || '').trim(); if (!t) return '';
  const m = t.match(/^([A-Za-z]{3})\b/); if (m && AP[m[1].toUpperCase()]) return m[1].toUpperCase();
  const l = t.toLowerCase();
  const hit = PLACES.find(p => p.city.toLowerCase() === l) || PLACES.find(p => p.city.toLowerCase().startsWith(l) && l.length >= 3);
  return hit ? hit.code : t.slice(0, 40);
}
$('placeList').innerHTML = PLACES.map(p => `<option value="${esc(placeLabel(p.code))}"></option>`).join('');

/* ===== Modelo ===== */
const LS_KEY = 'aerooptima.v6';
const leg = (o) => Object.assign({ mode: 'flight', carrier: '', via: '', price: 250, hours: 8, wait: 0, bagFee: 0, ground: 0, sep: false, dayOffset: 0, notes: '', edited: false, filter: '', fixed: '' }, o);
const stp = (o) => Object.assign({ city: '', kind: 'conn', nights: 0, fee: 0, hotel: 0 }, o);
function presetArg() {
  const day = 'Enero 2027';
  return {
    trip: { origin: 'BCN', dest: 'RES', dateOut: '2027-01-03', dateBack: '2027-01-31', round: true, retFrom: '', retTo: '', pax: 2, bags: 1 },
    its: [
      { id: uid(), name: 'Asunción + transfer PIGUI', ida: { stops: [stp({ city: 'ASU' })], legs: [leg({ carrier: 'Air Europa', via: 'MAD', price: 462, hours: 16, bagFee: 45 }), leg({ mode: 'transfer', carrier: 'PIGUI', price: 28, hours: 6, wait: 3, ground: 14, sep: true, notes: 'Transfer privado PIGUI: aeropuerto de Asunción → Resistencia' })] },
        vuelta: { stops: [stp({ city: 'ASU' }), stp({ city: 'GRU', kind: 'stop', nights: 3, fee: 22, hotel: 60 })], legs: [leg({ mode: 'transfer', carrier: 'PIGUI', price: 28, hours: 6, ground: 14, notes: 'Transfer privado PIGUI: Resistencia → aeropuerto de Asunción' }), leg({ carrier: 'LATAM', price: 150, hours: 3, wait: 4, bagFee: 45, sep: true }), leg({ carrier: 'Iberia', via: 'MAD', price: 351, hours: 12, bagFee: 45 })] } },
      { id: uid(), name: 'Buenos Aires (ITA)', ida: { stops: [stp({ city: 'EZE' })], legs: [leg({ carrier: 'ITA Airways', via: 'FCO', price: 477, hours: 15, bagFee: 37.5 }), leg({ carrier: 'Aerolíneas', via: 'AEP', price: 120, hours: 2, wait: 5, ground: 38, sep: true, bagFee: 37.5 })] },
        vuelta: { stops: [stp({ city: 'GRU', kind: 'stop', nights: 3, fee: 22, hotel: 60 })], legs: [leg({ carrier: 'GOL', price: 190, hours: 4, bagFee: 37.5, ground: 20 }), leg({ carrier: 'ITA Airways', via: 'FCO', price: 351, hours: 11.5, bagFee: 37.5 })] } },
      { id: uid(), name: 'LEVEL directo', ida: { stops: [stp({ city: 'EZE' })], legs: [leg({ carrier: 'LEVEL', price: 440, hours: 13, bagFee: 110 }), leg({ carrier: 'Aerolíneas', via: 'AEP', price: 120, hours: 2, wait: 5, ground: 38, sep: true, bagFee: 37.5 })] },
        vuelta: { stops: [stp({ city: 'GRU', kind: 'stop', nights: 3, fee: 22, hotel: 60 })], legs: [leg({ carrier: 'GOL', price: 190, hours: 4, bagFee: 37.5, ground: 20 }), leg({ carrier: 'LATAM', price: 400, hours: 11, bagFee: 110 })] } }
    ]
  };
}
function presetBlank() {
  return { trip: { origin: '', dest: '', dateOut: addDays(new Date().toISOString().slice(0, 10), 60), dateBack: addDays(new Date().toISOString().slice(0, 10), 74), round: true, retFrom: '', retTo: '', pax: 1, bags: 0, auto: true, stopovers: [] },
    its: [{ id: uid(), auto: true, name: 'Directo', ida: { stops: [], legs: [leg()] }, vuelta: { stops: [], legs: [leg()] } }] };
}
const PRI = { cheap: [5, 30], balanced: [12, 65], comfort: [25, 120] };

/* Sanitiza cualquier dato externo (localStorage / enlace compartido) */
const S = (v, n = 60) => (typeof v === 'string' || typeof v === 'number' ? String(v) : '').slice(0, n);
const N = (v, lo, hi, d = 0) => { v = (typeof v === 'string' || typeof v === 'number') ? parseFloat(v) : NaN; return isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d; };
const O = v => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});   // cualquier cosa que no sea un objeto → objeto vacío
const D = (v, d) => /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : d;
function cleanDir(x) {
  const stops = (Array.isArray(x && x.stops) ? x.stops : []).slice(0, 6).map(O).map(s => stp({ city: S(s.city, 40), kind: s.kind === 'stop' ? 'stop' : 'conn', nights: N(s.nights, 0, 60), fee: N(s.fee, 0, 5000), hotel: N(s.hotel, 0, 5000) }));
  let legs = (Array.isArray(x && x.legs) ? x.legs : []).slice(0, 7).map(O).map(l => leg({ mode: MODES[l.mode] ? l.mode : 'flight', carrier: S(l.carrier, 40), via: S(l.via, 30), price: N(l.price, 0, 50000, 0), hours: N(l.hours, 0, 200), wait: N(l.wait, 0, 200), bagFee: N(l.bagFee, 0, 2000), ground: N(l.ground, 0, 2000), sep: !!l.sep, dayOffset: N(l.dayOffset, 0, 10), notes: S(l.notes, 160), edited: !!l.edited, filter: /^(direct|sane|[A-Z]{3})$/.test(l.filter) ? l.filter : '', fixed: /^\d{4}-\d{2}-\d{2}$/.test(l.fixed) ? l.fixed : '' }));
  while (legs.length < stops.length + 1) legs.push(leg());
  legs = legs.slice(0, stops.length + 1);
  return { stops, legs };
}
function clean(o) {
  const t = O(o && o.trip), d0 = presetBlank().trip;
  const trip = { origin: S(t.origin, 40), dest: S(t.dest, 40), dateOut: D(t.dateOut, d0.dateOut), dateBack: D(t.dateBack, d0.dateBack), round: t.round !== false, retFrom: S(t.retFrom, 40), retTo: S(t.retTo, 40), pax: N(t.pax, 1, 9, 1), bags: N(t.bags, 0, 20, 0), auto: t.auto === true,
    stopovers: (Array.isArray(t.stopovers) ? t.stopovers : []).slice(0, 3).map(O).map(s => ({ city: S(s.city, 40), nights: N(s.nights, 1, 30, 2), hotel: N(s.hotel, 0, 5000), dir: s.dir === 'vuelta' ? 'vuelta' : 'ida', date: /^\d{4}-\d{2}-\d{2}$/.test(s.date) ? s.date : '' })).filter(s => s.city) };   // (no usar validISO aquí: se declara más abajo y clean() se ejecuta al cargar)
  const its = (Array.isArray(o && o.its) ? o.its : []).slice(0, 8).map(O).map((i, k) => ({ id: S(i.id, 12).replace(/[^A-Za-z0-9_-]/g, '') || uid(), name: S(i.name, 60) || 'Alternativa ' + (k + 1), ida: cleanDir(i.ida), vuelta: cleanDir(i.vuelta), auto: i.auto === true }));
  if (!its.length) return presetBlank();
  return { trip, its };
}
let saved = {};
try { saved = O(JSON.parse(localStorage.getItem(LS_KEY) || '{}')); } catch (e) {}
let model = clean(saved.trip ? saved : presetArg());
const state = { bagEst: N(+(localStorage.getItem('aerooptima.bagest') ?? 50), 0, 300, 50), flexLive: [], extraLive: [], hubLive: [], legOpen: {}, altsAll: false, lpOpen: false, comboWin: 0, monthly: [], live: [], liveMeta: null, calMonths: 1, calAll: false, monitorTotal: 0, flex: 3, trackerVersion: '', calendar: [], tv: N(saved.tv, 0, 60, 12), rv: N(saved.rv, 0, 300, 65), mct: N(saved.mct, 1, 12, 4.5), useMonitor: saved.useMonitor !== false, sel: 0, monitor: [] };
try { // enlace compartido
  const m = location.hash.match(/^#t=(.+)$/);
  if (m) { const j = O(JSON.parse(decodeURIComponent(escape(atob(m[1].replace(/-/g, '+').replace(/_/g, '/')))))); model = clean(j); if (j.tv != null) { state.tv = N(j.tv, 0, 60, 12); state.rv = N(j.rv, 0, 300, 65); state.mct = N(j.mct, 1, 12, 4.5); } }
} catch (e) {}
/* ===== Mis viajes: varios viajes con nombre guardados en el navegador ===== */
const TRIPS_KEY = 'aerooptima.trips.v1', ACTIVE_KEY = 'aerooptima.activeTrip', MAX_TRIPS = 30;
function withModel(t, f) { const old = model; model = { trip: t.trip, its: t.its }; try { return f(); } finally { model = old; } }
function loadTrips() {
  let arr = []; try { arr = JSON.parse(localStorage.getItem(TRIPS_KEY) || '[]'); } catch (e) {}
  const ids = new Set();
  return (Array.isArray(arr) ? arr : []).slice(0, MAX_TRIPS).map(O).filter(x => O(x.trip) && Array.isArray(x.its) && x.its.length).map(x => {
    const m = clean(x); let id = S(x.id, 12).replace(/[^A-Za-z0-9_-]/g, '') || uid(); while (ids.has(id)) id = uid(); ids.add(id);
    return { id, name: S(x.name, 40).trim() || 'Viaje', updated: S(x.updated, 30), tv: N(x.tv, 0, 60, 12), rv: N(x.rv, 0, 300, 65), mct: N(x.mct, 1, 12, 4.5), trip: m.trip, its: m.its };
  });
}
let TRIPS = loadTrips(), activeTrip = null, activeTimer = 0, delArm = null;
try { activeTrip = localStorage.getItem(ACTIVE_KEY); } catch (e) {}
if (!TRIPS.some(t => t.id === activeTrip) || location.hash.startsWith('#t=')) activeTrip = null;
{ const t = TRIPS.find(x => x.id === activeTrip);   // solo seguimos editando si lo que hay en pantalla ES ese viaje
  if (t && JSON.stringify(clean({ trip: t.trip, its: t.its })) !== JSON.stringify(clean({ trip: model.trip, its: model.its }))) activeTrip = null; }
function saveTrips() {
  try { localStorage.setItem(TRIPS_KEY, JSON.stringify(TRIPS)); if (activeTrip) localStorage.setItem(ACTIVE_KEY, activeTrip); else localStorage.removeItem(ACTIVE_KEY); return true; }
  catch (e) { toast('No se pudo guardar: almacenamiento lleno'); return false; }
}
const snapTrip = () => JSON.parse(JSON.stringify({ trip: model.trip, its: model.its, tv: state.tv, rv: state.rv, mct: state.mct }));
function scheduleActiveSave() { if (!activeTrip) return; clearTimeout(activeTimer); activeTimer = setTimeout(saveActive, 300); }
function saveActive() {
  clearTimeout(activeTimer); activeTimer = 0; const t = TRIPS.find(x => x.id === activeTrip); if (!t) return;
  Object.assign(t, snapTrip(), { updated: new Date().toISOString() }); saveTrips(); renderTrips();
}
function flushActive() { if (activeTimer) saveActive(); }
function detachTrip() { flushActive(); activeTrip = null; saveTrips(); renderTrips(); }
function saveTripAs() {
  if (TRIPS.length >= MAX_TRIPS) return toast(`Máximo ${MAX_TRIPS} viajes: elimina alguno`);
  flushActive(); const t0 = T();
  const name = S($('tripName').value, 40).trim() || S(`${nm(t0.origin) || 'Origen'} → ${nm(t0.dest) || 'Destino'} ${toDMY(t0.dateOut)}`, 40);
  const t = Object.assign({ id: uid(), name, updated: new Date().toISOString() }, snapTrip());
  TRIPS.push(t); activeTrip = t.id; $('tripName').value = ''; saveTrips(); renderTrips(); toast(`Guardado «${name}»: los cambios se guardan solos`);
}
function openTrip(id) {
  const t = TRIPS.find(x => x.id === id); if (!t) return; flushActive();
  model = clean(JSON.parse(JSON.stringify(t))); state.tv = t.tv; state.rv = t.rv; state.mct = t.mct; state.sel = 0; activeTrip = id; state.planAltId = null; try { localStorage.removeItem('aerooptima.planPin'); } catch (e) { /* sin almacenamiento */ } saveTrips();
  syncTripFields(); renderEditor(); recalc(); renderTrips(); toast(`Abierto «${t.name}»`);
}
function renameTrip(id, v) { const t = TRIPS.find(x => x.id === id); if (!t) return; t.name = S(v, 40).trim() || t.name; saveTrips(); renderTrips(); }
function dupTrip(id) {
  const t = TRIPS.find(x => x.id === id); if (!t) return; if (TRIPS.length >= MAX_TRIPS) return toast(`Máximo ${MAX_TRIPS} viajes: elimina alguno`);
  if (id === activeTrip) flushActive();
  TRIPS.push(Object.assign(JSON.parse(JSON.stringify(t)), { id: uid(), name: S(t.name + ' (copia)', 40), updated: new Date().toISOString() })); saveTrips(); renderTrips(); toast('Viaje duplicado');
}
function delTrip(id) {
  if (delArm !== id) { delArm = id; renderTrips(); setTimeout(() => { if (delArm === id) { delArm = null; renderTrips(); } }, 3000); return; }
  delArm = null; TRIPS = TRIPS.filter(x => x.id !== id); if (activeTrip === id) activeTrip = null; saveTrips(); renderTrips(); toast('Viaje eliminado');
}
function tripSummary(t) {
  try {
    return withModel(t, () => { const r = t.its.map(computeIt), b = r.reduce((a, c) => c.score < a.score ? c : a); return { total: b.total, per: b.perPax, alts: t.its.length }; });
  } catch (e) { return null; }
}
function renderTrips() {
  renderAgenda(); const box = $('tripList'); if (!box) return;
  if (box.contains(document.activeElement) && document.activeElement.tagName === 'INPUT') return;   // no pisar lo que se está escribiendo
  const a = TRIPS.find(x => x.id === activeTrip);
  $('tripActive').innerHTML = a ? `✏️ Estás editando <b>«${esc(a.name)}»</b>: los cambios se guardan solos. <button class="btn" onclick="detachTrip()" title="Sigue con este viaje pero sin tocar el guardado">Dejar de editar</button>`
    : `<span class="text-slate-500">Este viaje aún no está en tu lista. Ponle un nombre y pulsa «Guardar como nuevo».</span>`;
  if (!TRIPS.length) { box.innerHTML = '<div class="text-sm text-slate-500">Aún no has guardado ningún viaje.</div>'; return; }
  const sorted = [...TRIPS].sort((x, y) => (x.trip.dateOut || '9').localeCompare(y.trip.dateOut || '9') || x.name.localeCompare(y.name));
  let last = '', h = '';
  sorted.forEach(t => {
    const ym = (t.trip.dateOut || '').slice(0, 7), s = tripSummary(t), on = t.id === activeTrip;
    if (ym !== last) { last = ym; h += `<div class="text-xs font-extrabold uppercase tracking-wider text-slate-500 mt-2">${ym ? esc(MON[+ym.slice(5) - 1] + ' ' + ym.slice(0, 4)) : 'Sin fecha'}</div>`; }
    h += `<div class="trip-row ${on ? 'on' : ''}"><input class="fld trip-name" value="${esc(t.name)}" maxlength="40" aria-label="Nombre del viaje" onchange="renameTrip('${t.id}',this.value)">
      <div class="trip-meta">${esc(nm(t.trip.origin) || '?')} → ${esc(nm(t.trip.dest) || '?')} · ${esc(toDMY(t.trip.dateOut))}${t.trip.round ? ' → ' + esc(toDMY(t.trip.dateBack)) : ''} · ${t.trip.pax} pax · ${t.its.length} alt.${s ? ` · mejor <b>${eur(s.total)}</b> (${eur(s.per)}/pers)` : ''}</div>
      <div class="trip-btns"><button class="btn ${on ? '' : 'pri'}" ${on ? 'disabled' : ''} onclick="openTrip('${t.id}')">${on ? '✔ Abierto' : 'Abrir'}</button><button class="btn" onclick="dupTrip('${t.id}')">Duplicar</button><button class="btn del" onclick="delTrip('${t.id}')">${delArm === t.id ? '¿Seguro? Pulsa otra vez' : 'Eliminar'}</button></div></div>`;
  });
  box.innerHTML = h;
}
/* Agenda mensual: viajes guardados + el de pantalla sobre un calendario */
const MONL = ['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'], AG_COL = ['#047857','#1d4ed8','#b45309','#7e22ce','#be123c','#0e7490'];
let TODAY = null, agMonth = null;                       // TODAY solo lo usan los tests
const todayISO = () => TODAY || (d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`)(new Date());
const validISO = v => /^\d{4}-\d{2}-\d{2}$/.test(v || '') && !isNaN(new Date(v + 'T00:00:00Z')) && new Date(v + 'T00:00:00Z').toISOString().slice(0, 10) === v;
function agendaEvents() {
  const ev = [], add = (id, name, t, draft) => {
    if (!validISO(t.dateOut)) return; let end = t.round && validISO(t.dateBack) ? t.dateBack : t.dateOut; if (end < t.dateOut) end = t.dateOut;
    ev.push({ id, name, start: t.dateOut, end, draft, route: `${nm(t.origin) || '?'} → ${nm(t.dest) || '?'}` });
  };
  TRIPS.forEach(t => add(t.id, t.name, t.id === activeTrip ? model.trip : t.trip, false));
  if (!activeTrip) add('', 'Viaje en pantalla (sin guardar)', model.trip, true);
  ev.sort((a, b) => a.start.localeCompare(b.start) || a.name.localeCompare(b.name)); ev.forEach((e, i) => e.c = AG_COL[i % AG_COL.length]); return ev;
}
function agendaStays() {   // estancias del viaje en pantalla: de la alternativa que cuadra con tus fechas (la de stopover si hay stopovers, si no la elegida en el plan)
  if (!LIST.length) return [];
  const ok = LIST.filter(x => !x.offDate && !x.legs.some(l => l.invalid)), pin = planCur(), so = (T().stopovers || []).length > 0;
  const x = (so && ok.find(y => y.it.auto && /^a-s/.test(y.it.id))) || (pin && ok.includes(pin) ? pin : ok[0]) || null; if (!x) return [];
  const L = x.legs, out = [];
  for (let i = 0; i < L.length - 1; i++) { const a = L[i], b = L[i + 1];
    if (validISO(a.date) && validISO(b.date) && b.date > a.date && AP[a.to]) out.push({ city: nm(a.to), start: a.date, end: b.date, nights: daysBetween(a.date, b.date), last: i === L.length - 2 }); }
  return out;
}
const ST_COL = ['#7c2d12', '#164e63', '#581c87', '#365314', '#881337'];
function agendaGo(d) {
  const t = todayISO(); if (d === 0) agMonth = t.slice(0, 7); else { let y = +agMonth.slice(0, 4), m = +agMonth.slice(5) - 1 + d; y += Math.floor(m / 12); m = (m % 12 + 12) % 12; agMonth = `${Math.min(Math.max(y, 1970), 2100)}-${String(m + 1).padStart(2, '0')}`; }
  renderAgenda();
}
function daysBetween(a, b) { return Math.round((new Date(b + 'T00:00:00Z') - new Date(a + 'T00:00:00Z')) / 864e5); }
function renderAgenda() {
  const g = $('agGrid'); if (!g) return; const today = todayISO(), ev = agendaEvents(), stays = agendaStays(), tripName = ((TRIPS.find(x => x.id === activeTrip) || {}).name || 'viaje en pantalla').slice(0, 18);
  if (!agMonth) { const nx = ev.find(e => e.end >= today); agMonth = (nx ? (nx.start > today ? nx.start : today) : today).slice(0, 7); }
  const y = +agMonth.slice(0, 4), m = +agMonth.slice(5) - 1; $('agMonth').textContent = `${MONL[m]} ${y}`;
  const first = new Date(Date.UTC(y, m, 1)), lead = (first.getUTCDay() + 6) % 7, nd = new Date(Date.UTC(y, m + 1, 0)).getUTCDate(), cells = Math.ceil((lead + nd) / 7) * 7;
  let h = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'].map(x => `<div class="ag-h" role="columnheader">${x}</div>`).join('');
  for (let i = 0; i < cells; i++) {
    const d = new Date(Date.UTC(y, m, 1 - lead + i)), iso = d.toISOString().slice(0, 10), inM = d.getUTCMonth() === m;
    const here = ev.filter(e => e.start <= iso && iso <= e.end), show = here.slice(0, 3), sts = stays.map((q, k) => ({ q, k })).filter(o => o.q.start <= iso && iso <= o.q.end);
    h += `<div class="ag-d ${inM ? '' : 'out'} ${iso === today ? 'today' : ''}" role="gridcell"><span class="ag-n">${d.getUTCDate()}</span>`
      + show.map(e => { const on = e.id ? e.id === activeTrip : true, q = on ? sts.filter(o => o.q).pop() : null, st = q ? q.q : null, sk = q ? q.k : 0;
        const mk = iso === e.start || d.getUTCDay() === 1 || d.getUTCDate() === 1 || (st && iso === st.start), label = !mk ? '&nbsp;' : st ? (iso === e.start ? esc(e.name) + ' · ' : '') + '🏨 ' + esc(st.city) : esc(e.name);
        const full = `${e.name}: ${toDMY(e.start)}${e.end > e.start ? ' a ' + toDMY(e.end) : ''}` + (st ? ` · Estancia en ${st.city}: ${toDMY(st.start)} → ${toDMY(st.end)} (${st.nights} noches)` : '');
        const bg = st ? (sk % 2 ? `color-mix(in srgb, ${e.c} 55%, #ffffff)` : e.c) : e.c, tc = st && sk % 2 ? ';color:#0b1220' : '', cls = st ? 'ag-e stay' : 'ag-e';
        return e.id ? `<button class="${cls}" style="background-color:${bg}${tc}" onclick="openTrip('${e.id}')" aria-label="Abrir ${esc(full)}" title="${esc(full)}">${label}</button>` : `<span class="${cls} draft" style="background-color:${bg}${tc}" title="${esc(full)}">${label}</span>`; }).join('')
      + (here.length > 3 ? `<span class="ag-more">+${here.length - 3} más</span>` : '') + '</div>';
  }
  g.innerHTML = h;
  const up = ev.filter(e => e.end >= today).slice(0, 8);
  $('agNext').innerHTML = up.length ? '<div class="text-xs font-extrabold uppercase tracking-wider text-slate-500 mb-1">Próximos viajes</div>' + up.map(e => {
    const dd = daysBetween(today, e.start), when = e.start <= today ? 'en curso' : dd === 1 ? 'mañana' : `en ${dd} días`, len = daysBetween(e.start, e.end) + 1;
    return `<div class="ag-up"><span class="ag-dot" style="background:${e.c}"></span><b>${esc(e.name)}</b><span class="text-slate-500">${esc(e.route)} · ${esc(toDMY(e.start))}${e.end > e.start ? ' → ' + esc(toDMY(e.end)) : ''} · ${len} día${len > 1 ? 's' : ''}</span><span class="text-xs font-bold ${dd <= 30 ? 'text-emerald-600' : 'text-slate-500'}">${when}</span>${e.id ? `<button class="btn" onclick="openTrip('${e.id}')">Abrir</button>` : ''}</div>`;
  }).join('') : '<span class="text-slate-500">No hay viajes próximos: guarda uno en «Mis viajes» o pon fechas futuras al viaje en pantalla.</span>';
}
/* Deshacer / rehacer: instantáneas del viaje (se agrupan las ediciones rápidas seguidas) */
let HIST = [], HI = -1, histBusy = false, histT = 0;
const snap = () => JSON.stringify({ trip: model.trip, its: model.its });
function histPush() {
  if (histBusy) return; const s = snap(); if (HIST[HI] === s) return; const now = Date.now();
  if (HI > 0 && HI === HIST.length - 1 && now - histT < 800) HIST[HI] = s;
  else { HIST = HIST.slice(0, HI + 1); HIST.push(s); if (HIST.length > 60) HIST.shift(); HI = HIST.length - 1; }
  histT = now; histBtns();
}
function histBtns() { const u = $('undoBtn'), r = $('redoBtn'); if (u) u.disabled = HI <= 0; if (r) r.disabled = HI >= HIST.length - 1; }
function histGo(i) {
  if (i < 0 || i >= HIST.length) return; HI = i; histBusy = true;
  try { model = clean(JSON.parse(HIST[i])); state.sel = Math.min(state.sel, model.its.length - 1); syncTripFields(); renderEditor(); recalc(); } finally { histBusy = false; }
  histBtns();
}
function undo() { histGo(HI - 1); }
function redo() { histGo(HI + 1); }
document.addEventListener('keydown', e => {
  if (!(e.ctrlKey || e.metaKey) || e.altKey || /^(INPUT|TEXTAREA|SELECT)$/.test((e.target && e.target.tagName) || '')) return;
  const k = e.key.toLowerCase();
  if (k === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); } else if (k === 'y') { e.preventDefault(); redo(); }
});
function importTrip(inp) {
  const f = inp.files && inp.files[0]; inp.value = ''; if (!f) return;
  if (f.size > 500000) return toast('Archivo demasiado grande');
  const r = new FileReader();
  r.onload = () => {
    try {
      const j = O(JSON.parse(String(r.result)));
      if (!j.trip || !Array.isArray(j.its)) return toast('No parece un viaje de AeroOptima');
      detachTrip(); model = clean(j); state.sel = 0; syncTripFields(); renderEditor(); recalc(); toast('Viaje abierto (no está en «Mis viajes»: pulsa «Guardar como nuevo» si quieres conservarlo)');
    } catch (e) { toast('Archivo no válido'); }
  };
  r.onerror = () => toast('No se pudo leer el archivo'); r.readAsText(f);
}
function persist() { histPush(); scheduleActiveSave(); renderAgenda(); localStorage.setItem(LS_KEY, JSON.stringify({ trip: model.trip, its: model.its, tv: state.tv, rv: state.rv, mct: state.mct, useMonitor: state.useMonitor })); }
function toast(msg) { const t = $('toast'); t.textContent = msg; t.classList.add('show'); setTimeout(() => t.classList.remove('show'), 2200); }

/* ===== Cálculo ===== */
const T = () => model.trip;
const pathNodes = (it, dir) => { const t = T(); const a = dir === 'ida' ? t.origin : (t.retFrom || t.dest), b = dir === 'ida' ? t.dest : (t.retTo || t.origin); return [a, ...it[dir].stops.map(s => s.city), b]; };
const monChip = m => !m ? '' : m.source === 'vivo' ? '<span class="chip bg-emerald-100 text-emerald-800" title="Precio real de Google Flights consultado por el monitor">✈️ precio real</span>' : '<span class="chip bg-slate-100 text-slate-500" title="Precio visto en la caché de Aviasales: solo orientativo, puede estar desfasado">≈ estimación (caché)</span>';
/* Conexión que caracteriza un vuelo: la 1.ª escala FUERA de los países de salida y llegada (Roma, París…); si no hay (p. ej. solo Buenos Aires o Madrid) la 1.ª escala.
   Un itinerario «absurdo» (vuelve al país de destino antes de salir de él, o al de origen después de salir) no pertenece a ninguna conexión. */
const ctry = c => AP[c] ? AP[c].country : '';
const metro = c => AP[c] ? AP[c].country + '|' + AP[c].city.split(' ')[0] : c;      // EZE y AEP son la misma ciudad (Buenos Aires)
function silly(o, from, to) {
  const L = o.lays.map(x => x.id).filter(Boolean), cf = ctry(from), ct = ctry(to); if (!cf || !ct || cf === ct) return false;
  return L.some((c, i) => (ctry(c) === ct && L.slice(i + 1).some(d => ctry(d) !== ct)) || (ctry(c) === cf && L.slice(0, i).some(d => ctry(d) !== cf)));
}
function hubOf(o, from, to) {
  if (!o.stops) return 'direct'; const L = o.lays.map(x => x.id).filter(Boolean); if (!L.length) return '';
  if (from && to && silly(o, from, to)) return '';
  const cf = ctry(from), ct = ctry(to); return (cf && ct && L.find(c => AP[c] && ctry(c) !== cf && ctry(c) !== ct)) || L[0];
}
const optMatch = (o, f, from, to) => !f || (f === 'sane' ? o.stops <= 1 && !silly(o, from, to) : f === 'direct' ? o.stops === 0 : o.stops > 0 && (from && to ? (h => !!h && h !== 'direct' && metro(h) === metro(f))(hubOf(o, from, to)) : o.lays.some(x => x.id === f)));
function filtBest(o, d, date, f) { const lv = liveFor(o, d, date); if (!lv) return null; let arr = lv.options.filter(x => optMatch(x, f, o, d)); if (f === 'sane' && !arr.length) arr = lv.options;   // «sane»: hasta 1 escala y sin rodeos absurdos (si no hay, lo más barato)
  return arr.length ? arr.reduce((m, x) => x.price < m.price ? x : m) : null; }
/* Alternativas sugeridas: a partir de origen/destino y de los vuelos reales que trae el monitor (directo + cada conexión) y de los stopovers que añade el usuario */
const soNights = s => { const t = T(); if (!s.date || !validISO(t.dateOut) || !validISO(t.dateBack)) return s.nights;
  return Math.round(s.dir === 'ida' ? (Date.parse(s.date) - Date.parse(t.dateOut)) / 864e5 : (Date.parse(t.dateBack) - Date.parse(s.date)) / 864e5); };   // ida: noches hasta salir de allí · vuelta: noches desde que llegas hasta el regreso   // las noches se calculan con las fechas
const GROUND_OV = (() => { try { const o = JSON.parse(localStorage.getItem('aerooptima.ground') || '{}'); return o && typeof o === 'object' && !Array.isArray(o) ? o : {}; } catch (e) { return {}; } })();   // precio/horas de traslados escritos por ti: { 'ASU-RES': [150, 4] }
const gKey = (a, b) => [a, b].sort().join('-'), gOv = (a, b) => { const v = GROUND_OV[gKey(a, b)]; return Array.isArray(v) && isFinite(v[0]) && isFinite(v[1]) && v[0] >= 0 && v[0] <= 5000 && v[1] >= 0 && v[1] <= 48 ? v : null; };
function setGround(a, b, eurV, hV) { if (!/^[A-Z]{3}$/.test(a) || !/^[A-Z]{3}$/.test(b)) return; const e = parseFloat(eurV), hh = parseFloat(hV); if (!isFinite(e) || !isFinite(hh) || e < 0 || e > 5000 || hh < 0 || hh > 48) return toast('Precio u horas no válidos'); GROUND_OV[gKey(a, b)] = [e, hh]; try { localStorage.setItem('aerooptima.ground', JSON.stringify(GROUND_OV)); } catch (x) {} recalc(); toast('Traslado actualizado'); }
const NEAR = { RES: [['ASU', 150, 4]], CNQ: [['ASU', 150, 5]], FSA: [['ASU', 120, 3.5]] };   // aeropuertos grandes a los que se llega por tierra desde el destino: [código, € por persona, horas]
function groundAltsIda(t) {   // orden inverso: primero el stopover (São Paulo), luego vuelo a la ciudad grande cercana + traslado por tierra al destino; regreso por tierra y vuelo desde ella
  if (t.retFrom && t.retFrom !== t.dest || !t.round) return [];
  const out = [];
  (NEAR[t.dest] || []).filter(([x]) => AP[x] && x !== t.origin).forEach(([x, eur0, h0]) => t.stopovers.filter(s => s.dir === 'ida' && AP[resolvePlace(s.city)] && resolvePlace(s.city) !== x && soNights(s) >= 0 && soNights(s) <= 30).slice(0, 1).forEach(so => {
    const ov = gOv(t.dest, x), eur = ov ? ov[0] : eur0, h = ov ? ov[1] : h0, c = resolvePlace(so.city), nn = soNights(so), tr = o => leg(Object.assign({ mode: 'transfer', carrier: 'Traslado por tierra', price: eur, hours: h }, o));
    const ida = { stops: [stp({ city: c, kind: nn > 0 ? 'stop' : 'conn', nights: nn, hotel: so.hotel }), stp({ city: x, kind: 'conn' })], legs: [leg({ hours: 6 }), leg({ hours: 3, fixed: so.date }), tr({ fixed: so.date })] };
    const vuelta = { stops: [stp({ city: x, kind: 'conn' })], legs: [tr(), leg({ hours: 8, sep: true, wait: 4.5 })] };
    out.push({ id: ('a-g-' + x + '-i'), name: `Vía ${nm(x)} (por tierra) · ${nm(c).split(' ').slice(0, 2).join(' ')} primero`.slice(0, 60), auto: true, ida, vuelta });
  }));
  return out;
}
function groundAlts(t) {   // «Vía Asunción»: vuelo hasta el aeropuerto cercano + traslado por tierra (taxi/transfer/bus) hasta el destino, y a la vuelta al revés
  if (t.retFrom && t.retFrom !== t.dest) return [];
  return (NEAR[t.dest] || []).filter(([x]) => AP[x] && x !== t.origin && liveFor(t.origin, x, t.dateOut) && liveFor(t.origin, x, t.dateOut).options.length)  .map(([x, eur0, h0]) => {
    const ov = gOv(t.dest, x), eur = ov ? ov[0] : eur0, h = ov ? ov[1] : h0;
    const best = liveFor(t.origin, x, t.dateOut).options.reduce((m, o) => o.price < m.price ? o : m), tr = (o) => leg(Object.assign({ mode: 'transfer', carrier: 'Traslado por tierra', price: eur, hours: h }, o));
    const ida = { stops: [stp({ city: x, kind: 'conn' })], legs: [leg({ price: best.price, hours: best.dur ? Math.round(best.dur / 6) / 10 : 8 }), tr()] };
    const so = t.stopovers.find(s => s.dir === 'vuelta' && AP[resolvePlace(s.city)] && soNights(s) >= 0 && soNights(s) <= 30), c = so ? resolvePlace(so.city) : '', nn = so ? soNights(so) : 0;
    let vuelta = { stops: [stp({ city: x, kind: 'conn' })], legs: [tr(), leg({ hours: 8, sep: true, wait: 4.5 })] }, nameS = '';
    if (t.round && so && c !== x) { vuelta = { stops: [stp({ city: x, kind: 'conn' }), stp({ city: c, kind: nn > 0 ? 'stop' : 'conn', nights: nn, hotel: so.hotel })], legs: [tr({ fixed: so.date }), leg({ hours: 6, fixed: so.date, sep: true, wait: 4.5 }), leg({ hours: 6, fixed: t.dateBack })] }; nameS = ` + stopover en ${nm(c).split(' ').slice(0, 2).join(' ')}`; }
    return { id: 'a-g-' + x, name: `Vía ${nm(x)} (por tierra)${nameS}`.slice(0, 60), auto: true, ida, vuelta: t.round ? vuelta : { stops: [], legs: [leg()] } };
  });
}
const ALT_ORIG = { BCN: [['MAD', 90, 3]] };   // aeropuertos grandes a los que se llega en tren desde el origen: [código, € por persona, horas]
const ALT_VIA = { RES: [['COR', 70, 10]] };   // otras puertas de entrada para la alternativa «desde Madrid» (Córdoba, Argentina: autobús de ~10 h hasta Resistencia)
function madAlts(t) {   // «desde Madrid»: llegar a Madrid en tren (siempre) o en avión (si el monitor midió Barcelona⇄Madrid), vuelo Madrid→Asunción y traslado por tierra al destino; a la vuelta al revés
  if (t.retFrom && t.retFrom !== t.dest) return [];
  const out = [], pick = lv => { const a = lv.options.filter(o => o.stops <= 1 && !silly(o, lv.origin, lv.dest)); return (a.length ? a : lv.options).reduce((m, o) => o.price < m.price ? o : m); }, hrs = (o, d) => o.dur ? Math.round(o.dur / 6) / 10 : d;
  (ALT_ORIG[t.origin] || []).filter(([m]) => AP[m] && m !== t.dest).forEach(([m, eur0, h0]) => (NEAR[t.dest] || []).slice(0, 1).concat(ALT_VIA[t.dest] || []).filter(([x]) => AP[x] && x !== m && x !== t.origin).forEach(([x, eurG0, hG0]) => {
    const a = liveFor(m, x, t.dateOut), b = t.round ? liveFor(x, m, t.dateBack) : true; if (!a || !a.options.length || !b || (b !== true && !b.options.length)) return;
    const ov = gOv(t.origin, m), eur = ov ? ov[0] : eur0, h = ov ? ov[1] : h0, og = gOv(t.dest, x), eurG = og ? og[0] : eurG0, hG = og ? og[1] : hG0;
    const fa = pick(a), tr = o => leg(Object.assign({ mode: 'train', carrier: 'Traslado por tierra', price: eur, hours: h }, o)), gr = o => leg(Object.assign({ mode: 'transfer', carrier: 'Traslado por tierra', price: eurG, hours: hG }, o));
    const pa = liveFor(t.origin, m, t.dateOut), pb = t.round ? liveFor(m, t.origin, t.dateBack) : true, plane = !!(pa && pa.options.length && pb && (pb === true || pb.options.length));
    const mid = o => leg(Object.assign({ filter: 'sane', price: fa.price, hours: hrs(fa, 10), sep: true, wait: 4 }, o));
    const back = o => t.round ? leg(Object.assign({ filter: 'sane', price: pick(b).price, hours: hrs(pick(b), 10), sep: true, wait: 4.5 }, o)) : null;
    const mk = (id, nameBy, first, last) => ({ id, name: `Desde ${nm(m)} (${nameBy}) → ${nm(x)} → ${nm(t.dest)}`.slice(0, 60), auto: true,
      ida: { stops: [stp({ city: m, kind: 'conn' }), stp({ city: x, kind: 'conn' })], legs: [first, mid(), gr()] },
      vuelta: t.round ? { stops: [stp({ city: x, kind: 'conn' }), stp({ city: m, kind: 'conn' })], legs: [gr(), back(), last] } : { stops: [], legs: [leg()] } });
    out.push(mk('a-m-' + m + '-' + x, 'tren', tr(), tr({ sep: true, wait: 2 })));
    if (plane) out.push(mk('a-m-' + m + '-' + x + '-p', 'avión', leg({ filter: 'sane', price: pick(pa).price, hours: hrs(pick(pa), 2) }), t.round ? leg({ filter: 'sane', price: pick(pb).price, hours: hrs(pick(pb), 2), sep: true, wait: 2 }) : null));
  }));
  return out;
}
function hubAlts(t) {   // combinaciones de billetes SEPARADOS (otra aerolínea en cada vuelo) por cualquier ciudad de conexión de la que haya precios reales de los dos vuelos cortos
  if (t.retFrom && t.retFrom !== t.dest) return [];
  const pools = [...state.live, ...state.extraLive.filter(x => !x.ret), ...state.hubLive, ...state.flexLive].filter(x => x.options.length), pick = lv => { const a = lv.options.filter(o => o.stops <= 1 && !silly(o, lv.origin, lv.dest)); return (a.length ? a : lv.options).reduce((m, o) => o.price < m.price ? o : m); }, hrs = (o, d) => o.dur ? Math.round(o.dur / 6) / 10 : d;
  const cands = [...new Set(pools.filter(x => x.origin === t.origin && x.date === t.dateOut && x.dest !== t.dest && AP[x.dest] && metro(x.dest) !== metro(t.origin) && metro(x.dest) !== metro(t.dest)).map(x => x.dest))], out = [];
  cands.forEach(H => [...new Set(pools.filter(x => x.dest === t.dest && x.date === t.dateOut && x.origin !== t.origin && metro(x.origin) === metro(H)).map(x => x.origin))].forEach(S => {
    const a = liveFor(t.origin, H, t.dateOut), b = liveFor(S, t.dest, t.dateOut), c = t.round ? liveFor(t.dest, S, t.dateBack) : true, d = t.round ? liveFor(H, t.origin, t.dateBack) : true;
    if (!a || !b || !c || !d) return;
    const tx = o => leg(Object.assign({ mode: 'taxi', carrier: 'Taxi / VTC', price: Math.round(CHG_EUR / Math.max(1, Math.min(t.pax, 3))), hours: CHG_H }, o)), sw = S !== H;
    const fa = pick(a), fb = pick(b), fc = c === true ? null : pick(c), fd = d === true ? null : pick(d);
    const ida = { stops: sw ? [stp({ city: H, kind: 'conn' }), stp({ city: S, kind: 'conn' })] : [stp({ city: H, kind: 'conn' })], legs: [leg({ filter: 'sane', price: fa.price, hours: hrs(fa, 10) }), ...(sw ? [tx()] : []), leg({ filter: 'sane', price: fb.price, hours: hrs(fb, 3), sep: true, wait: 5 })] };
    const vuelta = t.round ? { stops: sw ? [stp({ city: S, kind: 'conn' }), stp({ city: H, kind: 'conn' })] : [stp({ city: H, kind: 'conn' })], legs: [leg({ filter: 'sane', price: fc.price, hours: hrs(fc, 3) }), ...(sw ? [tx()] : []), leg({ filter: 'sane', price: fd.price, hours: hrs(fd, 10), sep: true, wait: 5 })] } : { stops: [], legs: [leg()] };
    out.push({ est: fa.price + fb.price + (fc ? fc.price + fd.price : 0), alt: { id: 'a-h-' + H + '-' + S, name: `Vía ${nm(H).split(' ').slice(0, 2).join(' ')} (2 billetes${sw ? ', cambia de aeropuerto' : ''})`.slice(0, 60), auto: true, ida, vuelta } });
  }));
  return out.sort((p, q) => p.est - q.est).slice(0, 3).map(x => x.alt);
}
function buildAutoAlts(keepN) {
  const t = T(); if (!AP[t.origin] || !AP[t.dest] || t.origin === t.dest) return [];
  const rf = t.retFrom || t.dest, rt = t.retTo || t.origin, lvA = liveFor(t.origin, t.dest, t.dateOut), lvB = t.round ? liveFor(rf, rt, t.dateBack) : null;
  const mk = (id, name, ida, vuelta) => ({ id, name: name.slice(0, 60), auto: true, ida, vuelta });
  const one = (f, o) => ({ stops: [], legs: [leg(Object.assign({ filter: f || '' }, o || {}))] });
  const out = [], groups = new Map();
  let gl = [];
  if (lvA && lvA.options.length) {
    lvA.options.forEach(o => { const k = hubOf(o, t.origin, t.dest); if (!k) return; const g = groups.get(k); if (!g || o.price < g.price) groups.set(k, { f: k, price: o.price, hours: o.dur ? Math.round(o.dur / 6) / 10 : 8, lays: o.lays.map(x => x.id).filter(x => AP[x]) }); });
    gl = [...groups.values()].filter(g => g.f !== 'direct').sort((p, q) => p.price - q.price);
    const cap = Math.max(3, 12 - keepN - t.stopovers.length - groundAlts(t).length - groundAltsIda(t).length - madAlts(t).length - hubAlts(t).length);
    [...groups.values()].sort((p, q) => (p.f === 'direct' ? -1 : 0) - (q.f === 'direct' ? -1 : 0) || p.price - q.price).slice(0, cap).forEach(g => {
      const vf = lvB && lvB.options.some(o => optMatch(o, g.f, rf, rt)) ? g.f : '', hb = vf ? filtBest(rf, rt, t.dateBack, vf) : null;
      out.push(mk(g.f === 'direct' ? 'a-direct' : 'a-v-' + g.f, (g.f === 'direct' ? 'Vuelo directo' : 'Con escala en ' + [g.f, ...g.lays.filter(c => metro(c) !== metro(g.f))].map(c => nm(c).split(' ').slice(0, 2).join(' ')).filter((c, i, a) => a.indexOf(c) === i).join(' y ')) + (t.round && !vf ? (g.f === 'direct' ? ' (ida)' : ' (solo ida)') : ''), one(g.f, { price: g.price, hours: g.hours }), t.round ? one(vf, { price: hb ? hb.price : 250, hours: hb && hb.dur ? Math.round(hb.dur / 6) / 10 : g.hours }) : one('')));
    });
  } else out.push(mk('a-any', `${t.origin}→${t.dest} · sin datos reales aún`, one(''), one('')));
  t.stopovers.forEach((s, j) => {
    const c = resolvePlace(s.city), nn = soNights(s); if (!AP[c] || nn < 0 || nn > 30) return;
    const stp1 = [stp({ city: c, kind: nn > 0 ? 'stop' : 'conn', nights: nn, hotel: s.hotel })], two = () => ({ stops: stp1, legs: s.dir === 'vuelta' ? [leg({ hours: 6, fixed: s.date }), leg({ hours: 6, fixed: t.dateBack })] : [leg({ hours: 6 }), leg({ hours: 6 })] });
    out.push(mk('a-s' + j, nn > 0 ? (s.dir === 'ida' ? `${nm(c)} primero (${nn} noche${nn === 1 ? '' : 's'}) → ${nm(t.dest)}` : `Stopover en ${nm(c)} (${nn} noche${nn === 1 ? '' : 's'})`) : `Vía ${nm(c)} (mismo día)`, s.dir === 'ida' ? two() : one(''), s.dir === 'vuelta' ? two() : one('')));
    if (nn > 0 && s.dir === 'vuelta') gl.slice(1, 4).forEach(g => out.push(mk('a-s' + j + '-' + g.f, ('Stopover en ' + nm(c).split(' ').slice(0, 2).join(' ') + ' · ida por ' + [g.f, ...g.lays.filter(x => metro(x) !== metro(g.f))].map(x => nm(x).split(' ').slice(0, 2).join(' ')).filter((x, i, b) => b.indexOf(x) === i).join(' y ')), one(g.f, { price: g.price, hours: g.hours }), two())));
  });
  const all = out.concat(groundAlts(t), groundAltsIda(t), madAlts(t), hubAlts(t));
  if (t.stopovers.length && !state.noStopShow) { const keep = all.filter(x => !/^a-(direct|v-|any|h-|m-)/.test(x.id)); if (keep.length) return keep; }   // con stopover obligatorio solo se ofrecen las alternativas que lo incluyen
  return all;
}
function toggleNoStop() { state.noStopShow = !state.noStopShow; recalc(); }
function syncAutoAlts() {
  const t = T(); if (!t || !t.auto) return false;
  const keep = model.its.filter(x => !x.auto), gen = buildAutoAlts(keep.length); if (!gen.length) return false;
  const old = new Map(model.its.filter(x => x.auto).map(x => [x.id, x]));
  gen.forEach(g => { const o = old.get(g.id); if (!o) return; ['ida', 'vuelta'].forEach(d => g[d].legs.forEach((l, i) => { const ol = o[d].legs[i]; if (ol && ol.edited) { l.price = ol.price; l.edited = true; } })); });
  const next = [...gen, ...keep].slice(0, 14);
  if (JSON.stringify(next) === JSON.stringify(model.its)) return false;
  const cur = model.its[state.sel]; model.its = next; state.sel = Math.max(0, cur ? next.findIndex(x => x.id === cur.id) : 0); return true;
}
function monitorFor(o, d, date) {
  if (!state.useMonitor) return null;
  return state.monitor.find(x => x.origin === o && x.dest === d && x.date === date && !x.airline && x.price_eur != null) || null;
}
const CHG_EUR = 45, CHG_H = 2;   // estimación de un taxi/transfer entre aeropuertos de la misma ciudad (por coche de hasta 3 personas) y del tiempo perdido
const airportChanges = o => (o && Array.isArray(o.segs) ? o.segs.slice(1).map((g, i) => o.segs[i].to !== g.from ? `${o.segs[i].to}→${g.from}` : '').filter(Boolean) : []);
function computeIt(it) {
  const t = T(), P = t.pax, rooms = Math.ceil(P / 2), res = { incomplete: false, missing: false, offDate: '', legs: [], tickets: 0, bags: 0, ground: 0, stay: 0, hours: 0, risk: 0, warns: [], nights: 0 };
  ['ida', 'vuelta'].forEach(dir => {
    if (dir === 'vuelta' && !t.round) return;
    const nodes = pathNodes(it, dir); let cur = dir === 'ida' ? t.dateOut : t.dateBack;
    it[dir].legs.forEach((l, i) => {
      const date = l.fixed ? l.fixed : addDays(cur, l.dayOffset || 0); cur = date;   // «fixed»: fecha escrita por el usuario para ese tramo
      const from = nodes[i], to = nodes[i + 1], prev = i > 0 ? it[dir].stops[i - 1] : null, next = i < it[dir].stops.length ? it[dir].stops[i] : null;
      const pk = l.mode === 'flight' && !l.edited ? pickFor(from, to, date, l.filter, it.id) : null;       // vuelo elegido en el Plan de vuelos
      const mon = l.mode === 'flight' && !l.edited && !pk ? monitorFor(from, to, date) : null;
      const fo = l.mode === 'flight' && !l.edited && !pk && state.useMonitor ? filtBest(from, to, date, l.filter || '') : null;   // vuelo más barato que cumple la conexión de esta alternativa
      const price = pk ? pk.price : fo ? fo.price : mon ? mon.price_eur : l.price;
      const invalid = !AP[from] || !AP[to], est = l.mode === 'flight' && !pk && !fo && !(mon && mon.source === 'vivo') && !l.edited;   // est: el importe no es un precio real
      if (invalid || (it.auto && est)) res.missing = true;
      const stay = next ? (next.fee * P + (next.kind === 'stop' ? next.hotel * next.nights * rooms : 0)) : 0;
      const cgs = (pk ? pk.opt : fo) ? airportChanges(pk ? pk.opt : fo) : [], chgCost = cgs.length * CHG_EUR * Math.ceil(P / 3);   // cambio de aeropuerto (p. ej. EZE→AEP): taxi/transfer por tu cuenta
      const od = pk ? pk.opt : fo, bagIncl = !!(od && /incluid|included|free|gratis/i.test(od.bag || '')), bagEst = l.mode === 'flight' && t.bags > 0 && !l.bagFee && !l.edited && (it.auto || od) && !bagIncl ? state.bagEst : 0;   // sin tarifa de maleta conocida: estimación por maleta y billete
      const flightL = l.mode === 'flight', bags = (l.bagFee || bagEst) * t.bags, ground = l.ground * P + chgCost + (flightL ? 0 : price * P), tickets = flightL ? price * P : 0;   // el precio de un traslado/bus/tren cuenta como «Traslados», no como «Billetes»
      const fh = l.mode === 'flight' && od && od.dur ? od.dur / 60 : l.hours;   // horas reales del vuelo elegido (incluye sus escalas); si no hay, las del tramo
      const hrs = fh + l.wait + cgs.length * CHG_H, risk = (prev && l.sep && !(prev.kind === 'stop' && prev.nights > 0)) ? 1 : 0;
      const money = (tickets + bags + ground + stay) / P;
      const info = { dir, i, leg: l, from, to, date, price, mon, pk, opt: od, cgs, chgCost, est, bagEst, fh, invalid, tickets, bags, ground, stay, hrs, risk, money, score: money + hrs * state.tv + risk * state.rv, next, prev };
      res.legs.push(info); res.tickets += tickets; res.bags += bags; res.ground += ground; res.stay += stay; res.hours += hrs; res.risk += risk;
      if (prev && l.sep && l.wait < state.mct && !(prev.kind === 'stop' && prev.nights > 0)) res.warns.push(`Margen corto (${num(l.wait)} h) en ${nm(from)} con billetes separados: si el anterior se retrasa pierdes el siguiente.`);
      if (!AP[from] || !AP[to]) res.warns.push(`Falta elegir una ciudad válida en ${nm(from)} → ${nm(to)}.`);
      if (bagEst > 0 && !res.warns.some(w => w.startsWith('Maletas'))) res.warns.push(`Maletas: sin tarifa real se estiman ${eur(state.bagEst)} por maleta y billete (ajústalo en Laboratorio → Ajustes); confirma el equipaje en la aerolínea.`);
      if (next && next.kind === 'stop') res.nights += next.nights;
      if (next && next.kind === 'stop') cur = addDays(cur, next.nights);
    });
  });
  const lastV = t.round ? [...res.legs].reverse().find(l => l.dir === 'vuelta') : null, firstV = t.round ? res.legs.find(l => l.dir === 'vuelta') : null;
  // solo con fechas fijadas por ti o por las sugeridas: en las manuales antiguas «Regreso» es el día que sales del destino
  if (lastV && firstV && firstV.leg.fixed && validISO(t.dateBack) && lastV.date !== t.dateBack) { res.offDate = lastV.date; res.warns.push(`Esta alternativa vuelve el ${toDMY(lastV.date)}, no el ${toDMY(t.dateBack)} que pusiste como regreso.`); }
  res.incomplete = res.missing || !!res.offDate;
  res.total = res.tickets + res.bags + res.ground + res.stay;
  res.perPax = res.total / P;
  res.score = res.perPax + res.hours * state.tv + res.risk * state.rv;
  res.it = it; return res;
}
const scoreInfo = x => { const P = T().pax, tv = state.tv, rv = state.rv; return `<details class="inline"><summary class="cursor-pointer underline">cómo se calcula</summary><div class="text-[11px] mt-1 leading-snug">Por persona: billetes+maletas+traslados+hotel <b>${eur((x.total) / P)}</b> + tiempo <b>${num(x.hours)} h × ${tv} €/h = ${eur(x.hours * tv)}</b> + riesgo <b>${x.risk} × ${rv} € = ${eur(x.risk * rv)}</b> = <b>${Math.round(x.score)}</b>.<br>Maletas: ${eur(x.bags)} total${x.legs.some(l => l.bagEst) ? ' (con estimación de ' + eur(state.bagEst) + '/maleta y billete donde no hay tarifa)' : ''} · espera entre tramos: ${num(x.legs.reduce((a, l) => a + l.leg.wait, 0))} h · cambios de aeropuerto: ${eur(x.legs.reduce((a, l) => a + l.chgCost, 0))}.</div></details>`; };
let LIST = [];
function recalc(skipEditor) {
  if (syncAutoAlts() && typeof renderEditor === 'function') renderEditor();
  LIST = model.its.map((it, k) => Object.assign(computeIt(it), { k, color: colorOf(k) })).sort((a, b) => (a.incomplete - b.incomplete) || (a.score - b.score));   // las alternativas con precios incompletos van detrás
  if (!LIST.length) {   // sin alternativas (origen = destino, ciudad desconocida, sin datos): mensaje en vez de error
    $('tripStrip').textContent = 'Elige un origen y un destino válidos y distintos para ver alternativas.';
    $('kpiBestPrice').textContent = '— €'; $('kpiBestRoute').textContent = '—'; $('kpiPerPax').textContent = '— €'; $('kpiBagNote').textContent = '—'; $('kpiSave').textContent = '— €'; $('kpiSaveNote').textContent = '—';
    $('cards').innerHTML = '<div class="card p-6 text-sm text-slate-500">No hay alternativas todavía: revisa el origen, el destino y las fechas en «Tu viaje» (o activa las alternativas automáticas / crea una a mano).</div>';
    ['plan', 'legPrices', 'lpActions'].forEach(i => { const e = $(i); if (e) e.innerHTML = ''; });
    renderAutoPanel(); persist(); scheduleHeavy(); return;
  }
  renderHeader(); renderCards(); renderPlan(); renderDays(); renderLegPrices(); renderAutoPanel(); renderNext(); renderSavings(); persist(); scheduleHeavy();
}
/* Lo costoso (gráficas, mapa, laboratorio) se agrupa en un único frame aunque cambies varios datos seguidos */
let heavyQueued = false;
function scheduleHeavy() {
  if (heavyQueued) return; heavyQueued = true;
  requestAnimationFrame(() => { heavyQueued = false; renderHeavy(); });
}
function renderHeavy() {
  renderCharts(); renderGlobe(); renderMonitorList(); renderCalendar(); renderAgenda();
  if (!$('advancedPanel').classList.contains('hidden')) renderAdvanced();
}

/* ===== Enlaces de búsqueda ===== */
const gf = (a, b, d) => `https://www.google.com/travel/flights?q=${encodeURIComponent(`Flights from ${a} to ${b} on ${d}`)}`;
const sky = (a, b, d) => `https://www.skyscanner.es/transporte/vuelos/${a.toLowerCase()}/${b.toLowerCase()}/${d.replace(/-/g, '').slice(2)}/`;
const r2r = (a, b) => `https://www.rome2rio.com/map/${encodeURIComponent(nm(a))}/${encodeURIComponent(nm(b))}`;
function searchLinks(x) {
  if (x.leg.mode === 'flight' && AP[x.from] && AP[x.to]) return `<a class="underline text-emerald-600" target="_blank" rel="noopener" href="${gf(x.from, x.to, x.date)}">Google Flights ↗</a> · <a class="underline text-emerald-600" target="_blank" rel="noopener" href="${sky(x.from, x.to, x.date)}">Skyscanner ↗</a>`;
  return `<a class="underline text-emerald-600" target="_blank" rel="noopener" href="${r2r(x.from, x.to)}">Rome2rio ↗</a>`;
}

/* ===== Cabecera y KPIs ===== */
function chain(it, dir) { return pathNodes(it, dir).map((c, i, a) => { const s = i > 0 && i < a.length - 1 ? it[dir].stops[i - 1] : null; return `<span class="chip ${s && s.kind === 'stop' ? 'chip-stop' : 'bg-white/10'}">${esc(nm(c))}${s && s.kind === 'stop' ? ` · ${s.nights}n` : ''}</span>`; }).join('<span class="opacity-50">➜</span>'); }
function renderHeader() {
  const t = T(), b = LIST[0], w = LIST[LIST.length - 1];
  $('tripStrip').innerHTML = `<span class="font-bold text-emerald-300">Ida</span> ${chain(b.it, 'ida')}` + (t.round ? ` <span class="mx-2 opacity-40">|</span> <span class="font-bold text-emerald-300">Vuelta</span> ${chain(b.it, 'vuelta')}` : '') + ` <span class="mx-2 opacity-40">|</span> <span class="opacity-80">${toDMY(t.dateOut)}${t.round ? ' → ' + toDMY(t.dateBack) : ''} · ${t.pax} pax · ${t.bags} 🧳</span>`;
  $('kpiBestPrice').textContent = (b.incomplete ? '≈ ' : '') + eur(b.total); $('kpiBestRoute').textContent = '★ ' + b.it.name + (b.offDate ? ' · ⚠️ vuelve el ' + toDMY(b.offDate) : b.incomplete ? ' · ⚠️ faltan precios reales' : '');
  $('kpiPerPax').textContent = eur(b.perPax); $('kpiBagNote').textContent = `${t.pax} pasajero${t.pax > 1 ? 's' : ''} · ${t.bags} maleta${t.bags === 1 ? '' : 's'} · ${num(b.hours)} h`;
  const pool = LIST.some(x => !x.incomplete) ? LIST.filter(x => !x.incomplete) : LIST, hi = pool.reduce((a, c) => c.total > a.total ? c : a), lo = pool.reduce((a, c) => c.total < a.total ? c : a); $('kpiSave').textContent = pool.length > 1 ? eur(hi.total - lo.total) : '—'; $('kpiSaveNote').textContent = pool.length > 1 ? `«${lo.it.name}» vs «${hi.it.name}»` : 'Añade otra alternativa para comparar';
  $('paxN').textContent = t.pax; $('bagsN').textContent = t.bags;
  $('bagR').value = state.bagEst; $('bagV').textContent = state.bagEst; $('tvR').value = state.tv; $('rvR').value = state.rv; $('mctR').value = state.mct; $('tvV').textContent = state.tv; $('rvV').textContent = state.rv; $('mctV').textContent = String(state.mct).replace('.', ',');
  document.querySelectorAll('[data-p]').forEach(bt => { const p = PRI[bt.dataset.p]; bt.classList.toggle('pri', p[0] === state.tv && p[1] === state.rv); });
}
function syncTripFields() {
  const t = T();
  $('fOrigin').value = placeLabel(t.origin); $('fDest').value = placeLabel(t.dest); $('fOut').value = toDMY(t.dateOut); $('fBack').value = toDMY(t.dateBack);
  $('fRound').checked = t.round; $('fBack').disabled = !t.round; $('fRetFrom').value = placeLabel(t.retFrom); $('fRetTo').value = placeLabel(t.retTo);
}

/* ===== Tarjetas ===== */
function badges(x, k) {
  const out = [], pool = LIST.some(y => !y.incomplete) ? LIST.filter(y => !y.incomplete) : LIST, cheapest = pool.reduce((a, b) => b.total < a.total ? b : a), fastest = pool.reduce((a, b) => b.hours < a.hours ? b : a);
  if (x.missing) out.push(['⚠️ total incompleto: faltan precios reales', 'bg-amber-100 text-amber-800']);
  if (x.offDate) out.push(['⚠️ vuelve el ' + toDMY(x.offDate) + ', no el ' + toDMY(T().dateBack), 'bg-rose-100 text-rose-800']);
  if (k === 0 && LIST.length > 1 && !x.incomplete) out.push(['🏆 Mejor puntuación', 'bg-emerald-100 text-emerald-800']);
  if (pool.length > 1 && x === cheapest) out.push(['💸 La más barata', 'bg-blue-100 text-blue-800']);
  if (pool.length > 1 && x === fastest) out.push(['⚡ La más rápida', 'bg-purple-100 text-purple-800']);
  if (x.nights) out.push([`🏨 ${x.nights} noches de stopover`, 'bg-amber-100 text-amber-800']);
  if (x.risk) out.push([`⚠️ ${x.risk} conexión${x.risk > 1 ? 'es' : ''} con billetes separados`, 'bg-rose-50 text-rose-700']);
  return out.map(([t, c]) => `<span class="chip ${c}">${t}</span>`).join(' ');
}
function planInline(x) {   // plan de vuelos integrado en la tarjeta de la alternativa elegida
  const c = planCov(x);
  if (x.it !== planCur().it) return `<div class="plan-inline mt-4"><div class="text-xs text-slate-500">${c.real} de ${c.n} vuelos con precio real · ${c.picked} elegidos${c.miss.length ? ' · sin precio real: ' + c.miss.map(esc).join(', ') : ''}</div>
    <button type="button" class="btn pri mt-2" onclick="setPlanAlt('${esc(x.it.id)}')">👉 Elegir esta alternativa y sus vuelos</button></div>`;
  const bad = x.legs.some(l => l.invalid) ? `<div class="text-xs rounded-lg p-2 mt-2 lp-warn">⚠️ A esta alternativa le falta elegir la ciudad de una escala, así que su total no es fiable. ${x.it.auto ? '' : `Edítala en «Modo avanzado» o <button type="button" class="btn" onclick="removeAlt('${esc(x.it.id)}')">🗑 quítala</button>.`}</div>` : '';
  return `<div id="sec-plan" class="plan-inline on mt-4" aria-labelledby="planTitle">${bad}<div class="flex flex-wrap items-center justify-between gap-2"><h3 id="planTitle" class="font-extrabold text-lg">② Elige un vuelo en cada tramo</h3>
    <button type="button" class="btn pri" onclick="copyPlan()" title="Copia el plan de compra como texto">📋 Copiar plan</button></div>
    <div class="plan-prog mt-2" role="progressbar" aria-valuemin="0" aria-valuemax="${c.n}" aria-valuenow="${c.picked}"><i style="width:${c.n ? Math.round(c.picked / c.n * 100) : 0}%"></i></div>
    <p class="text-xs text-slate-500 mt-1">${c.real} de ${c.n} vuelos con precio real · ${c.picked} elegidos. Abre un tramo y pulsa el vuelo que quieras comprar en cada tramo: el total se recalcula y abajo tienes la lista «Qué comprar».${c.miss.length ? ' Sin precio real: ' + c.miss.map(esc).join(', ') + ' (búscalo en Google Flights y escribe el precio).' : ''}</p>
    <div id="planBody" class="mt-3 space-y-3"></div><div id="planSummary" class="plan-sum mt-4"></div></div>`;
}
function renderCards() {
  const max = Math.max(...LIST.map(x => x.total), 1), cur0 = planCur(), vis = new Set(state.altsAll ? LIST : LIST.filter((x, k) => k < 4 || x === cur0 || !x.it.auto || /^a-[sgmh]/.test(x.it.id))), hid = LIST.length - vis.size;
  $('cards').innerHTML = LIST.map((x, k) => {
    const dirs = ['ida', 'vuelta'].filter(d => d === 'ida' || T().round);
    const body = dirs.map(d => {
      const rows = x.legs.filter(l => l.dir === d).map(l => `
        <div class="flex flex-wrap items-center gap-x-3 gap-y-1 py-1.5 border-b border-slate-100 last:border-0">
          <span class="text-xs text-slate-400 w-20">${fmtDate(l.date)}</span>
          <span class="font-bold text-sm">${MODES[l.leg.mode][0]} ${esc(nm(l.from))} → ${esc(nm(l.to))}</span>
          <span class="text-xs text-slate-500">${esc(l.leg.carrier)}${l.leg.via ? ' · vía ' + esc(l.leg.via) : ''} · ${num(l.leg.hours)} h${l.leg.wait ? ' + ' + num(l.leg.wait) + ' h espera' : ''}</span>
          ${monChip(l.pk ? { source: 'vivo' } : l.mon)}${l.bagEst > 0 ? `<span class="chip bg-slate-100 text-slate-700" title="Sin tarifa real de equipaje: estimación de ${eur(l.bagEst)} por maleta en este billete (ajustable en Laboratorio → Ajustes)">🧳 ≈ ${eur(l.bagEst * T().bags)}</span>` : ''}${l.cgs && l.cgs.length ? `<span class="chip bg-amber-100 text-amber-800" title="El vuelo cambia de aeropuerto en la misma ciudad (${esc(l.cgs.join(', '))}): taxi o transfer privado por tu cuenta. Se suma una estimación de ${CHG_EUR} € por traslado y ${CHG_H} h">🚕 traslado ${esc(l.cgs.join(', '))} ≈ ${eur(l.chgCost)} · ${CHG_H * l.cgs.length} h</span>` : ''}${l.invalid ? '<span class="chip bg-rose-50 text-rose-700">⚠️ falta elegir la ciudad</span>' : l.est && !(l.mon && l.mon.source !== 'vivo') && (x.it.auto || state.live.length) ? '<span class="chip bg-amber-100 text-amber-800" title="No hay precio real de este tramo: el importe es un valor de relleno o escrito por ti">⚠️ sin precio real</span>' : ''}
          <span class="ml-auto font-black text-sm">${eur(l.price)}<span class="text-[10px] font-semibold text-slate-400"> /pers</span></span>
          <span class="text-[11px] w-full sm:w-auto">${searchLinks(l)}</span>
        </div>
        ${l.next && l.next.kind === 'stop' ? `<div class="text-xs rounded-lg bg-amber-50 text-amber-800 px-3 py-1.5 my-1">🏨 Stopover en <b>${esc(nm(l.next.city))}</b>: ${l.next.nights} noche${l.next.nights === 1 ? '' : 's'}${l.next.hotel ? ` · hotel ${eur(l.next.hotel)}/noche = ${eur(l.next.hotel * l.next.nights * Math.ceil(T().pax / 2))}` : l.next.nights > 0 ? ' · <b>hotel 0 €</b> (pon el precio por noche en «¿Quieres hacer un stopover?» o en el editor)' : ''}${l.next.fee ? ` · tasa ${eur(l.next.fee)}/pers` : ''}</div>` : ''}`).join('');
      return `<div class="mt-3"><div class="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">${d === 'ida' ? '🛫 Ida' : '🛬 Vuelta'}</div>${rows}</div>`;
    }).join('');
    const parts = [['Billetes', x.tickets, '#10b981'], ['Maletas', x.bags, '#3b82f6'], ['Traslados', x.ground, '#a855f7'], ['Stopover/hotel', x.stay, '#f59e0b']].filter(p => p[1] > 0);
    const bar = `<div class="flex h-2.5 rounded-full overflow-hidden mt-3" style="width:${Math.max(25, x.total / max * 100)}%">${parts.map(p => `<div title="${p[0]}: ${eur(p[1])}" style="background:${p[2]};width:${p[1] / x.total * 100}%"></div>`).join('')}</div>
      <div class="flex flex-wrap gap-x-3 text-[11px] text-slate-500 mt-1">${parts.map(p => `<span><i style="display:inline-block;width:.5rem;height:.5rem;border-radius:9999px;background:${p[2]}"></i> ${p[0]} ${eur(p[1])}</span>`).join('')}</div>`;
    const tips = [...new Set(x.warns)].map(w => `<li class="text-rose-700">⚠️ ${esc(w)}</li>`).join('');
    const check = [`Confirma en Google Flights el precio de cada tramo antes de comprar.`, x.risk ? 'Con billetes separados: factura/recoge el equipaje y deja margen; considera un seguro de viaje.' : null, x.nights ? 'En el stopover comprueba visado, seguro y alojamiento.' : null, T().bags ? `Revisa la política de maletas de cada aerolínea (${T().bags} en total).` : null].filter(Boolean).map(c => `<li>☐ ${esc(c)}</li>`).join('');
    const sel = x.it === planCur().it, route = d => { const ls = x.legs.filter(l => l.dir === d); return ls.length ? [ls[0].from, ...ls.map(l => l.to)].map(c => esc(nm(c))).join(' → ') : ''; };
    return `<article class="card alt p-4 ${sel ? 'alt-sel' : ''} ${vis.has(x) ? '' : 'hidden'}" data-alt="${esc(x.it.id)}" style="border-left:5px solid ${x.color}">
      <div class="alt-head">
        <span class="alt-rank">${k + 1}</span>
        <div class="alt-main"><div class="flex flex-wrap items-center gap-2"><h3 class="font-extrabold text-base">${esc(x.it.name)}</h3>${sel ? '<span class="chip bg-emerald-600 text-white">✓ Tu elección</span>' : ''}${badges(x, k)}</div>
          <div class="alt-route">🛫 ${route('ida')}${T().round ? `<br>🛬 ${route('vuelta')}` : ''}</div>
          <div class="text-xs text-slate-500 mt-1">${num(x.hours)} h de viaje · puntuación ${Math.round(x.score)} ${scoreInfo(x)} ${help('Puntuación = precio por persona + horas × valor del tiempo + penalización de riesgo. Menor = mejor.', 'r')}</div></div>
        <div class="alt-price"><div class="text-2xl font-black" ${x.incomplete ? 'title="Total incompleto: algún tramo no tiene precio real"' : ''}>${x.incomplete ? '≈ ' : ''}${eur(x.total)}</div><div class="text-xs text-slate-500">${eur(x.perPax)} por persona</div></div>
      </div>
      ${bar}
      <details class="mt-2 alt-det" ${state.rmArm === x.it.id ? 'open' : ''}><summary class="text-xs font-bold text-slate-500 cursor-pointer"><span class="chev">▶</span> Ver recorrido, avisos y editar esta alternativa</summary>
        ${body}
        <ul class="mt-2 text-xs space-y-1 text-slate-600">${tips}${check}</ul>
        <div class="mt-3 flex flex-wrap gap-2"><button class="btn" onclick="editAlt('${x.it.id}')">✏️ Editar esta alternativa</button>${x.it.auto ? '' : `<button class="btn ${state.rmArm === x.it.id ? 'rm-arm' : ''}" onclick="removeAlt('${x.it.id}')" title="Quita esta alternativa del viaje">${state.rmArm === x.it.id ? '⚠️ ¿Seguro? Pulsa otra vez' : '🗑 Quitar'}</button>`}</div></details>
      ${planInline(x, k)}
    </article>`;
  }).join('') + (hid > 0 ? `<button type="button" class="btn w-full" onclick="state.altsAll=true;renderCards()">▾ Ver las ${hid} alternativa${hid > 1 ? 's' : ''} restante${hid > 1 ? 's' : ''} (solo cambian las escalas de los vuelos)</button>` : state.altsAll && LIST.length > 4 ? `<button type="button" class="btn w-full" onclick="state.altsAll=false;renderCards()">▴ Mostrar solo las mejores</button>` : '') + (T().stopovers.length ? `<button type="button" class="btn w-full mt-2" onclick="toggleNoStop()">${state.noStopShow ? '▴ Ocultar las opciones sin stopover' : '▾ Ver también opciones sin stopover (no incluyen tu parada)'}</button>` : '');
}

/* ===== Gráficas ===== */
const isDark = () => document.documentElement.classList.contains('dark');
const pal = () => isDark()
  ? { text:'#cbd5e1', grid:'#26365a', ink:'#e2e8f0', ocean:'#0c1730', land:'#243350', landStroke:'#3a4a6e', graticule:'#1a2947', node:'#15213a', nodeStroke:'#5b6f99', edge:'#5b6f99', bg:'#101a2f' }
  : { text:'#475569', grid:'#e2e8f0', ink:'#0f172a', ocean:'#dbeafe', land:'#f8fafc', landStroke:'#94a3b8', graticule:'#c3d4ee', node:'#ffffff', nodeStroke:'#94a3b8', edge:'#94a3b8', bg:'#ffffff' };
let chBreak, chScatter, chPct;
function renderCharts() {
  if (!window.Chart) return;
  Chart.defaults.color = pal().text; Chart.defaults.borderColor = pal().grid;
  const CL = LIST.slice(0, 8), pc = planCur(); if (pc && !CL.includes(pc)) CL.push(pc);   // gráficos legibles: las 8 mejores (+ tu plan)
  { const c = $('chBreak'); if (c && c.parentElement) c.parentElement.style.height = Math.max(256, CL.length * 36 + 90) + 'px'; }
  const pd = planDone(), dim = (c, x) => pd && x !== pd && /^#[0-9a-f]{6}$/i.test(c) ? c + '40' : c;   // con el plan completo: tu plan resaltado, el resto atenuado
  const shortN = n => n.replace(/ → [^→]*$/, '').replace('Con escala en ', 'Escala ').replace(/^Desde /, '').replace(' (por tierra)', ' tierra'), labels = CL.map(x => (pd === x ? '★ ' : '') + (shortN(x.it.name).length > 30 ? shortN(x.it.name).slice(0, 29) + '…' : shortN(x.it.name)));
  const ds = [['Billetes', 'tickets', '#10b981'], ['Maletas', 'bags', '#3b82f6'], ['Traslados', 'ground', '#a855f7'], ['Stopover/hotel', 'stay', '#f59e0b']].map(([label, k, c]) => ({ label, data: CL.map(x => Math.round(x[k])), backgroundColor: CL.map(x => dim(c, x)) }));
  if (!chBreak) chBreak = new Chart($('chBreak'), { type: 'bar', data: { labels, datasets: ds }, options: { indexAxis: 'y', responsive: true, maintainAspectRatio: false, scales: { x: { stacked: true }, y: { stacked: true, ticks: { autoSkip: false } } }, plugins: { legend: { position: 'bottom' } } } });
  else { chBreak.data.labels = labels; chBreak.data.datasets = ds; chBreak.update(); }
  const sd = CL.map(x => ({ label: x.it.name, data: [{ x: Math.round(x.hours * 10) / 10, y: Math.round(x.total) }], backgroundColor: dim(x.color, x), pointRadius: pd === x ? 13 : pd ? 6 : 8, borderWidth: pd === x ? 3 : 0, borderColor: isDark() ? '#ffffff' : '#0f172a' }));
  if (!chScatter) chScatter = new Chart($('chScatter'), { type: 'scatter', data: { datasets: sd }, options: { responsive: true, maintainAspectRatio: false, scales: { x: { title: { display: true, text: 'Horas de viaje' } }, y: { title: { display: true, text: 'Total €' } } }, plugins: { legend: { position: 'bottom' } } } });
  else { chScatter.data.datasets = sd; chScatter.update(); }
}

/* ===== Controles del viaje ===== */
function setTrip(k, el) {
  const t = T();
  if (['origin', 'dest', 'retFrom', 'retTo'].includes(k)) { t[k] = resolvePlace(el.value); if (el.value.trim() && !AP[t[k]]) toast('Lugar personalizado: no aparecerá en el mapa ni en el monitor'); }
  else if (k === 'round') t.round = el.checked;
  else { const iso = fromDMY(el.value); if (!iso) toast('Fecha no válida: usa dd/mm/aaaa'); else t[k] = iso; }
  syncTripFields(); renderEditor(); recalc();
}
function step(k, d) { const t = T(); t[k] = k === 'pax' ? N(t.pax + d, 1, 9, 1) : N(t.bags + d, 0, 20, 0); recalc(); }
function preset(p) { [state.tv, state.rv] = PRI[p]; recalc(); }
function setBagEst(v) { state.bagEst = N(+v, 0, 300, 50); try { localStorage.setItem('aerooptima.bagest', String(state.bagEst)); } catch (e) {} $('bagV').textContent = state.bagEst; recalc(); }
function setAdv(k, v) { state[k] = parseFloat(v); recalc(); }
function loadPreset(n) { detachTrip(); model = n === 'arg' ? clean(presetArg()) : presetBlank(); state.sel = 0; syncTripFields(); renderEditor(); recalc(); toast(n === 'arg' ? 'Ejemplo cargado' : 'Viaje en blanco'); }
function resetAll() { if (confirm('¿Borrar tu viaje y empezar de cero?')) { loadPreset('blank'); } }
function toggleHelp(f) { const p = $('helpPanel'); p.classList.toggle('hidden', f === false ? true : undefined); }
function toggleAdvanced() { $('advancedPanel').classList.toggle('hidden'); if (!$('advancedPanel').classList.contains('hidden')) { renderAdvanced(); $('advancedPanel').scrollIntoView({ behavior: 'smooth' }); } }
function toggleMonitor(v) { state.useMonitor = v; recalc(); }
function shareLink() {
  const j = JSON.stringify({ trip: model.trip, its: model.its, tv: state.tv, rv: state.rv, mct: state.mct });
  const b = btoa(unescape(encodeURIComponent(j))).replace(/\+/g, '-').replace(/\//g, '_');
  const url = location.href.split('#')[0] + '#t=' + b;
  (navigator.clipboard ? navigator.clipboard.writeText(url) : Promise.reject()).then(() => toast('Enlace copiado'), () => prompt('Copia este enlace:', url));
}
function exportTrip() { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(model, null, 2)], { type: 'application/json' })); a.download = 'viaje-aerooptima.json'; a.click(); }
function copySummary() {
  const t = T(), L = LIST.map((x, k) => `${k + 1}. ${x.it.name}: ${eur(x.total)} (${eur(x.perPax)}/pers, ${num(x.hours)} h)\n   Ida: ${pathNodes(x.it, 'ida').map(nm).join(' > ')}${t.round ? '\n   Vuelta: ' + pathNodes(x.it, 'vuelta').map(nm).join(' > ') : ''}`).join('\n');
  const txt = `Viaje ${nm(t.origin)} → ${nm(t.dest)} · ${fmtDate(t.dateOut)}${t.round ? ' → ' + fmtDate(t.dateBack) : ''} · ${t.pax} pax · ${t.bags} maletas\n${L}`;
  (navigator.clipboard ? navigator.clipboard.writeText(txt) : Promise.reject()).then(() => toast('Resumen copiado'), () => prompt('Copia el resumen:', txt));
}

/* ===== Editor de alternativas ===== */
function curIt() { return model.its[Math.min(state.sel, model.its.length - 1)]; }
function editAlt(id) { state.sel = Math.max(0, model.its.findIndex(i => i.id === id)); renderEditor(); $('altTabs').scrollIntoView({ behavior: 'smooth', block: 'center' }); }
function setAuto(on) {
  const t = T(); t.auto = !!on;
  if (!on) model.its.forEach(x => { x.auto = false; });   // lo sugerido se queda como alternativas tuyas
  renderEditor(); recalc(); toast(on ? 'Sugerencias activadas' : 'Sugerencias desactivadas: las alternativas actuales pasan a ser tuyas');
}
function pickDate(btn) {   // calendario nativo para campos dd/mm/aaaa; también se pueden escribir
  const inp = btn.previousElementSibling; if (!inp || inp.tagName !== 'INPUT') return;
  const d = document.createElement('input'); d.type = 'date'; d.tabIndex = -1; d.setAttribute('aria-hidden', 'true'); d.style.cssText = 'position:absolute;left:0;bottom:0;width:1px;height:1px;opacity:0;pointer-events:none';
  d.value = fromDMY(inp.value) || '';
  d.addEventListener('change', () => { if (d.value) { inp.value = toDMY(d.value); inp.dispatchEvent(new Event('change', { bubbles: true })); } d.remove(); });
  d.addEventListener('blur', () => setTimeout(() => d.remove(), 300));
  btn.parentNode.appendChild(d); try { d.showPicker(); } catch (e) { d.focus(); d.click(); }
}
const dpBtn = '<button type="button" class="dp-btn" onclick="pickDate(this)" aria-label="Abrir calendario" title="Elegir en el calendario">📅</button>';
function reverseOrder() {   // prueba el orden inverso de cada stopover: lo que era «al volver» pasa a ser «al ir» (y al revés), con las mismas fechas
  const t = T(); let n = 0;
  [...t.stopovers].forEach(s => { const d = s.dir === 'vuelta' ? 'ida' : 'vuelta'; if (t.stopovers.length < 3 && !t.stopovers.some(x => x.city === s.city && x.dir === d) && s.date) { t.stopovers.push({ city: s.city, nights: 0, date: s.date, hotel: s.hotel, dir: d }); n++; } });
  if (!n) return toast('No hay stopovers que invertir (añade uno o ya tienes el inverso)');
  t.auto = true; recalc(); toast('Orden inverso añadido: compara las dos alternativas en la comparativa');
}
function setSoHotel(i, v) { const s = model.trip.stopovers[i]; if (!s) return; s.hotel = N(+v, 0, 5000, 0); recalc(); }
function addStopover() {
  const t = T(); if (t.stopovers.length >= 3) return toast('Máximo 3 stopovers');
  const c = resolvePlace($('soCity').value); if (!AP[c]) return toast('Elige una ciudad o aeropuerto de la lista');
  if (c === t.origin || c === t.dest) return toast('El stopover debe ser una ciudad distinta del origen y el destino');
  const iso = fromDMY($('soDate').value), dir = $('soDir').value === 'vuelta' ? 'vuelta' : 'ida';
  if (!iso) return toast(dir === 'ida' ? 'Escribe la fecha en que sales de esa ciudad (dd/mm/aaaa)' : 'Escribe la fecha en que llegas a esa ciudad (dd/mm/aaaa)');
  const n = soNights({ dir, date: iso, nights: 0 });
  if (n < 0 || n > 30) return toast(dir === 'ida' ? `Sales de ${nm(t.origin)} el ${toDMY(t.dateOut)}. Elige cuándo sales de ${nm(c)}: ese día o hasta 30 días después.` : `Vuelves a ${nm(t.origin)} el ${toDMY(t.dateBack)} (fecha de regreso). Elige cuándo llegas a ${nm(c)}: ese día o hasta 30 días antes.`);
  t.stopovers.push({ city: c, nights: n, date: iso, hotel: N($('soHotel').value, 0, 5000), dir });
  t.auto = true; $('soCity').value = ''; $('soDate').value = ''; recalc(); toast(n ? 'Stopover añadido: aparece como alternativa' : 'Conexión añadida: aparece como alternativa');
}
function addVia(c, dir) {   // conexión del mismo día en una ciudad con vuelos reales (ej. EZE para llegar a Resistencia)
  const t = T(); dir = dir === 'vuelta' ? 'vuelta' : 'ida'; if (!AP[c] || t.stopovers.length >= 3 || t.stopovers.some(s => s.city === c && s.dir === dir)) return;
  t.stopovers.push({ city: c, nights: 0, date: dir === 'ida' ? t.dateOut : t.dateBack, hotel: 0, dir }); t.auto = true; recalc(); toast('Conexión añadida: aparece como alternativa');
}
function delStopover(i) { const t = T(); if (!Number.isInteger(i) || !t.stopovers[i]) return; t.stopovers.splice(i, 1); recalc(); }
function renderAutoPanel() {
  const t = T(), box = $('autoStatus'); if (!box) return;
  $('autoChk').checked = !!t.auto;
  $('soList').innerHTML = t.stopovers.map((s, i) => `<span class="chip chip-stop"><label class="inline-flex items-center gap-1 mr-1" title="Precio del hotel por noche y habitación (suma al total)">🏨 <input type="number" min="0" max="5000" step="5" value="${s.hotel || 0}" class="fld sm" style="width:4.2rem;padding:.1rem .25rem" aria-label="Hotel por noche en ${esc(nm(resolvePlace(s.city)))}" onchange="setSoHotel(${i},this.value)">€/noche</label>📍 ${esc(nm(resolvePlace(s.city)))} · ${s.date ? (s.dir === 'ida' ? 'sales el ' : 'llegas el ') + esc(toDMY(s.date)) + ' · ' : ''}${soNights(s) > 0 ? soNights(s) + ' noche' + (soNights(s) === 1 ? '' : 's') : 'mismo día'} · ${s.dir === 'ida' ? 'en la ida' : 'en la vuelta'}<button type="button" class="ml-1" aria-label="Quitar stopover en ${esc(nm(resolvePlace(s.city)))}" onclick="delStopover(${i})">✕</button></span>`).join('');
  if (!t.auto) box.innerHTML = 'Sugerencias desactivadas: las alternativas son las que has creado a mano (modo avanzado, abajo).';
  else if (!AP[t.origin] || !AP[t.dest]) box.innerHTML = 'Elige origen y destino en «Tu viaje» y aparecerán aquí las alternativas.';
  else { const lv = liveFor(t.origin, t.dest, t.dateOut);
    box.innerHTML = lv && lv.options.length ? `Con vuelos reales de <b>${esc(nm(t.origin))} → ${esc(nm(t.dest))}</b> (${esc(toDMY(t.dateOut))}): ${lv.options.length} vuelos, ${lv.options.filter(o => o.stops === 0).length} directos. Una alternativa por cada opción: directo y cada ciudad de conexión.`
      : `Aún no hay vuelos reales de <b>${esc(nm(t.origin))} → ${esc(nm(t.dest))}</b> el ${esc(toDMY(t.dateOut))}. Copia monitor_routes.json (Laboratorio → Datos y monitor), súbelo al repositorio y lanza el monitor: con sus datos aparecerán el vuelo directo y cada conexión posible.`; }
  const sg = $('autoSuggest');
  if (sg) { const has = (c, d) => t.stopovers.some(s => s.city === c && s.dir === d), items = [];
    if (t.auto && AP[t.origin] && AP[t.dest] && !(liveFor(t.origin, t.dest, t.dateOut) || { options: [] }).options.length)
      state.live.forEach(l => { if (l.options.length && l.origin === t.origin && l.dest !== t.dest && AP[l.dest] && !has(l.dest, 'ida')) items.push(`<button type="button" class="btn" onclick="addVia('${esc(l.dest)}','ida')">＋ Ida vía ${esc(nm(l.dest))} · vuelos desde ${eur(l.price)}</button>`);
        if (t.round && l.options.length && l.dest === t.origin && l.origin !== t.dest && AP[l.origin] && !has(l.origin, 'vuelta')) items.push(`<button type="button" class="btn" onclick="addVia('${esc(l.origin)}','vuelta')">＋ Vuelta vía ${esc(nm(l.origin))} · vuelos desde ${eur(l.price)}</button>`); });
    sg.innerHTML = items.length ? `<div class="text-xs font-bold text-slate-500 mt-2">No hay vuelos reales ${esc(nm(t.origin))} → ${esc(nm(t.dest))}. Con los datos del monitor puedes llegar así:</div><div class="flex flex-wrap gap-2 mt-1">${items.join('')}</div>` : ''; }
  const hint = $('soHint'); if (hint) { const d = $('soDir').value === 'vuelta' ? 'vuelta' : 'ida', lb = $('soDateLbl');
    if (lb) lb.textContent = d === 'ida' ? 'Sales de allí el' : 'Llegas allí el';
    hint.textContent = d === 'ida' ? `Sales de ${nm(t.origin)} el ${toDMY(t.dateOut)} y llegas a esa ciudad ese día. Elige la fecha en que sales de allí rumbo a ${nm(t.dest)} (ese mismo día = conexión).`
      : `Vuelves a ${nm(t.origin)} el ${toDMY(t.dateBack)} (fecha de regreso del viaje). Elige la fecha en que llegas a esa ciudad desde ${nm(t.retFrom || t.dest)}: te quedas allí hasta el regreso (la misma fecha = conexión).`; }
  const bads = LIST.filter(badAlt);
  $('autoList').innerHTML = (bads.length ? `<div class="w-full lp-warn text-xs rounded-lg p-2 mb-1">⚠️ ${bads.length} alternativa${bads.length > 1 ? 's' : ''} manual${bads.length > 1 ? 'es' : ''} no cuadra${bads.length > 1 ? 'n' : ''} con tus fechas o ${bads.length > 1 ? 'tienen' : 'tiene'} una ciudad sin elegir (marcadas con ⚠️). <button type="button" class="btn ${state.rmArm === 'bad' ? 'rm-arm' : ''}" onclick="removeBad()">${state.rmArm === 'bad' ? '⚠️ ¿Seguro? Pulsa otra vez' : '🧹 Quitarlas todas'}</button></div>` : '')
    + LIST.map(x => { const b = badAlt(x), mine = !x.it.auto; return `<span class="chip ${b ? 'bg-rose-100 text-rose-800' : 'bg-slate-100 text-slate-700'}">${b ? '⚠️ ' : ''}${esc(x.it.name)} · <b>${eur(x.total)}</b>${mine ? ` <button type="button" class="chip-x ${state.rmArm === x.it.id ? 'rm-arm' : ''}" onclick="removeAlt('${esc(x.it.id)}')" aria-label="Quitar la alternativa ${esc(x.it.name)}" title="Quitar esta alternativa">${state.rmArm === x.it.id ? '¿Seguro? Otra vez' : '✕'}</button>` : ''}</span>`; }).join('');
}
const lateAlt = x => { const t = T(); if (!t.round || !t.dateBack) return false; const v = x.legs.filter(l => l.dir === 'vuelta'); return v.length > 0 && v[v.length - 1].date > t.dateBack; };   // acaba de volver DESPUÉS de tu fecha de regreso (típico de alternativas manuales antiguas)
const badAlt = x => !x.it.auto && (!!x.offDate || lateAlt(x) || x.legs.some(l => l.invalid));   // alternativa manual que no cuadra con tus fechas o tiene una ciudad sin elegir
function armRm(key) { if (state.rmArm === key) { state.rmArm = null; return true; } state.rmArm = key; clearTimeout(state.rmTimer); state.rmTimer = setTimeout(() => { state.rmArm = null; recalc(); }, 5000); recalc(); return false; }
function removeAlt(id) {
  const i = model.its.findIndex(x => x.id === id); if (i < 0 || model.its[i].auto) return;
  if (model.its.length < 2) return toast('Debe quedar al menos una alternativa');
  if (!armRm(id)) return;   // el botón pasa a «¿Seguro? Pulsa otra vez»
  model.its.splice(i, 1); state.sel = 0; renderEditor(); recalc(); toast('Alternativa quitada (↶ para deshacer)');
}
function removeBad() {
  const ids = LIST.filter(badAlt).map(x => x.it.id); if (!ids.length) return;
  if (!armRm('bad')) return;
  const keep = model.its.filter(x => !ids.includes(x.id)); if (!keep.length) return toast('Debe quedar al menos una alternativa');
  model.its = keep; state.sel = 0; renderEditor(); recalc(); toast(`${ids.length} alternativa${ids.length > 1 ? 's' : ''} quitada${ids.length > 1 ? 's' : ''} (↶ para deshacer)`);
}
function addAlt(kind) {
  if (model.its.length >= 8) return toast('Máximo 8 alternativas: elimina o edita alguna');
  const it = { id: uid(), name: kind === 'direct' ? 'Directo' : kind === 'conn' ? 'Con conexión' : 'Con stopover', ida: { stops: [], legs: [leg()] }, vuelta: { stops: [], legs: [leg()] } };
  if (kind !== 'direct') ['ida', 'vuelta'].forEach(d => { it[d].stops.push(stp(kind === 'stop' ? { kind: 'stop', nights: 3 } : {})); it[d].legs.push(leg({ price: 150, hours: 4, sep: kind === 'conn' })); });
  model.its.push(it); state.sel = model.its.length - 1; renderEditor(); recalc(); toast('Alternativa añadida: elige la ciudad de la escala');
}
function dupAlt() { const c = JSON.parse(JSON.stringify(curIt())); c.id = uid(); c.name = (c.name + ' (copia)').slice(0, 40); model.its.push(c); state.sel = model.its.length - 1; renderEditor(); recalc(); }
function delAlt() { if (model.its.length < 2) return toast('Debe quedar al menos una alternativa'); model.its.splice(state.sel, 1); state.sel = 0; renderEditor(); recalc(); }
function addStop(dir, kind) { const d = curIt()[dir]; if (d.stops.length >= 5) return toast('Máximo 5 escalas por sentido'); d.stops.push(stp(kind === 'stop' ? { kind: 'stop', nights: 3 } : {})); d.legs.push(leg({ price: 150, hours: 4, sep: true })); renderEditor(); recalc(); }
function delStop(dir, i) { const d = curIt()[dir]; d.stops.splice(i, 1); d.legs.splice(i + 1, 1); renderEditor(); recalc(); }
function upd(dir, kind, i, key, el, struct) {
  const o = curIt()[dir][kind === 'leg' ? 'legs' : 'stops'][i]; let v;
  if (el.type === 'checkbox') v = el.checked; else if (el.type === 'number') v = N(el.value, 0, 100000, 0); else v = el.value;
  if (key === 'city') v = resolvePlace(v);
  o[key] = v; if (kind === 'leg' && key === 'price') o.edited = true;
  if (key === 'kind' && v === 'stop' && !o.nights) o.nights = 3;
  if (struct) renderEditor(); recalc();
}
function setLegDate(dir, i, el) {   // fecha explícita de un tramo: ajusta la fecha de salida o las noches/días del tramo anterior
  const it = curIt(), t = T(), legs = it && it[dir] && it[dir].legs, iso = fromDMY(el.value);
  if (!legs || !legs[i] || !Number.isInteger(i)) return;
  if (!iso) { toast('Fecha no válida: usa dd/mm/aaaa'); return renderEditor(); }
  const calc = computeIt(it).legs, l = legs[i];
  if (l.fixed) {   // tramo con fecha propia (alternativas generadas con stopover en la vuelta)
    const prev = i > 0 ? calc.find(x => x.dir === dir && x.i === i - 1) : null, stop = i > 0 ? it[dir].stops[i - 1] : null;
    if (prev && Date.parse(iso) < Date.parse(prev.date)) { toast('Ese tramo no puede ser anterior al tramo previo (' + toDMY(prev.date) + ')'); return renderEditor(); }
    l.fixed = iso; if (prev && stop && stop.kind === 'stop') stop.nights = Math.min(60, Math.max(0, Math.round((Date.parse(iso) - Date.parse(prev.date)) / 864e5)));
  } else if (i === 0) t[dir === 'ida' ? 'dateOut' : 'dateBack'] = addDays(iso, -(l.dayOffset || 0));
  else {
    const prev = calc.find(x => x.dir === dir && x.i === i - 1); if (!prev) return;
    const delta = Math.round((Date.parse(iso) - Date.parse(prev.date)) / 864e5), stop = it[dir].stops[i - 1];
    if (delta < 0) { toast('Ese tramo no puede ser anterior al tramo previo (' + toDMY(prev.date) + ')'); return renderEditor(); }
    if (stop && stop.kind === 'stop') { stop.nights = Math.min(60, Math.max(0, delta - (l.dayOffset || 0))); if (delta - (l.dayOffset || 0) < 0) l.dayOffset = delta; }
    else l.dayOffset = delta;
  }
  syncTripFields(); renderEditor(); recalc();
}
function resetLegPrice(dir, i) { curIt()[dir].legs[i].edited = false; renderEditor(); recalc(); }
function setName(el) { curIt().name = S(el.value, 40) || 'Alternativa'; renderEditor(); recalc(); }
function renderEditor() {
  const it = curIt(); if (!it) return;
  $('altTabs').innerHTML = model.its.map((x, k) => `<button class="alt-tab ${k === state.sel ? 'on' : ''}" style="border-color:${k === state.sel ? colorOf(k) : 'transparent'}" onclick="state.sel=${k};renderEditor()"><i style="display:inline-block;width:.6rem;height:.6rem;border-radius:9999px;background:${colorOf(k)};margin-right:.35rem"></i>${esc(x.name)}</button>`).join('');
  const t = T(), calc = LIST.find(l => l.it === it) || computeIt(it);
  const fld = (dir, kind, i, key, val, type = 'number', extra = '', struct = false) => `<input class="fld sm" type="${type}" value="${esc(val)}" ${type === 'number' ? 'min="0" step="any"' : ''} ${extra} ${struct ? 'onchange' : 'oninput'}="upd('${dir}','${kind}',${i},'${key}',this,${struct})">`;
  const dirHtml = (dir) => {
    const nodes = pathNodes(it, dir), d = it[dir], rows = [];
    rows.push(`<div class="font-extrabold text-sm">📍 ${esc(nm(nodes[0]))}</div>`);
    d.legs.forEach((l, i) => {
      const info = calc.legs.find(x => x.dir === dir && x.i === i), mon = info && info.mon;
      rows.push(`<div class="rail py-2"><div class="rounded-xl border border-slate-200 p-3 bg-slate-50">
        <div class="flex flex-wrap items-center gap-2 text-xs font-bold mb-2"><span>${MODES[l.mode][0]} ${esc(nm(nodes[i]))} → ${esc(nm(nodes[i + 1]))}</span>${info ? `<span class="dpw"><input type="text" inputmode="numeric" maxlength="10" class="fld sm leg-date" style="width:8rem;padding-right:1.6rem" value="${esc(toDMY(info.date))}" aria-label="Fecha de este tramo (dd/mm/aaaa)" title="Fecha de este tramo: cámbiala y se ajustan las noches de la escala anterior" onchange="setLegDate('${dir}',${i},this)">${dpBtn}</span><span class="text-slate-400 font-semibold">${esc(fmtDate(info.date).split(' ')[0])}</span>` : ''}${monChip(info && info.pk ? { source: 'vivo' } : mon)}${info ? `<span class="ml-auto font-semibold">${searchLinks(info)}</span>` : ''}</div>
        <div class="grid grid-cols-2 sm:grid-cols-5 gap-2">
          <div><span class="lbl">Transporte</span><select class="fld sm" onchange="upd('${dir}','leg',${i},'mode',this,true)">${Object.entries(MODES).map(([k, v]) => `<option value="${k}" ${k === l.mode ? 'selected' : ''}>${v[0]} ${v[1]}</option>`).join('')}</select></div>
          <div><span class="lbl">Compañía</span>${fld(dir, 'leg', i, 'carrier', l.carrier, 'text', 'maxlength="40" placeholder="Iberia…"')}</div>
          <div><span class="lbl">€ / persona ${mon ? '' : ''}</span>${fld(dir, 'leg', i, 'price', mon ? mon.price_eur : l.price, 'number')}</div>
          <div><span class="lbl">Duración (h)</span>${fld(dir, 'leg', i, 'hours', l.hours)}</div>
          <div><span class="lbl">Espera después (h)</span>${fld(dir, 'leg', i, 'wait', l.wait)}</div>
        </div>
        <details class="mt-2"><summary class="text-[11px] font-bold text-slate-500"><span class="chev">▶</span> Más detalles (maletas, traslados, billete separado…)</summary>
          <div class="grid grid-cols-2 sm:grid-cols-5 gap-2 mt-2">
            <div><span class="lbl">Vía (códigos)</span>${fld(dir, 'leg', i, 'via', l.via, 'text', 'maxlength="30" placeholder="MAD"')}</div>
            <div><span class="lbl">€ por maleta</span>${fld(dir, 'leg', i, 'bagFee', l.bagFee)}</div>
            <div><span class="lbl">€ traslado/pers.</span>${fld(dir, 'leg', i, 'ground', l.ground)}</div>
            <div><span class="lbl">+días (llegada)</span>${fld(dir, 'leg', i, 'dayOffset', l.dayOffset)}</div>
            <div><span class="lbl">Billete separado</span><label class="text-xs flex items-center gap-1 mt-1.5"><input type="checkbox" ${l.sep ? 'checked' : ''} onchange="upd('${dir}','leg',${i},'sep',this)"> reserva aparte ${help('Marca si este tramo se compra por separado del anterior: si el anterior se retrasa, no estás protegido.', 'l')}</label></div>
          </div>
          <div class="mt-2"><span class="lbl">Notas</span>${fld(dir, 'leg', i, 'notes', l.notes, 'text', 'maxlength="160"')}</div>
          ${l.edited && l.mode === 'flight' ? `<button class="btn mt-2" onclick="resetLegPrice('${dir}',${i})">↺ Volver al precio del monitor</button>` : ''}
        </details></div></div>`);
      if (i < d.stops.length) {
        const s = d.stops[i];
        rows.push(`<div class="rail py-1"><div class="rounded-xl border ${s.kind === 'stop' ? 'border-amber-200 bg-amber-50' : 'border-slate-200'} p-3">
          <div class="grid grid-cols-2 sm:grid-cols-5 gap-2 items-end">
            <div class="col-span-2"><span class="lbl">${s.kind === 'stop' ? '🏨 Stopover en' : '🔁 Conexión en'}</span><input class="fld sm" list="placeList" value="${esc(placeLabel(s.city))}" placeholder="Ciudad o código" onchange="upd('${dir}','stop',${i},'city',this,true)"></div>
            <div><span class="lbl">Tipo ${help('Conexión: escala corta. Stopover: parada voluntaria de varios días.', 'r')}</span><select class="fld sm" onchange="upd('${dir}','stop',${i},'kind',this,true)"><option value="conn" ${s.kind === 'conn' ? 'selected' : ''}>Conexión</option><option value="stop" ${s.kind === 'stop' ? 'selected' : ''}>Stopover</option></select></div>
            ${s.kind === 'stop' ? `<div><span class="lbl">Noches</span>${fld(dir, 'stop', i, 'nights', s.nights, 'number', 'max="60"', true)}</div><div><span class="lbl">Hotel €/noche (hab.)</span>${fld(dir, 'stop', i, 'hotel', s.hotel)}</div><div><span class="lbl">Tasas €/pers.</span>${fld(dir, 'stop', i, 'fee', s.fee)}</div>` : `<div><span class="lbl">Tasas €/pers.</span>${fld(dir, 'stop', i, 'fee', s.fee)}</div>`}
            <div class="text-right"><button class="btn del" onclick="delStop('${dir}',${i})" title="Quitar esta escala">✕ Quitar</button></div>
          </div></div></div>`);
      }
    });
    rows.push(`<div class="font-extrabold text-sm">🏁 ${esc(nm(nodes[nodes.length - 1]))}</div>`);
    rows.push(`<div class="mt-2 flex gap-2"><button class="btn" onclick="addStop('${dir}','conn')">＋ Conexión</button><button class="btn" onclick="addStop('${dir}','stop')">＋ Stopover</button></div>`);
    return `<div class="mt-4"><h4 class="text-xs font-extrabold uppercase tracking-wider text-slate-400 mb-2">${dir === 'ida' ? '🛫 Ida' : '🛬 Vuelta'}</h4>${rows.join('')}</div>`;
  };
  $('editor').innerHTML = `<div class="flex flex-wrap items-end gap-3"><div class="flex-1 min-w-[12rem]"><span class="lbl">Nombre de la alternativa</span><input class="fld" type="text" maxlength="40" value="${esc(it.name)}" onchange="setName(this)"></div>
    <button class="btn" onclick="dupAlt()">⧉ Duplicar</button><button class="btn del" onclick="delAlt()">🗑️ Eliminar</button></div>` + dirHtml('ida') + (t.round ? dirHtml('vuelta') : '');
}

/* ===== Monitor ===== */
/* Los datos del monitor llegan de un archivo del repo: se validan igual que cualquier dato externo */
function cleanMonitor(routes) {
  if (!Array.isArray(routes)) return [];
  const price = v => { v = typeof v === 'number' ? v : NaN; return isFinite(v) && v > 0 && v < 100000 ? v : null; };
  return routes.filter(x => x && typeof x === 'object' && /^[A-Z]{3}$/.test(x.origin) && /^[A-Z]{3}$/.test(x.dest)).slice(0, 60).map(x => ({
    id: S(x.id, 40), label: S(x.label, 80), origin: x.origin, dest: x.dest, date: /^\d{4}-\d{2}-\d{2}$/.test(x.date) ? x.date : '',
    airline: /^[A-Z0-9]{2}$/.test(x.airline) ? x.airline : '', source: ['dia', 'calendario', 'vivo'].includes(x.source) ? x.source : '', price_eur: price(x.price_eur), p20_eur: price(x.p20_eur), samples: N(x.samples, 0, 100000, 0),
    history: (Array.isArray(x.history) ? x.history : []).slice(-180).filter(h => Array.isArray(h) && price(h[1]) != null).map(h => [S(h[0], 10), h[1]])
  }));
}
async function loadRepoData(manual) {
  try {
    const res = await fetch('./data/prices.json', { cache: 'no-store' }); if (!res.ok) return;
    const j = await res.json(); state.monitorRaw = j; state.monitor = cleanMonitor(j.routes); state.calendar = cleanCalendar(j.calendar); state.monthly = cleanMonthly(j.monthly); state.live = cleanLive(j.live, 24); state.flexLive = cleanLive(j.flex, 60); state.extraLive = cleanLive(j.extra, 24); state.hubLive = cleanLive(j.hub, 24); state.liveMeta = cleanLiveMeta(j.live_meta); state.trackerVersion = /^[\w.+-]{1,20}$/.test(j.tracker_version) ? j.tracker_version : ''; renderVersion();
    if (j.updated_at) $('syncStatus').textContent = '📡 Monitor: ' + String(j.updated_at).slice(0, 10);
    recalc(); renderSearch(); renderCalendar();
    const n = state.monitor.length, hit = LIST.reduce((a, x) => a + x.legs.filter(l => l.mon).length, 0);
    const age = Date.parse(j.updated_at) ? Math.floor((Date.now() - Date.parse(j.updated_at)) / 864e5) : null;
    const stale = age != null && age > 3 ? ` <span class="font-bold" style="color:#d19a3a">⚠ Datos con ${age} días: el monitor diario puede estar parado.</span>` : '';
    $('monitorNote').innerHTML = n ? `📡 Monitor: última medición <b>${esc(toDMY(String(j.updated_at || '').slice(0, 10)))}</b> · ${n} ruta${n > 1 ? 's' : ''} vigilada${n > 1 ? 's' : ''} · ${hit} tramo${hit === 1 ? '' : 's'} de tu viaje usa${hit === 1 ? '' : 'n'} su precio.` + stale : '';
    if (manual) toast(n ? 'Precios actualizados (' + toDMY(String(j.updated_at || '').slice(0, 10)) + ')' : 'El monitor aún no tiene datos');
  } catch (e) { if (manual) toast('No se pudo leer el monitor'); }
}
function refreshMonitor() { loadRepoData(true); }
function toggleSearch() { renderSearch(); $('searchPanel').classList.toggle('hidden'); }
function renderSearch() {
  const seen = new Map();
  LIST.forEach(x => x.legs.forEach(l => { const k = `${l.leg.mode}|${l.from}|${l.to}|${l.date}`; if (!seen.has(k)) seen.set(k, l); }));
  $('searchTable').innerHTML = `<tr><th>Tramo</th><th>Fecha</th><th>Último precio</th><th>Buscar en</th></tr>` + [...seen.values()].map(l => {
    const fl = l.leg.mode === 'flight' && AP[l.from] && AP[l.to];
    const m = state.monitor.find(x => x.origin === l.from && x.dest === l.to && x.date === l.date && !x.airline);
    return `<tr><td style="text-align:left">${MODES[l.leg.mode][0]} ${esc(nm(l.from))} → ${esc(nm(l.to))}</td><td>${toDMY(l.date)}</td><td>${m && m.price_eur != null ? eur(m.price_eur) + ' 📡' : '—'}</td><td style="text-align:left">${fl ? `<a class="underline text-emerald-600" target="_blank" rel="noopener" href="${gf(l.from, l.to, l.date)}">Google Flights</a> · <a class="underline text-emerald-600" target="_blank" rel="noopener" href="${sky(l.from, l.to, l.date)}">Skyscanner</a> · <a class="underline text-emerald-600" target="_blank" rel="noopener" href="https://www.kayak.es/flights/${l.from}-${l.to}/${l.date}">Kayak</a>` : `<a class="underline text-emerald-600" target="_blank" rel="noopener" href="${r2r(l.from, l.to)}">Rome2rio</a>`}</td></tr>`;
  }).join('');
}
function renderMonitorList() {
  const sec = $('monitorSection'); if (!state.monitor.length) return sec.classList.add('hidden');
  sec.classList.remove('hidden'); $('useMonitorChk').checked = state.useMonitor;
  $('monitorList').innerHTML = state.monitor.map(x => {
    const buy = x.price_eur != null && x.p20_eur != null && x.price_eur <= x.p20_eur;
    const note = x.p20_eur == null ? `⏳ Recopilando datos (${x.samples || 1}/5)` : (buy ? '✅ Zona de compra' : '🎯 Umbral P20: ' + eur(x.p20_eur));
    return `<div class="rounded-xl border ${buy ? 'border-emerald-400 bg-emerald-50' : 'border-slate-200 bg-slate-50'} p-3"><div class="text-xs font-bold">${esc(x.label || x.origin + '→' + x.dest)} · ${esc(toDMY(x.date || ''))}${x.airline ? ' · ✈ ' + esc(x.airline) : ''}</div>
      <div class="text-xl font-black mt-1${x.source === 'vivo' ? '' : ' opacity-60'}">${x.price_eur != null ? eur(x.price_eur) : '—'}</div><div class="text-[11px] ${x.source === 'vivo' ? 'text-emerald-700 font-bold' : 'text-slate-400'}">${x.source === 'vivo' ? '✈️ precio real (Google Flights)' : '≈ referencia de caché (no es precio de compra)'}</div><div class="text-xs ${buy ? 'text-emerald-700 font-bold' : 'text-slate-500'}">${note}</div></div>`;
  }).join('');
}
function renderVersion() {
  $('verChip').textContent = 'v' + APP_VERSION;
  $('verInfo').textContent = `Web v${APP_VERSION} (${toDMY(APP_DATE)})` + (state.trackerVersion ? ` · Monitor v${state.trackerVersion}${state.trackerVersion !== APP_VERSION ? ' (distinta de la web: lanza el monitor para actualizarlo)' : ''}` : ' · Monitor: sin datos');
}
/* Feedback visual al pulsar cualquier botón (también en pantallas táctiles, donde no hay hover) */
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('button, .btn, .map-btn, a.btn, [role="button"]');
  if (!b || b.disabled) return;
  b.classList.remove('pressed'); void b.offsetWidth; b.classList.add('pressed');
  setTimeout(() => b.classList.remove('pressed'), 450);
}, true);
/* ===== Calendario de precios por día ===== */
function cleanCalendar(c) {
  const ISO = /^\d{4}-\d{2}-\d{2}$/, price = v => typeof v === 'number' && v > 0 && v < 100000;
  return (Array.isArray(c) ? c : []).slice(0, 40).map(O).filter(x => /^[A-Z]{3}$/.test(x.origin) && /^[A-Z]{3}$/.test(x.dest) && /^\d{4}-\d{2}$/.test(x.month)).map(x => {
    const days = {}; Object.entries(O(x.days)).slice(0, 62).forEach(([d, p]) => { if (ISO.test(d) && d.startsWith(x.month) && price(p)) days[d] = p; });
    const exact = {}; Object.entries(O(x.exact)).slice(0, 62).forEach(([d, p]) => { if (ISO.test(d) && d.startsWith(x.month) && price(p)) exact[d] = p; });
    const trend = (Array.isArray(x.trend) ? x.trend : []).slice(-60).filter(t => Array.isArray(t) && ISO.test(t[0]) && price(t[1])).map(t => [t[0], t[1]]);
    const area = (Array.isArray(x.area) ? x.area : []).slice(0, 62).filter(d => typeof d === 'string' && ISO.test(d) && d.startsWith(x.month));
    return { origin: x.origin, dest: x.dest, month: x.month, days: Object.keys(days).length ? days : exact, exact, trend, area };
  }).filter(x => Object.keys(x.days).length);
}
/* Precios en vivo (Google Flights vía SerpApi): los mide el monitor; aquí se limpian y se muestran */
function cleanLive(l, max) {
  const ISO = /^\d{4}-\d{2}-\d{2}$/, IATA = /^[A-Z]{3}$/, T = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/, price = v => typeof v === 'number' && v > 0 && v < 100000;
  const opt = o => { o = O(o); if (!price(o.price_eur)) return null; const st = Number.isInteger(o.stops) && o.stops >= 0 && o.stops <= 9 ? o.stops : 0;
    return { price: o.price_eur, stops: st, dur: Number.isFinite(o.duration_min) && o.duration_min > 0 && o.duration_min < 10000 ? Math.round(o.duration_min) : null,
      airlines: (Array.isArray(o.airlines) ? o.airlines : []).filter(s => typeof s === 'string').slice(0, 3).map(s => s.slice(0, 40)),
      dep: T.test(o.dep) ? o.dep : '', arr: T.test(o.arr) ? o.arr : '' }; };
  return (Array.isArray(l) ? l : []).slice(0, max || 8).map(O).filter(x => IATA.test(x.origin) && IATA.test(x.dest) && ISO.test(x.date) && ISO.test(x.day) && price(x.price_eur)).map(x => ({
    id: typeof x.id === 'string' ? x.id.slice(0, 40) : '', ret: ISO.test(x.ret) && x.ret > x.date ? x.ret : '', origin: x.origin, dest: x.dest, date: x.date, day: x.day, price: x.price_eur, label: typeof x.label === 'string' ? x.label.slice(0, 60) : '',
    min: price(x.min_eur) ? x.min_eur : x.price_eur, samples: Number.isInteger(x.samples) && x.samples > 0 && x.samples < 1000 ? x.samples : 1,
    cheapest: opt(x.cheapest), comfy: opt(x.comfortable), level: ['low', 'typical', 'high'].includes(x.level) ? x.level : '',
    typical: (Array.isArray(x.typical) ? x.typical : []).filter(price).slice(0, 2),
    gh: (Array.isArray(x.google_history) ? x.google_history : []).slice(-90).filter(h => Array.isArray(h) && ISO.test(h[0]) && price(h[1])).map(h => [h[0], h[1]]),
    history: (Array.isArray(x.history) ? x.history : []).slice(-90).filter(h => Array.isArray(h) && ISO.test(h[0]) && price(h[1])).map(h => [h[0], h[1]]),
    url: typeof x.url === 'string' && /^https:\/\/www\.google\.com\/travel\/flights[^\s"'<>]{0,600}$/.test(x.url) ? x.url : '',
    options: (Array.isArray(x.options) ? x.options : []).slice(0, 16).map(o => { o = O(o); if (!price(o.price_eur) || typeof o.id !== 'string' || !/^[A-Z0-9|]{1,80}$/.test(o.id)) return null;
      const segs = (Array.isArray(o.segs) ? o.segs : []).slice(0, 6).map(s => { s = O(s); return { n: typeof s.n === 'string' && /^[A-Z0-9]{2} ?\d{1,4}[A-Z]?$/.test(s.n) ? s.n : '', a: typeof s.a === 'string' ? s.a.slice(0, 40) : '', from: IATA.test(s.from) ? s.from : '', to: IATA.test(s.to) ? s.to : '', dep: T.test(s.dep) ? s.dep : '', arr: T.test(s.arr) ? s.arr : '' }; });
      if (!segs.length) return null;
      const lays = (Array.isArray(o.layovers) ? o.layovers : []).slice(0, 5).map(l => { l = O(l); return { id: IATA.test(l.id) ? l.id : '', min: Number.isFinite(l.min) && l.min > 0 && l.min < 3000 ? Math.round(l.min) : 0, night: l.night === true }; });
      return { id: o.id, price: o.price_eur, stops: segs.length - 1, dur: Number.isFinite(o.duration_min) && o.duration_min > 0 && o.duration_min < 10000 ? Math.round(o.duration_min) : null,
        segs, lays, bag: typeof o.bag === 'string' ? o.bag.slice(0, 60) : '', comfy: o.comfy === true }; }).filter(Boolean) })).filter(x => x.cheapest && !(x.cheapest.dep && x.cheapest.dep.slice(0, 10) !== x.date));   // una medición cuyo vuelo sale otro día que el pedido es de una fecha antigua del tramo: no se usa
}
function cleanLiveMeta(m) { m = O(m); const n = (v, hi) => Number.isInteger(v) && v >= 0 && v <= hi ? v : null; return n(m.used, 100000) == null || n(m.cap, 100000) == null || !/^\d{4}-\d{2}$/.test(m.month) ? null : { used: m.used, cap: m.cap, month: m.month, enabled: m.enabled === true, fu: n(m.flex_used, 100000), fc: n(m.flex_cap, 100000) }; }
/* Seguimiento del mínimo mensual (lo calcula el monitor: el día más barato del mes en la caché, una medición por día) */
function cleanMonthly(m) {
  const ISO = /^\d{4}-\d{2}-\d{2}$/, price = v => typeof v === 'number' && v > 0 && v < 100000;
  return (Array.isArray(m) ? m : []).slice(0, 40).map(O).filter(x => /^[A-Z]{3}$/.test(x.origin) && /^[A-Z]{3}$/.test(x.dest) && /^\d{4}-\d{2}$/.test(x.month) && price(x.price_eur) && ISO.test(x.best_day)).map(x => ({
    origin: x.origin, dest: x.dest, month: x.month, price: x.price_eur, bestDay: x.best_day, p20: price(x.p20_eur) ? x.p20_eur : null,
    history: (Array.isArray(x.history) ? x.history : []).slice(-180).filter(h => Array.isArray(h) && ISO.test(h[0]) && price(h[1])).map(h => [h[0], h[1]])
  }));
}
/* Semáforo comprar / esperar: usa el mínimo mensual, su umbral P20 y la tendencia de la mediana */
function verdict(m, trend) {
  const n = m.history.length; if (n < 5 || m.p20 == null) return { ico: '⚪', cls: '', txt: `Faltan datos (${n}/5 mediciones, una por día)` };
  const lowest = Math.min(...m.history.map(h => h[1])), tr = trend || [], pct = tr.length >= 3 ? (tr[tr.length - 1][1] - tr[Math.max(0, tr.length - 8)][1]) / tr[Math.max(0, tr.length - 8)][1] * 100 : 0;
  if (m.price <= m.p20) return { ico: '🟢', cls: 'buy', txt: 'Compra: está en zona de compra (≤ P20)' };
  if (pct >= 2 && m.price <= lowest * 1.05) return { ico: '🟢', cls: 'buy', txt: 'Compra pronto: cerca del mínimo y los precios suben' };
  if (m.price > m.p20 * 1.1 && pct < 2) return { ico: '🔴', cls: 'wait', txt: `Espera: ${Math.round((m.price / m.p20 - 1) * 100)} % por encima del umbral de compra` };
  return { ico: '🟡', cls: 'watch', txt: 'Vigila: cerca del umbral, aún no es zona de compra' };
}
/* Mejor combinación ida + vuelta: cruza los calendarios de los dos vuelos principales del viaje */
const dnum = x => Date.UTC(+x.slice(0, 4), +x.slice(5, 7) - 1, +x.slice(8, 10)) / 864e5;
function priceMap(o, d) {
  const mp = {}; state.calendar.filter(c => c.origin === o && c.dest === d).forEach(c => { Object.entries(c.days).forEach(([k, v]) => { mp[k] = v; }); Object.entries(c.exact || {}).forEach(([k, v]) => { mp[k] = v; }); });
  return mp;
}
function comboLegs() {
  if (!model.trip.round) return null;
  const legs = LIST.flatMap(x => x.legs).filter(l => l.leg.mode === 'flight' && AP[l.from] && AP[l.to]);
  const out = legs.filter(l => l.dir === 'ida').find(l => Object.keys(priceMap(l.from, l.to)).length);
  const ret = [...legs].reverse().filter(l => l.dir === 'vuelta').find(l => Object.keys(priceMap(l.from, l.to)).length);
  return out && ret ? { out, ret } : null;
}
function bestCombos(max) {
  const cl = comboLegs(); if (!cl) return null;
  const win = state.comboWin, near = d => !win || Math.abs(dnum(d) - dnum(cl.out.date)) <= win;
  const mo = priceMap(cl.out.from, cl.out.to), mr = priceMap(cl.ret.from, cl.ret.to), dur = Math.round(dnum(cl.ret.date) - dnum(cl.out.date)), f = state.flex, list = [];
  Object.keys(mo).filter(near).forEach(o => Object.keys(mr).forEach(r => { const st = Math.round(dnum(r) - dnum(o)); if (st > 0 && Math.abs(st - dur) <= f) list.push({ o, r, st, po: mo[o], pr: mr[r], total: mo[o] + mr[r] }); }));
  list.sort((a, b) => a.total - b.total || Math.abs(a.st - dur) - Math.abs(b.st - dur) || a.o.localeCompare(b.o));
  const base = mo[cl.out.date] != null && mr[cl.ret.date] != null ? mo[cl.out.date] + mr[cl.ret.date] : null;
  return { cl, dur, f, base, list: list.slice(0, max || 3), found: list.length };
}
function applyCombo(i) {
  const b = bestCombos(3), c = b && b.list[i]; if (!c) return;
  const { out, ret } = b.cl, t = model.trip, d1 = Math.round(dnum(c.o) - dnum(out.date)), d2 = Math.round(dnum(c.r) - dnum(ret.date));
  if (Math.abs(d1) > 400 || Math.abs(d2) > 400) return toast('Esas fechas quedan demasiado lejos');
  const nOut = addDays(t.dateOut, d1), nBack = addDays(t.dateBack, d2); if (nBack <= nOut) return toast('La vuelta quedaría antes de la ida');
  t.dateOut = nOut; t.dateBack = nBack; syncTripFields(); renderEditor(); recalc();
  toast(`Fechas cambiadas: ida ${toDMY(t.dateOut)} · vuelta ${toDMY(t.dateBack)} (↶ para deshacer)`);
}
function renderCombos() {
  const box = $('comboBox'); if (!box) return; const b = bestCombos(3);
  if (!b) { box.innerHTML = ''; return; }
  const { out, ret } = b.cl, head = `<div class="text-sm font-extrabold">🧩 Mejor combinación ida + vuelta <span class="font-normal text-xs text-slate-500">· ${esc(nm(out.from))} → ${esc(nm(out.to))} y ${esc(nm(ret.from))} → ${esc(nm(ret.to))} · estancia ${b.dur} ± ${b.f} días (solo estos dos vuelos)</span> <label class="text-xs font-bold ml-2">Salida <select id="comboWin" class="fld" style="width:auto;padding:.1rem .3rem" onchange="state.comboWin=+this.value;renderCombos()" aria-label="Rango de fechas de salida a buscar"><option value="0" ${!state.comboWin ? 'selected' : ''}>en todo el calendario</option><option value="15" ${state.comboWin === 15 ? 'selected' : ''}>±15 días de la tuya</option><option value="30" ${state.comboWin === 30 ? 'selected' : ''}>±30 días de la tuya</option></select></label></div>`;
  if (!b.list.length) { box.innerHTML = `<div class="combo-box">${head}<div class="text-xs mt-1 text-slate-500">La caché aún no tiene ninguna pareja de días con esa estancia. Amplía la flexibilidad o espera a que el monitor sume más días.</div></div>`; return; }
  box.innerHTML = `<div class="combo-box">${head}<ul class="text-xs mt-2 space-y-1">${b.list.map((c, i) => {
    const sv = b.base != null ? b.base - c.total : null, tag = sv == null ? '' : sv > 0 ? ` · <b class="text-emerald-600">ahorras ${eur(sv)} frente a tus fechas</b>` : sv === 0 ? ' · son tus fechas' : ` · ${eur(-sv)} más que tus fechas`;
    return `<li>${i === 0 ? '🥇' : i === 1 ? '🥈' : '🥉'} Ida <b>${esc(toDMY(c.o))}</b> (${eur(c.po)}) + vuelta <b>${esc(toDMY(c.r))}</b> (${eur(c.pr)}) = <b>${eur(c.total)}</b> · ${c.st} días${tag} <button type="button" class="cal-use" onclick="applyCombo(${i})" title="Cambia las fechas de tu viaje a esta pareja">📅 Usar estas fechas</button></li>`;
  }).join('')}</ul>${b.base == null ? '<div class="text-xs mt-1 text-slate-500">Tus fechas actuales no tienen precio en la caché, así que no se puede calcular el ahorro exacto.</div>' : ''}<div class="text-xs mt-1 text-slate-500">Suma solo los dos vuelos principales; el resto de tramos y extras no están incluidos. Precios de caché: confirma antes de comprar.</div></div>`;
}
function monthlyInfo(c) {
  const m = state.monthly.find(x => x.origin === c.origin && x.dest === c.dest && x.month === c.month); if (!m) return '';
  const n = m.history.length, lowest = n ? Math.min(...m.history.map(h => h[1])) : m.price;
  let zone = n < 5 ? `⏳ umbral de compra tras ${n}/5 mediciones (una por día)` : (m.p20 != null ? `umbral P20 ${eur(m.p20)}${m.price <= m.p20 ? ' · <b class="text-emerald-600">✅ zona de compra</b>' : ''}` : '');
  const first = n > 1 ? m.history[0][1] : null, dl = first ? ((m.price - first) / first * 100) : null;
  const evo = dl == null ? '' : ` · desde la 1.ª medición ${dl > 0.05 ? '📈 +' : dl < -0.05 ? '📉 ' : '➡️ '}${dl.toFixed(1)} %`;
  const v = verdict(m, c.trend);
  return `<div class="text-xs mt-2"><span class="verdict ${v.cls}" title="Semáforo según el mínimo mensual, su umbral P20 y la tendencia">${v.ico} ${esc(v.txt)}</span><br>📌 Mínimo del mes: <b>${eur(m.price)}</b> el <b>${esc(toDMY(m.bestDay))}</b>${(c.area || []).includes(m.bestDay) ? ' <span title="Ese día viene de otro aeropuerto de la misma ciudad">(aeropuerto cercano)</span>' : ''}${n > 1 ? ` · récord ${eur(lowest)}` : ''}${evo} · ${zone}</div>`;
}
/* «Usar este día»: mueve la ida (o la vuelta) de tu viaje para que ese tramo salga en la fecha elegida */
/* Fechas cercanas con precio REAL (Google Flights, las mide el monitor): ±N días alrededor de un tramo, N = tu flexibilidad (máx. 3 medidos) */
function flexNear(l) {
  const day = x => Date.UTC(+x.slice(0, 4), +x.slice(5, 7) - 1, +x.slice(8, 10)) / 864e5, lv = liveFor(l.from, l.to, l.date), win = Math.min(state.flex, 3);
  const items = [...state.flexLive, ...state.live].filter((x, i, a) => a.findIndex(y => y.origin === x.origin && y.dest === x.dest && y.date === x.date) === i).filter(x => x.origin === l.from && x.dest === l.to && x.date !== l.date && Math.abs(day(x.date) - day(l.date)) <= win && x.date > new Date().toISOString().slice(0, 10)).sort((a, b) => a.date < b.date ? -1 : 1);
  const base = lv ? lv.price : null, best = items.filter(x => base == null || x.price < base).sort((a, b) => a.price - b.price)[0] || null;
  return { items, base, win, best, save: best && base != null ? base - best.price : 0 };
}
/* ===== Herramienta «¿Qué día conviene?»: precios reales de los días cercanos (±N) de cada vuelo del plan y cuadrícula ida × vuelta ===== */
function dayPrices(l) {   // {fecha: precio más bajo medido} para ese vuelo, con su propia fecha incluida
  const m = {}, lv = liveFor(l.from, l.to, l.date); if (lv) m[l.date] = lv.price;
  [...state.flexLive, ...state.live, ...state.hubLive, ...state.extraLive.filter(x => !x.ret)].forEach(x => { if (x.origin === l.from && x.dest === l.to && m[x.date] == null) m[x.date] = x.price; });
  return m;
}
function setDates(d1, d2) {   // cambia a la vez la ida y el regreso (cuadrícula de fechas)
  const ISO = /^\d{4}-\d{2}-\d{2}$/, t = model.trip; if (!ISO.test(d1) || !ISO.test(d2) || d1 >= d2 || !t.round) return;
  if (Math.abs(Date.parse(d1) - Date.parse(t.dateOut)) > 8 * 864e5 || Math.abs(Date.parse(d2) - Date.parse(t.dateBack)) > 8 * 864e5) return;
  if (t.stopovers.some(s => s.date && (s.date < d1 || s.date > d2))) return toast('Esas fechas dejan un stopover fuera del viaje: muévelo antes');
  t.dateOut = d1; t.dateBack = d2; syncTripFields(); renderEditor(); recalc(); toast(`Fechas cambiadas: ${toDMY(d1)} → ${toDMY(d2)} (↶ para deshacer)`);
}
function setDaysWin(n) { if (![1, 2, 3].includes(n)) return; state.flex = n; recalc(); }
function renderDays() {
  const box = $('daysBody'); if (!box || !LIST.length) return; const t = T(), P = t.pax, cur = planCur(), today = new Date().toISOString().slice(0, 10), win = Math.max(1, Math.min(state.flex || 3, 3));
  const fl = cur.legs.filter(l => l.leg.mode === 'flight' && !l.invalid && AP[l.from] && AP[l.to]), dow = d => DOW[new Date(d + 'T00:00:00Z').getUTCDay()];
  if (!fl.length) { box.innerHTML = '<p class="text-xs text-slate-500">Esta alternativa no tiene vuelos con precio.</p>'; return; }
  const strip = l => {
    const pr = dayPrices(l), days = Array.from({ length: 2 * win + 1 }, (_, i) => addDays(l.date, i - win)), vals = days.map(d => pr[d]).filter(v => v != null), lo = Math.min(...vals), hi = Math.max(...vals), base = pr[l.date];
    if (vals.length < 2) return `<div class="day-leg"><div class="font-extrabold text-sm">${l.dir === 'ida' ? 'Ida' : 'Vuelta'} · ${esc(nm(l.from))} → ${esc(nm(l.to))}</div><div class="text-xs text-slate-500 mt-1">Aún no hay precios reales de los días cercanos (el monitor los mide en sus próximas ejecuciones).</div></div>`;
    const cols = days.map(d => { const p = pr[d], isB = d === l.date, past = d <= today, h = p == null ? 6 : Math.round(18 + (p - lo) / Math.max(1, hi - lo) * 62), diff = p != null && base != null ? p - base : null,
      cls = isB ? 'base' : p == null ? 'na' : p === lo ? 'best' : diff < 0 ? 'cheap' : diff > 0 ? 'dear' : '';
      return `<button type="button" class="day-col ${cls}" ${isB || p == null || past ? 'disabled' : ''} onclick="useDay('${l.from}','${l.to}','${esc(l.date)}','${d}')" title="${p == null ? 'Sin medir' : isB ? 'Tu día' : 'Usar este día'}">
        <span class="day-p">${p == null ? '—' : eur(p)}</span><span class="day-bar" style="height:${h}px"></span><span class="day-d">${dow(d)} ${d.slice(8, 10)}/${d.slice(5, 7)}</span>
        <span class="day-x">${isB ? 'tu día' : diff == null ? 'sin medir' : diff === 0 ? 'igual' : (diff < 0 ? '−' : '+') + eur(Math.abs(diff))}</span>${p === lo && vals.length > 1 ? '<span class="day-star">★ más barato</span>' : ''}</button>`; }).join('');
    const bestD = days.filter(d => pr[d] === lo)[0], sv = base != null ? base - lo : 0;
    return `<div class="day-leg"><div class="flex flex-wrap items-baseline justify-between gap-2"><div class="font-extrabold text-sm">${l.dir === 'ida' ? 'Ida' : 'Vuelta'} · ${esc(nm(l.from))} → ${esc(nm(l.to))} · ${esc(toDMY(l.date))}</div>
      <div class="text-xs">${sv >= 10 && bestD !== l.date ? `<b class="text-emerald-600">Cambiando al ${esc(toDMY(bestD))} ahorras ${eur(sv)} por persona (${eur(sv * P)})</b>` : '<b class="text-emerald-600">Tu día ya es de los más baratos ✓</b>'}</div></div>
      <div class="day-strip" style="grid-template-columns:repeat(${days.length},minmax(0,1fr))">${cols}</div></div>`;
  };
  // cuadrícula ida × vuelta con los dos vuelos de los extremos (los que mueven la fecha de ida y la de regreso)
  const a = t.round ? fl.find(l => l.dir === 'ida') : null, b = t.round ? fl.slice().reverse().find(l => l.dir === 'vuelta') : null;
  let grid = '';
  if (a && b) {
    const pa = dayPrices(a), pb = dayPrices(b), cs = Array.from({ length: 2 * win + 1 }, (_, i) => addDays(a.date, i - win)), rs = Array.from({ length: 2 * win + 1 }, (_, i) => addDays(b.date, i - win));
    const cell = (c, r) => pa[c] != null && pb[r] != null && c < r ? pa[c] + pb[r] : null, all = cs.flatMap(c => rs.map(r => cell(c, r))).filter(v => v != null), lo = Math.min(...all), hi = Math.max(...all), cur0 = cell(a.date, b.date);
    if (all.length > 1) {
      let bc = null; cs.forEach(c => rs.forEach(r => { if (cell(c, r) === lo && !bc) bc = [c, r]; }));
      grid = `<div class="day-leg mt-4"><div class="font-extrabold text-sm">🗓 Ida × vuelta (suma de los dos vuelos extremos, por persona)</div>
        <p class="text-xs text-slate-500">Salida ${esc(nm(a.from))}→${esc(nm(a.to))} (columnas) y regreso ${esc(nm(b.from))}→${esc(nm(b.to))} (filas). Verde = más barato, rojo = más caro. Pulsa una casilla para cambiar las dos fechas.</p>
        <div class="overflow-x-auto"><table class="day-grid"><tr><th></th>${cs.map(c => `<th>${dow(c)} ${c.slice(8, 10)}/${c.slice(5, 7)}</th>`).join('')}</tr>${rs.map(r => `<tr><th>${dow(r)} ${r.slice(8, 10)}/${r.slice(5, 7)}</th>${cs.map(c => { const v = cell(c, r), isCur = c === a.date && r === b.date;
          return v == null ? '<td class="na">—</td>' : `<td><button type="button" class="${v === lo ? 'best' : v === hi ? 'dear' : ''} ${isCur ? 'cur' : ''}" ${isCur || c <= today ? 'disabled' : ''} onclick="setDates('${c}','${r}')" title="${esc(toDMY(c))} → ${esc(toDMY(r))}: ${eur(v)} por persona · ${eur(v * P)} para ${P}">${eur(v)}</button></td>`; }).join('')}</tr>`).join('')}</table></div>
        <div class="text-xs mt-2">${cur0 != null && bc && lo < cur0 - 10 ? `<b class="text-emerald-600">Mejor combinación: salir el ${esc(toDMY(bc[0]))} y volver el ${esc(toDMY(bc[1]))} = ${eur(lo)} por persona (${eur(cur0 - lo)} menos que tus fechas; ${eur((cur0 - lo) * P)} para ${P}).</b> <button type="button" class="cal-use" onclick="setDates('${bc[0]}','${bc[1]}')">Usar estas fechas</button>` : '<b class="text-emerald-600">Tus fechas ya son de las más baratas de la cuadrícula ✓</b>'}</div></div>`;
    }
  }
  box.innerHTML = `<div class="flex flex-wrap items-center gap-2 text-xs mb-2"><b>Días a comparar:</b> ${[1, 2, 3].map(n => `<button type="button" class="map-btn ${win === n ? 'on' : ''}" onclick="setDaysWin(${n})">± ${n} día${n > 1 ? 's' : ''}</button>`).join('')}<span class="text-slate-500">Precio real de Google de cada día (solo ida, el más barato). «—» = aún sin medir.</span></div>` + fl.map(strip).join('') + grid;
}
function useDay(o, d, from, to) {
  const ISO = /^\d{4}-\d{2}-\d{2}$/;
  if (!/^[A-Z]{3}$/.test(o) || !/^[A-Z]{3}$/.test(d) || !ISO.test(from) || !ISO.test(to)) return;
  const lg = LIST.flatMap(x => x.legs).filter(l => l.from === o && l.to === d && l.date === from && l.leg.mode === 'flight').sort((a, b) => (a.dir === 'ida' ? 0 : 1) - (b.dir === 'ida' ? 0 : 1))[0];
  if (!lg) return toast('Ese tramo ya no está en tu viaje');
  const day = x => Date.UTC(+x.slice(0, 4), +x.slice(5, 7) - 1, +x.slice(8, 10)) / 864e5, delta = Math.round(day(to) - day(from)), t = model.trip;
  if (!delta || Math.abs(delta) > 62) return;
  const so = t.stopovers.find(s => s.date === from && [o, d].includes(resolvePlace(s.city)));   // tramo pegado a un stopover: se mueve la fecha del stopover (no la de ida/regreso)
  if (so) { if (to < t.dateOut || to > t.dateBack) return toast('Esa fecha queda fuera de tu viaje'); const old = so.date; so.date = to; const n = soNights(so); if (n < 0 || n > 30) { so.date = old; return toast('Esa fecha deja el stopover con noches no válidas'); } syncTripFields(); renderEditor(); recalc(); return toast(`Salida/llegada de ${nm(resolvePlace(so.city))} movida al ${toDMY(to)} (↶ para deshacer)`); }
  if (lg.dir === 'ida') { t.dateOut = addDays(t.dateOut, delta); if (t.round && t.dateBack < t.dateOut) t.dateBack = addDays(t.dateBack, delta); }
  else { const nb = addDays(t.dateBack, delta); if (nb < t.dateOut) return toast('La vuelta quedaría antes de la ida'); t.dateBack = nb; }
  syncTripFields(); renderEditor(); recalc();
  toast(`${lg.dir === 'ida' ? 'Ida' : 'Vuelta'} movida al ${toDMY(lg.dir === 'ida' ? t.dateOut : t.dateBack)} (↶ para deshacer)`);
}
function trendInfo(tr) {
  const n = tr.length; if (n < 3) return { cls: '', txt: `⏳ Calculando tendencia (${n}/3 mediciones)` };
  const base = tr[Math.max(0, n - 8)][1], last = tr[n - 1][1], pct = (last - base) / base * 100, span = Math.min(n - 1, 7);
  if (Math.abs(pct) < 2) return { cls: '', txt: `➡️ Estable (${pct >= 0 ? '+' : ''}${pct.toFixed(1)} % en ${span} mediciones)` };
  return pct > 0 ? { cls: 'up', txt: `📈 Subiendo +${pct.toFixed(1)} % en ${span} mediciones: conviene comprar pronto` } : { cls: 'down', txt: `📉 Bajando ${pct.toFixed(1)} % en ${span} mediciones: puedes esperar un poco` };
}
/* Historial de precios de Google Flights (≈ 60 días, viene en la misma respuesta): resumen en texto + minigráfica */
function ghInfo(x) {
  const g = x.gh; if (g.length < 5) return '';
  const vals = g.map(h => h[1]), lo = Math.min(...vals), hi = Math.max(...vals), iLo = vals.indexOf(lo), now = x.price, pct = (now - lo) / lo * 100;
  let jump = null; for (let i = 1; i < g.length; i++) { const r = (g[i][1] - g[i - 1][1]) / g[i - 1][1]; if (r >= .2 && (!jump || r > jump.r)) jump = { r, from: g[i - 1][1], to: g[i][1], day: g[i][0] }; }
  const W = 200, H = 34, span = Math.max(1, hi - lo), pts = g.map((h, i) => `${(i / (g.length - 1) * W).toFixed(1)},${(H - 3 - (h[1] - lo) / span * (H - 6)).toFixed(1)}`);
  const last = pts[pts.length - 1].split(',');
  const near = pct <= 5, txt = `Últimos ${g.length} días: mínimo ${eur(lo)} el ${toDMY(g[iLo][0])}, máximo ${eur(hi)}; hoy ${eur(now)} (${near ? 'cerca del mínimo' : '+' + Math.round(pct) + ' % sobre el mínimo'})`;
  return `<div class="text-xs mt-2"><b>📈 Historial de Google (${g.length} días):</b> mínimo <b>${eur(lo)}</b> el ${esc(toDMY(g[iLo][0]))} · máximo ${eur(hi)} · hoy <b>${eur(now)}</b> ${near ? '<b class="text-emerald-600">(cerca del mínimo)</b>' : `<b class="text-amber-700">(+${Math.round(pct)} % sobre el mínimo)</b>`}${jump ? ` · <b>subió de ${eur(jump.from)} a ${eur(jump.to)} el ${esc(toDMY(jump.day))}</b>` : ''}</div>
    <svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" class="live-spark" role="img" aria-label="${esc(txt)}"><polyline points="${pts.join(' ')}" fill="none" stroke="currentColor" stroke-width="1.6" vector-effect="non-scaling-stroke"/><circle cx="${last[0]}" cy="${last[1]}" r="2.6" fill="#ef4444"/></svg>`;
}
/* ===== Plan de vuelos: elegir un vuelo real por tramo y ver el plan completo ===== */
const PICKS_KEY = 'aerooptima.picks';
function loadPicks() {
  const out = {}; try { Object.entries(O(JSON.parse(localStorage.getItem(PICKS_KEY) || '{}'))).slice(0, 80).forEach(([k, v]) => { if (/^[A-Z]{3}-[A-Z]{3}-\d{4}-\d{2}-\d{2}$/.test(k) && typeof v === 'string' && /^[A-Z0-9|]{1,80}$/.test(v)) out[k] = v; }); } catch (e) { /* almacenamiento ilegible */ }
  return out;
}
state.picks = loadPicks(); state.pickAlt = (() => { try { return O(JSON.parse(localStorage.getItem('aerooptima.pickAlt') || '{}')); } catch (e) { return {}; } })();
/* La alternativa del plan SOLO queda fijada si la eliges tú (o al elegir un vuelo); si no, el plan sigue siempre a la mejor alternativa del momento. Se guarda con la ruta (origen/destino/ida y vuelta). */
state.planAltId = null; state.planSig = '';
try { const u = JSON.parse(localStorage.getItem('aerooptima.planPin') || 'null'); if (u && /^[A-Za-z0-9_-]{1,40}$/.test(u.id) && typeof u.s === 'string' && u.s.length < 40) { state.planAltId = u.id; state.planSig = u.s; } } catch (e) { /* sin almacenamiento */ }
const liveFor = (o, d, date) => state.live.find(x => x.origin === o && x.dest === d && x.date === date) || state.flexLive.find(x => x.origin === o && x.dest === d && x.date === date && x.options.length) || state.extraLive.find(x => x.origin === o && x.dest === d && x.date === date && !x.ret && x.options.length) || state.hubLive.find(x => x.origin === o && x.dest === d && x.date === date && x.options.length) || null;   // si cambias a una fecha cercana ya medida (±3), sus precios reales valen igual
/* Un vuelo elegido vale para una alternativa si cumple su conexión (directo / escala en X) o si lo elegiste dentro de ella: así «Con escala en Madrid» no hereda el vuelo directo elegido en «Vuelo directo». */
function pickFor(o, d, date, filter, altId) {
  const key = `${o}-${d}-${date}`, id = (state.picks || {})[key]; if (!id) return null;
  const lv = liveFor(o, d, date), op = lv && lv.options.find(p => p.id === id);
  if (!op) return null;
  if (filter && altId && !optMatch(op, filter, o, d) && (state.pickAlt || {})[key] !== altId) return null;
  return { opt: op, live: lv, price: op.price };
}
function pickFlight(o, d, date, id) {
  if (!/^[A-Z]{3}$/.test(o) || !/^[A-Z]{3}$/.test(d) || !/^\d{4}-\d{2}-\d{2}$/.test(date) || typeof id !== 'string') return;
  const key = `${o}-${d}-${date}`, lv = liveFor(o, d, date); if (!lv || !lv.options.some(p => p.id === id)) return;
  if (state.picks[key] === id) delete state.picks[key]; else { if (Object.keys(state.picks).length >= 80 && !state.picks[key]) return toast('Demasiadas selecciones guardadas'); state.picks[key] = id; const pc = planCur(); if (pc) { state.pickAlt[key] = pc.it.id; try { localStorage.setItem('aerooptima.pickAlt', JSON.stringify(state.pickAlt)); } catch (e) { /* sin almacenamiento */ } } }
  try { localStorage.setItem(PICKS_KEY, JSON.stringify(state.picks)); } catch (e) { toast('No se pudo guardar: almacenamiento lleno'); }
  if (!(state.planAltId && state.planSig === planSig() && LIST.some(x => x.it.id === state.planAltId)) && LIST.length) pinPlan(planCur().it.id);   // al elegir un vuelo la alternativa queda fijada
  state.legOpen = {}; const pb = $('planBody'), y0 = pb ? pb.getBoundingClientRect().top : null; recalc(); const pb2 = $('planBody'); if (y0 != null && pb2) scrollBy(0, pb2.getBoundingClientRect().top - y0);
  toast(state.picks[key] ? 'Vuelo elegido: el total se ha recalculado' : 'Selección quitada');
}
function legToggle(k, o) { if (/^(ida|vuelta)-\d{1,2}$/.test(k)) state.legOpen[k] = !!o; }
const planSig = () => { const t = T(); return [t.origin, t.dest, t.round ? 'rt' : 'ow'].join('|'); };
function pinPlan(id) { state.planAltId = id; state.planSig = planSig(); try { localStorage.setItem('aerooptima.planPin', JSON.stringify({ id, s: state.planSig })); } catch (e) { /* sin almacenamiento */ } }
function setPlanAlt(id) { if (typeof id !== 'string' || !model.its.some(x => x.id === id)) return; pinPlan(id); state.legOpen = {}; renderCards(); renderPlan(); const p = $('sec-plan'); if (p) p.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
const hmin = m => m == null ? '?' : `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')} min`;
function bagEs(s) {
  if (/checked bag.*fee|baggage for a fee.*checked/i.test(s)) return 'maleta facturada de pago';
  if (/carry-on.*fee/i.test(s)) return 'equipaje de mano de pago';
  if (/checked bag.*(included|free)|free checked/i.test(s)) return 'maleta facturada incluida';
  if (/bag|baggage/i.test(s)) return 'equipaje: confirma en la aerolínea';
  return '';
}
function optText(o) {
  const f = o.segs[0], l = o.segs[o.segs.length - 1], day = f.dep && l.arr ? Math.round((Date.parse(l.arr.slice(0, 10)) - Date.parse(f.dep.slice(0, 10))) / 864e5) : 0;
  const airl = [...new Set(o.segs.map(s => s.a).filter(Boolean))].join(' + ') || 'Aerolínea sin datos', nums = o.segs.map(s => s.n).filter(Boolean).join(' + ');
  return { airl, nums, hours: f.dep && l.arr ? `${f.dep.slice(11)} → ${l.arr.slice(11)}${day > 0 ? ' (+' + day + ')' : ''}` : '',
    chg: o.segs.slice(1).map((g, i) => o.segs[i].to !== g.from ? `${o.segs[i].to}→${g.from}` : '').filter(Boolean).join(', '),
    stops: o.stops === 0 ? 'directo' : `${o.stops} escala${o.stops > 1 ? 's' : ''}${o.lays.length ? ' (' + o.lays.map(x => `${x.id ? nm(x.id) : '?'} ${hmin(x.min)}${x.night ? ' nocturna' : ''}`).join(', ') + ')' : ''}`, bag: bagEs(o.bag) };
}
/* «Qué hago ahora»: los siguientes pasos según el estado del viaje, con un botón o enlace para cada uno */
function applyDates() {   // aplica a la vez los cambios de fecha que más ahorran en el plan actual (cada uno solo si su tramo sigue en la fecha original)
  const cur = planCur(); if (!cur) return;
  const mv = cur.legs.filter(l => l.leg.mode === 'flight').map(l => ({ l, f: flexNear(l) })).filter(x => x.f.best && x.f.save >= 10).sort((p, q) => q.f.save - p.f.save).slice(0, 3).map(x => [x.l.from, x.l.to, x.l.date, x.f.best.date]);
  mv.forEach(([o, d, a, b]) => useDay(o, d, a, b));
}
function rtCompare() {   // ida y vuelta en UN billete frente a dos billetes sueltos (precios reales de Google), para los pares medidos por el monitor
  const t = T(); if (!t.round) return [];
  return state.extraLive.filter(x => x.ret && x.origin === t.origin && x.date === t.dateOut && x.ret === t.dateBack).map(x => {
    const a = liveFor(x.origin, x.dest, x.date), b = liveFor(x.dest, x.origin, x.ret); if (!a || !b || !a.options.length || !b.options.length) return null;
    const sa = Math.min(...a.options.map(o => o.price)), sb = Math.min(...b.options.map(o => o.price));
    return { x, one: sa + sb, rt: x.price, diff: sa + sb - x.price };
  }).filter(Boolean);
}
function renderSavings() {
  const box = $('savings'); if (!box) return; if (!LIST.length) { box.innerHTML = ''; return; }
  const t = T(), cur = planCur(), P = t.pax, li = [], cheapestDone = LIST.filter(x => !x.incomplete).sort((a, b) => a.total - b.total)[0];
  const sv = cur.legs.filter(l => l.leg.mode === 'flight').map(l => ({ l, f: flexNear(l) })).filter(x => x.f.best && x.f.save >= 10).sort((p, q) => q.f.save - p.f.save).slice(0, 3);
  sv.forEach(x => li.push(`📅 <b>Cambia la fecha de ${esc(nm(x.l.from))}→${esc(nm(x.l.to))}</b> al ${esc(toDMY(x.f.best.date))}: ahorras <b>${eur(x.f.save * P)}</b> en total (precio real de Google). <button type="button" class="cal-use" onclick="useDay('${x.l.from}','${x.l.to}','${esc(x.l.date)}','${esc(x.f.best.date)}')">📅 Usar este día</button>`));
  if (sv.length > 1) li.push(`🎯 <b>Aplicando los ${sv.length} cambios de fecha a la vez</b> ahorras ≈ <b>${eur(sv.reduce((a, x) => a + x.f.save, 0) * P)}</b> en total. <button type="button" class="btn pri" onclick="applyDates()">🎯 Aplicar los ${sv.length} cambios</button> <span class="opacity-70">(se puede deshacer con ↶)</span>`);
  if (cheapestDone && cheapestDone !== cur && cur.total - cheapestDone.total >= 30) li.push(`🔀 <b>«${esc(cheapestDone.it.name)}»</b> sale <b>${eur(cur.total - cheapestDone.total)}</b> más barata que tu plan actual (${eur(cheapestDone.total)} frente a ${eur(cur.total)}). <button type="button" class="btn" onclick="state.planAltId='${esc(cheapestDone.it.id)}';recalc()">Verla en el plan</button>`);
  if (t.stopovers.length) {
    const rev = t.stopovers.filter(s => t.stopovers.some(o => o.city === s.city && o.dir !== s.dir)).length > 0;
    if (!rev && t.stopovers.length < 3) li.push(`🔄 <b>Prueba el orden inverso</b> (${t.stopovers.map(s => nm(resolvePlace(s.city))).join(', ')} ${t.stopovers[0].dir === 'vuelta' ? 'al ir en vez de al volver' : 'al volver en vez de al ir'}): a veces cambia mucho el precio, sobre todo con regreso por ${esc(nm('ASU'))} o Buenos Aires. <button type="button" class="btn pri" onclick="reverseOrder()">🔄 Añadir orden inverso</button>`);
    else if (rev) { const a = LIST.filter(x => x.it.auto && /^a-s|^a-g/.test(x.it.id) && !x.incomplete).sort((p, q) => p.total - q.total); if (a.length > 1) li.push(`🔄 Con ambos órdenes, el más barato (con precios reales completos) es <b>«${esc(a[0].it.name)}»</b> a <b>${eur(a[0].total)}</b>; el siguiente, «${esc(a[1].it.name)}», ${eur(a[1].total)}.${LIST.some(x => x.it.auto && x.incomplete && /primero/.test(x.it.name)) ? ' <span class="opacity-70">Las alternativas con «primero» aún no tienen todos los precios reales: el monitor los trae en su próxima ejecución (las dejé en la lista de vigilancia).</span>' : ''}`); }
  }
  rtCompare().forEach(r => li.push(`🎫 <b>Ida y vuelta en un solo billete ${esc(nm(r.x.origin))} ⇄ ${esc(nm(r.x.dest))}:</b> ${eur(r.rt)} por persona frente a ${eur(r.one)} con dos billetes sueltos → ${r.diff >= 10 ? `ahorrarías <b>${eur(r.diff * t.pax)}</b> en total` : r.diff <= -10 ? `los billetes sueltos son <b>${eur(-r.diff * t.pax)}</b> más baratos` : 'prácticamente igual'} (solo ese par de ciudades, sin stopover).`));
  if (t.bags > 0 && cur.bags > 0) li.push(`🧳 Cada maleta facturada te cuesta ≈ <b>${eur(cur.bags / t.bags)}</b> en este plan: con una menos ahorras ese importe (viaja ligero o usa equipaje de mano si puedes).`);
  if (!Object.keys(state.targets).length) li.push('🎯 Fija un <b>precio objetivo</b> en los tramos de «4 · Precios»: el monitor te avisa por Telegram cuando baje de ese precio.');
  const miss = cur.legs.filter(l => l.leg.mode === 'flight' && !liveFor(l.from, l.to, l.date)).length;
  if (miss) li.push(`📡 Faltan precios reales de <b>${miss}</b> tramo${miss > 1 ? 's' : ''} de este plan: cópialos al monitor desde «4 · Precios» para compararlos.`);
  box.innerHTML = li.length ? `<div class="next-steps" style="border-color:rgba(16,185,129,.5)"><b class="t">💡 Cómo bajar el precio</b><ol>${li.map(x => `<li>${x}</li>`).join('')}</ol></div>` : '';
}
function renderNext() {
  const box = $('nextSteps'); if (!box) return; if (!LIST.length) { box.innerHTML = ''; return; }
  const cur = planCur(), cov = cur ? planCov(cur) : null, bads = LIST.filter(badAlt), st = [];
  if (bads.length) st.push(`Quita ${bads.length === 1 ? 'la alternativa manual que no cuadra' : 'las ' + bads.length + ' alternativas manuales que no cuadran'} con tus fechas: <button type="button" class="btn" onclick="removeBad()">${state.rmArm === 'bad' ? '⚠️ ¿Seguro? Pulsa otra vez' : '🧹 Quitarlas'}</button>`);
  if (cov && cov.miss.length) st.push(`Faltan precios reales de <b>${esc(cov.miss.slice(0, 3).join(', '))}${cov.miss.length > 3 ? '…' : ''}</b>: <a href="#sec-lp" class="underline">ver cómo conseguirlos</a> (copiar la lista al monitor y lanzarlo).`);
  if (cov && cov.picked < cov.n && cov.real > 0) st.push(`Elige un vuelo en cada tramo (${cov.picked} de ${cov.n}): <a href="#sec-plan" class="underline">ir al plan</a>.`);
  if (cur) { const sv = cur.legs.filter(l => l.leg.mode === 'flight').map(l => ({ l, f: flexNear(l) })).filter(x => x.f.best && x.f.save >= 15).sort((p, q) => q.f.save - p.f.save)[0];
    if (sv) st.push(`📅 <b>Ahorro posible:</b> ${esc(nm(sv.l.from))}→${esc(nm(sv.l.to))} el <b>${esc(toDMY(sv.f.best.date))}</b> cuesta ${eur(sv.f.best.price)} (ahorras ${eur(sv.f.save)} por persona sobre tu fecha). <button type="button" class="cal-use" onclick="useDay('${sv.l.from}','${sv.l.to}','${esc(sv.l.date)}','${esc(sv.f.best.date)}')">📅 Usar este día</button>`); }
  if (cov && cov.picked === cov.n && cov.n > 0) st.push(`Plan completo: <button type="button" class="btn pri" onclick="copyPlan()">📋 Copiar lista de compra</button> y confirma precio y equipaje en la web de la aerolínea antes de pagar.`);
  box.innerHTML = st.length ? `<div class="ns ${bads.length || (cov && cov.miss.length) ? 'warn' : ''}"><b class="t">👉 Qué hacer ahora</b><ol>${st.map(x => `<li>${x}</li>`).join('')}</ol></div>` : '';
}
function planDone() { const c = LIST.length ? planCur() : null; if (!c) return null; const v = planCov(c); return v.n > 0 && v.picked === v.n ? c : null; }   // el plan con TODOS los vuelos elegidos (o null)
function planCov(x) {
  const fl = x.legs.filter(l => l.leg.mode === 'flight'), has = l => { const lv = liveFor(l.from, l.to, l.date); return !!(lv && lv.options.length); };
  return { n: fl.length, real: fl.filter(has).length, picked: fl.filter(l => l.pk).length, miss: fl.filter(l => !has(l)).map(l => `${nm(l.from)}→${nm(l.to)}`) };
}
function planManual(id, dir, i, v) {   // precio escrito a mano para un tramo sin precio real
  const it = model.its.find(x => x.id === id); if (!it || !['ida', 'vuelta'].includes(dir) || !Number.isInteger(i) || !it[dir].legs[i]) return;
  const l = it[dir].legs[i];
  if (v === '' || v == null) l.edited = false; else { const n = parseFloat(v); if (!isFinite(n) || n < 0 || n > 50000) return toast('Precio no válido'); l.price = n; l.edited = true; }
  renderEditor(); recalc();
}
function planCur() {   // fijada solo si la elegiste tú (o al elegir un vuelo, para que no cambie bajo tus pies); si no, la mejor del momento
  const pinned = state.planAltId && state.planSig === planSig() ? LIST.find(x => x.it.id === state.planAltId) : null;
  if (pinned) return pinned;
  if (!T().auto && LIST[0]) { pinPlan(LIST[0].it.id); return LIST[0]; }   // viaje manual: se fija la primera; en modo automático sigue a la mejor
  return LIST.find(x => x.auto && x.total === Math.min(...LIST.map(y => y.total))) || LIST[0];
}
function planText(cur) {
  const P = T().pax, L = [`PLAN DE VUELOS · ${cur.it.name} · ${P} pasajero${P > 1 ? 's' : ''}`]; let n = 0, tot = 0;
  cur.legs.forEach(l => {
    const lab = `${l.dir === 'ida' ? 'Ida' : 'Vuelta'} ${toDMY(l.date)} · ${nm(l.from)} → ${nm(l.to)}`;
    if (l.leg.mode !== 'flight') return L.push(`${lab}: ${MODES[l.leg.mode][1]} · ${eur(l.price)} por persona`);
    if (l.pk) { const t = optText(l.pk.opt); n++; tot += l.pk.price * P; L.push(`${lab}: ${t.airl} ${t.nums} · ${t.hours} · ${hmin(l.pk.opt.dur)} · ${t.stops}${t.chg ? ' · cambio de aeropuerto ' + t.chg : ''} · ${eur(l.pk.price)} por persona${t.bag ? ' · ' + t.bag : ''}`); }
    else L.push(`${lab}: ⚠️ sin elegir`);
  });
  L.push(`Vuelos elegidos: ${n} de ${cur.legs.filter(l => l.leg.mode === 'flight').length} · billetes elegidos ${eur(tot)} · total del viaje (billetes, maletas, traslados, hotel) ${eur(cur.total)}`);
  L.push('Precios de Google Flights consultados por el monitor: confirma el precio final antes de comprar.'); return L.join('\n');
}
function copyPlan() { const txt = planText(planCur()); (navigator.clipboard ? navigator.clipboard.writeText(txt) : Promise.reject()).then(() => toast('Plan copiado'), () => prompt('Copia el plan:', txt)); }
function renderPlan() {
  if (!LIST.length) return;
  const cur = planCur(), P = T().pax, flights = cur.legs.filter(l => l.leg.mode === 'flight'), picked = flights.filter(l => l.pk);
  const body = cur.legs.map(l => {
    const title = `<div class="font-extrabold text-sm">${l.dir === 'ida' ? 'Ida' : 'Vuelta'} · ${MODES[l.leg.mode][0]} ${esc(nm(l.from))} → ${esc(nm(l.to))} · ${esc(toDMY(l.date))}</div>`;
    const lk = `${l.dir}-${l.i}`, firstOpen = flights.find(f => !f.pk && !f.leg.edited), isOpen = lk in state.legOpen ? state.legOpen[lk] : l === firstOpen;
    const stat = l.leg.mode !== 'flight' ? `<span class="chip bg-slate-100 text-slate-700">${eur(l.price)} /pers</span>` : l.pk ? `<span class="chip bg-emerald-100 text-emerald-800">✓ ${esc(optText(l.pk.opt).airl)} · ${eur(l.pk.price)} /pers</span>` : l.leg.edited ? `<span class="chip bg-emerald-100 text-emerald-800">✓ precio tuyo · ${eur(l.price)}</span>` : '<span class="chip bg-amber-100 text-amber-800">⚠️ por elegir</span>';
    const card = (extra, inner) => l.leg.mode !== 'flight' ? `<div class="rounded-xl border border-slate-200 p-3"><div class="plan-leg">${title}${extra}</div>${inner}</div>`
      : `<details class="leg-acc rounded-xl border ${l.pk || l.leg.edited ? 'border-emerald-300' : 'border-slate-200'}" ${isOpen ? 'open' : ''} ontoggle="legToggle('${lk}',this.open)"><summary class="leg-sum"><span class="leg-n">${cur.legs.indexOf(l) + 1}</span><span class="grow">${title}</span>${stat}<span class="chev text-slate-400">▾</span></summary><div class="p-3 pt-0"><div class="plan-leg">${extra}</div>${inner}</div></details>`;
    if (l.leg.mode !== 'flight' && cur.it.auto && l.leg.carrier === 'Traslado por tierra') return card('', `<div class="text-xs mt-1 flex flex-wrap items-center gap-2">🚐 Traslado por tierra (taxi, transfer, bus o tren que contrates tú). <label>€ por persona <input type="number" min="0" max="5000" step="5" class="fld sm" style="width:5rem" value="${Math.round(l.price)}" id="gp-${l.dir}-${l.i}" onchange="setGround('${l.from}','${l.to}',this.value,document.getElementById('gh-${l.dir}-${l.i}').value)"></label> <label>horas <input type="number" min="0" max="48" step="0.5" class="fld sm" style="width:4.5rem" value="${l.leg.hours}" id="gh-${l.dir}-${l.i}" onchange="setGround('${l.from}','${l.to}',document.getElementById('gp-${l.dir}-${l.i}').value,this.value)"></label> <span class="opacity-70">se guarda en este navegador y vale para ida y vuelta</span></div>`);
    if (l.leg.mode !== 'flight') return card('', `<div class="text-xs mt-1">${esc(MODES[l.leg.mode][1])} · ${eur(l.price)} por persona (precio manual)</div>`);
    const lv = liveFor(l.from, l.to, l.date), url = lv && lv.url ? lv.url : gf(l.from, l.to, l.date);
    const open = `<a class="underline text-xs" href="${esc(url)}" target="_blank" rel="noopener noreferrer">abrir en Google Flights</a>`;
    if (!lv || !lv.options.length) { const ed = l.leg.edited, ref = l.mon ? `<span class="plan-ref">referencia caché: ${eur(l.mon.price_eur)} (estimación, puede estar desfasada)</span>` : '';
      return card(open, `<div class="text-xs mt-1 text-amber-700">⚠️ Sin precios reales para este tramo y fecha: búscalo en Google Flights (enlace) y escribe aquí el precio que veas.</div>
        <div class="flex flex-wrap items-center gap-2 mt-2"><label class="text-xs font-bold">Precio por persona (€) <input type="number" min="0" max="50000" step="1" class="fld sm" style="width:6.5rem" value="${ed ? esc(String(l.leg.price)) : ''}" placeholder="${l.mon ? Math.round(l.mon.price_eur) : '€'}" onchange="planManual('${esc(cur.it.id)}','${l.dir}',${l.i},this.value)"></label>${ed ? `<button type="button" class="btn" onclick="planManual('${esc(cur.it.id)}','${l.dir}',${l.i},'')">↺ quitar mi precio</button>` : ''}${ref}</div>`); }
    const edLive = l.leg.edited ? `<div class="text-xs text-amber-700 mt-1">Tienes un precio manual en este tramo: las opciones de abajo no cuentan. <button type="button" class="btn" onclick="planManual('${esc(cur.it.id)}','${l.dir}',${l.i},'')">↺ usar los vuelos reales</button></div>` : '';
    const old = Math.round((Date.now() - Date.parse(lv.day + 'T00:00:00Z')) / 864e5), cheap = Math.min(...lv.options.map(o => o.price)), fast = Math.min(...lv.options.map(o => o.dur || 1e9));
    const stale = state.picks[`${l.from}-${l.to}-${l.date}`] && !l.pk && (() => { const lv0 = liveFor(l.from, l.to, l.date); return !!lv0 && !lv0.options.some(p => p.id === state.picks[`${l.from}-${l.to}-${l.date}`]) || !lv0; })();
    const flt = l.leg.filter, mine = lv.options.filter(o => optMatch(o, flt, lv.origin, lv.dest)), rest = lv.options.filter(o => !optMatch(o, flt, lv.origin, lv.dest));
    const one = o => { const t = optText(o), sel = l.pk && l.pk.opt.id === o.id;
      return `<button type="button" class="plan-opt${sel ? ' sel' : ''}" aria-pressed="${sel}" onclick="pickFlight('${l.from}','${l.to}','${esc(l.date)}','${esc(o.id)}')" title="${sel ? 'Quitar esta elección' : 'Elegir este vuelo para este tramo'}">
        <span class="plan-price">${eur(o.price)}</span><span class="plan-main"><b>${esc(t.airl)}</b> ${esc(t.nums)} · ${esc(t.hours)} · ${esc(hmin(o.dur))} · ${esc(t.stops)}${t.chg ? ` · <b class="text-amber-700" title="El vuelo cambia de aeropuerto: cuenta con el traslado (y el tiempo) por tu cuenta">⚠️ cambio de aeropuerto ${esc(t.chg)}</b>` : ''}${t.bag ? ' · ' + esc(t.bag) : ''}</span>
        <span class="plan-tags">${o.price === cheap ? '<i>💰 más barata</i>' : ''}${o.dur && o.dur === fast ? '<i>⏱ más rápida</i>' : ''}${o.comfy ? '<i>🛋 cómoda</i>' : ''}${sel ? '<i class="ok">✓ elegida</i>' : ''}</span></button>`; };
    const opts = mine.slice(0, 6).map(one).join('') + (mine.length > 6 ? `<details class="mt-2"><summary class="text-xs font-bold cursor-pointer">Más vuelos (${mine.length - 6})</summary><div class="plan-opts mt-2">${mine.slice(6).map(one).join('')}</div></details>` : '') + (rest.length ? `<details class="mt-2"><summary class="text-xs font-bold cursor-pointer">Otros vuelos (${rest.length}) con otra conexión</summary><div class="plan-opts mt-2">${rest.map(one).join('')}</div></details>` : '');
    const fnote = flt ? `<div class="text-xs text-slate-500 mt-1">Esta alternativa: ${flt === 'direct' ? 'vuelos directos' : flt === 'sane' ? 'vuelos de hasta 1 escala y sin rodeos' : 'con escala en ' + esc(nm(flt))}</div>` : '';
    return card(`<span class="text-xs text-slate-500">precios del ${esc(toDMY(lv.day))}${old > 3 ? ' · <b class="text-amber-700">⚠️ antiguos</b>' : ''} · ${open}</span>`,
      `${edLive}${stale ? '<div class="text-xs text-amber-700 mt-1">La opción que elegiste ya no aparece en los precios actuales: elige otra.</div>' : ''}${fnote}<div class="plan-opts mt-2">${opts}</div>${ghInfo(lv)}`);
  }).join('');
  const rows = cur.legs.map(l => { const t = l.pk ? optText(l.pk.opt) : null;
    return `<tr><td style="text-align:left">${l.dir === 'ida' ? 'Ida' : 'Vuelta'} · ${esc(nm(l.from))} → ${esc(nm(l.to))}</td><td>${esc(toDMY(l.date))}</td><td style="text-align:left">${l.leg.mode !== 'flight' ? esc(MODES[l.leg.mode][1]) : t ? `${esc(t.airl)} ${esc(t.nums)}<br><span class="text-xs">${esc(t.hours)} · ${esc(t.stops)}${t.bag ? ' · ' + esc(t.bag) : ''}</span>` : l.leg.edited ? '<b>precio escrito por ti</b>' : '<b class="text-amber-700">⚠️ sin elegir</b>'}</td><td>${l.leg.mode === 'flight' && !l.pk && !l.leg.edited ? '<span class="opacity-60">≈ ' + eur(l.price) + '</span>' : eur(l.price)}${P > 1 ? `<br><span class="text-xs">×${P} = ${eur(l.price * P)}</span>` : ''}</td></tr>`; }).join('');
  const tb = $('tripBar'); if (tb) tb.innerHTML = `<b>${esc(nm(T().origin) || '?')} → ${esc(nm(T().dest) || '?')}</b> · ${esc(toDMY(T().dateOut))}${T().round ? ' → ' + esc(toDMY(T().dateBack)) : ''} · ${esc(cur.it.name)} · <b>${eur(cur.total)}</b> · ${picked.length} de ${flights.length} vuelos elegidos <a href="#sec-plan" class="underline">ver plan</a>`;
  if (!$('planBody')) return;
  $('planBody').innerHTML = body;
  $('planSummary').innerHTML = `<div class="font-extrabold">③ Tu plan: ${picked.length} de ${flights.length} vuelos elegidos</div>
    <div class="overflow-x-auto mt-2"><table class="tbl"><tr><th>Tramo</th><th>Fecha</th><th>Qué comprar</th><th>Precio por persona</th></tr>${rows}</table></div>
    <div class="mt-2 text-sm">Billetes (${P} pasajero${P > 1 ? 's' : ''}): <b>${eur(cur.tickets)}</b> · maletas ${eur(cur.bags)} · traslados ${eur(cur.ground)} · hotel/escalas ${eur(cur.stay)} → <span class="text-lg font-extrabold">Total del viaje: ${eur(cur.total)}</span></div>
    ${picked.length < flights.length ? '<div class="text-xs mt-1 text-amber-700">Faltan vuelos por elegir: el total usa en esos tramos una estimación (caché) o tu precio manual.</div>' : '<div class="text-xs mt-1 text-emerald-700">✅ Todos los vuelos elegidos: este es el plan que compraría.</div>'}
    <div class="text-xs mt-1 text-slate-500">Antes de pagar confirma en la web de la aerolínea el precio final, el equipaje incluido y las condiciones de cambio. Los precios los consulta el monitor cada 2 días.</div>`;
}
function toggleLP(force) {   // la sección 4 va oculta y se abre con el botón (o desde un enlace «#sec-lp»)
  state.lpOpen = typeof force === 'boolean' ? force : !state.lpOpen;
  const b = $('lpBody'), t = $('lpToggle'); if (b) b.classList.toggle('hidden', !state.lpOpen);
  if (t) { t.textContent = state.lpOpen ? '▾ Ocultar los precios de cada tramo' : '▸ Ver los precios de cada tramo'; t.setAttribute('aria-expanded', String(state.lpOpen)); }
}
document.addEventListener('click', e => { const a = e.target.closest && e.target.closest('a[href="#sec-lp"]'); if (a) toggleLP(true); });
function renderLegPrices() {
  const sec = $('sec-lp'); if (!sec) return;
  const seen = new Map(), usedIn = {}; LIST.forEach(x => x.legs.forEach(l => { if (l.leg.mode === 'flight' && !l.invalid) { const k = `${l.from}|${l.to}|${l.date}`; if (!seen.has(k)) seen.set(k, l); (usedIn[k] = usedIn[k] || []).push(x.it.name); } }));
  if (!seen.size) return sec.classList.add('hidden');
  sec.classList.remove('hidden'); toggleLP(state.lpOpen);
  const miss = [...seen.values()].filter(l => { const v = liveFor(l.from, l.to, l.date); return !(v && v.options.length); }).length;
  $('lpSummary').textContent = `${seen.size} tramo${seen.size > 1 ? 's' : ''}: ${seen.size - miss} con precio real${miss ? ' · ' + miss + ' sin precio real' : ''}`;
  const user = location.hostname.endsWith('.github.io') ? location.hostname.split('.')[0] : '', repo = (location.pathname.split('/')[1] || ''), gh = /^[A-Za-z0-9-]{1,39}$/.test(user) && /^[A-Za-z0-9._-]{1,100}$/.test(repo) ? `https://github.com/${user}/${repo}/edit/main/monitor_routes.json` : '';
  $('lpActions').innerHTML = miss ? `<div class="text-xs rounded-lg lp-warn p-3 mt-3"><b>${miss} tramo${miss > 1 ? 's' : ''} sin precio real.</b> Para que el monitor los consulte: 1) <button type="button" class="btn pri" onclick="copyMonitor()">📋 Copiar monitor_routes.json</button> 2) ${gh ? `<a class="btn" href="${esc(gh)}" target="_blank" rel="noopener noreferrer">✏️ Abrir el archivo en GitHub</a> y pégalo (Ctrl+V) → «Commit changes»` : 'pégalo en monitor_routes.json del repositorio'} 3) lanza el monitor (Actions → Run workflow). Vigila los primeros 8 tramos y empieza por los de la alternativa que estás planificando.</div>` : '';
  const LV = { low: '💚 barato para esta ruta', typical: '🟡 precio habitual', high: '🔴 caro para esta ruta' };
  $('legPrices').innerHTML = [...seen.values()].map(l => {
    const lv = liveFor(l.from, l.to, l.date), mon = state.monitor.find(x => x.origin === l.from && x.dest === l.to && x.date === l.date && !x.airline && x.price_eur != null && x.source !== 'vivo');
    const cal = state.calendar.find(c => c.origin === l.from && c.dest === l.to && c.month === l.date.slice(0, 7)), tg = state.targets[`${l.from}-${l.to}`];
    const best = cal ? Object.entries(cal.days).sort((p, q) => p[1] - q[1])[0] : null, old = lv ? Math.round((Date.now() - Date.parse(lv.day + 'T00:00:00Z')) / 864e5) : 0;
    const real = lv && !lv.options.length ? `<div class="text-xl font-black opacity-60">${eur(lv.price)}</div><div class="text-xs text-amber-700">⚠️ Medición antigua del ${esc(toDMY(lv.day))} sin lista de vuelos: el monitor la renueva en su próxima ejecución.</div>`
      : lv ? `<div class="text-2xl font-black">${eur(lv.price)}</div><div class="text-xs">✈️ precio real más bajo · ${lv.options.length} vuelo${lv.options.length === 1 ? '' : 's'} para elegir · medido el ${esc(toDMY(lv.day))}${old > 3 ? ' · <b class="text-amber-700">⚠️ antiguo</b>' : ''}${lv.level ? ' · <b>' + LV[lv.level] + '</b>' : ''}</div>${ghInfo(lv)}`
      : `<div class="text-sm font-bold text-amber-700">Sin precio real todavía</div><div class="text-xs text-slate-500">Búscalo en Google Flights y escribe el precio en el plan (el monitor trae hasta 8 tramos cada 2 días).</div>`;
    const ref = [mon ? `≈ referencia caché ${eur(mon.price_eur)}${mon.p20_eur != null ? ' (zona de compra ≤ ' + eur(mon.p20_eur) + ')' : ''}` : '',
      best ? `día más barato de ${esc(l.date.slice(0, 7))} en caché: ${esc(toDMY(best[0]))} · ${eur(best[1])}${best[0] !== l.date ? ` <button type="button" class="cal-use" title="Cambia la fecha de tu viaje de ${esc(toDMY(l.date))} a ${esc(toDMY(best[0]))}" onclick="useDay('${l.from}','${l.to}','${esc(l.date)}','${esc(best[0])}')">📅 Usar este día</button>` : ''}` : ''].filter(Boolean).join(' · ');
    const fx = flexNear(l), fxRow = state.flexLive.length || fx.items.length ? (fx.win < 1 ? '' : `<div class="text-xs mt-2 rounded-lg p-2" style="background:rgba(16,185,129,.08)"><b>📅 Días cercanos (±${fx.win}) con precio real de Google:</b> ${fx.items.length ? fx.items.map(x => `<span class="chip ${fx.best === x ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-700'}" title="medido el ${esc(toDMY(x.day))}">${esc(toDMY(x.date).slice(0, 5))} · <b>${eur(x.price)}</b></span>`).join(' ') : '<span class="opacity-70">aún sin medir (el monitor las va midiendo, unas pocas por ejecución)</span>'}${fx.best && fx.save >= 10 ? `<br>💡 Saliendo el <b>${esc(toDMY(fx.best.date))}</b> pagarías <b>${eur(fx.best.price)}</b>: ahorras <b>${eur(fx.save)}</b> por persona. <button type="button" class="cal-use" onclick="useDay('${l.from}','${l.to}','${esc(l.date)}','${esc(fx.best.date)}')" title="Cambia la fecha de tu viaje de ${esc(toDMY(l.date))} a ${esc(toDMY(fx.best.date))}">📅 Usar este día</button>` : fx.items.length && fx.base != null ? '<br>✅ Tu fecha ya es la más barata de las cercanas.' : ''}</div>`) : '';
    const goal = tg != null ? `<div class="text-xs mt-1">🎯 Tu objetivo: ${eur(tg)}${lv ? (lv.price <= tg ? ' · <b class="text-emerald-600">✅ el precio real ya está por debajo</b>' : ' · aún por encima') : ''}</div>` : '';
    const uk = [...new Set(usedIn[`${l.from}|${l.to}|${l.date}`] || [])];
    return `<div class="rounded-xl border border-slate-200 p-3"><div class="flex flex-wrap items-center justify-between gap-2"><div class="text-sm font-extrabold">${esc(nm(l.from))} → ${esc(nm(l.to))} · vuelo del ${esc(toDMY(l.date))}</div><a class="underline text-xs" href="${esc(lv && lv.url ? lv.url : gf(l.from, l.to, l.date))}" target="_blank" rel="noopener noreferrer">abrir en Google Flights</a></div>${real}${goal}${fxRow}${ref ? `<div class="text-[11px] mt-1 opacity-60">${ref}</div>` : ''}<div class="text-[11px] mt-1 text-slate-500">Lo usan: ${uk.map(esc).join(' · ')}</div></div>`;
  }).join('');
}
function renderLive() {
  const sec = $('liveSection'); if (!sec) return;
  if (!state.live.length) return sec.classList.add('hidden');
  sec.classList.remove('hidden');
  const hm = m => m == null ? '?' : `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')} min`, hhmm = t => t ? t.slice(11) : '';
  const stops = n => n === 0 ? 'directo' : n === 1 ? '1 escala' : n + ' escalas';
  const describe = o => `${esc(o.airlines.join(' + ') || 'Aerolínea sin datos')} · ${stops(o.stops)} · ${hm(o.dur)}${o.dep && o.arr ? ` · sale ${esc(hhmm(o.dep))}, llega ${esc(hhmm(o.arr))}` : ''}`;
  const days = d => Math.round((Date.now() - Date.parse(d + 'T00:00:00Z')) / 864e5);
  const lv = { low: '💚 barato para esta ruta', typical: '🟡 precio habitual', high: '🔴 caro para esta ruta' };
  $('liveList').innerHTML = state.live.map(x => {
    const old = days(x.day) > 3, rec = x.samples > 1 && x.price <= x.min, ot = x.cheapest, cf = x.comfy;
    return `<div class="rounded-xl border border-slate-200 p-3"><div class="flex flex-wrap items-center justify-between gap-2"><div class="text-sm font-extrabold">${esc(nm(x.origin))} → ${esc(nm(x.dest))} · ${esc(toDMY(x.date))}</div>
      <div class="text-xl font-extrabold">${eur(x.price)}</div></div>
      <div class="text-xs mt-1">✈️ ${describe(ot)}${x.level ? ` · <b>${lv[x.level]}</b>${x.typical.length === 2 ? ` (habitual ${eur(x.typical[0])}–${eur(x.typical[1])})` : ''}` : ''}</div>
      ${cf ? `<div class="text-xs mt-1">🛋️ Opción más cómoda: <b>${eur(cf.price)}</b> (${eur(cf.price - ot.price)} más) · ${describe(cf)}</div>` : ''}
      ${ghInfo(x)}
      <div class="text-xs mt-1 text-slate-500">Medido el ${esc(toDMY(x.day))}${old ? ' · <b class="text-amber-700">⚠️ dato antiguo</b>' : ''} · ${x.samples} medición(es) · mínimo visto ${eur(x.min)}${rec ? ' · <b class="text-emerald-600">¡el más bajo hasta ahora!</b>' : ''} · <a class="underline" href="${esc(gf(x.origin, x.dest, x.date))}" target="_blank" rel="noopener noreferrer">verificar en Google Flights</a></div></div>`;
  }).join('');
  const m = state.liveMeta; $('liveMeta').textContent = m ? `Búsquedas del periodo de SerpApi (renueva el 17): ${m.used} de ${m.cap} permitidas por el tope de seguridad` + (m.fc != null ? ` (fechas cercanas: ${m.fu || 0} de ${m.fc}).` : '.') : '';
}
function renderCalendar() {
  renderLive();
  const sec = $('calendarSection'); if (!sec) return;
  if (!state.calendar.length) return sec.classList.add('hidden');
  if (!state.calInit) { state.calInit = true; $('calDetails').open = !state.live.length; }
  sec.classList.remove('hidden');
  const refs = {}; // fechas de tu viaje por tramo de vuelo
  LIST.forEach(x => x.legs.forEach(l => { if (l.leg.mode === 'flight') (refs[l.from + '|' + l.to] = refs[l.from + '|' + l.to] || new Set()).add(l.date); }));
  const useBtn = (c, ref, d) => ref && d !== ref ? ` <button type="button" class="cal-use" onclick="useDay('${c.origin}','${c.dest}','${ref}','${d}')" title="Cambia la fecha de tu viaje de ${esc(toDMY(ref))} a ${esc(toDMY(d))}">📅 Usar este día</button>` : '';
  const f = state.flex, day = d => Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10)) / 864e5;
  const vis = state.calAll ? state.calendar : state.calendar.filter(c => refs[c.origin + '|' + c.dest]);
  const hid = state.calendar.length - vis.length;
  $('calHidden').textContent = hid > 0 ? `${hid} calendario${hid > 1 ? 's' : ''} de rutas que no están en el viaje abierto (actívalo con la casilla de arriba).` : '';
  renderCombos();
  $('calendarList').innerHTML = vis.map(c => {
    const ex = c.exact || {}, val = d => ex[d] != null ? ex[d] : c.days[d];
    const ds = Object.keys(c.days).sort(), vals = ds.map(d => c.days[d]), med = [...vals].sort((a, b) => a - b)[Math.floor(vals.length / 2)];
    const all = [...new Set([...ds, ...Object.keys(ex)])].map(val), hi = Math.max(...all), lo = Math.min(...all) * 0.7;
    const [y, m] = c.month.split('-').map(Number), nd = new Date(Date.UTC(y, m, 0)).getUTCDate();
    const mine = [...(refs[c.origin + '|' + c.dest] || [])].filter(d => d.startsWith(c.month)).sort(), ref = mine[0] || null;
    const inWin = d => ref && Math.abs(day(d) - day(ref)) <= f;
    const low3 = new Set([...ds].sort((a, b) => c.days[a] - c.days[b]).slice(0, 3));
    const cols = Array.from({ length: nd }, (_, i) => {
      const d = `${c.month}-${String(i + 1).padStart(2, '0')}`, p = val(d), wd = DOW[new Date(Date.UTC(y, m - 1, i + 1)).getUTCDay()];
      const cls = p == null ? 'none' : [low3.has(d) ? 'low' : (inWin(d) ? 'win' : ''), d === ref ? 'ref' : '', ex[d] != null ? 'ex' : ''].join(' ');
      const h = p == null ? '' : `style="height:${Math.max(8, Math.round((p - lo) / ((hi - lo) || 1) * 100))}%"`;
      return `<div class="cal-col" title="${esc(toDMY(d))} (${wd}): ${p == null ? 'sin datos' : eur(p) + (ex[d] != null ? ' · consulta exacta' : '')}"><div class="cal-bar ${cls}" ${h}></div><div class="cal-n">${i + 1}</div></div>`;
    }).join('');
    const cheap = [...low3].sort((a, b) => c.days[a] - c.days[b]);
    const tips = [], wtips = [];
    cheap.forEach((d, i) => tips.push(`<li>${i === 0 ? '🥇' : i === 1 ? '🥈' : '🥉'} <b>${esc(toDMY(d))}</b> (${DOW[new Date(day(d) * 864e5).getUTCDay()]}) · <b>${eur(c.days[d])}</b>${med > c.days[d] ? ` · ${Math.round((1 - c.days[d] / med) * 100)} % bajo la mediana del mes` : ''}${useBtn(c, ref, d)}</li>`));
    let adv = '';
    if (ref) {
      const src = Object.keys(ex).length ? ex : c.days;   // la consulta exacta es coherente con el precio de tu tramo
      const win = Object.keys(src).sort().filter(inWin).sort((a, b) => src[a] - src[b]), best = win[0];
      if (src[ref] == null) adv = `Para tu fecha ${esc(toDMY(ref))} no hay dato en la caché${best ? `; dentro de ±${f} días lo mejor es <b>${esc(toDMY(best))}</b> (${eur(src[best])})` : ''}.`;
      else if (best && best !== ref && src[best] < src[ref]) adv = `💡 Tu fecha (${esc(toDMY(ref))}) sale a <b>${eur(src[ref])}</b>. Moviéndote a <b>${esc(toDMY(best))}</b> (${DOW[new Date(day(best) * 864e5).getUTCDay()]}) pagarías <b>${eur(src[best])}</b>: ahorras <b>${eur(src[ref] - src[best])}</b> por persona.${useBtn(c, ref, best)}`;
      else adv = `✅ Tu fecha (${esc(toDMY(ref))}) ya es la más barata dentro de ±${f} días (${eur(src[ref])}).`;
      if (Object.keys(ex).length) win.slice(0, 3).forEach((d, i) => wtips.push(`<li>🎯 <b>${esc(toDMY(d))}</b> (${DOW[new Date(day(d) * 864e5).getUTCDay()]}) · <b>${eur(ex[d])}</b>${d === ref ? ' · tu fecha' : ''}${useBtn(c, ref, d)}</li>`));
    } else adv = 'Este tramo no está en tu viaje actual; sirve como referencia.';
    const t = trendInfo(c.trend);
    return `<div class="rounded-xl border border-slate-200 p-3"><div class="flex flex-wrap items-center justify-between gap-2"><div class="text-sm font-extrabold">${esc(nm(c.origin))} → ${esc(nm(c.dest))} · ${esc(c.month.slice(5) + '/' + c.month.slice(0, 4))}</div><div class="text-xs font-bold cal-trend ${t.cls}">${esc(t.txt)}</div></div>${monthlyInfo(c)}${(c.area || []).length ? `<div class="text-xs mt-1 text-slate-500">ℹ️ ${c.area.length} día(s) de este mes salen de otro aeropuerto de la misma ciudad (p. ej. Aeroparque o Congonhas): confirma el aeropuerto antes de comprar.</div>` : ''}${targetRow(c)}
      <div class="cal-days mt-3">${cols}</div><div class="text-xs mt-2">${adv}</div>${wtips.length ? `<div class="text-xs mt-2 font-bold">En tu ventana ±${f} días (precio exacto):</div><ul class="text-xs mt-1 space-y-0.5">${wtips.join('')}</ul>` : ''}<div class="text-xs mt-2 font-bold">Más baratos del mes (caché agregada):</div><ul class="text-xs mt-1 space-y-0.5">${tips.join('')}</ul></div>`;
  }).join('');
}
function nextMonths(ym, n) { const [y, m] = ym.split('-').map(Number); return Array.from({ length: n - 1 }, (_, i) => { const d = new Date(Date.UTC(y, m + i, 1)); return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}`; }); }
function monitorRoutes(max) {
  max = max || 30;
  const seen = new Map(), add = legs => legs.forEach(l => {
    if (l.leg.mode !== 'flight' || !AP[l.from] || !AP[l.to] || l.from === l.to) return;
    const k = `${l.from}|${l.to}|${l.date}`; if (!seen.has(k)) seen.set(k, { origin: l.from, dest: l.to, date: l.date });
  });
  const good = LIST.filter(x => !badAlt(x)), use = good.length ? good : LIST;   // las alternativas rotas/antiguas no gastan los 8 tramos del monitor
  const pc = LIST.length ? planCur() : null; if (pc && use.includes(pc)) add(pc.legs);   // lo que estás planificando se vigila primero (el monitor mira solo los primeros 8 tramos)
  use.forEach(x => add(x.legs));
  TRIPS.filter(t => t.id !== activeTrip).forEach(t => withModel(t, () => model.its.forEach(it => add(computeIt(it).legs))));
  const out = [], ids = {}, n = state.calMonths;
  seen.forEach(r => {
    let id = `${r.origin}-${r.dest}`; if (ids[id]) id += '-' + r.date; ids[id] = 1;
    const o = { id, origin: r.origin, dest: r.dest, date: r.date, label: `${nm(r.origin)} → ${nm(r.dest)}` };
    if (n > 1) o.months = nextMonths(r.date.slice(0, 7), n);
    if (out.length < 6) o.flex = 3;   // el monitor mide también fecha ± 3 días con precio real (reparte ~105 búsquedas al mes)
    const tg = state.targets[`${r.origin}-${r.dest}`]; if (tg != null) o.target = tg;
    out.push(o);
  });
  state.monitorTotal = out.length;
  return out.slice(0, max);
}
/* Precio objetivo por ruta (origen-destino): se guarda en este navegador y viaja en monitor_routes.json para que el monitor avise por Telegram */
const TARGETS_KEY = 'aerooptima.targets';
function loadTargets() {
  const out = {}; try { Object.entries(O(JSON.parse(localStorage.getItem(TARGETS_KEY) || '{}'))).slice(0, 60).forEach(([k, v]) => { if (/^[A-Z]{3}-[A-Z]{3}$/.test(k) && typeof v === 'number' && v >= 1 && v <= 99999) out[k] = Math.round(v * 100) / 100; }); } catch (e) {}
  return out;
}
state.targets = loadTargets();
function setTarget(key, raw) {
  if (!/^[A-Z]{3}-[A-Z]{3}$/.test(key)) return;
  const txt = String(raw == null ? '' : raw).replace(',', '.').trim();
  if (txt === '') delete state.targets[key];
  else { const v = Number(txt); if (!isFinite(v) || v < 1 || v > 99999) { toast('Precio objetivo no válido (1 a 99999 €)'); renderCalendar(); return; } state.targets[key] = Math.round(v * 100) / 100; }
  try { localStorage.setItem(TARGETS_KEY, JSON.stringify(state.targets)); } catch (e) { toast('No se pudo guardar: almacenamiento lleno'); }
  renderCalendar(); if (advTab === 'datos') $('monitorJson').textContent = JSON.stringify(monitorRoutes(), null, 2);
  toast(txt === '' ? 'Precio objetivo quitado' : `Objetivo ${eur(state.targets[key])}: copia monitor_routes.json y súbelo para recibir el aviso`);
}
function targetRow(c) {
  const key = `${c.origin}-${c.dest}`, t = state.targets[key], ds = Object.keys(c.days), best = ds.length ? ds.reduce((a, b) => (c.days[b] < c.days[a] || (c.days[b] === c.days[a] && b < a)) ? b : a) : null;
  const st = t == null ? '' : best != null && c.days[best] <= t ? ` · <b class="text-emerald-600">✅ ¡Alcanzado!</b> ${eur(c.days[best])} el ${esc(toDMY(best))}` : best != null ? ` · el mínimo de este mes es ${eur(c.days[best])} (${eur(c.days[best] - t)} por encima)` : '';
  return `<div class="text-xs mt-2 flex flex-wrap items-center gap-2"><label for="tg-${key}-${c.month}" class="font-bold">🎯 Precio objetivo ${esc(nm(c.origin))} → ${esc(nm(c.dest))}:</label><input id="tg-${key}-${c.month}" class="fld" style="width:6rem" inputmode="decimal" maxlength="7" placeholder="p. ej. 500" value="${t == null ? '' : t}" onchange="setTarget('${key}',this.value)" aria-label="Precio objetivo en euros para ${esc(nm(c.origin))} a ${esc(nm(c.dest))}"> €<span>${st}</span></div>`;
}
function setCalMonths(v) { state.calMonths = N(+v, 1, 6, 1); localStorage.setItem('aerooptima.calmonths', String(state.calMonths)); if (advTab === 'datos') $('monitorJson').textContent = JSON.stringify(monitorRoutes(), null, 2); }
function coreRoutes() {   // los vuelos del recorrido (alternativas con stopover y «Vía …» por tierra, en los dos sentidos): el monitor los vigila siempre
  const seen = new Map(), n = state.calMonths;
  LIST.filter(x => x.it.auto && /^a-(s|g)/.test(x.it.id)).forEach(x => x.legs.forEach(l => { if (l.leg.mode === 'flight' && AP[l.from] && AP[l.to] && l.from !== l.to) { const k = `${l.from}|${l.to}|${l.date}`; if (!seen.has(k)) seen.set(k, { origin: l.from, dest: l.to, date: l.date }); } }));
  const ids = {};
  return [...seen.values()].slice(0, 10).map(r => { let id = `${r.origin}-${r.dest}`; if (ids[id]) id += '-' + r.date; ids[id] = 1; const o = { id, origin: r.origin, dest: r.dest, date: r.date, label: `${nm(r.origin)} → ${nm(r.dest)}` }; if (n > 1) o.months = nextMonths(r.date.slice(0, 7), n); return o; });
}
function copyCore() { const r = coreRoutes(); if (!r.length) return toast('Aún no hay alternativas con stopover o «Vía …» de las que sacar los tramos imprescindibles'); const t = JSON.stringify(r, null, 2); (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(() => toast(`${r.length} tramos imprescindibles copiados: pégalos en monitor_core.json`), () => prompt('Copia el JSON:', t)); }
function hubsConfig() {   // el viaje actual + las ciudades de conexión más habituales de sus vuelos reales: el monitor mide los tramos cortos por cada una
  const t = T(); if (!AP[t.origin] || !AP[t.dest] || !validISO(t.dateOut) || !(t.round && validISO(t.dateBack))) return null;
  const lv = [liveFor(t.origin, t.dest, t.dateOut), liveFor(t.dest, t.origin, t.dateBack)].filter(Boolean), n = {};
  lv.forEach(l => l.options.forEach(o => o.lays.forEach(y => { if (y.id && AP[y.id] && metro(y.id) !== metro(t.origin) && metro(y.id) !== metro(t.dest)) n[y.id] = (n[y.id] || 0) + 1; })));
  const hubs = Object.entries(n).sort((p, q) => q[1] - p[1]).slice(0, 5).map(([c]) => c).map(c => { const sib = Object.keys(AP).find(k => k !== c && metro(k) === metro(c) && ['AEP', 'LHR', 'CDG', 'ORY'].includes(k) && k !== 'EZE'); return sib && c === 'EZE' ? { via: c, second: sib } : { via: c }; });
  hubs.forEach((h, i) => { if (h.second === undefined && hubs.some(g => g.second === h.via)) hubs.splice(i, 1); });   // «AEP» ya va como segundo aeropuerto de «EZE»
  return hubs.length ? { origin: t.origin, dest: t.dest, out: t.dateOut, back: t.dateBack, hubs } : null;
}
function copyHubs() { const c = hubsConfig(); if (!c) return toast('Hacen falta vuelos reales de ida y de vuelta del viaje para saber por qué ciudades se conecta'); const t = JSON.stringify(c, null, 2); (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(() => toast(`${c.hubs.length} ciudades de conexión copiadas: pégalas en monitor_hubs.json`), () => prompt('Copia el JSON:', t)); }
function copyMonitor() { const t = JSON.stringify(monitorRoutes(), null, 2), cut = state.monitorTotal > 30 ? ` (se recortó a 30 de ${state.monitorTotal})` : ''; (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(() => toast('JSON copiado' + cut), () => prompt('Copia el JSON:', t)); }

/* ===== Laboratorio ===== */
let advTab = 'ajustes';
function showTab(t) { advTab = t; ['ajustes', 'grafo', 'percentiles', 'desglose', 'datos'].forEach(n => $('tab-' + n).classList.toggle('hidden', n !== t)); document.querySelectorAll('#advTabs .tab-btn').forEach(b => b.classList.toggle('on', b.dataset.t === t)); renderAdvanced(); }
function renderAdvanced() {
  if (advTab === 'grafo') renderGraph(); else if (advTab === 'percentiles') renderPercentiles(); else if (advTab === 'desglose') renderBreakdown(); else if (advTab === 'datos') $('monitorJson').textContent = JSON.stringify(monitorRoutes(), null, 2);
}

/* --- Grafo + Dijkstra --- */
let DIJ = null;
function buildGraph() {
  const t = T(), edges = [], fp = new Map(), nodes = new Set();
  const start = 'ida:' + t.origin, mid = 'ida:' + t.dest, end = t.round ? 'vuelta:' + (t.retTo || t.origin) : mid;
  const valid = LIST.filter(x => x.legs.every(l => !l.invalid)), ok0 = valid.filter(x => !x.offDate), ok = ok0.filter(x => !lateAlt(x)).length ? ok0.filter(x => !lateAlt(x)) : ok0, full = ok.filter(x => !x.missing), pool0 = full.length ? full : ok.length ? ok : valid.length ? valid : LIST, pd = planDone(), pool = pd && !pool0.includes(pd) ? [...pool0, pd] : pool0;   // solo alternativas válidas y que cuadran con tus fechas (mejor las de precios reales)
  const shortName = l => { const o = l.opt; if (o && o.segs && o.segs.length) { const a = [...new Set(o.segs.map(g => g.a).filter(Boolean))]; return (a[0] || 'Vuelo') + (a.length > 1 ? ' +' + (a.length - 1) : '') + (o.stops ? ` (${o.stops} esc.)` : ' directo'); } return (l.leg.carrier || MODES[l.leg.mode][1]).replace('Traslado por tierra', 'Traslado'); };
  const legName = l => { const o = l.opt; if (o && o.segs && o.segs.length) { const a = [...new Set(o.segs.map(g => g.a).filter(Boolean))]; return (a.join(' + ') || 'Vuelo') + (o.stops ? ` (${o.stops} esc.)` : ' directo'); } return l.leg.carrier || MODES[l.leg.mode][1]; };
  const chainOf = l => { const o = l.opt; if (!o || !o.segs || o.segs.length < 2 || l.leg.mode !== 'flight') return []; const seq = o.lays.map(x => x.id).filter((c, k, a) => AP[c] && c !== l.from && c !== l.to && a.indexOf(c) === k); if (!seq.length) return []; const tag = l.from + l.to + l.date + ':' + seq.join('-'); return seq.map(c => l.dir + ':' + c + '~' + tag); };   // TODAS las escalas del billete (p. ej. Roma → Buenos Aires) como nodos propios; el billete único cuesta en el primer tramo y el resto va «misma reserva» (0 €)
  pool.forEach(x => x.legs.forEach(l => {
    const f = l.dir + ':' + l.from, ch = chainOf(l), to = ch.length ? ch[0] : l.dir + ':' + l.to, fin = l.dir + ':' + l.to;
    if (ch.length) ch.forEach((a, k) => { const b = k + 1 < ch.length ? ch[k + 1] : fin, tk = 'tie|' + a + '|' + b; if (fp.has(tk)) { const t0 = fp.get(tk); if (!t0.its.includes(x.it.name)) t0.its.push(x.it.name); if (x === pd) t0.plan = true; } else { const t1 = { id: edges.length, from: a, to: b, cost: 0, money: 0, hours: 0, mode: 'tie', name: 'misma reserva', short: 'misma reserva', its: [x.it.name], plan: x === pd }; edges.push(t1); fp.set(tk, t1); nodes.add(a); nodes.add(b); } });
    const key = [f, to, l.leg.mode, l.leg.carrier, l.opt ? l.opt.id : '', l.price, l.leg.hours, l.leg.wait, l.leg.bagFee, l.leg.ground, l.risk, l.next ? l.next.fee + '/' + l.next.nights + '/' + l.next.kind : ''].join('|');
    if (fp.has(key)) { const e0 = fp.get(key); e0.its.push(x.it.name); if (x === pd) e0.plan = true; return; }
    const e = { id: edges.length, from: f, to, cost: l.score, money: l.money, hours: l.hrs, mode: l.leg.mode, name: legName(l), short: shortName(l), its: [x.it.name], plan: x === pd };
    edges.push(e); fp.set(key, e); nodes.add(f); nodes.add(to);
  }));
  if (t.round) { const f = mid, to = 'vuelta:' + (t.retFrom || t.dest); if (f !== to) edges.push({ id: edges.length, from: f, to, cost: 0, money: 0, hours: 0, mode: 'junction', name: 'Estancia', its: [] }); nodes.add(f); nodes.add(to); }
  return { edges, nodes: [...nodes], start, end };
}
function dijkstra(g) {
  const dist = {}, prev = {}, done = new Set(), trace = [];
  g.nodes.forEach(n => dist[n] = Infinity); dist[g.start] = 0;
  while (true) {
    let u = null; g.nodes.forEach(n => { if (!done.has(n) && isFinite(dist[n]) && (u === null || dist[n] < dist[u])) u = n; });
    if (u === null) break; done.add(u); const relax = [];
    g.edges.filter(e => e.from === u).forEach(e => { const alt = dist[u] + e.cost, imp = alt < dist[e.to]; if (imp) { dist[e.to] = alt; prev[e.to] = e; } relax.push({ e, alt, improved: imp }); });
    trace.push({ node: u, d: dist[u], relax }); if (u === g.end) break;
  }
  const path = []; let c = g.end; while (prev[c]) { path.unshift(prev[c]); c = prev[c].from; }
  return { dist, trace, path: isFinite(dist[g.end]) ? path : [], total: dist[g.end] };
}
function allPaths(g) {
  const out = []; const adj = {}; g.edges.forEach(e => (adj[e.from] = adj[e.from] || []).push(e));
  const onPath = new Set([g.start]);  // evita ciclos (p. ej. una escala en la misma ciudad que el destino)
  (function dfs(n, p, c) { if (out.length >= 4000) return; if (n === g.end) { out.push({ p: p.slice(), c }); return; } (adj[n] || []).forEach(e => { if (onPath.has(e.to)) return; onPath.add(e.to); p.push(e); dfs(e.to, p, c + e.cost); p.pop(); onPath.delete(e.to); }); })(g.start, [], 0);
  return out.sort((a, b) => a.c - b.c);
}
const nodeTxt = (txt, x, y, fill) => { const w = String(txt).split(' '), a = []; let cur = ''; w.forEach(t => { if ((cur + ' ' + t).trim().length > 16 && cur) { a.push(cur); cur = t; } else cur = (cur + ' ' + t).trim(); }); a.push(cur);
  const ls = a.slice(0, 2); if (a.length > 2) ls[1] = ls[1].slice(0, 11) + '…'; return ls.map((l, i) => `<text x="${x}" y="${y + (ls.length === 1 ? 4 : 0) + i * 11}" text-anchor="middle" font-size="10" font-weight="800" fill="${fill}">${esc(l)}</text>`).join(''); };
const nodeLabel = n => { const [d, c0] = [n.slice(0, n.indexOf(':')), n.slice(n.indexOf(':') + 1)], hub = c0.includes('~'), c = hub ? c0.slice(0, c0.indexOf('~')) : c0; return nm(c) + (hub ? ' (escala)' : '') + (d === 'vuelta' ? ' ↩' : ''); };
function renderGraph() {
  const g = buildGraph(), P = pal(); DIJ = dijkstra(g);
  const depth = {}; g.nodes.forEach(n => depth[n] = 0);
  for (let k = 0; k < g.nodes.length; k++) g.edges.forEach(e => { if (depth[e.to] < depth[e.from] + 1) depth[e.to] = depth[e.from] + 1; });
  const cols = {}; g.nodes.forEach(n => (cols[depth[n]] = cols[depth[n]] || []).push(n));
  const nc = Math.max(...Object.keys(cols).map(Number)) + 1, rows = Math.max(...Object.values(cols).map(c => c.length));
  const W = Math.max(640, 120 + nc * 240), H = Math.max(300, 130 + rows * 110), pos = {};
  Object.entries(cols).forEach(([d, list]) => list.forEach((n, i) => pos[n] = [70 + d * 240, H / (list.length + 1) * (i + 1)]));
  const pdg = planDone(), planEdges = pdg ? g.edges.filter(e => e.plan || e.mode === 'junction') : [], best = new Set((pdg ? planEdges : DIJ.path).map(e => e.id)), grp = {}; g.edges.forEach(e => (grp[e.from + '>' + e.to] = grp[e.from + '>' + e.to] || []).push(e));
  Object.keys(grp).forEach(k => { const seen = new Set(); grp[k] = grp[k].slice().sort((a, b) => (best.has(b.id) - best.has(a.id)) || a.cost - b.cost).filter(e => { const q = (e.short || e.name) + '|' + Math.round(e.cost); if (seen.has(q)) return false; seen.add(q); return true; }).slice(0, 3); });   // por cada par de nodos: tu camino + las 2-3 más baratas (legible)
  let h = `<defs><marker id="arr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 0L10 5L0 10z" fill="${P.edge}"/></marker><marker id="arrB" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 0L10 5L0 10z" fill="#10b981"/></marker></defs>`, lab = '';
  Object.values(grp).forEach(list => list.forEach((e, k) => {
    const [x1, y1] = pos[e.from], [x2, y2] = pos[e.to], span = depth[e.to] - depth[e.from], off = span > 1 ? -(110 + 64 * k) : (k - (list.length - 1) / 2) * 56,   // los tramos que saltan columnas (billete único) pasan por arriba para no tapar nodos
    cx = (x1 + x2) / 2, cy = (y1 + y2) / 2 + off, sx = x1 + 44, ex = x2 - 46, b = best.has(e.id);
    h += `<path d="M${sx},${y1} Q${cx},${cy} ${ex},${y2}" fill="none" stroke="${b ? '#10b981' : P.edge}" stroke-width="${b ? 4.5 : 1.6}" ${e.mode === 'bus' || e.mode === 'junction' || e.mode === 'tie' ? 'stroke-dasharray="6 5"' : ''} opacity="${b ? 1 : .7}" marker-end="url(#${b ? 'arrB' : 'arr'})"><title>${esc(e.name)} · ${esc(e.its.join(', '))}</title></path>`;
    const lx = (sx + 2 * cx + ex) / 4, ly = (y1 + 2 * cy + y2) / 4;
    if (e.mode !== 'tie') lab += `<g font-size="10.5" text-anchor="middle" style="paint-order:stroke" stroke="${P.bg}" stroke-width="4" stroke-linejoin="round">${b ? `<text x="${lx}" y="${ly - 4}" fill="#059669" font-weight="700">${esc(String(e.short || e.name).slice(0, 26))}</text>` : ''}<text x="${lx}" y="${ly + (b ? 9 : 3)}" fill="${b ? '#059669' : P.text}" font-weight="800">${Math.round(e.cost)}</text></g>`;   // solo el camino verde lleva nombre (el resto, su valor; el nombre sale al pasar el ratón)
  }));
  h += lab;
  g.nodes.forEach(n => { const [x, y] = pos[n], on = n === g.start || DIJ.path.some(e => e.to === n);
    h += `<ellipse cx="${x}" cy="${y}" rx="47" ry="22" fill="${P.node}" stroke="${on ? '#10b981' : P.nodeStroke}" stroke-width="${on ? 3 : 1.5}"/>${nodeTxt(nodeLabel(n), x, y - 6, P.ink)}<text x="${x}" y="${y + 17}" text-anchor="middle" font-size="9.5" fill="${P.text}">acum. ${isFinite(DIJ.dist[n]) ? Math.round(DIJ.dist[n]) : '—'}</text>`; });
  h += `<text x="10" y="${H - 22}" font-size="10" fill="${P.text}">Cada número = «euros equivalentes» (precio + maleta + traslado + horas×valor/h + riesgo). Verde = tu plan (o el camino óptimo si aún no elegiste todo).</text><text x="10" y="${H - 9}" font-size="10" fill="${P.text}">Nodos «(escala)» = ciudades de conexión del mismo billete (línea de puntos = misma reserva, 0 €). Pasa el ratón por una línea para ver su vuelo.</text>`;
  const svg = $('graphSvg'); svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.style.minWidth = W + 'px'; /* tamaño real: se desplaza en horizontal en vez de encogerse */ svg.innerHTML = h;
  const paths = allPaths(g), names = DIJ.path.map(e => e.its.length ? e.its : null);
  const owner = p => { const real = p.filter(e => e.mode !== 'junction' && e.mode !== 'tie'); if (!real.length || !real.every(e => e.its.length)) return undefined; return real.map(e => e.its).reduce((a, b) => a.filter(x => b.includes(x)))[0]; };
  const planSum = pdg ? (() => { const pe = planEdges.filter(e => e.mode !== 'junction' && e.mode !== 'tie').sort((a, b) => depth[a.from] - depth[b.from]), tot = planEdges.reduce((a, e) => a + e.cost, 0); return `🧭 <b>Camino de tu plan</b> (${esc(pdg.it.name)}): ${pe.map(e => `<span class="chip bg-emerald-100 text-emerald-800">${esc(e.name)}</span>`).join(' ➜ ')}<br><span class="text-xs text-slate-500">Puntuación ${Math.round(tot)}${DIJ.path.length ? ` · el camino óptimo teórico (combinando alternativas) puntúa ${Math.round(DIJ.total)}${tot - DIJ.total < 1 ? ' · tu plan ya es el óptimo ✅' : ' · diferencia ' + Math.round(tot - DIJ.total)}` : ''}</span><br>`; })() : '';
  $('graphSummary').innerHTML = planSum + (DIJ.path.length ? `🏆 <b>Camino óptimo:</b> ${DIJ.path.filter(e => e.mode !== 'junction' && e.mode !== 'tie').map(e => `<span class="chip bg-emerald-100 text-emerald-800">${esc(e.name)}</span>`).join(' ➜ ')}<br><span class="text-xs text-slate-500">Puntuación ${Math.round(DIJ.total)}${owner(DIJ.path) ? ' · coincide con la alternativa «' + esc(owner(DIJ.path)) + '»' : ' · es una <b>combinación libre</b> de tramos de varias alternativas'}</span>` : 'No hay camino completo entre origen y destino con los tramos actuales.');
  $('traceTable').innerHTML = `<tr><th>Paso</th><th>Nodo fijado</th><th>Acum.</th><th>Aristas relajadas</th></tr>` + DIJ.trace.map((t, i) => `<tr><td>${i + 1}</td><td style="white-space:normal"><b>${esc(nodeLabel(t.node))}</b></td><td>${Math.round(t.d)}</td><td style="text-align:left;white-space:normal">${t.relax.map(r => `<div>${esc(r.e.name)} → ${esc(nodeLabel(r.e.to))}: <b>${Math.round(r.alt)}</b> ${r.improved ? '✔' : ''}</div>`).join('') || '—'}</td></tr>`).join('');
  $('comboTable').innerHTML = `<tr><th>#</th><th>Combinación</th><th>Punt.</th></tr>` + paths.slice(0, 8).map((c, i) => `<tr><td>${i + 1}</td><td style="text-align:left;white-space:normal">${c.p.filter(e => e.mode !== 'junction' && e.mode !== 'tie').map(e => esc(e.name)).join(' · ')}${owner(c.p) ? ` <span class="chip bg-blue-100 text-blue-800">${esc(owner(c.p))}</span>` : ''}</td><td>${Math.round(c.c)}</td></tr>`).join('') + `<tr><td colspan="3" style="text-align:left;white-space:normal;opacity:.7">${paths.length}${paths.length >= 4000 ? '+' : ''} combinaciones posibles.</td></tr>`;
}

/* --- Percentiles --- */
const PCT = { leg: '' };
const pctCont = (a, q) => { const s = a.slice().sort((x, y) => x - y), p = (s.length - 1) * q, lo = Math.floor(p), hi = Math.ceil(p); return s[lo] + (s[hi] - s[lo]) * (p - lo); };
function mulberry32(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function renderPercentiles() {
  const flights = []; const seen = new Set();
  LIST.forEach(x => x.legs.forEach(l => { if (l.leg.mode !== 'flight' || !AP[l.from] || !AP[l.to]) return; const k = `${l.from}|${l.to}|${l.date}`; if (!seen.has(k)) { seen.add(k); flights.push({ k, l }); } }));
  const sel = $('pctSel');
  if (!flights.length) { sel.innerHTML = ''; $('pctInfo').textContent = 'Añade tramos de vuelo con ciudades válidas para ver percentiles.'; if (chPct) { chPct.destroy(); chPct = null; } return; }
  if (!flights.some(f => f.k === PCT.leg)) PCT.leg = flights[0].k;
  sel.innerHTML = flights.map(f => `<option value="${esc(f.k)}" ${f.k === PCT.leg ? 'selected' : ''}>${esc(nm(f.l.from))} → ${esc(nm(f.l.to))} · ${fmtDate(f.l.date)}</option>`).join('');
  const f = flights.find(f => f.k === PCT.leg).l, mon = state.monitor.find(m => m.origin === f.from && m.dest === f.to && !m.airline), lv = liveFor(f.from, f.to, f.date);
  let series = null, src = '';
  if (lv && lv.gh && lv.gh.length >= 5) { series = lv.gh.map(h => h[1]); src = `Historial de Google Flights (${series.length} días)`; }
  else if (mon && mon.history && mon.history.length >= 5) { series = mon.history.map(h => h[1]); src = `Historial del monitor (${series.length} mediciones)`; }
  if (!series) { if (chPct) { chPct.destroy(); chPct = null; } $('pctInfo').innerHTML = `<div class="text-amber-700 text-sm font-bold">Aún no hay historial real de ${esc(nm(f.from))} → ${esc(nm(f.to))} (hacen falta ≥5 días). Cuando el monitor lo vigile aparecerá aquí.</div><p class="text-xs text-slate-500 mt-1">No se inventan datos.</p>`; return; }
  const real = true;
  const p10 = pctCont(series, .1), p20 = pctCont(series, .2), p50 = pctCont(series, .5), p80 = pctCont(series, .8), cur = f.price;
  const rank = Math.round(series.filter(v => v <= cur).length / series.length * 100);
  const data = { labels: series.map((_, i) => i + 1), datasets: [{ label: 'Precio', data: series, borderColor: '#3b82f6', pointRadius: 0, tension: .25 }, { label: 'P20 (zona de compra)', data: series.map(() => p20), borderColor: '#10b981', borderDash: [6, 4], pointRadius: 0 }, { label: 'Precio actual', data: series.map(() => cur), borderColor: '#f59e0b', borderDash: [2, 3], pointRadius: 0 }] };
  if (chPct) chPct.destroy();
  chPct = new Chart($('chPct'), { type: 'line', data, options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'bottom' } } } });
  $('pctInfo').innerHTML = `<div class="${real ? 'text-emerald-700' : 'text-amber-700'} text-xs font-bold mb-2">📡 ${esc(src)}</div>
    <table class="tbl"><tr><th>P10</th><th>P20</th><th>P50</th><th>P80</th><th>Tu precio</th></tr><tr><td>${eur(p10)}</td><td>${eur(p20)}</td><td>${eur(p50)}</td><td>${eur(p80)}</td><td><b>${eur(cur)}</b></td></tr></table>
    <p class="mt-2 text-xs text-slate-500">Tu precio está en el percentil ~${rank}. ${cur <= p20 ? '✅ Está en zona de compra (≤ P20).' : '⏳ Está por encima de P20: quizá convenga esperar si hay margen.'}</p>`;
}

/* --- Desglose --- */
function renderBreakdown() {
  $('breakTable').innerHTML = `<tr><th>Alternativa</th><th>Billetes</th><th>Maletas</th><th>Traslados</th><th>Stopover/hotel</th><th>Total</th><th>€/pers.</th><th>Horas</th><th>Riesgos</th><th>Punt.</th></tr>` +
    LIST.map(x => `<tr><td style="font-weight:800">${esc(x.it.name)}</td><td>${eur(x.tickets)}</td><td>${eur(x.bags)}</td><td>${eur(x.ground)}</td><td>${eur(x.stay)}</td><td><b>${eur(x.total)}</b></td><td>${eur(x.perPax)}</td><td>${num(x.hours)}</td><td>${x.risk}</td><td><b>${Math.round(x.score)}</b></td></tr>`).join('');
}

/* ===== Mapa ===== */
const GLOBE = { all: false, region: null, fk: 1, fx: 0, fy: 0, mode: 'globe', rot: null, scale: null, focus: 'auto', land: null, dir: 'both', pins: new Set() };
function setDir(d) { GLOBE.dir = d; document.querySelectorAll('[data-dir]').forEach(b => b.classList.toggle('on', b.dataset.dir === d)); renderGlobe(); }
const REGIONS = { europa: [[-12, 34], [32, 62]], americas: [[-125, -55], [-32, 50]], asia: [[65, -12], [150, 45]], africa: [[-20, -35], [52, 37]] };   // cuadros geográficos del mapa plano
const VIEWS = { europa: [-10, -48, 560], americas: [75, -5, 300], asia: [-100, -25, 300], africa: [-20, -3, 330] };
function legSegs(l) {   // tramos reales del vuelo (con escalas): [{a,b,lab}]; si no hay datos, el tramo entero o las ciudades «via»
  const o = l.opt, ok = c => c && AP[c];
  if (l.leg.mode === 'flight' && o && Array.isArray(o.segs) && o.segs.length && o.segs.every(g => ok(g.from) && ok(g.to))) return o.segs.flatMap((g, i, arr) => { const r = [{ a: g.from, b: g.to, lab: [g.a, g.n].filter(Boolean).join(' ') }], nx = arr[i + 1];
    if (nx && nx.from !== g.to) r.push({ a: g.to, b: nx.from, lab: `Traslado ${g.to} → ${nx.from} (por tu cuenta)`, ground: true });   // cambio de aeropuerto en la misma ciudad (p. ej. AEP → EZE)
    return r; });
  const codes = [l.from, ...String(l.leg.via || '').split(/[ ,]+/).map(v => v.toUpperCase()).filter(v => AP[v]), l.to], lab = l.leg.mode === 'flight' ? '' : (MODES[l.leg.mode] ? MODES[l.leg.mode][1] : '');
  return codes.slice(0, -1).map((c, i) => ({ a: c, b: codes[i + 1], lab }));
}
function allPoints(list) { const s = new Set(); (list || LIST).forEach(x => x.legs.forEach(l => { s.add(l.from); s.add(l.to); String(l.leg.via || '').split(/[ ,]+/).forEach(v => s.add(v.toUpperCase())); legSegs(l).forEach(g => { s.add(g.a); s.add(g.b); }); })); return [...s].filter(c => AP[c]); }
function autoView() {
  const pts = allPoints().map(c => AP[c].c); if (!pts.length) return [20, -20, 215];
  const c = d3.geoCentroid({ type: 'MultiPoint', coordinates: pts }); const md = Math.max(...pts.map(p => d3.geoDistance(p, c)));
  const sc = md > 1.2 ? 235 : Math.min(900, 235 / Math.sin(Math.max(.12, md * 1.18)));
  return [-c[0], -c[1], sc];
}
function setMapMode(m) { GLOBE.mode = m; GLOBE.region = null; GLOBE.fk = 1; GLOBE.fx = 0; GLOBE.fy = 0; $('btnGlobe').classList.toggle('on', m === 'globe'); $('btnFlat').classList.toggle('on', m === 'flat'); renderGlobe(); }
function flatZoom(k, mx, my) { const W = 900, H = 540, k2 = Math.max(1, Math.min(14, GLOBE.fk * k)), r = k2 / GLOBE.fk, ax = mx == null ? W / 2 : mx, ay = my == null ? H / 2 : my;   // acerca/aleja el mapa plano alrededor de un punto (el cursor)
  GLOBE.fx = ax - W / 2 - (ax - W / 2 - GLOBE.fx) * r; GLOBE.fy = ay - H / 2 - (ay - H / 2 - GLOBE.fy) * r; GLOBE.fk = k2; if (k2 === 1) { GLOBE.fx = 0; GLOBE.fy = 0; } renderGlobe(); }
function zoomBy(k) { if (GLOBE.mode === 'flat') return flatZoom(k); if (!GLOBE.rot) { const v = autoView(); GLOBE.rot = [v[0], v[1]]; GLOBE.scale = v[2]; } GLOBE.scale = Math.max(150, Math.min(2000, GLOBE.scale * k)); renderGlobe(); }
function setView(v) {
  if (!window.d3) return; GLOBE.fk = 1; GLOBE.fx = 0; GLOBE.fy = 0;
  if (GLOBE.mode === 'flat') { GLOBE.region = v === 'auto' ? null : (REGIONS[v] ? v : null); return renderGlobe(); }   // en el mapa plano se respeta el modo: solo cambia el encuadre
  GLOBE.region = null;
  const cur = GLOBE.rot ? [GLOBE.rot[0], GLOBE.rot[1], GLOBE.scale || 215] : autoView(), to = v === 'auto' ? autoView() : VIEWS[v], t0 = performance.now();
  (function stepA(now) { const k = Math.min(1, (now - t0) / 650), e = k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
    GLOBE.rot = [cur[0] + (to[0] - cur[0]) * e, cur[1] + (to[1] - cur[1]) * e]; GLOBE.scale = cur[2] + (to[2] - cur[2]) * e; renderGlobe(); if (k < 1) requestAnimationFrame(stepA); })(performance.now());
}
function attachDrag(svg) {
  let last = null, down = null;
  svg.on('pointerdown', e => { down = [e.clientX, e.clientY]; if (GLOBE.mode !== 'globe' && GLOBE.fk <= 1) return; last = [e.clientX, e.clientY]; svg.node().setPointerCapture(e.pointerId); });
  svg.on('pointermove', e => { if (!last) return;
    if (GLOBE.mode === 'flat') { const rc = svg.node().getBoundingClientRect(), q = 900 / rc.width; GLOBE.fx += (e.clientX - last[0]) * q; GLOBE.fy += (e.clientY - last[1]) * q; last = [e.clientX, e.clientY]; if (!GLOBE.q) { GLOBE.q = 1; requestAnimationFrame(() => { GLOBE.q = 0; renderGlobe(); }); } return; }
    const k = 0.35 * 215 / (GLOBE.scale || 215), dx = e.clientX - last[0], dy = e.clientY - last[1]; last = [e.clientX, e.clientY]; GLOBE.rot = [GLOBE.rot[0] + dx * k, Math.max(-75, Math.min(75, GLOBE.rot[1] - dy * k))]; if (!GLOBE.q) { GLOBE.q = 1; requestAnimationFrame(() => { GLOBE.q = 0; renderGlobe(); }); } });
  svg.on('pointerup', e => { const moved = down ? Math.hypot(e.clientX - down[0], e.clientY - down[1]) : 99; last = null; down = null;
    if (moved < 5) { const el = document.elementsFromPoint(e.clientX, e.clientY).find(n => n.getAttribute && n.getAttribute('data-key')); if (el) { const k = el.getAttribute('data-key'); GLOBE.pins.has(k) ? GLOBE.pins.delete(k) : GLOBE.pins.add(k); renderGlobe(); } } });
  svg.on('pointercancel', () => { last = null; down = null; });
  svg.on('wheel', e => { e.preventDefault(); if (GLOBE.mode === 'flat') { const rc = svg.node().getBoundingClientRect(), q = 900 / rc.width; return flatZoom(e.deltaY < 0 ? 1.18 : 1 / 1.18, (e.clientX - rc.left) * q, (e.clientY - rc.top) * q); } zoomBy(e.deltaY < 0 ? 1.12 : 1 / 1.12); }, { passive: false });
}
const PLANE = 'M11,0 C11,-1.2 10,-1.6 9,-1.6 L3,-1.6 L-3,-8.5 L-5.5,-8.5 L-2.5,-1.6 L-7,-1.6 L-9,-4 L-11,-4 L-9.5,0 L-11,4 L-9,4 L-7,1.6 L-2.5,1.6 L-5.5,8.5 L-3,8.5 L3,1.6 L9,1.6 C10,1.6 11,1.2 11,0 Z';
const POI = { origin: 1, dest: 1 };
function renderGlobe() {
  const box = $('globeBox'); if (!box || !LIST.length) return;
  if (!window.d3) { box.innerHTML = '<p class="p-6 text-sm text-slate-500">No se pudo cargar la librería del mapa. El resto de la página funciona igual.</p>'; return; }
  if (!GLOBE.rot) { const v = autoView(); GLOBE.rot = [v[0], v[1]]; GLOBE.scale = v[2]; }
  const W = 900, H = 540, P = pal(); let svg = d3.select('#globeSvg');
  if (svg.empty()) { box.style.position = 'relative'; box.innerHTML = `<svg id="globeSvg" viewBox="0 0 ${W} ${H}" class="w-full h-auto select-none cursor-grab" style="touch-action:none"></svg><div id="fltTip" role="status" style="position:absolute;display:none;pointer-events:none;z-index:5;max-width:18rem;padding:.3rem .55rem;border-radius:.5rem;font-size:.72rem;font-weight:700;line-height:1.25;box-shadow:0 4px 14px rgba(0,0,0,.35)"></div>`; svg = d3.select('#globeSvg'); attachDrag(svg); }
  svg.selectAll('*').remove(); svg.style('background', isDark() ? '#0a1224' : '#eef3fa');
  const globe = GLOBE.mode === 'globe', pts = allPoints(GLOBE.all ? LIST : LIST.filter(x => x.it.id === (GLOBE.focus === 'auto' ? (planDone() || LIST[0]).it.id : GLOBE.focus))).map(c => AP[c].c);
  const proj = globe ? d3.geoOrthographic().scale(GLOBE.scale).translate([W / 2, H / 2]).rotate(GLOBE.rot).clipAngle(90) : d3.geoNaturalEarth1();
  if (!globe) { if (GLOBE.region && REGIONS[GLOBE.region]) { const [[x0, y0], [x1, y1]] = REGIONS[GLOBE.region]; proj.fitExtent([[20, 20], [W - 20, H - 20]], { type: 'Polygon', coordinates: [[[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]]] }); }
    else if (pts.length > 1) proj.fitExtent([[70, 50], [W - 70, H - 50]], { type: 'MultiPoint', coordinates: pts }); else proj.fitExtent([[12, 12], [W - 12, H - 12]], { type: 'Sphere' }); }
  if (!globe && GLOBE.fk > 1) { const s0 = proj.scale(), t0 = proj.translate(); proj.scale(s0 * GLOBE.fk).translate([W / 2 + (t0[0] - W / 2) * GLOBE.fk + GLOBE.fx, H / 2 + (t0[1] - H / 2) * GLOBE.fk + GLOBE.fy]); }   // zoom y desplazamiento del mapa plano
  const path = d3.geoPath(proj);
  const defs = svg.append('defs');
  const rg = defs.append('radialGradient').attr('id', 'oc').attr('cx', '38%').attr('cy', '32%').attr('r', '75%');
  rg.append('stop').attr('offset', '0%').attr('stop-color', isDark() ? '#16305a' : '#cfe3fb'); rg.append('stop').attr('offset', '100%').attr('stop-color', isDark() ? '#0b1730' : '#9fc2ea');
  const glow = defs.append('radialGradient').attr('id', 'gl').attr('cx', '50%').attr('cy', '50%').attr('r', '50%');
  glow.append('stop').attr('offset', '88%').attr('stop-color', isDark() ? '#3b6fd4' : '#7aa7e8').attr('stop-opacity', .0); glow.append('stop').attr('offset', '100%').attr('stop-color', isDark() ? '#3b6fd4' : '#7aa7e8').attr('stop-opacity', .35);
  if (globe) svg.append('circle').attr('cx', W / 2).attr('cy', H / 2).attr('r', GLOBE.scale * 1.06).attr('fill', 'url(#gl)');
  svg.append('path').datum({ type: 'Sphere' }).attr('d', path).attr('fill', globe ? 'url(#oc)' : (isDark() ? '#0f1d3a' : '#cfe3fb')).attr('stroke', P.nodeStroke).attr('stroke-width', .8);
  svg.append('path').datum(d3.geoGraticule10()).attr('d', path).attr('fill', 'none').attr('stroke', isDark() ? '#ffffff' : '#ffffff').attr('stroke-opacity', isDark() ? .07 : .55).attr('stroke-width', .6);
  if (GLOBE.land) svg.append('path').datum(GLOBE.land).attr('d', path).attr('fill', isDark() ? '#2a3d63' : '#f6f8fb').attr('stroke', isDark() ? '#41588a' : '#a9b7cc').attr('stroke-width', .5);
  const center = [-GLOBE.rot[0], -GLOBE.rot[1]], visible = (c) => !globe || d3.geoDistance(c, center) < Math.PI / 2 - 0.03;
  const pdm = planDone(), focusId = GLOBE.focus === 'auto' ? (pdm || LIST[0]).it.id : GLOBE.focus, icons = [], shown = GLOBE.all ? LIST : LIST.filter(x => x.it.id === focusId);   // por claridad solo se dibuja la opción elegida (o todas con «Todas»)
  shown.slice().reverse().forEach(x => {
    const foc = x.it.id === focusId;
    x.legs.forEach(l => {
      if (GLOBE.dir !== 'both' && l.dir !== GLOBE.dir) return;
      if (!AP[l.from] || !AP[l.to]) return;
      const ida = l.dir === 'ida', flight = l.leg.mode === 'flight';
      legSegs(l).forEach(g => {
        const fl = flight && !g.ground, dash = !fl ? '1 6' : (ida ? null : '10 6');
        const A = AP[g.a].c, B = AP[g.b].c;
        const p = svg.append('path').datum({ type: 'LineString', coordinates: [A, B] }).attr('d', path).attr('fill', 'none').attr('stroke', x.color).attr('stroke-width', foc ? (fl ? 2.6 : 3.6) : 1.4).attr('stroke-opacity', foc ? .95 : pdm ? .16 : .45).attr('stroke-linecap', 'round');
        if (dash) p.attr('stroke-dasharray', dash);
        const key = `${x.it.id}|${l.dir}|${l.i}|${g.a}${g.b}`, info = `<b>${esc(g.lab || (MODES[l.leg.mode] || ['', 'Tramo'])[1])}</b><br>${esc(nm(g.a))} → ${esc(nm(g.b))}<br><span style="font-weight:500;opacity:.8">${ida ? 'Ida' : 'Vuelta'} · ${esc(x.it.name)} · ${eur(l.price)}</span>`;
        svg.append('path').datum({ type: 'LineString', coordinates: [A, B] }).attr('d', path).attr('fill', 'none').attr('stroke', 'transparent').attr('stroke-width', 16).style('pointer-events', 'stroke').style('cursor', 'pointer').attr('data-key', key).attr('data-tip', info).attr('data-lab', g.lab || '').attr('data-col', x.color);
        const ip = d3.geoInterpolate(A, B), f = Math.max(.2, Math.min(.8, .5 + (ida ? -.06 : .06) + ((x.k % 3) - 1) * .1)), m1 = ip(f), m2 = ip(f + .02);
        if (!visible(m1) || !visible(m2)) return;
        const q1 = proj(m1), q2 = proj(m2); if (!q1 || !q2) return;
        icons.push({ q1, q2, x, foc, ida, mode: g.ground ? 'transfer' : l.leg.mode, lab: g.lab, key, info, qm: proj(ip(.5)), tip: `${ida ? 'IDA' : 'VUELTA'}: ${nm(g.a)} → ${nm(g.b)}${g.lab ? ' · ' + g.lab : ''}` });
      });
    });
  });
  icons.sort((a, b) => a.foc - b.foc).forEach(o => {
    const ang = Math.atan2(o.q2[1] - o.q1[1], o.q2[0] - o.q1[0]) * 180 / Math.PI, sz = 1.0;
    if (o.mode === 'flight') {
      svg.append('path').attr('d', PLANE).attr('transform', `translate(${o.q1[0]},${o.q1[1]}) rotate(${ang}) scale(${sz})`)
        .attr('fill', o.ida ? o.x.color : (isDark() ? '#0a1224' : '#ffffff')).attr('stroke', o.ida ? (isDark() ? '#0a1224' : '#ffffff') : o.x.color).attr('stroke-width', o.ida ? 1.1 : 1.8).attr('stroke-linejoin', 'round').attr('opacity', o.foc ? 1 : .7).attr('data-key', o.key).attr('data-tip', o.info).style('cursor', 'pointer');
    } else {
      svg.append('circle').attr('cx', o.q1[0]).attr('cy', o.q1[1]).attr('r', 11).attr('fill', isDark() ? '#0a1224' : '#fff').attr('stroke', o.x.color).attr('stroke-width', 2).attr('opacity', o.foc ? 1 : .7);
      svg.append('text').attr('x', o.q1[0]).attr('y', o.q1[1] + 4.5).attr('text-anchor', 'middle').attr('font-size', 12).text(MODES[o.mode][0]).append('title').text(o.tip);
    }
  });
  const lp = [];   // etiquetas de vuelo (aerolínea + número) solo de la alternativa resaltada, sin solaparse
  icons.filter(o => GLOBE.pins.has(o.key) && o.lab && o.qm).forEach(o => {
    const w = o.lab.length * 5.6 + 10; let dy = -10, n = 0;
    while (lp.some(q => Math.abs(q[0] - o.qm[0]) < (q[2] + w) / 2 && Math.abs(q[1] - (o.qm[1] + dy)) < 14) && n++ < 12) dy += 14;
    lp.push([o.qm[0], o.qm[1] + dy, w]);
    const g = svg.append('g').attr('class', 'flt-lab');
    g.append('rect').attr('x', o.qm[0] - w / 2).attr('y', o.qm[1] + dy - 10).attr('width', w).attr('height', 14).attr('rx', 7).attr('fill', isDark() ? '#0a1224' : '#ffffff').attr('fill-opacity', .88).attr('stroke', o.x.color).attr('stroke-width', 1.2);
    g.append('text').attr('x', o.qm[0]).attr('y', o.qm[1] + dy).attr('text-anchor', 'middle').attr('font-size', 9.5).attr('font-weight', 700).attr('fill', P.ink).text(o.lab);
    g.append('title').text(o.tip); g.attr('data-key', o.key).style('cursor', 'pointer');
  });
  svg.selectAll('[data-key]').on('mouseenter mousemove', function (e) { const t = document.getElementById('fltTip'); if (!t) return; const r = box.getBoundingClientRect(); t.innerHTML = this.getAttribute('data-tip') || ''; t.style.background = isDark() ? '#0a1224' : '#ffffff'; t.style.color = isDark() ? '#e6edf9' : '#0f172a'; t.style.border = '1.5px solid ' + (this.getAttribute('data-col') || '#64748b'); t.style.display = 'block'; t.style.left = Math.min(e.clientX - r.left + 14, r.width - t.offsetWidth - 6) + 'px'; t.style.top = Math.max(2, e.clientY - r.top - t.offsetHeight - 12) + 'px'; }).on('mouseleave', () => { const t = document.getElementById('fltTip'); if (t) t.style.display = 'none'; });
  const placed = [], stops = new Set();
  shown.forEach(x => x.legs.forEach(l => { if (l.next && l.next.kind === 'stop') stops.add(l.next.city); }));
  const main = new Set([T().origin, T().dest, T().retFrom, T().retTo]);
  allPoints(shown).map(c => ({ c, pt: proj(AP[c].c), vis: visible(AP[c].c) })).filter(o => o.vis && o.pt).sort((a, b) => a.pt[1] - b.pt[1]).forEach(({ c, pt }) => {
    if (stops.has(c)) svg.append('circle').attr('cx', pt[0]).attr('cy', pt[1]).attr('r', 11).attr('fill', 'none').attr('stroke', '#d19a3a').attr('stroke-width', 2.4);
    svg.append('circle').attr('cx', pt[0]).attr('cy', pt[1]).attr('r', main.has(c) ? 5 : 3.4).attr('fill', main.has(c) ? '#e2574c' : P.ink).attr('stroke', P.bg).attr('stroke-width', 1.8).append('title').text(placeLabel(c));
    let dy = -9, dx = 9; while (placed.some(q => Math.abs(q[0] - (pt[0] + dx)) < 46 && Math.abs(q[1] - (pt[1] + dy)) < 13) && dy < 60) dy += 13;
    placed.push([pt[0] + dx, pt[1] + dy]);
    const t = svg.append('text').attr('x', pt[0] + dx).attr('y', pt[1] + dy).attr('font-size', 12).attr('font-weight', 800).attr('fill', P.ink).style('paint-order', 'stroke').attr('stroke', isDark() ? '#0a1224' : '#fff').attr('stroke-width', 3.5).attr('stroke-linejoin', 'round');
    t.text(c); if (main.has(c) || stops.has(c)) t.append('tspan').attr('font-weight', 500).attr('font-size', 10.5).text(' ' + AP[c].city.split(' ')[0]);
  });
  const ri = $('mapRoute');   // recorrido de la opción dibujada, con todas sus conexiones
  if (ri) { const x = LIST.find(y => y.it.id === focusId);
    if (GLOBE.all || !x) ri.innerHTML = '<div class="text-xs text-slate-500">Se dibujan todas las alternativas a la vez: elige una arriba para ver su recorrido y sus conexiones.</div>';
    else ri.innerHTML = `<div class="route-box" style="border-left:4px solid ${x.color}"><div class="font-extrabold text-sm">${esc(x.it.name)} · ${eur(x.total)}</div>` + ['ida', 'vuelta'].filter(d => d === 'ida' || T().round).map(d => {
      const parts = []; x.legs.filter(l => l.dir === d).forEach(l => legSegs(l).forEach(g => { const ic = g.ground || l.leg.mode !== 'flight' ? (MODES[g.ground ? 'taxi' : l.leg.mode] || MODES.transfer)[0] : '✈️'; if (!parts.length) parts.push({ c: g.a }); parts.push({ ic, c: g.b, lab: g.lab }); }));
      return `<div class="text-xs mt-1"><b>${d === 'ida' ? '🛫 Ida' : '🛬 Vuelta'}:</b> ${parts.map((q, i) => (i ? ` <span title="${esc(q.lab || '')}">${q.ic}</span> ` : '') + `<b>${esc(q.c)}</b> ${esc(nm(q.c).split(' ').slice(0, 2).join(' '))}${i && i < parts.length - 1 ? ' <i class="opacity-70">(conexión)</i>' : ''}`).join('')}</div>`; }).join('') + '</div>'; }
  $('globeLegend').innerHTML = `<button class="map-btn ${!GLOBE.all && GLOBE.focus === 'auto' ? 'on' : ''}" onclick="GLOBE.focus='auto';GLOBE.all=false;renderGlobe()">${planDone() ? '★ Tu plan' : '★ Recomendada'}</button>` + LIST.map((x, i) => `<button class="map-btn ${!GLOBE.all && GLOBE.focus === x.it.id ? 'on' : ''}" onclick="GLOBE.focus='${esc(x.it.id)}';GLOBE.all=false;renderGlobe()"><span style="display:inline-block;width:.6rem;height:.6rem;border-radius:9999px;background:${x.color};margin-right:.3rem"></span>${i === 0 ? '★ ' : ''}${esc(x.it.name)} · ${eur(x.total)}</button>`).join('') + `<button class="map-btn ${GLOBE.all ? 'on' : ''}" onclick="GLOBE.all=!GLOBE.all;renderGlobe()" title="Dibuja todas las alternativas a la vez (la elegida resaltada)">☰ Todas a la vez</button>`;
}
function loadWorld() {
  if (!window.d3 || !window.topojson) return;
  fetch('https://cdn.jsdelivr.net/npm/world-atlas@2/countries-110m.json').then(r => r.json()).then(t => { GLOBE.land = topojson.feature(t, t.objects.countries); renderGlobe(); }).catch(() => {});
}

/* ===== Tema ===== */
function applyTheme(t, remember = true) {
  document.documentElement.classList.toggle('dark', t === 'dark');
  if (remember) localStorage.setItem('aerooptima.theme', t);
  const b = $('themeBtn'); if (b) b.textContent = t === 'dark' ? '☀️' : '🌙';
}
function toggleTheme() { applyTheme(isDark() ? 'light' : 'dark'); [chBreak, chScatter, chPct].forEach(c => c && c.destroy()); chBreak = chScatter = chPct = null; recalc(); }

/* ===== Inicio ===== */
applyTheme(isDark() ? 'dark' : 'light', false);
syncTripFields(); recalc(); renderEditor();
renderVersion(); renderTrips(); loadRepoData(); loadWorld();
try { state.calMonths = N(+localStorage.getItem('aerooptima.calmonths'), 1, 6, 1); $('calMonths').value = String(state.calMonths); if ($('calMonths').value !== String(state.calMonths)) { state.calMonths = 1; $('calMonths').value = '1'; } } catch (e) {}
if (!localStorage.getItem('aerooptima.help6')) { $('helpPanel').classList.remove('hidden'); localStorage.setItem('aerooptima.help6', '1'); }

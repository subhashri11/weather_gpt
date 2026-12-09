/* =========================================================
   Skyline — Live Weather Dashboard (OpenWeatherMap)
   1. Paste your key below.  2. Open index.html.
   ========================================================= */
const API_KEY = 'YOUR_API_KEY'; // <-- INSERT YOUR OPENWEATHERMAP KEY HERE
const BASE = 'https://api.openweathermap.org';

const $ = id => document.getElementById(id);
const state = { data: null, forecast: null, unit: 'C', tz: 0 };

/* ---------- Icons (inline SVG, chosen by condition) ---------- */
const SUN = '<circle cx="32" cy="32" r="12" fill="#ffd27a"/><g stroke="#ffd27a" stroke-width="3" stroke-linecap="round"><path d="M32 6v7M32 51v7M6 32h7M51 32h7M13.6 13.6l5 5M45.4 45.4l5 5M13.6 50.4l5-5M45.4 18.6l5-5"/></g>';
const MOON = '<path d="M42 40A16 16 0 0 1 24 14a18 18 0 1 0 26 26z" fill="#e8ecff"/>';
const CLOUD = (f = '#fff') => `<path d="M18 48h28a10 10 0 0 0 .8-20A15 15 0 0 0 17.5 31 8.8 8.800 0 0 0 18 48z" fill="${f}"/>`;
const DROPS = '<g stroke="#9fd0ff" stroke-width="3" stroke-linecap="round"><path d="M22 53l-2 5M32 53l-2 5M42 53l-2 5"/></g>';
const FLAKES = '<g fill="#fff"><circle cx="22" cy="55" r="2.5"/><circle cx="32" cy="58" r="2.5"/><circle cx="42" cy="55" r="2.5"/></g>';
const BOLT = '<path d="M34 46l-7 11h6l-2 7 9-12h-6z" fill="#ffd27a"/>';
const MIST = '<g stroke="#fff" stroke-width="3.5" stroke-linecap="round" opacity=".85"><path d="M12 24h40M8 34h40M14 44h38"/></g>';

function iconFor(main, night) {
  let inner;
  switch (main) {
    case 'Clear': inner = night ? MOON : SUN; break;
    case 'Clouds': inner = (night ? MOON : SUN).replace(/>/, '>') + CLOUD(); break;
    case 'Drizzle': case 'Rain': inner = CLOUD('#d5e0ee') + DROPS; break;
    case 'Thunderstorm': inner = CLOUD('#b9b6d0') + BOLT; break;
    case 'Snow': inner = CLOUD() + FLAKES; break;
    default: inner = MIST;
  }
  return `<svg viewBox="0 0 64 64" aria-hidden="true">${inner}</svg>`;
}
function themeFor(main, night) {
  if (main === 'Clear') return night ? 'clear-night' : 'clear-day';
  if (main === 'Clouds') return 'clouds';
  if (main === 'Drizzle' || main === 'Rain') return 'rain';
  if (main === 'Thunderstorm') return 'storm';
  if (main === 'Snow') return 'snow';
  return 'mist';
}

/* ---------- Helpers ---------- */
const show = (el, v) => (el.hidden = !v);
function setMsg(text, isErr) {
  $('msg').textContent = text || '';
  $('msg').className = 'msg' + (isErr ? ' err' : '');
  show($('msg'), !!text);
}
const conv = c => Math.round(state.unit === 'C' ? c : c * 9 / 5 + 32) + '°';
// Shift a UTC timestamp by the city's offset, then read it as UTC
const cityDate = ts => new Date((ts + state.tz) * 1000);
const fmtTime = ts => cityDate(ts).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', timeZone: 'UTC' });

async function getJSON(url) {
  let res;
  try { res = await fetch(url); }
  catch { throw new Error('Network problem. Check your connection and try again.'); }
  if (res.status === 401) throw new Error('Invalid API key. Add your OpenWeatherMap key in script.js (new keys can take up to 2 hours to activate).');
  if (res.status === 404) throw new Error('City not found. Check the spelling or try "City, CountryCode".');
  if (res.status === 429) throw new Error('Too many requests. Wait a minute and try again.');
  if (!res.ok) throw new Error(`Weather service error (${res.status}). Please try again.`);
  try { return await res.json(); } catch { throw new Error('Received an unreadable response from the weather service.'); }
}

/* ---------- Data loading ---------- */
async function load(query) {
  if (API_KEY === 'YOUR_API_KEY') return setMsg('Add your OpenWeatherMap API key in script.js (replace YOUR_API_KEY).', true);
  setMsg(''); show($('content'), false); show($('loader'), true);
  try {
    const q = query.city ? `q=${encodeURIComponent(query.city)}` : `lat=${query.lat}&lon=${query.lon}`;
    const cur = await getJSON(`${BASE}/data/2.5/weather?${q}&units=metric&appid=${API_KEY}`);
    const { lat, lon } = cur.coord;
    const [fc, uv] = await Promise.all([
      getJSON(`${BASE}/data/2.5/forecast?lat=${lat}&lon=${lon}&units=metric&appid=${API_KEY}`),
      getJSON(`${BASE}/data/2.5/uvi?lat=${lat}&lon=${lon}&appid=${API_KEY}`).catch(() => null) // UV may be unavailable on free plans
    ]);
    state.data = cur; state.forecast = fc; state.tz = cur.timezone; state.uv = uv ? uv.value : null;
    saveRecent(cur.name);
    render();
  } catch (e) { setMsg(e.message, true); }
  finally { show($('loader'), false); }
}

/* ---------- Rendering ---------- */
function render() {
  const d = state.data, w = d.weather[0];
  const night = w.icon.endsWith('n');
  document.body.dataset.theme = themeFor(w.main, night);
  $('place').textContent = `${d.name}, ${d.sys.country}`;
  $('temp').textContent = conv(d.main.temp).replace('°', '');
  $('tempUnit').textContent = '°' + state.unit;
  $('cond').textContent = w.description.replace(/^\w/, c => c.toUpperCase());
  $('feels').textContent = conv(d.main.feels_like);
  $('max').textContent = conv(d.main.temp_max);
  $('min').textContent = conv(d.main.temp_min);
  $('bigIcon').innerHTML = iconFor(w.main, night);
  $('rise').textContent = fmtTime(d.sys.sunrise);
  $('set').textContent = fmtTime(d.sys.sunset);

  const uv = state.uv;
  const cards = [
    ['Humidity', d.main.humidity, '%'],
    ['Wind', state.unit === 'C' ? (d.wind.speed * 3.6).toFixed(0) : (d.wind.speed * 2.237).toFixed(0), state.unit === 'C' ? 'km/h' : 'mph'],
    ['Pressure', d.main.pressure, 'hPa'],
    ['Visibility', state.unit === 'C' ? (d.visibility / 1000).toFixed(1) : (d.visibility / 1609).toFixed(1), state.unit === 'C' ? 'km' : 'mi'],
    ['UV index', uv == null ? 'N/A' : uv.toFixed(1), ''],
    ['Cloud cover', d.clouds.all, '%']
  ];
  $('details').innerHTML = cards.map(([l, v, u]) => `<div class="card"><small>${l}</small><b>${v}</b><i>${u}</i></div>`).join('');

  // Group 3-hour slots by the city's local date
  const days = {};
  state.forecast.list.forEach(s => {
    const key = cityDate(s.dt).toISOString().slice(0, 10);
    (days[key] ||= []).push(s);
  });
  let keys = Object.keys(days);
  const todayKey = cityDate(Math.floor(Date.now() / 1000)).toISOString().slice(0, 10);
  if (keys[0] === todayKey && keys.length > 5) keys = keys.slice(1);
  $('forecast').innerHTML = keys.slice(0, 5).map(k => {
    const s = days[k];
    const hi = Math.max(...s.map(x => x.main.temp_max)), lo = Math.min(...s.map(x => x.main.temp_min));
    const mid = s[Math.floor(s.length / 2)];
    const dt = new Date(k + 'T12:00:00Z');
    return `<div class="card day"><div class="d">${dt.toLocaleDateString('en-US', { weekday: 'short', timeZone: 'UTC' })}</div>
      <div class="dt">${dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })}</div>
      ${iconFor(mid.weather[0].main, false)}<div class="c">${mid.weather[0].main}</div>
      <div class="t"><b>${conv(hi)}</b><span>${conv(lo)}</span></div></div>`;
  }).join('');
  show($('content'), true);
  tick();
}

/* ---------- Clock (city local time) ---------- */
function tick() {
  if (!state.data) return;
  const n = Math.floor(Date.now() / 1000);
  $('localTime').textContent = fmtTime(n);
  $('localDate').textContent = cityDate(n).toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric', timeZone: 'UTC' });
}
setInterval(tick, 30000);

/* ---------- Recent searches (localStorage) ---------- */
const getRecent = () => { try { return JSON.parse(localStorage.getItem('skyline_recent')) || []; } catch { return []; } };
function saveRecent(city) {
  const list = [city, ...getRecent().filter(c => c.toLowerCase() !== city.toLowerCase())].slice(0, 5);
  try { localStorage.setItem('skyline_recent', JSON.stringify(list)); } catch {}
  drawRecent();
}
function drawRecent() {
  $('recent').innerHTML = getRecent().map(c => `<button class="chip" data-city="${c.replace(/"/g, '')}">${c.replace(/</g, '&lt;')}</button>`).join('');
}
$('recent').addEventListener('click', e => {
  const b = e.target.closest('.chip'); if (!b) return;
  $('cityInput').value = b.dataset.city; load({ city: b.dataset.city });
});

/* ---------- Events ---------- */
$('searchForm').addEventListener('submit', e => {
  e.preventDefault();
  const city = $('cityInput').value.trim();
  if (!city) return setMsg('Enter a city name to search.', true);
  if (!/^[\p{L}\s.,'\-]+$/u.test(city)) return setMsg('City names can only contain letters, spaces, commas and hyphens.', true);
  load({ city });
});
$('locBtn').addEventListener('click', () => {
  if (!navigator.geolocation) return setMsg('Your browser does not support location access.', true);
  setMsg('Finding your location…');
  navigator.geolocation.getCurrentPosition(
    p => load({ lat: p.coords.latitude, lon: p.coords.longitude }),
    err => setMsg(err.code === 1 ? 'Location access was blocked. Allow it in your browser, or search for a city.' : 'Could not get your location. Search for a city instead.', true),
    { timeout: 10000 });
});
function setUnit(u) {
  state.unit = u;
  $('unitC').classList.toggle('on', u === 'C'); $('unitF').classList.toggle('on', u === 'F');
  if (state.data) render();
}
$('unitC').onclick = () => setUnit('C'); $('unitF').onclick = () => setUnit('F');

/* ---------- Init ---------- */
drawRecent();
const last = getRecent()[0];
if (last) load({ city: last }); else setMsg('Search for a city, or tap the location button, to see live weather.');

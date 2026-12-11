const { createApp, reactive, defineAsyncComponent, markRaw } = Vue;

const HOURS_SAMPLE = [
  { t: 22, r: 5,  uv: 8, w: 16, i: '☀️' }, { t: 23, r: 5,  uv: 9, w: 18, i: '☀️' },
  { t: 24, r: 10, uv: 8, w: 20, i: '☀️' }, { t: 23, r: 20, uv: 7, w: 22, i: '⛅' },
  { t: 22, r: 30, uv: 5, w: 24, i: '⛅' }, { t: 20, r: 50, uv: 3, w: 26, i: '🌦️' },
  { t: 18, r: 70, uv: 1, w: 28, i: '🌧️' }, { t: 16, r: 80, uv: 0, w: 30, i: '🌧️' },
  { t: 15, r: 40, uv: 0, w: 24, i: '🌦️' }, { t: 14, r: 15, uv: 0, w: 20, i: '🌙' },
  { t: 13, r: 5,  uv: 0, w: 16, i: '🌙' }, { t: 13, r: 0,  uv: 0, w: 14, i: '🌙' }
];
const DAYS_SAMPLE = [
  { name: 'Fri', icon: '☀️', hi: 24, lo: 13, rain: 5,  uv: 8, wind: 18 },
  { name: 'Sat', icon: '⛅', hi: 21, lo: 12, rain: 20, uv: 6, wind: 24 },
  { name: 'Sun', icon: '🌧️', hi: 17, lo: 11, rain: 80, uv: 2, wind: 31 },
  { name: 'Mon', icon: '🌦️', hi: 18, lo: 10, rain: 55, uv: 4, wind: 28 },
  { name: 'Tue', icon: '⛅', hi: 20, lo: 10, rain: 15, uv: 6, wind: 20 },
  { name: 'Wed', icon: '☀️', hi: 23, lo: 12, rain: 0,  uv: 9, wind: 14 },
  { name: 'Thu', icon: '☀️', hi: 25, lo: 14, rain: 0,  uv: 9, wind: 16 }
];
const SCENES = {
  sunny:  { temp: 22, rain: 5,  uv: 8, wind: 16, aqi: 42, label: 'Sunny', icon: '☀️' },
  cloudy: { temp: 17, rain: 20, uv: 4, wind: 22, aqi: 48, label: 'Cloudy', icon: '☁️' },
  rainy:  { temp: 14, rain: 85, uv: 2, wind: 30, aqi: 25, label: 'Rain', icon: '🌧️' },
  night:  { temp: 12, rain: 0,  uv: 0, wind: 12, aqi: 40, label: 'Clear night', icon: '🌙' }
};
const SCENE_ORDER = ['sunny', 'cloudy', 'rainy', 'night'];
const DEFAULT_PLACES = [
  { id: 1, city: 'Melbourne', country: 'AU', lat: -37.8136, lon: 144.9631, temp: 22, rain: 5,  uv: 8, wind: 16, aqi: 42,  icon: '☀️', label: 'Sunny', updatedAt: 0 },
  { id: 2, city: 'Geelong',   country: 'AU', lat: -38.1499, lon: 144.3617, temp: 20, rain: 10, uv: 7, wind: 22, aqi: 35,  icon: '⛅', label: 'Partly cloudy', updatedAt: 0 },
  { id: 3, city: 'Sydney',    country: 'AU', lat: -33.8688, lon: 151.2093, temp: 25, rain: 60, uv: 6, wind: 18, aqi: 55,  icon: '🌦️', label: 'Showers', updatedAt: 0 },
  { id: 4, city: 'Jaipur',    country: 'IN', lat: 26.9124,  lon: 75.7873,  temp: 31, rain: 0,  uv: 9, wind: 10, aqi: 118, icon: '☀️', label: 'Hot and clear', updatedAt: 0 }
];
const TABS = [
  { id: 'home', icon: '🏠', label: 'Home' }, { id: 'forecast', icon: '📅', label: 'Forecast' },
  { id: 'advice', icon: '👕', label: 'Dress & Do' }, { id: 'places', icon: '📍', label: 'Places' },
  { id: 'settings', icon: '⚙️', label: 'Settings' }
];
const MAX_PLACES = 8;

const API = {
  forecast: (lat, lon) => 'https://api.open-meteo.com/v1/forecast?latitude=' + lat + '&longitude=' + lon +
    '&current=temperature_2m,apparent_temperature,weather_code,wind_speed_10m,is_day,uv_index' +
    '&hourly=temperature_2m,precipitation_probability,weather_code,uv_index,wind_speed_10m' +
    '&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,uv_index_max,wind_speed_10m_max' +
    '&timezone=auto&forecast_days=7',
  air: (lat, lon) => 'https://air-quality-api.open-meteo.com/v1/air-quality?latitude=' + lat + '&longitude=' + lon + '&current=us_aqi&timezone=auto',
  search: name => 'https://geocoding-api.open-meteo.com/v1/search?name=' + encodeURIComponent(name) + '&count=5&language=en&format=json'
};

async function getJson(url, ms = 8000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) throw new Error('server answered ' + res.status);
    return await res.json();
  } catch (e) {
    throw new Error(e.name === 'AbortError' ? 'the request timed out' : e.message);
  } finally { clearTimeout(timer); }
}

function codeInfo(code, isDay) {
  const night = !isDay;
  if (code === 0) return night ? { icon: '🌙', label: 'Clear night', scene: 'night' } : { icon: '☀️', label: 'Sunny', scene: 'sunny' };
  if (code === 1) return night ? { icon: '🌙', label: 'Mostly clear', scene: 'night' } : { icon: '🌤️', label: 'Mostly sunny', scene: 'sunny' };
  if (code === 2) return { icon: '⛅', label: 'Partly cloudy', scene: night ? 'night' : 'cloudy' };
  if (code === 3) return { icon: '☁️', label: 'Overcast', scene: night ? 'night' : 'cloudy' };
  if (code === 45 || code === 48) return { icon: '🌫️', label: 'Fog', scene: night ? 'night' : 'cloudy' };
  if (code >= 51 && code <= 57) return { icon: '🌦️', label: 'Drizzle', scene: 'rainy' };
  if (code >= 61 && code <= 67) return { icon: '🌧️', label: 'Rain', scene: 'rainy' };
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return { icon: '🌨️', label: 'Snow', scene: night ? 'night' : 'cloudy' };
  if (code >= 80 && code <= 82) return { icon: '🌦️', label: 'Showers', scene: 'rainy' };
  if (code >= 95) return { icon: '⛈️', label: 'Thunderstorm', scene: 'rainy' };
  return { icon: '⛅', label: 'Cloudy', scene: night ? 'night' : 'cloudy' };
}

function parseForecast(j) {
  const c = j && j.current, h = j && j.hourly, d = j && j.daily;
  if (!c || !h || !d || !h.time || !d.time) throw new Error('the answer was not in the expected format');
  const nowKey = c.time.slice(0, 13);
  let start = h.time.findIndex(t => t.slice(0, 13) >= nowKey);
  if (start < 0) start = 0;
  const hours = [];
  for (let i = start; i < Math.min(start + 12, h.time.length); i++) {
    const hr = Number(h.time[i].slice(11, 13));
    hours.push({
      t: Math.round(h.temperature_2m[i]), r: h.precipitation_probability[i] ?? 0, uv: Math.round(h.uv_index[i] ?? 0),
      w: Math.round(h.wind_speed_10m[i] ?? 0), i: codeInfo(h.weather_code[i], hr >= 6 && hr < 19).icon
    });
  }
  const days = d.time.map((date, k) => ({
    name: new Date(date + 'T12:00:00').toLocaleDateString('en-AU', { weekday: 'short' }),
    icon: codeInfo(d.weather_code[k], true).icon,
    hi: Math.round(d.temperature_2m_max[k]), lo: Math.round(d.temperature_2m_min[k]),
    rain: d.precipitation_probability_max[k] ?? 0, uv: Math.round(d.uv_index_max[k] ?? 0), wind: Math.round(d.wind_speed_10m_max[k] ?? 0)
  }));
  const info = codeInfo(c.weather_code, !!c.is_day);
  const current = {
    temp: Math.round(c.temperature_2m), feels: Math.round(c.apparent_temperature ?? c.temperature_2m),
    rain: hours.length ? hours[0].r : 0, uv: Math.round(c.uv_index ?? 0), wind: Math.round(c.wind_speed_10m),
    aqi: null, label: info.label, icon: info.icon, scene: info.scene
  };
  return { current, hours, days, startHour: Number(c.time.slice(11, 13)), updated: c.time };
}
const parseAqi = j => (j && j.current && typeof j.current.us_aqi === 'number') ? Math.round(j.current.us_aqi) : null;
async function geocode(name) {
  const j = await getJson(API.search(name));
  return (j.results || []).map(r => ({ city: r.name, country: r.country_code || '', admin: r.admin1 || '', lat: +r.latitude.toFixed(4), lon: +r.longitude.toFixed(4) }));
}

const STORAGE_KEY = 'skywise-vue-v3';
const store = reactive({
  unit: 'C', h24: false, light: false, reduce: false, rainAlert: true,
  places: DEFAULT_PLACES.map(p => ({ ...p })), active: 1, compare: [], preview: null
});
try {
  const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
  if (saved) {
    Object.assign(store, saved);
    store.places = (saved.places || []).filter(p => typeof p.lat === 'number' && typeof p.lon === 'number');
    if (!store.places.length) store.places = DEFAULT_PLACES.map(p => ({ ...p }));
    if (!store.places.some(p => p.id === store.active)) store.active = store.places[0].id;
  }
} catch (e) { /* storage blocked: the app still works */ }

const live = reactive({
  status: 'loading', source: 'sample', message: '', updated: '', startHour: 12,
  current: { ...SCENES.sunny, feels: 20, scene: 'sunny' }, hours: HOURS_SAMPLE.slice(), days: DAYS_SAMPLE.slice()
});
const appInfo = reactive({ offlineReady: false, installEvent: null, installed: false });
const activePlace = () => store.places.find(p => p.id === store.active) || store.places[0];

function applyWeather(parsed, source) {
  live.current = parsed.current; live.hours = parsed.hours; live.days = parsed.days;
  live.startHour = parsed.startHour; live.updated = parsed.updated; live.source = source;
}
function applySample() {
  applyWeather({ current: { ...SCENES.sunny, feels: 20, scene: 'sunny' }, hours: HOURS_SAMPLE.slice(), days: DAYS_SAMPLE.slice(), startHour: 12, updated: '' }, 'sample');
}
const cacheKey = id => 'skywise-wx-' + id;
function saveCache(id, parsed) { try { localStorage.setItem(cacheKey(id), JSON.stringify(parsed)); } catch (e) { /* ignore */ } }
function loadCache(id) { try { return JSON.parse(localStorage.getItem(cacheKey(id))); } catch (e) { return null; } }
function applySummary(p, c, aqi) {
  Object.assign(p, { temp: c.temp, rain: c.rain, uv: c.uv, wind: c.wind, aqi: aqi != null ? aqi : (p.aqi ?? null), icon: c.icon, label: c.label, updatedAt: Date.now() });
}

let requestId = 0;
async function loadWeather() {
  const p = activePlace(); if (!p) return;
  const myId = ++requestId;
  live.status = 'loading'; live.message = '';
  try {
    const parsed = parseForecast(await getJson(API.forecast(p.lat, p.lon)));
    try { parsed.current.aqi = parseAqi(await getJson(API.air(p.lat, p.lon))); } catch (e) { parsed.current.aqi = null; }
    if (myId !== requestId) return;
    applyWeather(parsed, 'live'); saveCache(p.id, parsed); applySummary(p, parsed.current, parsed.current.aqi);
    live.status = 'ok';
  } catch (e) {
    if (myId !== requestId) return;
    const cached = loadCache(p.id);
    if (cached) { applyWeather(cached, 'cached'); live.message = 'Could not reach Open-Meteo (' + e.message + '). Showing saved data from ' + cached.updated.replace('T', ' ') + '.'; }
    else { applySample(); live.message = 'Could not reach Open-Meteo (' + e.message + '). Showing sample data.'; }
    live.status = 'error';
  }
}
async function summarizePlace(p, force) {
  if (!force && p.updatedAt && Date.now() - p.updatedAt < 10 * 60 * 1000) return;
  try {
    const parsed = parseForecast(await getJson(API.forecast(p.lat, p.lon)));
    let aqi = null; try { aqi = parseAqi(await getJson(API.air(p.lat, p.lon))); } catch (e) { /* optional */ }
    applySummary(p, parsed.current, aqi);
  } catch (e) { /* keep the old numbers */ }
}

const T = c => Math.round(store.unit === 'C' ? c : c * 9 / 5 + 32) + '°';
const W = k => store.unit === 'C' ? k + ' km/h' : Math.round(k * 0.621) + ' mph';
function fmtHour(h) {
  h = ((h % 24) + 24) % 24;
  return store.h24 ? String(h).padStart(2, '0') + ':00' : (h % 12 || 12) + (h < 12 ? ' am' : ' pm');
}
const uvLevel = uv => uv >= 11 ? ['Extreme', 'bad'] : uv >= 8 ? ['Very high', 'bad'] : uv >= 6 ? ['High', 'mod'] : uv >= 3 ? ['Moderate', 'mod'] : ['Low', 'good'];
const aqiLevel = a => a <= 50 ? ['Good', 'good'] : a <= 100 ? ['Moderate', 'mod'] : a <= 150 ? ['Unhealthy for sensitive groups', 'bad'] : ['Unhealthy', 'bad'];

function getAdvice({ temp, rain, uv, wind }) {
  const outfit = [];
  if (temp <= 10)      outfit.push('🧥 Heavy jacket', '🧣 Scarf');
  else if (temp <= 18) outfit.push('🧥 Light jacket');
  else if (temp <= 26) outfit.push('👕 T-shirt');
  else                 outfit.push('🩳 Light, breathable clothes');
  if (rain >= 40) outfit.push('☂️ Umbrella');
  if (uv >= 6)    outfit.push('🧴 Sunscreen', '🕶️ Sunglasses');
  if (wind >= 40) outfit.push('🌬️ Windproof layer');
  let score = 100 - Math.abs(temp - 21) * 3 - rain * 0.5 - Math.max(0, uv - 7) * 4 - Math.max(0, wind - 25) * 1.2;
  score = Math.max(0, Math.min(100, Math.round(score)));
  const level = score >= 75 ? 'great' : score >= 50 ? 'fair' : 'poor';
  const verdict = { great: 'Great for outdoors', fair: 'Fair, plan ahead', poor: 'Better indoors' }[level];
  let transport;
  if (rain >= 60)                                 transport = '🚋 Take the tram or train and keep dry.';
  else if (temp >= 12 && temp <= 28 && wind < 35) transport = '🚲 Cycling or walking is a good choice.';
  else                                            transport = '🚌 Public transport is the comfortable option.';
  return { outfit, score, level, verdict, transport };
}
const hourScore = h => getAdvice({ temp: h.t, rain: h.r, uv: h.uv, wind: h.w }).score;

function bestWindow() {
  const hrs = live.hours; let best = { start: 1, avg: -1 };
  for (let i = 1; i < hrs.length - 1; i++) {
    const avg = (hourScore(hrs[i]) + hourScore(hrs[i + 1])) / 2;
    if (avg > best.avg) best = { start: i, avg };
  }
  return best;
}

const withStore = {
  data() { return { store, live }; },
  methods: { T, W, fmtHour },
  computed: {
    city() { const p = activePlace(); return p ? p.city : 'Melbourne'; },
    wx() {
      if (this.store.preview) { const s = SCENES[this.store.preview]; return { ...s, feels: s.temp - 2, scene: this.store.preview }; }
      return this.live.current;
    }
  }
};

const app = createApp({
  data() { return { store, live, tabs: TABS, current: 'home', online: navigator.onLine, toast: '', toastTimer: null }; },
  computed: {
    viewName() { return this.current + '-view'; },
    sourceText() {
      if (live.source === 'live') return 'Live data · updated ' + live.updated.slice(11, 16);
      if (live.source === 'cached') return 'Saved data · ' + live.updated.replace('T', ' ');
      return live.status === 'loading' ? 'Loading live data…' : 'Sample data';
    }
  },
  watch: {
    'store.active'(newId, oldId) {
      const p = store.places.find(x => x.id === newId);
      if (!p || oldId === undefined) return;
      this.toast = 'Active place: ' + p.city;
      clearTimeout(this.toastTimer);
      this.toastTimer = setTimeout(() => { this.toast = ''; }, 2000);
      store.preview = null;
      loadWeather();
    },
    store: { deep: true, handler() { try { const { unit, h24, light, reduce, rainAlert, places, active } = store; localStorage.setItem(STORAGE_KEY, JSON.stringify({ unit, h24, light, reduce, rainAlert, places, active })); } catch (e) { /* ignore */ } } },
    'store.light': { immediate: true, handler(v) { document.body.classList.toggle('light', v); } },
    'store.reduce': { immediate: true, handler(v) { document.body.classList.toggle('reduce-motion', v); } }
  },
  created() {
    const fromHash = () => { const h = location.hash.slice(1); this.current = TABS.some(t => t.id === h) ? h : 'home'; };
    fromHash();
    window.addEventListener('hashchange', () => { fromHash(); window.scrollTo(0, 0); });
    window.addEventListener('online', () => { this.online = true; loadWeather(); }); 
    window.addEventListener('offline', () => { this.online = false; });
    loadWeather(); 
  }
});

app.component('status-banner', {
  data() { return { live }; },
  methods: { retry() { loadWeather(); } },
  template: `
    <div>
      <div v-if="live.status === 'loading'" class="banner info" role="status">⏳ Getting live weather…</div>
      <div v-else-if="live.status === 'error'" class="banner offline" role="alert">
        ⚠️ {{ live.message }} <button class="btn ghost" type="button" @click="retry">Retry</button>
      </div>
    </div>`
});

const WeatherScene = {
  props: { condition: { type: String, required: true, validator: c => SCENE_ORDER.includes(c) }, temp: { type: Number, required: true }, city: String, label: String },
  emits: ['cycle'],
  data() { return { drops: Array.from({ length: 28 }, () => ({ left: Math.random() * 100, delay: Math.random() * 0.9 })) }; },
  computed: { shown() { return this.label || SCENES[this.condition].label; } },
  methods: { T },
  template: `
    <section class="scene" :class="condition" tabindex="0" aria-label="Weather scene. Press to preview other skies." @click="$emit('cycle')" @keydown.enter.prevent="$emit('cycle')">
      <div class="sun"></div><div class="cloud c1"></div><div class="cloud c2"></div>
      <div class="drop" v-for="(d, i) in drops" :key="i" :style="{ left: d.left + '%', animationDelay: d.delay + 's' }"></div>
      <div class="scene-info"><div class="where">{{ city }}</div><div class="temp">{{ T(temp) }}</div><div class="cond">{{ shown }}</div></div>
    </section>`
};
app.component('advice-chips', {
  props: { weather: { type: Object, required: true } },
  computed: { advice() { return getAdvice(this.weather); } },
  template: `<div class="chips"><div class="chip" v-for="item in advice.outfit" :key="item">{{ item }}</div></div>`
});
const StatChip = { template: `<div class="chip"><slot></slot></div>` };
const DayCard = {
  props: { day: { type: Object, required: true }, min: Number, max: Number },
  data() { return { open: false }; },
  computed: {
    left() { return (this.day.lo - this.min) / (this.max - this.min) * 100; },
    right() { return 100 - (this.day.hi - this.min) / (this.max - this.min) * 100; }
  },
  methods: { T, W },
  template: `
    <div class="day" :class="{ open }" @click="open = !open">
      <div class="day-row">
        <span class="name">{{ day.name }}</span><span>{{ day.icon }}</span><span class="rain-pct">💧{{ day.rain }}%</span>
        <span class="muted">{{ T(day.lo) }}</span>
        <div class="bar"><i :style="{ left: left + '%', right: right + '%' }"></i></div>
        <span>{{ T(day.hi) }}</span>
      </div>
      <div class="details">UV index {{ day.uv }} · Wind {{ W(day.wind) }} · Rain chance {{ day.rain }}%</div>
    </div>`
};
const PlaceCard = {
  props: { place: { type: Object, required: true }, active: Boolean, compared: Boolean },
  emits: ['select', 'remove', 'compare'],
  data() { return { peek: false }; },
  computed: {
    ready() { return typeof this.place.temp === 'number'; },
    quickLook() {
      if (!this.ready) return 'Loading the weather…';
      const a = getAdvice(this.place); return a.verdict + ' · Feels ' + T(this.place.temp - 2) + ' · UV ' + this.place.uv + ' · ' + W(this.place.wind);
    },
    where() { return this.place.country ? this.place.city + ', ' + this.place.country : this.place.city; }
  },
  methods: {
    T,
    onOut(e) { if (!e.currentTarget.contains(e.relatedTarget)) this.peek = false; }
  },
  template: `
    <article class="card place" :class="{ active, peek }" @click="$emit('select')"
      v-on:mouseover="peek = true" v-on:mouseout="onOut" @focusin="peek = true" @focusout="onOut">
      <div><div class="city">{{ where }}</div><div class="muted">{{ place.icon }} {{ place.label }}<template v-if="place.admin"> · {{ place.admin }}</template></div></div>
      <div class="big">{{ ready ? T(place.temp) : '…' }}</div>
      <div class="actions">
        <label class="cmp" @click.stop><input type="checkbox" :checked="compared" @change="$emit('compare')"> Compare</label>
        <button class="remove" type="button" :aria-label="'Remove ' + place.city" @click.stop="$emit('remove')">Remove</button>
      </div>
      <div class="muted" style="grid-column: 1 / -1">{{ peek ? quickLook : (active ? '★ Active location' : 'Tap card to make active') }}</div>
    </article>`
};

const HomeView = {
  mixins: [withStore],
  components: { 'weather-scene': WeatherScene, 'stat-chip': StatChip },
  computed: {
    advice() { return getAdvice(this.wx); },
    banner() {
      if (!this.store.rainAlert) return null;
      if (this.live.source === 'sample' && !this.store.preview) return null;
      if (this.wx.rain >= 50) return { cls: 'rain', text: '☔ Rain is likely right now (' + this.wx.rain + '% chance). Take an umbrella.' };
      const idx = this.live.hours.findIndex(h => h.r >= 50);
      return idx > 0 ? { cls: 'rain', text: '☔ Rain likely from about ' + fmtHour(this.live.startHour + idx) + ' (in about ' + idx + ' hours)' }
                     : { cls: 'clear', text: '✅ No rain expected in the next 12 hours' };
    },
    alerts() {
      const s = this.wx, [uvName, uvCls] = uvLevel(s.uv);
      const list = [{ icon: '☀️', title: 'UV ' + s.uv + ': ' + uvName, level: uvCls, tip: s.uv >= 6 ? 'Sunscreen and a hat recommended' : 'No sun protection needed' }];
      if (s.aqi == null) list.push({ icon: '🍃', title: 'Air quality: not available', level: 'mod', tip: 'The air quality service did not answer' });
      else { const [aqName, aqCls] = aqiLevel(s.aqi); list.push({ icon: '🍃', title: 'Air quality ' + s.aqi + ': ' + aqName, level: aqCls, tip: s.aqi <= 50 ? 'Fine for outdoor exercise' : 'Sensitive people may want to take it easy' }); }
      return list;
    }
  },
  methods: {
    cycle() { const order = [null, ...SCENE_ORDER], i = order.indexOf(this.store.preview); this.store.preview = order[(i + 1) % order.length]; }
  },
  template: `
    <section>
      <div class="topline"><h1 class="page-title">Today in {{ city }}</h1></div>
      <status-banner></status-banner>
      <div v-if="banner" class="banner" :class="banner.cls" role="status">{{ banner.text }}</div>
      <p v-if="store.preview" class="muted">Preview mode: this is not the real weather. Tap the picture to continue; after the last sky you are back to live data.</p>
      <div class="screen two-col">
        <weather-scene :condition="wx.scene" :temp="wx.temp" :city="city" :label="wx.label" @cycle="cycle"></weather-scene>
        <div class="stack">
          <div class="card">
            <h2>Today's advice</h2>
            <advice-chips :weather="wx"></advice-chips>
            <p>{{ advice.transport }}</p>
            <a class="btn" href="#advice">See Dress &amp; Do →</a>
          </div>
          <div class="card">
            <h2>Alerts</h2>
            <div class="alert-row" v-for="a in alerts" :key="a.title">
              <span class="alert-icon">{{ a.icon }}</span>
              <div class="alert-text"><b :class="'level-' + a.level">{{ a.title }}</b>{{ a.tip }}</div>
            </div>
          </div>
          <div class="chips">
            <stat-chip>🌡️ Feels {{ T(wx.feels) }}</stat-chip><stat-chip>💨 {{ W(wx.wind) }}</stat-chip><stat-chip>💧 {{ wx.rain }}% rain</stat-chip>
          </div>
        </div>
      </div>
    </section>`
};

const ForecastView = {
  mixins: [withStore],
  components: { 'day-card': DayCard },
  computed: {
    bw() { return bestWindow(); },
    min() { return Math.min(...this.live.days.map(d => d.lo)); },
    max() { return Math.max(...this.live.days.map(d => d.hi)); },
    loading() { return this.live.status === 'loading'; }
  },
  template: `
    <section>
      <div class="topline">
        <h1 class="page-title">📅 Forecast · {{ city }}</h1>
        <div class="segmented" role="radiogroup" aria-label="Temperature unit">
          <label class="btn" v-for="u in ['C', 'F']" :key="u" :class="{ on: store.unit === u }">
            <input type="radio" class="sr-only" :value="u" v-model="store.unit"> °{{ u }}
          </label>
        </div>
      </div>
      <status-banner></status-banner>
      <div class="screen">
        <section class="card span-all" :class="{ 'is-loading': loading }">
          <h2>Next 12 hours</h2>
          <p class="best-note">★ Best time to be outside: {{ fmtHour(live.startHour + bw.start) }} to {{ fmtHour(live.startHour + bw.start + 2) }}</p>
          <div class="hourly" tabindex="0" role="region" aria-label="Hourly forecast, scrollable">
            <div class="hour" v-for="(h, i) in live.hours" :key="i" :class="{ best: i === bw.start || i === bw.start + 1 }">
              <div class="t">{{ i === 0 ? 'Now' : fmtHour(live.startHour + i) }}</div><div class="i">{{ h.i }}</div><div class="d">{{ T(h.t) }}</div><div class="r">💧{{ h.r }}%</div>
            </div>
          </div>
        </section>
        <section class="card span-all" :class="{ 'is-loading': loading }">
          <h2>7-day forecast <span class="muted">(tap a day for details)</span></h2>
          <day-card v-for="d in live.days" :key="d.name + d.hi + d.lo" :day="d" :min="min" :max="max"></day-card>
        </section>
      </div>
    </section>`
};

const AdviceView = {
  mixins: [withStore],
  data() {
    const f = store.unit === 'F';
    return { w: { temp: f ? 72 : 22, rain: 5, uv: 8, wind: f ? 10 : 16 } };
  },
  computed: {
    tempRange() { return store.unit === 'C' ? { min: -5, max: 42 } : { min: 23, max: 108 }; },
    windRange() { return store.unit === 'C' ? { min: 0, max: 80 } : { min: 0, max: 50 }; },
    windUnit() { return store.unit === 'C' ? 'km/h' : 'mph'; },
    metric() {
      const f = this.store.unit === 'F';
      return { temp: f ? Math.round((this.w.temp - 32) * 5 / 9) : this.w.temp, rain: this.w.rain, uv: this.w.uv, wind: f ? Math.round(this.w.wind / 0.621) : this.w.wind };
    },
    a() { return getAdvice(this.metric); },
    presets() { return { Today: [22, 5, 8, 16], 'Cold & windy': [6, 20, 2, 45], 'Hot & sunny': [35, 0, 11, 12], Rainy: [14, 85, 2, 30] }; }
  },
  watch: {
    'store.unit'(newUnit, oldUnit) {
      if (newUnit === oldUnit) return;
      if (newUnit === 'F') { this.w.temp = Math.round(this.w.temp * 9 / 5 + 32); this.w.wind = Math.round(this.w.wind * 0.621); }
      else { this.w.temp = Math.round((this.w.temp - 32) * 5 / 9); this.w.wind = Math.round(this.w.wind / 0.621); }
    }
  },
  methods: {
    usePreset([t, r, u, k]) {
      const f = this.store.unit === 'F';
      Object.assign(this.w, { temp: f ? Math.round(t * 9 / 5 + 32) : t, rain: r, uv: u, wind: f ? Math.round(k * 0.621) : k });
    }
  },
  template: `
    <section>
      <div class="topline">
        <h1 class="page-title">👕 Dress &amp; Do</h1>
        <div class="chips"><button class="btn ghost" v-for="(p, name) in presets" :key="name" type="button" @click="usePreset(p)">{{ name }}</button></div>
      </div>
      <div class="screen two-col">
        <section class="card">
          <h2>What if…? <span class="muted">(drag the sliders)</span></h2>
          <div class="slider"><label for="s-temp">Temperature <b>{{ w.temp }}°{{ store.unit }}</b></label><input id="s-temp" type="range" :min="tempRange.min" :max="tempRange.max" v-model.number="w.temp"></div>
          <div class="slider"><label for="s-rain">Rain chance <b>{{ w.rain }}%</b></label><input id="s-rain" type="range" min="0" max="100" v-model.number="w.rain"></div>
          <div class="slider"><label for="s-uv">UV index <b>{{ w.uv }}</b></label><input id="s-uv" type="range" min="0" max="12" v-model.number="w.uv"></div>
          <div class="slider"><label for="s-wind">Wind <b>{{ w.wind }} {{ windUnit }}</b></label><input id="s-wind" type="range" :min="windRange.min" :max="windRange.max" v-model.number="w.wind"></div>
          <p class="muted">Change the unit in Settings or Forecast and these values convert by themselves (a watcher).</p>
        </section>
        <div class="stack">
          <section class="card">
            <h2>Outdoor score</h2>
            <div class="score-row"><span class="score" :class="a.level">{{ a.score }}</span><span class="verdict" :class="a.level">{{ a.verdict }}</span></div>
            <div class="gauge"><div class="gauge-fill" :class="a.level" :style="{ width: a.score + '%' }"></div></div>
          </section>
          <section class="card"><h2>What to wear</h2><advice-chips :weather="metric"></advice-chips></section>
          <section class="card"><h2>Getting around</h2><p class="transport">{{ a.transport }}</p></section>
        </div>
      </div>
    </section>`
};

const PlacesView = {
  mixins: [withStore],
  components: { 'place-card': PlaceCard }, 
  data() { return { newCity: '', msg: '', suggestions: [], searching: false, timer: null }; },
  computed: {
    chosen() { return this.store.compare.map(id => this.store.places.find(p => p.id === id)).filter(Boolean); },
    chosenReady() { return this.chosen.length === 2 && this.chosen.every(p => typeof p.temp === 'number'); },
    rows() {
      if (!this.chosenReady) return [];
      const [a, b] = this.chosen, ad = getAdvice(a), bd = getAdvice(b);
      const row = (label, va, vb, fa, fb, lowerBetter) => ({ label, fa, fb, win: va === vb ? 0 : (lowerBetter ? (va < vb ? 1 : 2) : (va > vb ? 1 : 2)) });
      const aqi = (a.aqi == null || b.aqi == null) ? { label: 'Air quality', fa: a.aqi ?? '–', fb: b.aqi ?? '–', win: 0 } : row('Air quality', a.aqi, b.aqi, a.aqi, b.aqi, true);
      return [
        { label: 'Temperature', fa: T(a.temp), fb: T(b.temp), win: 0 },
        row('Rain chance', a.rain, b.rain, a.rain + '%', b.rain + '%', true),
        row('UV index', a.uv, b.uv, a.uv, b.uv, true),
        row('Wind', a.wind, b.wind, W(a.wind), W(b.wind), true),
        aqi,
        row('Outdoor score', ad.score, bd.score, ad.score, bd.score, false)
      ];
    }
  },
  watch: {
    newCity(value) {
      clearTimeout(this.timer);
      const q = value.trim();
      if (q.length < 2) { this.suggestions = []; this.searching = false; return; }
      this.searching = true;
      this.timer = setTimeout(async () => {
        try {
          const found = await geocode(q);
          if (this.newCity.trim() !== q) return;
          this.suggestions = found; this.msg = found.length ? '' : 'No places found for "' + q + '".';
        } catch (e) { this.suggestions = []; this.msg = 'Search failed: ' + e.message + '.'; }
        this.searching = false;
      }, 400);
    }
  },
  activated() { store.places.forEach(p => summarizePlace(p)); },
  methods: {
    async add() {
      const q = this.newCity.trim();
      if (!q) { this.msg = 'Please type a city name.'; return; }
      if (!this.suggestions.length) {
        try { this.suggestions = await geocode(q); } catch (e) { this.msg = 'Search failed: ' + e.message + '.'; return; }
      }
      if (!this.suggestions.length) { this.msg = 'No places found for "' + q + '".'; return; }
      this.addPlace(this.suggestions[0]);
    },
    addPlace(s, makeActive) {
      if (this.store.places.length >= MAX_PLACES) { this.msg = 'You can save up to ' + MAX_PLACES + ' places. Remove one first.'; return; }
      const dup = this.store.places.find(p => (p.city === s.city && p.country === s.country) || (Math.abs(p.lat - s.lat) < 0.05 && Math.abs(p.lon - s.lon) < 0.05));
      if (dup) { this.msg = s.city + ' is already saved.'; if (makeActive) this.store.active = dup.id; return; }
      const place = { id: Date.now(), city: s.city, country: s.country, admin: s.admin, lat: s.lat, lon: s.lon, temp: null, rain: null, uv: null, wind: null, aqi: null, icon: '⏳', label: 'Loading…', updatedAt: 0 };
      this.store.places.push(place);
      const saved = this.store.places[this.store.places.length - 1];
      this.msg = 'Added ' + s.city + (s.admin ? ', ' + s.admin : '') + '.';
      this.newCity = ''; this.suggestions = [];
      summarizePlace(saved, true);
      if (makeActive) this.store.active = saved.id;
    },
    useMyLocation() {
      if (!('geolocation' in navigator)) { this.msg = 'Your browser does not support location.'; return; }
      this.msg = 'Finding your location…';
      navigator.geolocation.getCurrentPosition(
        pos => this.addPlace({ city: 'My location', country: '', admin: '', lat: +pos.coords.latitude.toFixed(4), lon: +pos.coords.longitude.toFixed(4) }, true),
        err => { this.msg = ({ 1: 'Permission was denied. Allow location in the address bar and try again.', 2: 'Your position could not be found.', 3: 'Finding your position took too long.' })[err.code] || 'Location failed.'; },
        { enableHighAccuracy: false, timeout: 10000, maximumAge: 60000 }
      );
    },
    refreshAll() { store.places.forEach(p => summarizePlace(p, true)); this.msg = 'Refreshing all places…'; },
    remove(id) {
      this.store.places = this.store.places.filter(p => p.id !== id);
      this.store.compare = this.store.compare.filter(c => c !== id);
      if (!this.store.places.some(p => p.id === this.store.active) && this.store.places.length) this.store.active = this.store.places[0].id;
    },
    toggleCompare(id) {
      const list = this.store.compare.filter(c => c !== id);
      if (list.length === this.store.compare.length) { list.push(id); if (list.length > 2) list.shift(); }
      this.store.compare = list;
    }
  },
  template: `
    <section>
      <div class="topline"><h1 class="page-title">📍 Saved locations</h1><span class="muted">{{ store.places.length }} of 8 saved</span></div>
      <div class="screen">
        <form class="card span-all" @submit.prevent="add">
          <h2>Add a city</h2>
          <div class="add-row"><input type="text" v-model.trim="newCity" placeholder="e.g. Perth" aria-label="City name" autocomplete="off"><button class="btn" type="submit">Add</button></div>
          <div class="suggest" v-if="suggestions.length">
            <button class="btn ghost" type="button" v-for="s in suggestions" :key="s.lat + ',' + s.lon" @click="addPlace(s)">{{ s.city }}<template v-if="s.admin">, {{ s.admin }}</template> ({{ s.country }})</button>
          </div>
          <div class="row-btns">
            <button class="btn ghost" type="button" @click="useMyLocation">📍 Use my location</button>
            <button class="btn ghost" type="button" @click="refreshAll">🔄 Refresh all</button>
          </div>
          <p class="muted" role="status">{{ searching ? 'Searching…' : msg }}</p>
        </form>
        <section class="card span-all" v-if="chosenReady">
          <h2>Compare places</h2>
          <div class="table-wrap">
            <table class="compare">
              <thead><tr><th><span class="sr-only">Measure</span></th><th>{{ chosen[0].city }}</th><th>{{ chosen[1].city }}</th></tr></thead>
              <tbody><tr v-for="r in rows" :key="r.label"><td>{{ r.label }}</td><td :class="{ win: r.win === 1 }">{{ r.fa }}</td><td :class="{ win: r.win === 2 }">{{ r.fb }}</td></tr></tbody>
            </table>
          </div>
        </section>
        <p class="muted span-all" v-else>Tick "Compare" on two places to see them side by side.</p>
        <transition-group name="list" tag="section" class="places span-all">
          <place-card v-for="p in store.places" :key="p.id" :place="p" :active="p.id === store.active" :compared="store.compare.includes(p.id)"
            @select="store.active = p.id" @remove="remove(p.id)" @compare="toggleCompare(p.id)"></place-card>
        </transition-group>
        <div v-if="store.places.length === 0" class="card empty span-all"><div class="big-emoji">🗺️</div><p>No saved places yet.<br>Add a city above to get started.</p></div>
      </div>
    </section>`
};

const SettingsView = {
  mixins: [withStore],
  computed: {
    navigatorOnline() { return this.$root.online; },
    updatedText() { return this.live.updated ? this.live.updated.replace('T', ' ') : 'not yet'; },
    sourceName() { return { live: 'Live from Open-Meteo', cached: 'Saved copy (offline)', sample: 'Sample data' }[this.live.source]; }
  },
  data() { return { appInfo }; },
  methods: {
    refresh() { loadWeather(); },
    install() { const e = appInfo.installEvent; if (!e) return; e.prompt(); e.userChoice.then(() => { appInfo.installEvent = null; }); }
  },
  template: `
    <section>
      <div class="topline"><h1 class="page-title">⚙️ Settings</h1></div>
      <div class="screen two-col">
        <section class="card">
          <h2>Preferences</h2>
          <div class="setting"><div><b>Temperature unit</b><div class="muted">Applies to every screen</div></div>
            <div class="segmented" role="radiogroup" aria-label="Temperature unit">
              <label class="btn" v-for="u in ['C', 'F']" :key="u" :class="{ on: store.unit === u }"><input type="radio" class="sr-only" :value="u" v-model="store.unit"> °{{ u }}</label>
            </div></div>
          <div class="setting"><div><b>24-hour time</b><div class="muted">Show 15:45 instead of 3:45 pm</div></div>
            <label class="toggle"><input type="checkbox" v-model="store.h24"><span class="knob"></span><span class="sr-only">24-hour time</span></label></div>
          <div class="setting"><div><b>Light theme</b><div class="muted">Easier to read in bright sun</div></div>
            <label class="toggle"><input type="checkbox" v-model="store.light"><span class="knob"></span><span class="sr-only">Light theme</span></label></div>
          <div class="setting"><div><b>Reduce motion</b><div class="muted">Turns off animations</div></div>
            <label class="toggle"><input type="checkbox" v-model="store.reduce"><span class="knob"></span><span class="sr-only">Reduce motion</span></label></div>
          <div class="setting"><div><b>Rain countdown</b><div class="muted">Show the rain banner on Home</div></div>
            <label class="toggle"><input type="checkbox" v-model="store.rainAlert"><span class="knob"></span><span class="sr-only">Rain countdown</span></label></div>
        </section>
        <div class="stack">
          <section class="card">
            <h2>Weather data</h2>
            <p class="status-line">{{ sourceName }}</p>
            <p class="muted">Place: {{ city }} · Updated: {{ updatedText }}</p>
            <button class="btn" type="button" @click="refresh">🔄 Refresh now</button>
          </section>
          <section class="card">
            <h2>App status</h2>
            <p class="status-line">{{ navigatorOnline ? '🟢 Online' : '🔴 Offline' }}</p>
            <p class="muted" v-if="appInfo.offlineReady">✅ Offline mode ready: SkyWise opens without internet and shows the last saved forecast.</p>
            <p class="muted" v-else>Offline mode and install need the hosted version of the app (https). They are not available in this preview.</p>
            <button class="btn" type="button" v-if="appInfo.installEvent" @click="install">Install SkyWise</button>
            <p class="muted" v-else-if="appInfo.installed">✅ SkyWise is installed on this device.</p>
          </section>
          <section class="card"><h2>Live preview</h2><div class="p-temp">{{ T(live.current.temp) }}{{ store.unit }}</div><div class="muted">{{ live.current.label }} · Wind {{ W(live.current.wind) }}</div></section>
          <section class="card"><h2>About</h2><p class="muted">SkyWise Vue app v0.3. Weather data by <a href="https://open-meteo.com/" target="_blank" rel="noopener">Open-Meteo.com</a> (CC BY 4.0). Settings, places and the last good forecast are saved on this device.</p></section>
        </div>
      </div>
    </section>`
};

app.component('home-view', HomeView);
app.component('forecast-view', ForecastView);
app.component('advice-view', AdviceView);
app.component('places-view', PlacesView);
app.component('settings-view', defineAsyncComponent({
  loader: () => new Promise(resolve => setTimeout(() => resolve(SettingsView), 400)),
  loadingComponent: { template: `<p class="muted loading" role="status">Loading settings…</p>` },
  delay: 100
}));

if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js').then(() => navigator.serviceWorker.ready).then(() => { appInfo.offlineReady = true; }).catch(() => { /* not available here */ });
  });
}
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); appInfo.installEvent = markRaw(e); });
window.addEventListener('appinstalled', () => { appInfo.installed = true; appInfo.installEvent = null; });
app.mount('#app');

/* Kidzy Nutri Bites — DEMO MODE for the admin panel.
   Used only while assets/config.js has no Supabase project. It imitates the
   database with made-up sample data that lives in this browser tab:
   nothing is saved, nothing reaches the shop, and reloading resets it.
   Once Supabase is connected this file is ignored. */
(() => {
'use strict';
const DEMO_USER = 'admin', DEMO_PASS_SHA256 = '5994471abb01112afcc18159f6cc74b4f511b99806da59b3caf5a9c173cacfc5'; // demo password: 12345
const sha = async s => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))].map(b => b.toString(16).padStart(2, '0')).join('');

/* seeded random numbers, so the sample looks the same on every visit */
let seed = 20261220;
const rnd = () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
const pick = (arr, w) => { let t = w.reduce((a, b) => a + b, 0) * rnd(); for (let i = 0; i < arr.length; i++) { t -= w[i]; if (t <= 0) return arr[i]; } return arr[arr.length - 1]; };

const DB = { products: [], settings: [], testimonials: [], orders: [] };
const ready = fetch('../content/site.json', { cache: 'no-cache' }).then(r => r.json()).then(site => {
  DB.products = site.products.map((p, i) => ({ id: '00000000-0000-4000-8000-' + String(i + 1).padStart(12, '0'), name: p.name, tagline: p.tagline, price: p.price, weight: p.weight, image: p.image, ingredients: p.ingredients, categories: p.categories, available: p.available !== false, sort_order: i + 1, created_at: new Date().toISOString() }));
  DB.settings = [{ id: 1, whatsapp: site.whatsapp, email: site.email || '', ordering_open: true, notice: '', hero_image: site.heroImage, story_image: site.storyImage, story_image2: site.storyImage2, why_image: site.whyImage, laddus_show: true, laddus_title: site.laddus.title, laddus_text: site.laddus.text, laddus_image: site.laddus.image, reset_contact: 'Thikaana, your website team' }];
  DB.testimonials = site.testimonials.map((t, i) => ({ id: 't' + i, quote: t.quote, from_label: t.from, sort_order: i + 1 }));

  /* ~200 days of sample orders, growing over time */
  const now = Date.now(), DAY = 864e5;
  const popular = [8, 7, 5, 5, 3, 6, 4, 12]; // relative popularity per cookie
  const areas = ['Sample area A', 'Sample area B', 'Sample area C', 'Sample area D', 'Sample area E', 'Sample area F'];
  const areaW = [30, 18, 14, 10, 8, 5];
  const dowW = [1.6, 0.8, 0.8, 0.9, 1, 1.2, 1.5];             // Sun..Sat
  const hourW = { 7: 2, 8: 3, 9: 3, 10: 2, 11: 2, 12: 1, 13: 2, 14: 2, 15: 2, 16: 3, 17: 4, 18: 5, 19: 6, 20: 6, 21: 5, 22: 3, 23: 1 };
  const hours = Object.keys(hourW).map(Number), hw = Object.values(hourW);
  let id = 1; const areaOf = {}, geoOf = {};
  const GEO = [['Delhi', ['New Delhi', 'Delhi'], 26], ['Haryana', ['Gurugram', 'Faridabad'], 18], ['Uttar Pradesh', ['Noida', 'Ghaziabad', 'Lucknow'], 16],
    ['Maharashtra', ['Mumbai', 'Pune'], 11], ['Karnataka', ['Bengaluru'], 9], ['West Bengal', ['Kolkata'], 6], ['Telangana', ['Hyderabad'], 5], ['Rajasthan', ['Jaipur'], 4], ['Punjab', ['Chandigarh', 'Ludhiana'], 3], ['Tamil Nadu', ['Chennai'], 2]];
  const placeFor = who => geoOf[who] ||= (() => { const g = pick(GEO, GEO.map(x => x[2])); return [g[0], g[1][Math.floor(rnd() * g[1].length)]]; })();
  for (let d = 200; d >= 0; d--) {
    const day = new Date(now - d * DAY), growth = 0.35 + (200 - d) / 200 * 1.1;
    let n = Math.floor(growth * dowW[day.getDay()] * (0.6 + rnd() * 0.9));
    if (d === 0) n = Math.min(n, 2);
    for (let k = 0; k < n; k++) {
      const lines = new Map(), count = pick([1, 2, 3, 4], [45, 32, 16, 7]);
      for (let j = 0; j < count; j++) { const p = pick(DB.products, popular); lines.set(p.id, (lines.get(p.id) || 0) + 1); }
      const items = [...lines].map(([pid, qty]) => { const p = DB.products.find(x => x.id === pid); return { id: pid, name: p.name, price: p.price, qty }; });
      const t = new Date(day); t.setHours(pick(hours, hw), Math.floor(rnd() * 60), 0, 0);
      if (t.getTime() > now) t.setTime(now - Math.floor(rnd() * 3600e3));
      const age = (now - t) / DAY;
      const status = age < 1 ? (rnd() < .7 ? 'new' : 'confirmed') : age < 3 ? pick(['confirmed', 'delivered', 'cancelled'], [5, 4, 1]) : pick(['delivered', 'cancelled'], [11, 1]);
      const who = 1 + Math.floor(Math.pow(rnd(), 1.6) * 60);
      DB.orders.push({ id: id++, ref: 'KZ-D' + String(1000 + id), created_at: t.toISOString(), items,
        item_count: items.reduce((a, b) => a + b.qty, 0), total: items.reduce((a, b) => a + b.qty * b.price, 0),
        customer_name: rnd() < .8 ? 'Sample parent ' + who : '', area: rnd() < .85 ? (areaOf[who] ||= pick(areas, areaW)) : '',
        status, notes: '', country: 'IN', region: placeFor(who)[0], city: placeFor(who)[1], source: pick(['instagram.com', '', 'google.com', 'facebook.com'], [45, 38, 12, 5]) });
    }
  }
  DB.orders.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
  DB.orders.slice(0, 2).forEach(o => { o.status = 'new'; }); // the newest sample orders always wait for confirmation
});

function geoStats(orders, visitors) {
  const st = new Map(), ct = new Map(); let known = 0;
  orders.forEach(o => { if (!o.region) return; known++; st.set(o.region, (st.get(o.region) || 0) + 1); const k = o.region + '|' + o.city; ct.set(k, (ct.get(k) || 0) + 1); });
  const bump = { Maharashtra: 3, Karnataka: 2.6 }; // sample: more visitors than orders from these states
  const raw = [...st].reduce((a, [k, n]) => a + n * (bump[k] || 1), 0) || 1;
  const outside = Math.round(visitors * .03), unknown = Math.round(visitors * .05), target = visitors - outside - unknown;
  const f = target / raw; // scale so states add up to India visitors, and India + outside + unknown = all visitors
  const by_state = [...st].map(([k, n]) => ({ k, n: Math.round(n * f * (bump[k] || 1)) })).sort((a, b) => b.n - a.n);
  const by_city = [...ct].map(([k, n]) => { const [s, c] = k.split('|'); return { s, k: c, n: Math.round(n * f * (bump[s] || 1)) }; }).sort((a, b) => b.n - a.n);
  const india = by_state.reduce((a, r) => a + r.n, 0);
  return { by_state, by_city, india, outside, unknown };
}

function viewStats(days) {
  const DAY = 864e5, now = Date.now(), since = now - days * DAY;
  const inRange = (o, a, b) => { const t = new Date(o.created_at).getTime(); return t >= a && t < b; };
  const orders = DB.orders.filter(o => inRange(o, since, now + 1));
  const prevOrders = DB.orders.filter(o => inRange(o, since - days * DAY, since));
  const visitors = Math.round(orders.length * 16.5), views = Math.round(visitors * 1.35);
  const byDay = new Map();
  for (let d = days - 1; d >= 0; d--) { const k = new Date(now - d * DAY).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }); byDay.set(k, 0); }
  orders.forEach(o => { const k = new Date(o.created_at).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }); if (byDay.has(k)) byDay.set(k, byDay.get(k) + 16); });
  let r = 7; const jitter = () => { r = (r * 9301 + 49297) % 233280; return r / 233280; };
  const keys = [...byDay.keys()]; keys.forEach(k => byDay.set(k, byDay.get(k) + Math.round(3 + jitter() * 6)));
  const hourW = [1, 0, 0, 0, 0, 1, 2, 4, 5, 4, 3, 3, 3, 4, 4, 4, 5, 6, 8, 10, 11, 10, 7, 3];
  const hw = hourW.reduce((a, b) => a + b, 0);
  const added = Math.round(visitors * .22), opened = Math.round(visitors * .14), sent = orders.length;
  const counts = new Map(); orders.forEach(o => o.items.forEach(i => counts.set(i.name, (counts.get(i.name) || 0) + i.qty)));
  return { views, visitors, prev_views: Math.round(prevOrders.length * 16.5 * 1.35), prev_visitors: Math.round(prevOrders.length * 16.5),
    returning: Math.round(visitors * .27),
    by_day: keys.map(d => ({ d, n: byDay.get(d), v: Math.round(byDay.get(d) * 1.35) })),
    by_hour: hourW.map((w, h) => ({ h, n: Math.round(views * w / hw) })).filter(x => x.n > 0),
    by_ref: [{ k: 'l.instagram.com', n: Math.round(views * .31) }, { k: 'instagram-bio', n: Math.round(views * .17) }, { k: 'direct', n: Math.round(views * .26) }, { k: 'whatsapp-status', n: Math.round(views * .1) }, { k: 'google.com', n: Math.round(views * .11) }, { k: 'facebook.com', n: Math.round(views * .05) }],
    by_device: [{ k: 'mobile', n: Math.round(views * .84) }, { k: 'desktop', n: Math.round(views * .12) }, { k: 'tablet', n: Math.round(views * .04) }],
    funnel: { added, opened, sent, whatsapp: Math.round(visitors * .05) },
    ...geoStats(orders, visitors),
    top_added: [...counts].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([k, n]) => ({ k, n: Math.round(n * 1.6) })) };
}

let session = null;
try { session = JSON.parse(sessionStorage.getItem('kz-demo-session') || 'null'); } catch (e) { session = null; }
const keep = () => { try { sessionStorage.setItem('kz-demo-session', JSON.stringify(session)); } catch (e) { /* ignore */ } };
const copy = v => JSON.parse(JSON.stringify(v));

function query(table) {
  const filters = []; let op = 'select', payload = null, single = false, range = null;
  const b = {
    select() { return b; }, order() { return b; },
    range(a, z) { range = [a, z]; return b; }, eq(k, v) { filters.push([k, v]); return b; }, single() { single = true; return b; },
    update(p) { op = 'update'; payload = p; return b; }, insert(p) { op = 'insert'; payload = p; return b; }, delete() { op = 'delete'; return b; },
    then(res, rej) {
      return ready.then(() => {
        if (!session) return { data: null, error: { message: 'not_allowed' } };
        let rows = DB[table].filter(x => filters.every(([k, v]) => String(x[k]) === String(v)));
        if (op === 'update') rows.forEach(x => Object.assign(x, copy(payload)));
        if (op === 'insert') { const n = Object.assign({ id: 'demo-' + Math.random().toString(36).slice(2), sort_order: 0, available: true, ingredients: [], categories: [], created_at: new Date().toISOString() }, copy(payload)); DB[table].push(n); rows = [n]; }
        if (op === 'delete') { DB[table] = DB[table].filter(x => !rows.includes(x)); }
        if (range) rows = rows.slice(range[0], range[1] + 1);
        return { data: single ? copy(rows[0] || null) : copy(rows), error: null };
      }).then(res, rej);
    }
  };
  return b;
}

window.KIDZY_DEMO = {
  client: {
    auth: {
      getSession: async () => ({ data: { session } }),
      onAuthStateChange() {},
      signOut: async () => { session = null; keep(); },
      signInWithPassword: async ({ email, password }) => {
        await new Promise(r => setTimeout(r, 400));
        if (String(email).trim().toLowerCase() === DEMO_USER && await sha(password) === DEMO_PASS_SHA256) { session = { user: { email: 'admin (demo)' } }; keep(); return { error: null }; }
        return { error: { message: 'Invalid login credentials' } };
      },
      resetPasswordForEmail: async () => ({ error: null }),
      updateUser: async () => ({ error: { message: 'demo_mode' } })
    },
    rpc: async (fn, args) => { await ready; if (fn === 'is_admin') return { data: !!session, error: null }; if (fn === 'view_stats') return { data: session ? viewStats(args?.p_days || 30) : null, error: null }; return { data: null, error: null }; },
    from: query,
    storage: { from: () => ({ upload: async () => ({ error: null }), getPublicUrl: () => ({ data: { publicUrl: '' } }) }) }
  }
};
})();

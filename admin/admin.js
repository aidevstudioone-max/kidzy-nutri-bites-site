/* Kidzy Nutri Bites — admin panel.
   Sign-in, password reset and all data access go through Supabase.
   The database's Row Level Security rules decide what an account may do;
   this page only shows the screens. Everything shown is set with
   textContent, never as HTML. */
(() => {
'use strict';
const $ = id => document.getElementById(id);
const CFG = window.KIDZY_CONFIG || {};
const OK = /^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(CFG.supabaseUrl || '') && /^(sb_publishable_[\w-]+|ey[\w-]+\.[\w-]+\.[\w-]+)$/.test(CFG.publishableKey || '') && window.supabase;
const DEMO = !OK && window.KIDZY_DEMO ? window.KIDZY_DEMO : null;
const PHOTO_BASE = OK ? CFG.supabaseUrl + '/storage/v1/object/public/photos/' : '';
const CATS = [['millet', 'Millet'], ['oats', 'Oats'], ['choco', 'Chocolatey'], ['classic', 'Classic']];
const STATUSES = [['new', 'New'], ['confirmed', 'Confirmed'], ['delivered', 'Delivered'], ['cancelled', 'Cancelled']];
const IST = { timeZone: 'Asia/Kolkata' };

/* ---------- small helpers ---------- */
function h(tag, attrs, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') e.className = v; else if (k === 'text') e.textContent = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else e.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kids.flat()) if (c != null && c !== false) e.append(c instanceof Node ? c : document.createTextNode(String(c)));
  return e;
}
const pl = (n, w) => n + ' ' + (n === 1 ? w : w === 'person' ? 'people' : w + 's');
const rs = n => 'Rs. ' + Math.round(n).toLocaleString('en-IN');
const imgUrl = v => !v ? '' : DEMO && v.startsWith('blob:') ? v : v.startsWith(PHOTO_BASE) && PHOTO_BASE ? v : /^images\/[\w\-. ]+\.(webp|jpe?g|png)$/i.test(v) ? '../' + v : '';
let toastT;
const toast = (msg, bad) => { const t = $('toast'); t.textContent = msg; t.className = 'toast' + (bad ? ' bad' : ''); t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => t.hidden = true, 3200); };
const confirmBox = (title, msg, yes = 'Delete') => new Promise(res => {
  const d = $('dlg'); $('dlg-t').textContent = title; $('dlg-m').textContent = msg; $('dlg-yes').textContent = yes;
  const done = v => { d.close(); $('dlg-yes').onclick = $('dlg-no').onclick = null; res(v); };
  $('dlg-yes').onclick = () => done(true); $('dlg-no').onclick = () => done(false); d.oncancel = () => done(false);
  if (d.showModal) d.showModal(); else { d.setAttribute('open', ''); $('dlg-yes').focus(); }
});
const busy = async (btn, fn) => { btn.disabled = true; try { return await fn(); } finally { btn.disabled = false; } };
const friendly = e => {
  const m = String(e?.message || e || '');
  if (/Invalid login|invalid_credentials/i.test(m)) return 'That username/email or password is not right.';
  if (/rate limit|too many/i.test(m)) return 'Too many tries. Please wait a few minutes and try again.';
  if (/Email not confirmed/i.test(m)) return 'This email has not been confirmed yet.';
  if (/Failed to fetch|NetworkError|network/i.test(m)) return 'Could not reach the server. Check your internet connection.';
  if (/whatsapp_check/.test(m)) return 'WhatsApp number must be 10 to 15 digits, with country code.';
  if (/violates|permission|not_allowed|JWT/i.test(m)) return 'You are not allowed to do that. Try signing out and in again.';
  if (/demo_mode/.test(m)) return 'Password and email changes start working once the database is connected.';
  if (/should be different|same_password/i.test(m)) return 'The new password must be different from the old one.';
  if (/weak|at least/i.test(m)) return 'That password is too weak. Use at least 8 characters.';
  return 'Something went wrong. Please try again.';
};
const toEmail = v => { const s = v.trim().toLowerCase(); if (DEMO) return s; if (s.includes('@')) return s; const map = CFG.usernames || {}; const k = Object.keys(map).find(x => x.toLowerCase() === s); return k ? String(map[k]).trim() : ''; };

/* ---------- gate views ---------- */
const gateViews = ['v-nc', 'v-login', 'v-forgot', 'v-reset'];
const gate = v => { $('app').hidden = true; $('gate').hidden = false; gateViews.forEach(x => $(x).hidden = x !== v); };
if (!OK && !DEMO) { gate('v-nc'); return; }
if (DEMO) document.querySelectorAll('.demo').forEach(e => e.hidden = false);

const sb = DEMO ? DEMO.client : window.supabase.createClient(CFG.supabaseUrl, CFG.publishableKey, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'implicit' } });
let recovering = /type=recovery/.test(location.hash);

$('to-forgot').addEventListener('click', () => { $('fu').value = $('lu').value; $('fe').textContent = ''; $('fok').hidden = true; $('f-forgot').hidden = false; gate('v-forgot'); $('fu').focus(); });
$('to-login').addEventListener('click', () => { gate('v-login'); $('lu').focus(); });

$('f-login').addEventListener('submit', e => {
  e.preventDefault();
  busy($('lb'), async () => {
    $('le').textContent = '';
    const email = toEmail($('lu').value), pw = $('lp').value;
    if (!$('lu').value.trim() || !pw) { $('le').textContent = 'Enter your username and password.'; return; }
    if (!email) { $('le').textContent = 'That username/email or password is not right.'; return; }
    const { error } = await sb.auth.signInWithPassword({ email, password: pw });
    $('lp').value = '';
    if (error) { $('le').textContent = friendly(error); return; }
    await enter();
  });
});

$('f-forgot').addEventListener('submit', e => {
  e.preventDefault();
  busy($('fb'), async () => {
    $('fe').textContent = '';
    const email = toEmail($('fu').value);
    if (!$('fu').value.trim()) { $('fe').textContent = 'Enter your username or email.'; return; }
    if (DEMO) { $('fe').textContent = 'Reset emails start working once the database is connected. For now, ask your website team.'; return; }
    if (email) {
      const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname });
      if (error && /rate limit|too many/i.test(error.message)) { $('fe').textContent = friendly(error); return; }
    }
    $('f-forgot').hidden = true; $('fok').hidden = false; // same message either way, so accounts can't be guessed
  });
});

$('f-reset').addEventListener('submit', e => {
  e.preventDefault();
  busy($('rb'), async () => {
    const a = $('rp').value, b = $('rp2').value; $('re').textContent = '';
    if (a.length < 8) { $('re').textContent = 'Use at least 8 characters.'; return; }
    if (a !== b) { $('re').textContent = 'The two passwords do not match.'; return; }
    const { error } = await sb.auth.updateUser({ password: a });
    $('rp').value = $('rp2').value = '';
    if (error) { $('re').textContent = friendly(error); return; }
    recovering = false; history.replaceState(null, '', location.pathname);
    toast('Password saved.'); await enter();
  });
});

sb.auth.onAuthStateChange(ev => { if (ev === 'PASSWORD_RECOVERY') { recovering = true; gate('v-reset'); } });

$('signout').addEventListener('click', async () => { await sb.auth.signOut(); location.reload(); });

/* ---------- app ---------- */
const TABS = [['analytics', 'Sales'], ['traffic', 'Traffic'], ['orders', 'Orders'], ['products', 'Cookies'], ['site', 'Shop settings'], ['reviews', 'Reviews'], ['account', 'Account']];
const D = { products: [], settings: null, reviews: [], orders: [], stats: null, days: 30 };
let started = false;

async function enter() {
  const { data: { session } } = await sb.auth.getSession();
  if (!session) { gate('v-login'); return; }
  if (recovering) { gate('v-reset'); return; }
  const { data: isAdmin, error } = await sb.rpc('is_admin');
  if (error || !isAdmin) { await sb.auth.signOut(); gate('v-login'); $('le').textContent = 'This account is not an admin for this shop.'; return; }
  $('gate').hidden = true; $('app').hidden = false;
  $('ac-who').textContent = 'Signed in as ' + (session.user.email || '');
  if (!started) { started = true; buildTabs(); }
  await loadAll();
  showTab(TABS.some(t => t[0] === sessionStorage.getItem('kz-tab')) ? sessionStorage.getItem('kz-tab') : 'analytics');
}

function buildTabs() {
  const nav = $('tabs');
  TABS.forEach(([k, label]) => nav.append(h('button', { type: 'button', role: 'tab', id: 't-' + k, 'aria-controls': 'p-' + k, onclick: () => showTab(k) }, label)));
  nav.addEventListener('keydown', e => {
    if (!['ArrowRight', 'ArrowLeft'].includes(e.key)) return;
    const i = TABS.findIndex(t => 't-' + t[0] === document.activeElement.id); if (i < 0) return;
    const n = TABS[(i + (e.key === 'ArrowRight' ? 1 : TABS.length - 1)) % TABS.length][0]; showTab(n); $('t-' + n).focus();
  });
}
function showTab(k) {
  TABS.forEach(([x]) => { $('t-' + x).setAttribute('aria-selected', String(x === k)); $('t-' + x).tabIndex = x === k ? 0 : -1; $('p-' + x).hidden = x !== k; });
  try { sessionStorage.setItem('kz-tab', k); } catch (e) { /* ignore */ }
  ({ analytics: renderAnalytics, traffic: renderTraffic, orders: renderOrders, products: renderProducts, site: renderSite, reviews: renderReviews })[k]?.();
}

async function loadOrders() {
  const all = [];
  for (let from = 0; from < 5000; from += 1000) {
    const { data, error } = await sb.from('orders').select('*').order('created_at', { ascending: false }).range(from, from + 999);
    if (error) throw error;
    all.push(...data); if (data.length < 1000) break;
  }
  D.orders = all;
}
async function loadStats() { const { data, error } = await sb.rpc('view_stats', { p_days: D.days }); if (!error) D.stats = data; }
async function loadAll() {
  try {
    const [p, s, r] = await Promise.all([
      sb.from('products').select('*').order('sort_order').order('created_at'),
      sb.from('settings').select('*').eq('id', 1).single(),
      sb.from('testimonials').select('*').order('sort_order').order('created_at')
    ]);
    if (p.error || s.error || r.error) throw p.error || s.error || r.error;
    D.products = p.data; D.settings = s.data; D.reviews = r.data;
    await Promise.all([loadOrders(), loadStats()]);
  } catch (e) { toast(friendly(e), true); }
}

/* ---------- charts ---------- */
const barList = (box, rows, fmt = v => v, max) => {
  box.replaceChildren();
  if (!rows.length) { box.append(h('p', { class: 'empty', style: 'padding:10px' }, 'No data yet')); return; }
  const m = max || Math.max(...rows.map(r => r[1]), 1);
  const top = Math.max(...rows.map(r => r[1]));
  rows.forEach(([k, v]) => box.append(h('div', { class: 'bar' + (v === top && v > 0 ? ' top' : '') }, h('span', {}, k), h('span', {}, fmt(v)), h('i', {}, h('span', { style: `width:${Math.max(2, v / m * 100)}%` })))));
};
const count = (arr, fn) => { const m = new Map(); arr.forEach(x => { const [k, v] = fn(x); if (k == null) return; m.set(k, (m.get(k) || 0) + v); }); return [...m.entries()].sort((a, b) => b[1] - a[1]); };
const dayKey = d => new Date(d).toLocaleDateString('en-CA', IST);
const pct = (a, b) => b ? Math.round(a / b * 100) : 0;

function renderAnalytics() {
  const rg = $('a-range'); rg.replaceChildren();
  [[7, '7 days'], [30, '30 days'], [90, '90 days'], [365, '1 year']].forEach(([d, l]) => rg.append(h('button', { type: 'button', 'aria-pressed': String(D.days === d), onclick: async () => { D.days = d; await loadStats(); renderAnalytics(); } }, l)));
  $('a-sub').textContent = `Last ${D.days === 365 ? 'year' : D.days + ' days'}, compared with the ${D.days === 365 ? 'year' : D.days + ' days'} before.`;

  const now = Date.now(), span = D.days * 864e5;
  const inRange = D.orders.filter(o => now - new Date(o.created_at) <= span);
  const prev = D.orders.filter(o => { const a = now - new Date(o.created_at); return a > span && a <= 2 * span; });
  const live = arr => arr.filter(o => o.status !== 'cancelled');
  const cur = live(inRange), old = live(prev);
  const rev = arr => arr.reduce((a, o) => a + o.total, 0), jars = arr => arr.reduce((a, o) => a + o.item_count, 0);
  const st = D.stats || { views: 0, visitors: 0, by_ref: [], by_device: [] };
  const chg = (a, b) => { if (!b) return a ? ['New this period', 'up'] : ['', 'flat']; const p = Math.round((a - b) / b * 100); return [`${p >= 0 ? '+' : ''}${p}% vs before`, p > 0 ? 'up' : p < 0 ? 'down' : 'flat']; };
  const k = $('a-kpis'); k.replaceChildren();
  const aov = cur.length ? rev(cur) / cur.length : 0, aovOld = old.length ? rev(old) / old.length : 0;
  [['Orders', cur.length, chg(cur.length, old.length)], ['Sales', rs(rev(cur)), chg(rev(cur), rev(old))], ['Average order', rs(aov), chg(aov, aovOld)],
   ['Jars sold', jars(cur), chg(jars(cur), jars(old))], ['Visitors', st.visitors, ['', 'flat']], ['Visitors who ordered', st.visitors ? pct(cur.length, st.visitors) + '%' : '–', ['Orders ÷ visitors', 'flat']]]
    .forEach(([l, v, [c, cls]]) => k.append(h('div', { class: 'kpi' }, h('span', {}, l), h('b', {}, String(v)), h('small', { class: cls }, c))));

  /* trend */
  const tr = $('a-trend'), ax = $('a-trend-ax'); tr.replaceChildren(); ax.replaceChildren();
  const buckets = D.days <= 30 ? D.days : D.days <= 90 ? 13 : 12, step = span / buckets, vals = Array(buckets).fill(0);
  cur.forEach(o => { const i = buckets - 1 - Math.floor((now - new Date(o.created_at)) / step); if (i >= 0 && i < buckets) vals[i] += o.total; });
  $('a-trend-t').textContent = D.days <= 30 ? 'Sales by day' : D.days <= 90 ? 'Sales by week' : 'Sales by month';
  const mx = Math.max(...vals, 1);
  vals.forEach((v, i) => { const d = new Date(now - (buckets - 1 - i) * step); tr.append(h('div', { style: `height:${v / mx * 100}%`, title: `${d.toLocaleDateString('en-IN', { ...IST, day: 'numeric', month: 'short' })}: ${rs(v)}` })); });
  const f = d => new Date(d).toLocaleDateString('en-IN', { ...IST, day: 'numeric', month: 'short' });
  ax.append(h('span', {}, f(now - span)), h('span', {}, 'Today'));

  /* breakdowns */
  const lines = cur.flatMap(o => (o.items || []).map(it => it));
  const best = count(lines, it => [it.name, it.qty]);
  barList($('a-best'), best.slice(0, 8), v => pl(v, 'jar'));
  const dows = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const dowOf = o => new Date(new Date(o.created_at).toLocaleString('en-US', IST)).getDay();
  const hourOf = o => new Date(new Date(o.created_at).toLocaleString('en-US', IST)).getHours();
  const dow = dows.map((d, i) => [d, cur.filter(o => dowOf(o) === i).length]);
  barList($('a-dow'), cur.length ? dow : [], v => pl(v, 'order'));
  const slots = [['Morning (6–12)', 6, 12], ['Afternoon (12–4)', 12, 16], ['Evening (4–8)', 16, 20], ['Night (8–12)', 20, 24], ['Late night (12–6)', 0, 6]];
  barList($('a-hour'), cur.length ? slots.map(([l, a, b]) => [l, cur.filter(o => { const x = hourOf(o); return x >= a && x < b; }).length]) : [], v => pl(v, 'order'));
  barList($('a-area'), count(cur.filter(o => o.area), o => [o.area.trim().replace(/\b\w/g, c => c.toUpperCase()), 1]).slice(0, 8), v => pl(v, 'order'));
  const geoOrders = cur.filter(o => o.region);
  const stSales = new Map(); geoOrders.forEach(o => { const x = stSales.get(o.region) || [0, 0]; x[0]++; x[1] += o.total; stSales.set(o.region, x); });
  barList($('a-state'), [...stSales].sort((a, b) => b[1][1] - a[1][1]).slice(0, 10).map(([k, [n, t]]) => [`${k} · ${pl(n, 'order')}`, t]), rs);
  const ctSales = new Map(); geoOrders.filter(o => o.city).forEach(o => { const k = `${o.city}, ${o.region}`; ctSales.set(k, (ctSales.get(k) || 0) + o.total); });
  barList($('a-city'), [...ctSales].sort((a, b) => b[1] - a[1]).slice(0, 8), rs);
  barList($('a-status'), cur.length || inRange.length ? STATUSES.map(([s, l]) => [l, inRange.filter(o => o.status === s).length]) : [], v => pl(v, 'order'));

  /* ideas */
  const S = [];
  const add = (title, text, hi) => S.push([title, text, hi]);
  const pending = D.orders.filter(o => o.status === 'new' && now - new Date(o.created_at) > 864e5);
  if (pending.length) add(`${pending.length} order${pending.length > 1 ? 's are' : ' is'} still marked New`, 'Check WhatsApp and mark each one Confirmed or Cancelled. Quick replies win repeat customers, and it keeps these numbers accurate.', true);
  if (!cur.length) {
    add('Get the first orders flowing', 'Put the website link in the Instagram bio and WhatsApp Business profile, and share it in your status with a photo of a fresh batch. Every order placed through the site will show up here.', true);
  } else {
    const totalJars = best.reduce((a, b) => a + b[1], 0);
    if (best[0] && totalJars >= 5 && best[0][1] / totalJars >= .3) add(`${best[0][0]} is your star`, `It makes up ${pct(best[0][1], totalJars)}% of jars sold. Keep it in stock, show it first on social media, and try a bigger family pack of it.`, true);
    const sold = new Set(best.map(b => b[0]));
    const idle = D.products.filter(p => p.available && !sold.has(p.name));
    if (idle.length && cur.length >= 8) add(`${idle.length === 1 ? idle[0].name + ' has' : idle.length + ' cookies have'} not sold in this period`, `${idle.slice(0, 3).map(p => p.name).join(', ')}${idle.length > 3 ? '…' : ''}. Try a tasting sampler with a best seller, a fresh photo, or retire slow flavours to keep baking simple.`);
    const avgJars = jars(cur) / cur.length;
    if (avgJars < 2) add('Lift the order size with a combo', `Customers buy ${avgJars.toFixed(1)} jars per order on average. A “Pick any 3” price (for example, a small saving on 3 jars) usually nudges people to add one more.`, true);
    else add('Customers already buy in bundles', `They take ${avgJars.toFixed(1)} jars per order. A monthly “cookie subscription” for school snacks could turn that into regular income.`);
    const topD = [...dow].sort((a, b) => b[1] - a[1])[0];
    const topH = slots.map(([l, a, b]) => [l, cur.filter(o => { const x = hourOf(o); return x >= a && x < b; }).length]).sort((a, b) => b[1] - a[1])[0];
    const full = { Sun: 'Sundays', Mon: 'Mondays', Tue: 'Tuesdays', Wed: 'Wednesdays', Thu: 'Thursdays', Fri: 'Fridays', Sat: 'Saturdays' };
    if (cur.length >= 5) add(`Most orders come on ${full[topD[0]]}, and in the ${topH[0].split(' (')[0].toLowerCase()}`, `Post on Instagram and WhatsApp status a few hours before that time to catch parents when they are planning snacks.`);
    const areas = count(cur.filter(o => o.area), o => [o.area.trim().toLowerCase(), 1]);
    if (areas[0] && areas[0][1] >= 3 && areas[0][1] / cur.length >= .3) add(`${areas[0][0].replace(/\b\w/g, c => c.toUpperCase())} loves you`, `${pct(areas[0][1], cur.length)}% of orders come from there. A fixed delivery day for that area saves trips, and local parent and society WhatsApp groups there are worth reaching.`);
    const reps = count(cur.filter(o => o.customer_name), o => [(o.customer_name + '|' + o.area).toLowerCase(), 1]).filter(x => x[1] > 1);
    if (reps.length) add(`${reps.length} customer${reps.length > 1 ? 's' : ''} ordered more than once`, 'Send them a thank-you note and a small refer-a-friend offer. Happy repeat parents are the best way to reach new ones.');
    const canc = inRange.filter(o => o.status === 'cancelled').length;
    if (inRange.length >= 6 && canc / inRange.length > .2) add('Many orders end up cancelled', `${pct(canc, inRange.length)}% were cancelled. Write the reason in each order's note; if it's delivery area or timing, say so clearly on the site.`);
    const c = chg(rev(cur), rev(old));
    if (old.length >= 3 && c[1] === 'down') add('Sales dipped compared with before', 'Announce something new: a festive flavour, a limited batch or a school-snack box. A fresh reason to order usually brings people back.', true);
    if (old.length >= 3 && c[1] === 'up') add('Sales are growing', 'Whatever you did this period is working. Keep the same posting rhythm, and make sure baking capacity keeps up.');
  }
  if (geoOrders.length >= 5) {
    const top = [...stSales].sort((a, b) => b[1][1] - a[1][1])[0];
    if (top && top[1][0] / geoOrders.length >= .4) add(`${top[0]} gives you ${pct(top[1][0], geoOrders.length)}% of orders`, `That's your home market. Local parent groups, school WhatsApp groups and Instagram location tags there are the cheapest way to grow.`);
    const vis = new Map((st.by_state || []).map(r => [r.k, r.n])), rate = cur.length / Math.max(1, st.visitors || 0);
    const gap = [...vis].filter(([k, n]) => n >= 20 && ((stSales.get(k) || [0])[0] / n) < rate / 2).sort((a, b) => b[1] - a[1])[0];
    if (gap) add(`Many visitors from ${gap[0]}, but few orders`, `${pl(gap[1], 'visitor')} came from ${gap[0]} but only ${pl((stSales.get(gap[0]) || [0])[0], 'order')} came in. If you deliver or ship there, say so clearly on the site; if not, a note saves people the disappointment.`, true);
  }
  if (st.visitors >= 30 && cur.length / st.visitors < .03) add('Many people look but don’t order', `Only ${pct(cur.length, st.visitors)}% of visitors ordered. A first-order offer, a clear line about delivery areas, and recent reviews near the top usually help.`, true);
  const refs = st.by_ref || [], insta = refs.filter(r => /instagram/.test(r.k)).reduce((a, r) => a + r.n, 0), allV = refs.reduce((a, r) => a + r.n, 0);
  if (allV >= 20 && insta / allV >= .4) add('Instagram brings most visitors', `${pct(insta, allV)}% of visits come from Instagram. Use link stickers on stories and pin a post that shows the price and how to order.`);
  else if (allV >= 20 && insta / allV < .1) add('Instagram is barely sending visitors', 'Add the website link to the Instagram bio and to stories with a link sticker, so followers can order in one tap.');
  const box = $('a-sugg'); box.replaceChildren();
  S.sort((a, b) => (b[2] ? 1 : 0) - (a[2] ? 1 : 0));
  S.slice(0, 7).forEach(([t, x, hi], i) => box.append(h('div', { class: 'sg' + (hi ? ' hi' : '') }, h('em', {}, String(i + 1)), h('div', {}, h('h4', {}, t), h('p', {}, x)))));
}

/* ---------- traffic ---------- */
const LINKS = [['instagram-bio', 'Instagram bio link'], ['instagram-story', 'Instagram story link sticker'], ['instagram-dm', 'Instagram DM replies'], ['whatsapp-status', 'WhatsApp status'], ['whatsapp-chat', 'WhatsApp chats and groups'], ['google-profile', 'Google Business Profile']];
const sourceName = k => {
  const t = LINKS.find(l => l[0] === k); if (t) return t[1];
  if (k === 'direct') return 'Direct, WhatsApp or typed in';
  if (/instagram/.test(k)) return 'Instagram';
  if (/facebook|fb\./.test(k)) return 'Facebook';
  if (/google/.test(k)) return 'Google search';
  if (/whatsapp|wa\.me/.test(k)) return 'WhatsApp';
  if (/youtube/.test(k)) return 'YouTube';
  return k;
};
const shopUrl = () => new URL('../', location.href).href;
let geoState = '';
function renderGeo(st) {
  const states = st.by_state || [], cities = st.by_city || [];
  $('t-geo-sum').textContent = `India: ${pl(st.india || 0, 'visitor')} · Outside India: ${st.outside || 0} · Location unknown: ${st.unknown || 0}`;
  barList($('t-state'), states.map(r => [r.k, r.n]), v => pl(v, 'visitor'));
  const sel = $('t-city-state'); sel.replaceChildren();
  if (!states.length) { sel.append(h('option', { value: '' }, 'No states yet')); sel.disabled = true; barList($('t-city'), []); return; }
  sel.disabled = false;
  if (!states.some(r => r.k === geoState)) geoState = states[0].k;
  sel.append(h('option', { value: '' }, 'All states'), ...states.map(r => h('option', { value: r.k, selected: r.k === geoState }, r.k)));
  const draw = () => {
    geoState = sel.value;
    const rows = cities.filter(c => !geoState || c.s === geoState).slice(0, 12).map(c => [geoState ? c.k : `${c.k}, ${c.s}`, c.n]);
    barList($('t-city'), rows, v => pl(v, 'visitor'));
  };
  sel.onchange = draw; draw();
}
function renderTraffic() {
  const rg = $('t-range'); rg.replaceChildren();
  [[7, '7 days'], [30, '30 days'], [90, '90 days'], [365, '1 year']].forEach(([d, l]) => rg.append(h('button', { type: 'button', 'aria-pressed': String(D.days === d), onclick: async () => { D.days = d; await loadStats(); renderTraffic(); } }, l)));
  const st = D.stats || {};
  const vis = st.visitors || 0, views = st.views || 0, f = st.funnel || {};
  const chg = (a, b) => { if (!b) return a ? ['New this period', 'up'] : ['', 'flat']; const p = Math.round((a - b) / b * 100); return [`${p >= 0 ? '+' : ''}${p}% vs before`, p > 0 ? 'up' : p < 0 ? 'down' : 'flat']; };
  const k = $('t-kpis'); k.replaceChildren();
  [['Visitors', vis, chg(vis, st.prev_visitors || 0)], ['Page views', views, chg(views, st.prev_views || 0)],
   ['Came back again', vis ? pct(st.returning || 0, vis) + '%' : '–', [pl(st.returning || 0, 'returning visitor'), 'flat']],
   ['Added a cookie', vis ? pct(f.added || 0, vis) + '%' : '–', [pl(f.added || 0, 'visitor'), 'flat']],
   ['Sent an order', vis ? pct(f.sent || 0, vis) + '%' : '–', [pl(f.sent || 0, 'visitor'), 'flat']],
   ['WhatsApp taps', f.whatsapp || 0, ['Header and laddu buttons', 'flat']]]
    .forEach(([l, v, [c, cls]]) => k.append(h('div', { class: 'kpi' }, h('span', {}, l), h('b', {}, String(v)), h('small', { class: cls }, c))));

  /* visitors by day */
  const tr = $('t-trend'), ax = $('t-trend-ax'); tr.replaceChildren(); ax.replaceChildren();
  const now = Date.now(), span = D.days * 864e5, buckets = D.days <= 30 ? D.days : D.days <= 90 ? 13 : 12, step = span / buckets, vals = Array(buckets).fill(0);
  (st.by_day || []).forEach(r => { const t = new Date(r.d + 'T12:00:00+05:30').getTime(); const i = buckets - 1 - Math.floor((now - t) / step); if (i >= 0 && i < buckets) vals[i] += r.n; });
  const mx = Math.max(...vals, 1);
  vals.forEach((v, i) => { const d = new Date(now - (buckets - 1 - i) * step); tr.append(h('div', { style: `height:${v / mx * 100}%`, title: `${d.toLocaleDateString('en-IN', { ...IST, day: 'numeric', month: 'short' })}: ${pl(v, 'visitor')}` })); });
  ax.append(h('span', {}, new Date(now - span).toLocaleDateString('en-IN', { ...IST, day: 'numeric', month: 'short' })), h('span', {}, 'Today'));

  barList($('t-funnel'), vis ? [['Visited the website', vis], ['Added a cookie to the jar', f.added || 0], ['Opened the cookie jar', f.opened || 0], ['Sent an order on WhatsApp', f.sent || 0]] : [], v => `${pl(v, 'person')}${vis ? ' · ' + pct(v, vis) + '%' : ''}`, vis);
  barList($('t-ref'), count(st.by_ref || [], r => [sourceName(r.k), r.n]), v => pl(v, 'visit'));
  renderGeo(st);
  barList($('t-added'), (st.top_added || []).map(r => [r.k, r.n]), v => pl(v, 'time'));
  const slots = [['Morning (6–12)', 6, 12], ['Afternoon (12–4)', 12, 16], ['Evening (4–8)', 16, 20], ['Night (8–12)', 20, 24], ['Late night (12–6)', 0, 6]];
  const hrs = st.by_hour || [];
  barList($('t-hours'), hrs.length ? slots.map(([l, a, b]) => [l, hrs.filter(x => x.h >= a && x.h < b).reduce((s, x) => s + x.n, 0)]) : [], v => pl(v, 'visit'));
  barList($('t-dev'), (st.by_device || []).map(r => [r.k[0].toUpperCase() + r.k.slice(1), r.n]), v => pl(v, 'visit'));

  /* plain-language takeaways */
  const ins = $('t-ins'); ins.replaceChildren();
  const tips = [];
  const refs = count(st.by_ref || [], r => [sourceName(r.k), r.n]), totalRef = refs.reduce((a, r) => a + r[1], 0);
  if (!vis) tips.push(['No visits recorded yet', 'Share the website link from the box below in your Instagram bio and WhatsApp status. Visits will appear here within minutes.']);
  else {
    const platform = n => /^Instagram/.test(n) ? 'Instagram' : /^WhatsApp/.test(n) ? 'WhatsApp' : /^Google/.test(n) ? 'Google' : n;
    const plat = count(refs, r => [platform(r[0]), r[1]]);
    if (plat[0] && totalRef) tips.push([`${plat[0][0]} brings the most visitors`, `${pct(plat[0][1], totalRef)}% of visits come from ${plat[0][0] === 'Direct, WhatsApp or typed in' ? 'direct visits' : plat[0][0]}${plat[0][0] === 'Instagram' ? ', counting posts, stories and the bio link' : ''}.`]);
    if (vis >= 20 && (f.added || 0) / vis < .15) tips.push(['Most visitors only look', `Only ${pct(f.added || 0, vis)}% add a cookie. Showing prices in Instagram posts and adding a “Taster pack” can help people decide.`]);
    if ((f.added || 0) >= 5 && (f.sent || 0) / (f.added || 1) < .5) tips.push(['People fill the jar but don’t send', `${pct((f.added || 0) - (f.sent || 0), f.added || 1)}% of people who added a cookie didn’t send the order. Stating delivery areas and charges clearly near the jar usually helps.`]);
  }
  tips.slice(0, 3).forEach(([t, x], i) => ins.append(h('div', { class: 'sg' + (i ? '' : ' hi') }, h('em', {}, String(i + 1)), h('div', {}, h('h4', {}, t), h('p', {}, x)))));

  /* tracked links */
  const lk = $('t-links'); lk.replaceChildren();
  LINKS.forEach(([code, label]) => {
    const url = shopUrl() + '?src=' + code;
    const b = h('button', { class: 'btn ghost sm', type: 'button' }, 'Copy');
    b.addEventListener('click', async () => { try { await navigator.clipboard.writeText(url); toast('Link copied: ' + label); } catch (e) { toast('Copy did not work. Press and hold the link to copy it.', true); } });
    lk.append(h('div', { class: 'lk' }, h('b', {}, label), h('code', {}, url), b));
  });
}

/* ---------- orders ---------- */
let oFilter = 'all';
const oMatches = o => {
  const q = $('o-q').value.trim().toLowerCase();
  if (oFilter !== 'all' && o.status !== oFilter) return false;
  if (!q) return true;
  return [o.ref, o.customer_name, o.area, ...(o.items || []).map(i => i.name)].join(' ').toLowerCase().includes(q);
};
function renderOrders() {
  const f = $('o-f'); f.replaceChildren();
  [['all', 'All'], ...STATUSES].forEach(([k, l]) => f.append(h('button', { type: 'button', 'aria-pressed': String(oFilter === k), onclick: () => { oFilter = k; renderOrders(); } }, l + (k === 'all' ? '' : ` (${D.orders.filter(o => o.status === k).length})`))));
  const list = $('o-list'); list.replaceChildren();
  const rows = D.orders.filter(oMatches);
  if (!rows.length) { list.append(h('p', { class: 'empty' }, D.orders.length ? 'No orders match.' : 'No orders yet. They appear here as soon as a customer taps “Send order on WhatsApp”.')); return; }
  rows.slice(0, 300).forEach(o => {
    const d = new Date(o.created_at);
    const sel = h('select', { 'aria-label': 'Status for order ' + (o.ref || o.id) }, STATUSES.map(([k, l]) => h('option', { value: k, selected: o.status === k }, l)));
    sel.addEventListener('change', async () => {
      const { error } = await sb.from('orders').update({ status: sel.value }).eq('id', o.id);
      if (error) { toast(friendly(error), true); sel.value = o.status; return; }
      o.status = sel.value; card.className = 'oc st-' + o.status; toast('Order marked ' + sel.selectedOptions[0].textContent + '.');
    });
    const note = h('input', { type: 'text', maxlength: 500, placeholder: 'Note (only you see this)', value: o.notes || '', 'aria-label': 'Note' });
    note.addEventListener('change', async () => {
      const { error } = await sb.from('orders').update({ notes: note.value.slice(0, 500) }).eq('id', o.id);
      if (error) { toast(friendly(error), true); return; } o.notes = note.value; toast('Note saved.');
    });
    const del = h('button', { class: 'btn ghost sm', type: 'button' }, 'Delete');
    del.addEventListener('click', async () => {
      if (!await confirmBox('Delete this order?', `Order ${o.ref || '#' + o.id} will be removed from the history and analytics. Use this only for test or duplicate orders.`)) return;
      const { error } = await sb.from('orders').delete().eq('id', o.id);
      if (error) { toast(friendly(error), true); return; }
      D.orders = D.orders.filter(x => x.id !== o.id); renderOrders(); toast('Order deleted.');
    });
    const card = h('article', { class: 'oc st-' + o.status },
      h('div', {}, h('div', { class: 'hd' }, h('b', {}, o.ref || '#' + o.id), h('span', {}, d.toLocaleString('en-IN', { ...IST, day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }))),
        h('ul', {}, (o.items || []).map(it => h('li', {}, `${it.name} × ${it.qty}`))),
        h('div', { class: 'who' }, [o.customer_name, o.area].filter(Boolean).join(' · ') || 'No name given')),
      h('div', { class: 'rt' }, h('b', {}, rs(o.total)), h('span', { class: 'who' }, o.item_count + ' jar' + (o.item_count === 1 ? '' : 's'))),
      h('div', { class: 'act' }, sel, note, del));
    list.append(card);
  });
}
$('o-q').addEventListener('input', () => renderOrders());
$('o-csv').addEventListener('click', () => {
  const q = v => { let s = String(v ?? ''); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return '"' + s.replace(/"/g, '""') + '"'; };
  const rows = [['Order', 'Date (IST)', 'Status', 'Items', 'Jars', 'Total (Rs)', 'Name', 'Area', 'Note', 'Came from', 'State (approx.)', 'City (approx.)']]
    .concat(D.orders.filter(oMatches).map(o => [o.ref || o.id, new Date(o.created_at).toLocaleString('en-IN', IST), o.status, (o.items || []).map(i => `${i.name} x ${i.qty}`).join('; '), o.item_count, o.total, o.customer_name, o.area, o.notes, o.source, o.region || '', o.city || '']));
  const blob = new Blob(['\ufeff' + rows.map(r => r.map(q).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' });
  const a = h('a', { style: 'display:none', href: URL.createObjectURL(blob), download: `kidzy-orders-${new Date().toLocaleDateString('en-CA', IST)}.csv` });
  a.textContent = 'Download CSV'; document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
});

/* ---------- photo size guide ---------- */
const GUIDE = {
  cookie:       { shape: 'Landscape, 4:3', w: 1200, h: 900, mw: 640, mh: 480, note: 'Keep the cookies in the middle; the corners may be trimmed on phones.' },
  hero_image:   { shape: 'Square, 1:1', w: 1200, h: 1200, mw: 640, mh: 640, note: 'Shown in a rounded frame, so keep faces and cookies in the centre.' },
  story_image:  { shape: 'Portrait, 4:5', w: 960, h: 1200, mw: 512, mh: 640, note: 'Taller than wide works best here.' },
  story_image2: { shape: 'Landscape, 4:3', w: 800, h: 600, mw: 480, mh: 360, note: 'Shown small, overlapping the main story photo.' },
  why_image:    { shape: 'Square, 1:1', w: 1200, h: 1200, mw: 640, mh: 640, note: 'Shown next to the “Why parents choose us” list.' },
  laddus_image: { shape: 'Landscape, 4:3', w: 1200, h: 900, mw: 640, mh: 480, note: 'Fills the left half of the laddu section.' }
};
const cm = px => (px / 300 * 2.54).toFixed(1);
function guide(kind) {
  const g = GUIDE[kind], id = 'tip-' + kind + '-' + Math.random().toString(36).slice(2, 7);
  const btn = h('button', { type: 'button', 'aria-describedby': id, 'aria-label': 'Photo size guide' }, 'ⓘ Size guide');
  const wrap = h('span', { class: 'pg' }, btn, h('div', { class: 'tip', role: 'tooltip', id },
    h('b', {}, 'Photo size guide'),
    h('ul', {},
      h('li', {}, 'File size: under 2 MB is best. Up to 25 MB is accepted and shrunk automatically.'),
      h('li', {}, 'Shape: ' + g.shape),
      h('li', {}, `Recommended: ${g.w} × ${g.h} pixels (at least ${g.mw} × ${g.mh}).`),
      h('li', {}, `In centimetres: about ${cm(g.w)} × ${cm(g.h)} cm at print quality (300 dpi).`),
      h('li', {}, 'Format: JPG, PNG or WebP.'),
      h('li', {}, g.note))));
  const tip = wrap.lastChild;
  const place = () => { if (getComputedStyle(tip).display === 'none') { requestAnimationFrame(() => getComputedStyle(tip).display !== 'none' && place()); return; } tip.style.left = '0px'; wrap.classList.remove('below'); const hb = (document.querySelector('.top')?.getBoundingClientRect().bottom || 0) + 8; if (tip.getBoundingClientRect().top < hb) wrap.classList.add('below'); const r = tip.getBoundingClientRect(); const over = r.right - (document.documentElement.clientWidth - 12); if (over > 0) tip.style.left = -Math.min(over, wrap.getBoundingClientRect().left - 12) + 'px'; tip.style.setProperty('--arrow', (wrap.getBoundingClientRect().left - tip.getBoundingClientRect().left + 14) + 'px'); };
  wrap.place = place;
  btn.addEventListener('click', e => { e.stopPropagation(); place(); wrap.classList.toggle('open'); });
  btn.addEventListener('focus', place);
  document.addEventListener('click', () => wrap.classList.remove('open'));
  wrap.addEventListener('keydown', e => { if (e.key === 'Escape') { wrap.classList.remove('open'); btn.blur(); } });
  return wrap;
}
const shortHint = kind => { const g = GUIDE[kind]; return `Best: ${g.w} × ${g.h} px (${cm(g.w)} × ${cm(g.h)} cm), under 2 MB. JPG, PNG or WebP.`; };
async function checkSize(file, kind, out) {
  out.textContent = '';
  try {
    const b = await createImageBitmap(file), g = GUIDE[kind];
    const notes = [];
    if (Math.max(b.width, b.height) < Math.max(g.mw, g.mh)) notes.push(`This photo is small (${b.width} × ${b.height} px) and may look blurry. Aim for at least ${g.mw} × ${g.mh} px.`);
    if (file.size > 25 * 1024 * 1024) notes.push(`This file is ${(file.size / 1048576).toFixed(1)} MB, over the 25 MB limit. Please pick a smaller photo.`);
    out.textContent = notes.join(' ');
  } catch (e) { out.textContent = 'This file could not be read as a photo.'; }
}

/* ---------- photo upload ---------- */
async function uploadPhoto(file, prefix) {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type)) throw new Error('Please choose a JPG, PNG or WebP photo.');
  if (file.size > 25 * 1024 * 1024) throw new Error('That photo is too large (over 25 MB).');
  if (DEMO) return URL.createObjectURL(file);
  const bmp = await createImageBitmap(file);
  const sc = Math.min(1, 1400 / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas'); c.width = Math.round(bmp.width * sc); c.height = Math.round(bmp.height * sc);
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  let blob = await new Promise(r => c.toBlob(r, 'image/webp', .82));
  let type = 'image/webp', ext = 'webp';
  if (!blob || blob.type !== 'image/webp') { blob = await new Promise(r => c.toBlob(r, 'image/jpeg', .85)); type = 'image/jpeg'; ext = 'jpg'; }
  const rid = crypto.randomUUID ? crypto.randomUUID() : [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, '0')).join('');
  const name = `${prefix}-${rid}.${ext}`;
  const { error } = await sb.storage.from('photos').upload(name, blob, { contentType: type, cacheControl: '31536000', upsert: false });
  if (error) throw error;
  return sb.storage.from('photos').getPublicUrl(name).data.publicUrl;
}
const preview = (input, img, ph) => input.addEventListener('change', () => { const f = input.files[0]; if (!f) return; img.src = URL.createObjectURL(f); img.hidden = false; if (ph) ph.hidden = true; });

/* ---------- products ---------- */
let editing = null;
const pfGuide = guide('cookie'); $('pf-phl').append(pfGuide);
$('pf-photo').addEventListener('pointerenter', () => pfGuide.place());
$('pf-hint').textContent = shortHint('cookie');
const pfWarn = h('p', { class: 'warn', role: 'status' }); $('pf-hint').after(pfWarn);
$('pf-file').addEventListener('change', () => { const f = $('pf-file').files[0]; if (f) checkSize(f, 'cookie', pfWarn); else pfWarn.textContent = ''; });
$('pf-cats').append(...CATS.map(([k, l]) => h('label', { class: 'tog' }, h('input', { type: 'checkbox', value: k, id: 'pc-' + k }), l)));
preview($('pf-file'), $('pf-img'), $('pf-noimg'));
function renderProducts() {
  const list = $('pr-list'); list.replaceChildren();
  if (!D.products.length) list.append(h('p', { class: 'empty' }, 'No cookies yet. Add your first one.'));
  D.products.forEach((p, i) => {
    const u = imgUrl(p.image);
    const stock = h('label', { class: 'tog', style: 'min-height:40px;font-size:14px' }, h('input', { type: 'checkbox', checked: p.available }), 'In stock');
    stock.firstChild.addEventListener('change', async e => {
      const v = e.target.checked; const { error } = await sb.from('products').update({ available: v }).eq('id', p.id);
      if (error) { toast(friendly(error), true); e.target.checked = !v; return; } p.available = v; renderProducts(); toast(v ? `${p.name} is back in stock.` : `${p.name} marked sold out.`);
    });
    list.append(h('div', { class: 'pc' },
      u ? h('img', { src: u, alt: '' }) : h('span', { class: 'noimg' }),
      h('div', {}, h('b', {}, p.name), h('small', {}, `${rs(p.price)} · ${p.weight}`), p.available ? null : h('div', { class: 'out' }, 'Sold out')),
      h('div', { class: 'bt' }, stock,
        h('button', { class: 'ib', type: 'button', 'aria-label': 'Move up', disabled: i === 0, onclick: () => move(i, -1) }, '↑'),
        h('button', { class: 'ib', type: 'button', 'aria-label': 'Move down', disabled: i === D.products.length - 1, onclick: () => move(i, 1) }, '↓'),
        h('button', { class: 'btn ghost sm', type: 'button', onclick: () => openProduct(p) }, 'Edit'),
        h('button', { class: 'btn ghost sm', type: 'button', onclick: () => delProduct(p) }, 'Delete'))));
  });
}
async function move(i, d) {
  const a = D.products[i], b = D.products[i + d]; if (!b) return;
  D.products[i] = b; D.products[i + d] = a;
  const upd = D.products.map((p, n) => ({ id: p.id, n: n + 1 })).filter(x => D.products.find(p => p.id === x.id).sort_order !== x.n);
  for (const x of upd) { const { error } = await sb.from('products').update({ sort_order: x.n }).eq('id', x.id); if (error) { toast(friendly(error), true); break; } D.products.find(p => p.id === x.id).sort_order = x.n; }
  renderProducts();
}
function openProduct(p) {
  editing = p || null;
  $('pr-ft').textContent = p ? 'Edit ' + p.name : 'Add a cookie';
  $('pf-name').value = p?.name || ''; $('pf-price').value = p?.price || ''; $('pf-tag').value = p?.tagline || '';
  $('pf-w').value = p?.weight || '250 g · 750 ml jar'; $('pf-ing').value = (p?.ingredients || []).join(', ');
  CATS.forEach(([k]) => $('pc-' + k).checked = (p?.categories || []).includes(k));
  $('pf-av').checked = p ? p.available : true; $('pf-file').value = ''; $('pf-err').textContent = ''; pfWarn.textContent = '';
  const u = imgUrl(p?.image); $('pf-img').hidden = !u; $('pf-noimg').hidden = !!u; if (u) $('pf-img').src = u;
  $('pr-form').hidden = false;
  const top = $('pr-form').getBoundingClientRect().top + scrollY - document.querySelector('.top').offsetHeight - 12;
  scrollTo({ top, behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); $('pf-name').focus({ preventScroll: true });
}
$('pr-add').addEventListener('click', () => openProduct(null));
$('pf-cancel').addEventListener('click', () => { $('pr-form').hidden = true; editing = null; });
$('pr-form').addEventListener('submit', e => {
  e.preventDefault();
  busy($('pf-save'), async () => {
    const err = $('pf-err'); err.textContent = '';
    const name = $('pf-name').value.trim(), price = Number($('pf-price').value);
    if (!name) { err.textContent = 'Give the cookie a name.'; return; }
    if (!Number.isInteger(price) || price < 1 || price > 100000) { err.textContent = 'Price must be a whole number of rupees.'; return; }
    const row = {
      name: name.slice(0, 80), price, tagline: $('pf-tag').value.trim().slice(0, 120), weight: $('pf-w').value.trim().slice(0, 40) || '250 g',
      ingredients: $('pf-ing').value.split(',').map(s => s.trim().slice(0, 30)).filter(Boolean).slice(0, 16),
      categories: CATS.map(c => c[0]).filter(k => $('pc-' + k).checked), available: $('pf-av').checked
    };
    try {
      if ($('pf-file').files[0]) row.image = await uploadPhoto($('pf-file').files[0], 'cookie');
      if (editing) {
        const { data, error } = await sb.from('products').update(row).eq('id', editing.id).select().single(); if (error) throw error;
        Object.assign(editing, data);
      } else {
        row.sort_order = (D.products.reduce((m, p) => Math.max(m, p.sort_order), 0)) + 1;
        const { data, error } = await sb.from('products').insert(row).select().single(); if (error) throw error;
        D.products.push(data);
      }
    } catch (x) { err.textContent = x.message && /photo/.test(x.message) ? x.message : friendly(x); return; }
    $('pr-form').hidden = true; editing = null; renderProducts(); toast('Saved. The shop is updated.');
  });
});
async function delProduct(p) {
  if (!await confirmBox(`Delete ${p.name}?`, 'It will disappear from the shop. Past orders keep their details. To hide it for a while instead, untick “In stock”.')) return;
  const { error } = await sb.from('products').delete().eq('id', p.id);
  if (error) { toast(friendly(error), true); return; }
  D.products = D.products.filter(x => x.id !== p.id); renderProducts(); toast('Cookie deleted.');
}

/* ---------- shop settings ---------- */
const IMG_FIELDS = [['hero_image', 'Top banner photo'], ['story_image', 'Our story photo'], ['story_image2', 'Our story small photo'], ['why_image', 'Why parents choose us photo'], ['laddus_image', 'Laddu section photo']];
function renderSite() {
  const s = D.settings; if (!s) return;
  $('s-wa').value = s.whatsapp; $('s-email').value = s.email || ''; $('s-open').checked = s.ordering_open; $('s-notice').value = s.notice;
  $('s-lshow').checked = s.laddus_show; $('s-lt').value = s.laddus_title; $('s-lx').value = s.laddus_text; $('s-rc').value = s.reset_contact;
  const box = $('s-imgs'); box.replaceChildren();
  IMG_FIELDS.forEach(([k, l]) => {
    const u = imgUrl(s[k]);
    const img = h('img', { alt: '', hidden: !u, src: u || null }), ph = h('span', { class: 'noimg', hidden: !!u });
    const inp = h('input', { type: 'file', accept: 'image/jpeg,image/png,image/webp', id: 'si-' + k });
    const warn = h('p', { class: 'warn', role: 'status' });
    preview(inp, img, ph);
    inp.addEventListener('change', () => { const f = inp.files[0]; if (f) checkSize(f, k, warn); else warn.textContent = ''; });
    const gd = guide(k);
    box.append(h('div', { class: 'phw', onpointerenter: () => gd.place() }, h('div', { class: 'phl' }, h('label', { for: 'si-' + k, style: 'margin:0' }, l), gd),
      h('div', { class: 'imgf' }, img, ph, h('div', {}, inp, h('p', { class: 'hint', style: 'margin-top:6px' }, shortHint(k)), warn))));
  });
}
$('s-form').addEventListener('submit', e => {
  e.preventDefault();
  busy($('s-save'), async () => {
    const err = $('s-err'); err.textContent = '';
    const wa = $('s-wa').value.replace(/\D/g, '');
    if (!/^[0-9]{10,15}$/.test(wa)) { err.textContent = 'WhatsApp number must be 10 to 15 digits, with country code (e.g. 91…).'; return; }
    const em = $('s-email').value.trim().toLowerCase();
    if (em && !/^[^@\s<>"']+@[^@\s<>"']+\.[a-z]{2,}$/.test(em)) { err.textContent = 'That email address does not look right.'; return; }
    const row = { whatsapp: wa, email: em, ordering_open: $('s-open').checked, notice: $('s-notice').value.trim().slice(0, 160), laddus_show: $('s-lshow').checked,
      laddus_title: $('s-lt').value.trim().slice(0, 80), laddus_text: $('s-lx').value.trim().slice(0, 400), reset_contact: $('s-rc').value.trim().slice(0, 80), updated_at: new Date().toISOString() };
    try {
      for (const [k] of IMG_FIELDS) { const f = $('si-' + k).files[0]; if (f) row[k] = await uploadPhoto(f, k.replace('_', '-')); }
      const { data, error } = await sb.from('settings').update(row).eq('id', 1).select().single(); if (error) throw error;
      D.settings = data;
    } catch (x) { err.textContent = x.message && /photo/.test(x.message) ? x.message : friendly(x); return; }
    renderSite(); toast('Settings saved. The shop is updated.');
  });
});

/* ---------- reviews ---------- */
function renderReviews() {
  const list = $('r-list'); list.replaceChildren();
  if (!D.reviews.length) list.append(h('p', { class: 'empty' }, 'No reviews yet. When there are none, the reviews section is hidden on the shop.'));
  D.reviews.forEach(r => list.append(reviewCard(r)));
}
function reviewCard(r) {
  const q = h('textarea', { maxlength: 500, 'aria-label': 'What they said' }); q.value = r?.quote || '';
  const f = h('input', { type: 'text', maxlength: 60, placeholder: 'Shown as, e.g. A mom, on WhatsApp', 'aria-label': 'Shown as', value: r?.from_label || '' });
  const save = h('button', { class: 'btn sm', type: 'button' }, 'Save');
  const del = h('button', { class: 'btn ghost sm', type: 'button' }, r ? 'Delete' : 'Cancel');
  const card = h('div', { class: 'rc' }, q, f, h('div', { class: 'bt' }, save, del));
  save.addEventListener('click', () => busy(save, async () => {
    const row = { quote: q.value.trim().slice(0, 500), from_label: f.value.trim().slice(0, 60) };
    if (!row.quote) { toast('Write what they said first.', true); return; }
    if (r) { const { error } = await sb.from('testimonials').update(row).eq('id', r.id); if (error) { toast(friendly(error), true); return; } Object.assign(r, row); }
    else { row.sort_order = D.reviews.reduce((m, x) => Math.max(m, x.sort_order), 0) + 1; const { data, error } = await sb.from('testimonials').insert(row).select().single(); if (error) { toast(friendly(error), true); return; } D.reviews.push(data); renderReviews(); }
    toast('Review saved.');
  }));
  del.addEventListener('click', async () => {
    if (!r) { card.remove(); return; }
    if (!await confirmBox('Delete this review?', 'It will be removed from the shop.')) return;
    const { error } = await sb.from('testimonials').delete().eq('id', r.id); if (error) { toast(friendly(error), true); return; }
    D.reviews = D.reviews.filter(x => x.id !== r.id); renderReviews(); toast('Review deleted.');
  });
  return card;
}
$('r-add').addEventListener('click', () => { const c = reviewCard(null); $('r-list').querySelector('.empty')?.remove(); $('r-list').prepend(c); c.querySelector('textarea').focus(); });

/* ---------- account ---------- */
$('ac-pw').addEventListener('submit', e => {
  e.preventDefault(); const b = e.target.querySelector('button');
  busy(b, async () => {
    const a = $('ac-p1').value, c = $('ac-p2').value; $('ac-pe').textContent = '';
    if (a.length < 8) { $('ac-pe').textContent = 'Use at least 8 characters.'; return; }
    if (a !== c) { $('ac-pe').textContent = 'The two passwords do not match.'; return; }
    const { error } = await sb.auth.updateUser({ password: a }); $('ac-p1').value = $('ac-p2').value = '';
    if (error) { $('ac-pe').textContent = friendly(error); return; } toast('Password changed.');
  });
});
$('ac-em').addEventListener('submit', e => {
  e.preventDefault(); const b = e.target.querySelector('button');
  busy(b, async () => {
    const v = $('ac-e').value.trim(); $('ac-ee').textContent = '';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) { $('ac-ee').textContent = 'Enter a valid email address.'; return; }
    const { error } = await sb.auth.updateUser({ email: v }, { emailRedirectTo: location.origin + location.pathname });
    if (error) { $('ac-ee').textContent = friendly(error); return; }
    $('ac-e').value = ''; toast('Check the new inbox (and the old one) for a confirmation link.');
  });
});

/* ---------- start ---------- */
const rcName = async () => { try { const { data } = await sb.from('settings').select('reset_contact').eq('id', 1).single(); if (data?.reset_contact) $('rc').textContent = data.reset_contact; } catch (e) { /* ignore */ } };
rcName();
(async () => {
  const { data: { session } } = await sb.auth.getSession();
  if (recovering) { gate('v-reset'); return; }
  if (session) await enter(); else { gate('v-login'); $('lu').focus(); }
})();
})();

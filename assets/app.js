/* Kidzy Nutri Bites — site script.
   All shop content (products, prices, photos, WhatsApp number) comes from
   content/site.json, which the owner edits in the Pages CMS admin panel.
   Everything read from that file is treated as plain text and validated here. */
(() => {
'use strict';
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const MAX_QTY = 20, MAX_FIELD = 60;

/* ---------- validation: never trust the content file blindly ---------- */
const txt = (v, max = 300) => (typeof v === 'string' ? v : '').replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, max);
const CFG = window.KIDZY_CONFIG || {};
const SB = /^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(CFG.supabaseUrl || '') && /^(sb_publishable_[\w-]+|ey[\w-]+\.[\w-]+\.[\w-]+)$/.test(CFG.publishableKey || '') ? CFG : null;
const PHOTO_BASE = SB ? SB.supabaseUrl + '/storage/v1/object/public/photos/' : null;
const safeImg = (v, fallback = '') => {
  const raw = txt(v, 300);
  if (PHOTO_BASE && raw.startsWith(PHOTO_BASE)) { const f = raw.slice(PHOTO_BASE.length); return /^[\w\-.]+\.(webp|jpe?g|png)$/i.test(f) && !f.includes('..') ? raw : fallback; }
  const p = raw.replace(/^\/+/, '');
  return /^images\/[\w\-. ]+\.(webp|jpe?g|png)$/i.test(p) && !p.includes('..') ? p : fallback;
};
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const sbHeaders = () => ({ apikey: SB.publishableKey, 'Content-Type': 'application/json' });
const sbGet = path => fetch(SB.supabaseUrl + '/rest/v1/' + path, { headers: sbHeaders(), cache: 'no-store' }).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); });
const sbRpc = (fn, body, keepalive) => fetch(SB.supabaseUrl + '/rest/v1/rpc/' + fn, { method: 'POST', headers: sbHeaders(), body: JSON.stringify(body), keepalive: !!keepalive });
const safeEmail = v => { const e = txt(v, 100).toLowerCase(); return /^[^@\s<>"']+@[^@\s<>"']+\.[a-z]{2,}$/.test(e) ? e : ''; };
const safePhone = v => { const r = String(v ?? ''); if (/[^\d\s+()-]/.test(r)) return ''; const d = r.replace(/\D/g, ''); return d.length >= 10 && d.length <= 15 ? d : ''; };
const safePrice = v => { const n = Number(v); return Number.isFinite(n) && n > 0 && n <= 100000 ? Math.round(n) : null; };
const CATS = ['millet', 'oats', 'choco', 'classic'];
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const fmtPhone = d => d.length === 12 && d.startsWith('91') ? `+91 ${d.slice(2, 7)} ${d.slice(7)}` : '+' + d;

let S = null, P = [], jar = {};
const newRef = () => { const a = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', b = new Uint8Array(5); crypto.getRandomValues(b); return 'KZ-' + [...b].map(x => a[x % a.length]).join(''); };
let orderRef = newRef();
const tagged = (() => { try { const q = new URLSearchParams(location.search); return (q.get('src') || q.get('utm_source') || '').toLowerCase().replace(/[^a-z0-9.-]/g, '').slice(0, 40); } catch (e) { return ''; } })();
const refHost = () => { if (tagged) return tagged; try { const h = document.referrer ? new URL(document.referrer).hostname : ''; return h && h !== location.hostname ? h.replace(/^www\./, '') : ''; } catch (e) { return ''; } };
const wa = t => `https://wa.me/${S.whatsapp}?text=${encodeURIComponent(t)}`;

function clean(raw) {
  const r = raw && typeof raw === 'object' ? raw : {};
  const products = (Array.isArray(r.products) ? r.products : []).slice(0, 60).map((p, i) => ({
    id: typeof p?.id === 'string' && UUID.test(p.id) ? p.id : 'p' + i,
    n: txt(p?.name, 80), t: txt(p?.tagline, 120), p: safePrice(p?.price), w: txt(p?.weight, 40) || '250 g',
    img: safeImg(p?.image, ''),
    i: (Array.isArray(p?.ingredients) ? p.ingredients : []).map(x => txt(x, 30)).filter(Boolean).slice(0, 16),
    f: (Array.isArray(p?.categories) ? p.categories : []).filter(c => CATS.includes(c)),
    ok: p?.available !== false,
    c: ['#d9a15c', '#6b3f2a', '#c9955e', '#e0aa63', '#c08a55', '#e2a24a', '#eaa648', '#b9824c'][i % 8]
  })).filter(p => p.n && p.p);
  const l = r.laddus && typeof r.laddus === 'object' ? r.laddus : {};
  return {
    whatsapp: safePhone(r.whatsapp),
    email: safeEmail(r.email),
    open: r.orderingOpen !== false,
    notice: txt(r.notice, 160),
    imgs: { heroImage: safeImg(r.heroImage), storyImage: safeImg(r.storyImage), storyImage2: safeImg(r.storyImage2), whyImage: safeImg(r.whyImage) },
    products,
    laddus: { show: l.show !== false, title: txt(l.title, 80), text: txt(l.text, 400), image: safeImg(l.image) },
    notes: (Array.isArray(r.testimonials) ? r.testimonials : []).map(n => ({ q: txt(n?.quote, 500), f: txt(n?.from, 60) })).filter(n => n.q).slice(0, 20)
  };
}

/* ---------- static parts ---------- */
const MQ = ['No refined sugar', 'Pure desi cow ghee', 'Millets & oats', 'Dry fruits & seeds', 'No refined oil', 'No preservatives', 'Small fresh batches', 'Jaggery & dates'];
const B = [['No refined sugar', 'Sweetened with jaggery or dates', 'M4 9l8-5 8 5v8l-8 5-8-5Z M4 9l8 5 8-5 M12 14v8'], ['Millets & whole grains', 'Natural grains, nuts and seeds', 'M12 22V8 M12 12c-3 0-5-2-5-5 3 0 5 2 5 5Zm0 0c3 0 5-2 5-5-3 0-5 2-5 5Zm0 5c-3 0-5-2-5-5 3 0 5 2 5 5Zm0 0c3 0 5-2 5-5-3 0-5 2-5 5Z'], ['No refined oil', 'Never any refined oil in our cookies', 'M12 3s6 7 6 11a6 6 0 0 1-12 0c0-4 6-11 6-11Z'], ['Pure cow desi ghee', 'For better health and strength', 'M6 8h12l-1 12H7Z M8 8V5h8v3'], ['Dry fruits & seeds', 'Packed with nutrition', 'M3 12c0-4 4-7 9-7s9 3 9 7-4 7-9 7-9-3-9-7Z'], ['Fresh, small batches', 'Every batch made with care and love', 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Z M8.5 14a4 4 0 0 0 7 0'], ['No preservatives', 'No compromise', 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Z M6 6l12 12'], ['Kids love the taste', 'Parents trust the ingredients', 'M12 20s-8-5-8-11a4 4 0 0 1 8-1 4 4 0 0 1 8 1c0 6-8 11-8 11Z']];
const F = [['all', 'All'], ['millet', 'Millet'], ['oats', 'Oats'], ['choco', 'Chocolatey'], ['classic', 'Classic']];
const NUM = ['Zero', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve'];
const NS = 'http://www.w3.org/2000/svg';
const icon = d => { const s = document.createElementNS(NS, 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('fill', 'none'); s.setAttribute('stroke', 'currentColor'); s.setAttribute('stroke-width', '2'); s.setAttribute('stroke-linecap', 'round'); s.setAttribute('stroke-linejoin', 'round'); s.setAttribute('aria-hidden', 'true'); const p = document.createElementNS(NS, 'path'); p.setAttribute('d', d); s.append(p); return s; };

const mq = $('#mq'); [...MQ, ...MQ].forEach(t => mq.append(el('span', '', t)));
const ben = $('#ben'); B.forEach(b => { const d = el('div', 'rv'), w = el('div'); w.append(el('h3', '', b[0]), el('p', '', b[1])); d.append(icon(b[2]), w); ben.append(d); });
const flt = $('#flt'); F.forEach((f, i) => { const b = el('button', '', f[1]); b.dataset.f = f[0]; b.setAttribute('aria-pressed', String(!i)); flt.append(b); });

/* ---------- render content ---------- */
function renderContent() {
  $$('img[data-k]').forEach(i => { const v = S.imgs[i.dataset.k]; if (v) i.src = v; });
  $$('.phn').forEach(e => e.textContent = S.whatsapp ? fmtPhone(S.whatsapp) : '');
  $$('.em').forEach(a => { a.textContent = S.email; a.href = S.email ? 'mailto:' + S.email + '?subject=' + encodeURIComponent('Kidzy Nutri Bites: feedback / enquiry') : '#'; });
  $$('.emrow').forEach(e => e.hidden = !S.email);
  const nt = $('#notice'); nt.textContent = S.notice; nt.hidden = !S.notice;
  const n = S.products.length; $('#cn').textContent = NUM[n] || n; $('#pcount').dataset.n = n;

  const grid = $('#grid'); grid.replaceChildren();
  if (!n) grid.append(el('p', 'empty', 'New batches coming soon. Message us on WhatsApp to ask what is fresh.'));
  S.products.forEach(p => {
    const a = el('article', 'cd rv' + (p.ok ? '' : ' out')); a.dataset.f = p.f.join(' ');
    const im = el('div', 'im');
    if (p.img) { const g = el('img'); g.src = p.img; g.alt = p.n; g.loading = 'lazy'; im.append(g); }
    im.append(el('span', 'pr', p.ok ? `Rs. ${p.p}` : 'Sold out'));
    const bd = el('div', 'bd'); bd.append(el('h3', '', p.n));
    if (p.t) bd.append(el('p', 'tl', p.t));
    const ing = el('div', 'ing'); p.i.forEach(x => ing.append(el('span', '', x))); bd.append(ing);
    const ft = el('div', 'ft'); ft.append(el('small', '', p.ok ? `Rs. ${p.p} · ${p.w}` : p.w));
    const add = el('button', 'add', p.ok ? 'Add to jar' : 'Sold out'); add.dataset.id = p.id; add.disabled = !p.ok || !S.open;
    ft.append(add); bd.append(ft); a.append(im, bd); grid.append(a);
  });

  const L = S.laddus, lad = $('#lad');
  lad.hidden = !L.show; lad.style.display = L.show ? '' : 'none';
  if (L.title) $('#ladh').textContent = L.title;
  if (L.text) $('#ladp').textContent = L.text;
  if (L.image) $('#ladimg').src = L.image;

  const lv = $('#lv'); lv.replaceChildren();
  S.notes.forEach(x => { const f = el('figure', 'nt'); f.style.margin = '0'; const q = el('q', '', x.q), c = el('figcaption', 'who'); c.append(el('i'), document.createTextNode(x.f)); f.append(q, c); lv.append(f); });
  $('#love').style.display = S.notes.length ? '' : 'none';

  const ok = S.whatsapp && S.open;
  $('#navwa').href = ok ? wa('Hi Kidzy Nutri Bites, I would like to order your cookies. Please share the details.') : '#cookies';
  $('#ladwa').href = S.whatsapp ? wa('Hi Kidzy Nutri Bites, I would like to know about your laddus. Which ones are available this week?') : '#';
  $('#closed').hidden = S.open;

  /* drop jar items that no longer exist or are sold out */
  for (const k of Object.keys(jar)) { const p = byId(k); if (!p || !p.ok) delete jar[k]; else jar[k] = Math.min(MAX_QTY, Math.max(0, jar[k] | 0)); }
  bindCards(); observe(); renderJar();
}

/* ---------- approximate location (country, state, city only) ----------
   Looked up once per browser session from GeoJS, a free service that maps the
   visitor's internet address to an approximate place. The address itself is
   never sent to our database or stored. */
const cleanPlace = v => (typeof v === 'string' ? v : '').replace(/[^A-Za-z .'-]/g, '').replace(/\s+/g, ' ').trim().slice(0, 60);
let GEO = null;
try { GEO = JSON.parse(sessionStorage.getItem('kz-geo') || 'null'); } catch (e) { GEO = null; }
const geoReady = !SB ? Promise.resolve(null) : GEO ? Promise.resolve(GEO) : (() => {
  const ctl = 'AbortController' in window ? new AbortController() : null;
  const t = setTimeout(() => ctl && ctl.abort(), 2500);
  return fetch('https://get.geojs.io/v1/ip/geo.json', { signal: ctl ? ctl.signal : undefined, referrerPolicy: 'no-referrer', credentials: 'omit' })
    .then(r => r.ok ? r.json() : null)
    .then(d => {
      const cc = typeof d?.country_code === 'string' && /^[A-Za-z]{2}$/.test(d.country_code) ? d.country_code.toUpperCase() : '';
      GEO = { c: cc, r: cc === 'IN' ? cleanPlace(d.region) : '', t: cc === 'IN' ? cleanPlace(d.city) : '' };
      try { sessionStorage.setItem('kz-geo', JSON.stringify(GEO)); } catch (e) { /* ignore */ }
      return GEO;
    })
    .catch(() => null)
    .finally(() => clearTimeout(t));
})();
const geoArgs = () => ({ p_country: GEO?.c || '', p_region: GEO?.r || '', p_city: GEO?.t || '' });

/* ---------- visitor id + action tracking (no personal data) ---------- */
let VID = '';
try { VID = localStorage.getItem('kz-v') || ''; if (!VID) { const b = new Uint8Array(12); crypto.getRandomValues(b); VID = [...b].map(x => x.toString(16).padStart(2, '0')).join(''); localStorage.setItem('kz-v', VID); } } catch (e) { VID = ''; }
const track = (kind, product) => { if (SB) sbRpc('log_event', { p_kind: kind, p_product: product && UUID.test(product) ? product : null, p_visitor: VID, p_ref: refHost() }, true).catch(() => {}); };

/* ---------- motion ---------- */
const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: .15 });
function observe() { $$('.rv:not(.in),#sign').forEach((x, i) => { if (x.closest('.grid,.ben,.steps')) x.style.transitionDelay = ((i % 4) * .09) + 's'; io.observe(x); }); }
const co = new IntersectionObserver(es => es.forEach(e => {
  if (!e.isIntersecting) return; co.unobserve(e.target);
  const x = e.target, n = +x.dataset.n || 0, s = x.dataset.s || '', t0 = performance.now();
  const tick = t => { const k = Math.min(1, (t - t0) / 1400); x.textContent = Math.round(n * (1 - (1 - k) ** 3)) + s; if (k < 1) requestAnimationFrame(tick); };
  requestAnimationFrame(tick);
}), { threshold: .6 });
$$('.cnt').forEach(x => co.observe(x));

const h1 = $('#h1');
[...h1.childNodes].forEach(nd => {
  if (nd.nodeType === 3) { const f = document.createDocumentFragment(); nd.textContent.split(/(\s+)/).forEach(w => { if (!w.trim()) f.append(w); else f.append(el('span', 'w', w)); }); nd.replaceWith(f); }
  else nd.classList.add('w');
});
$$('#h1 .w').forEach((w, i) => w.style.transitionDelay = (.08 * i + .1) + 's');
let bt = 0; const lc = $('#lcookie'), bite = setInterval(() => { bt += 22; lc.style.setProperty('--b', Math.min(bt, 44) + 'px'); }, 260);
const start = (now) => { clearInterval(bite); const l = $('#loader'); if (!l) return; l.classList.add('out'); document.body.classList.add('go'); if (now) l.remove(); else setTimeout(() => l.remove(), 1100); };
if (matchMedia('(prefers-reduced-motion:reduce)').matches) start(true); else setTimeout(() => start(false), 1300);

const fl = $$('.fl'), nav = $('#nav');
addEventListener('scroll', () => { const y = scrollY; nav.classList.toggle('solid', y > 30); fl.forEach(f => f.style.transform = `translateY(${y * f.dataset.d * -.12}px)`); }, { passive: true });
$('#art').addEventListener('pointermove', e => { const r = e.currentTarget.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5; fl.forEach(f => f.style.translate = `${x * f.dataset.d * 30}px ${y * f.dataset.d * 30}px`); });

function bindCards() {
  $$('.cd').forEach(c => {
    c.addEventListener('pointermove', e => { if (e.pointerType !== 'mouse') return; const r = c.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5; c.style.transform = `perspective(900px) rotateY(${x * 8}deg) rotateX(${-y * 8}deg) translateY(-6px)`; });
    c.addEventListener('pointerleave', () => c.style.transform = '');
  });
}

flt.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  $$('#flt button').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
  const f = b.dataset.f; $$('.cd').forEach(c => c.classList.toggle('hide', f !== 'all' && !c.dataset.f.split(' ').includes(f)));
});

const lv = $('#lv'), step = d => lv.firstElementChild && lv.scrollBy({ left: d * (lv.firstElementChild.offsetWidth + 24), behavior: 'smooth' });
$('#pv').addEventListener('click', () => step(-1)); $('#nx').addEventListener('click', () => step(1));
lv.tabIndex = 0; lv.addEventListener('keydown', e => { if (e.key === 'ArrowRight') step(1); if (e.key === 'ArrowLeft') step(-1); });

/* ---------- cookie jar ---------- */
const byId = id => P.find(p => p.id === id);
try { const j = JSON.parse(sessionStorage.getItem('kidzy-jar') || '{}'); if (j && typeof j === 'object') jar = j; } catch (e) { jar = {}; }
const save = () => { try { sessionStorage.setItem('kidzy-jar', JSON.stringify(jar)); } catch (e) { /* storage unavailable */ } };

function renderJar() {
  const ids = Object.keys(jar).filter(k => jar[k] > 0 && byId(k));
  const count = ids.reduce((a, k) => a + jar[k], 0), tot = ids.reduce((a, k) => a + jar[k] * byId(k).p, 0);
  $('#jc').textContent = count; $('#tt').textContent = 'Rs. ' + tot.toLocaleString('en-IN');
  const box = $('#items'); box.replaceChildren();
  if (ids.length) $('#thanks').hidden = true;
  if (!ids.length) box.append(el('p', 'empty', 'Your jar is empty. Add a few cookies from the shelf!'));
  ids.forEach(k => {
    const p = byId(k), li = el('div', 'li');
    const g = el('img'); g.alt = ''; if (p.img) g.src = p.img;
    const d = el('div'); d.append(el('b', '', p.n), el('small', '', `Rs. ${p.p} × ${jar[k]} = Rs. ${p.p * jar[k]}`));
    const q = el('div', 'qt');
    const m = el('button', '', '−'); m.dataset.q = k; m.dataset.d = '-1'; m.setAttribute('aria-label', 'One less ' + p.n);
    const pl = el('button', '', '+'); pl.dataset.q = k; pl.dataset.d = '1'; pl.setAttribute('aria-label', 'One more ' + p.n); pl.disabled = jar[k] >= MAX_QTY;
    q.append(m, el('span', '', String(jar[k])), pl); li.append(g, d, q); box.append(li);
  });
  const jf = $('#jfill'); jf.replaceChildren(); let n = 0;
  ids.forEach(k => { for (let i = 0; i < jar[k] && n < 24; i++, n++) {
    const r = n % 4, row = Math.floor(n / 4), x = 33 + r * 28 + (row % 2) * 10, y = 150 - row * 19;
    const c = document.createElementNS(NS, 'circle'); c.setAttribute('cx', x); c.setAttribute('cy', y); c.setAttribute('r', 15); c.setAttribute('fill', byId(k).c); c.setAttribute('stroke', 'rgba(0,0,0,.18)'); c.setAttribute('stroke-width', 3);
    const a = document.createElementNS(NS, 'animate'); a.setAttribute('attributeName', 'cy'); a.setAttribute('from', y - 130); a.setAttribute('to', y); a.setAttribute('dur', '.5s'); a.setAttribute('fill', 'freeze'); c.append(a); jf.append(c);
  } });
  $$('.add').forEach(b => { const p = byId(b.dataset.id); if (!p || !p.ok) return; const q = jar[b.dataset.id] || 0; b.textContent = q ? `In jar · ${q}` : 'Add to jar'; b.classList.toggle('done', q > 0); b.disabled = !S.open || q >= MAX_QTY; });
  const nm = txt($('#nm').value, MAX_FIELD), ar = txt($('#ar').value, MAX_FIELD);
  const msg = [`Hi Kidzy Nutri Bites! Order ${orderRef}. I would like to order:`, ...ids.map(k => `• ${byId(k).n} × ${jar[k]} (Rs. ${byId(k).p * jar[k]})`), `Total: Rs. ${tot}`, nm && `Name: ${nm}`, ar && `Area: ${ar}`, 'Please confirm the price, delivery and payment. Thank you!'].filter(Boolean).join('\n');
  const send = $('#send'), can = ids.length && S.open && S.whatsapp;
  send.href = can ? wa(msg) : '#cookies'; send.setAttribute('aria-disabled', String(!can)); send.style.opacity = can ? '' : '.5';
  save();
}

function burst(x, y) { for (let i = 0; i < 10; i++) { const c = el('i', 'crm'); c.style.left = x + 'px'; c.style.top = y + 'px'; document.body.append(c); const a = Math.random() * 6.28, d = 40 + Math.random() * 50; c.animate([{ transform: 'translate(0,0)', opacity: 1 }, { transform: `translate(${Math.cos(a) * d}px,${Math.sin(a) * d + 30}px)`, opacity: 0 }], { duration: 700, easing: 'cubic-bezier(.2,.8,.3,1)' }).onfinish = () => c.remove(); } }
$('#grid').addEventListener('click', e => {
  const b = e.target.closest('.add'); if (!b || b.disabled || !S.open) return;
  const id = b.dataset.id, p = byId(id); if (!p || !p.ok) return;
  jar[id] = Math.min(MAX_QTY, (jar[id] || 0) + 1); track('add', id);
  const r = b.getBoundingClientRect(), j = $('#jarbtn').getBoundingClientRect(); burst(r.left + r.width / 2, r.top);
  const f = el('i', 'fly'); f.style.background = p.c; f.style.left = r.left + r.width / 2 - 17 + 'px'; f.style.top = r.top + 'px'; document.body.append(f);
  requestAnimationFrame(() => { f.style.transform = `translate(${j.left + 21 - (r.left + r.width / 2 - 17)}px,${j.top + 21 - r.top}px) scale(.5)`; f.style.opacity = .6; });
  setTimeout(() => { f.remove(); const jb = $('#jarbtn'); jb.classList.remove('bump'); void jb.offsetWidth; jb.classList.add('bump'); }, 800);
  renderJar();
});
$('#items').addEventListener('click', e => { const b = e.target.closest('[data-q]'); if (!b) return; const k = b.dataset.q; jar[k] = Math.min(MAX_QTY, Math.max(0, (jar[k] || 0) + Number(b.dataset.d))); if (!jar[k]) delete jar[k]; renderJar(); });
['nm', 'ar'].forEach(i => { const x = $('#' + i); x.maxLength = MAX_FIELD; x.addEventListener('input', renderJar); });
const sh = $('#sheet');
const open = () => { sh.classList.add('on'); renderJar(); $('#close').focus(); track('jar_open'); }, close = () => { sh.classList.remove('on'); $('#jarbtn').focus(); };
$('#jarbtn').addEventListener('click', open); $('#close').addEventListener('click', close); $('#scrim').addEventListener('click', close);
addEventListener('keydown', e => { if (e.key === 'Escape' && sh.classList.contains('on')) close(); });
$('#send').addEventListener('click', e => {
  if ($('#send').getAttribute('aria-disabled') === 'true') { e.preventDefault(); close(); location.hash = 'cookies'; return; }
  /* Record the order for the owner's order history and analytics. The server
     recomputes prices, so this cannot be used to change what anything costs. */
  const ids = Object.keys(jar).filter(k => jar[k] > 0 && byId(k));
  if (SB && ids.every(k => UUID.test(k))) {
    sbRpc('place_order', { p_items: ids.map(k => ({ id: k, qty: jar[k] })), p_name: txt($('#nm').value, MAX_FIELD), p_area: txt($('#ar').value, MAX_FIELD), p_ref: orderRef, p_source: refHost(), ...geoArgs() }, true).catch(() => {});
  }
  track('send');
  const done = orderRef;
  setTimeout(() => { jar = {}; orderRef = newRef(); renderJar(); const ty = $('#thanks'); ty.textContent = `Thank you! Your order ${done} is ready in WhatsApp. Tap send there and we'll confirm it.`; ty.hidden = false; }, 400);
});

const cta = $('#cta'); for (let i = 0; i < 14; i++) { const c = el('i', 'crumb'), s = 8 + Math.random() * 40; c.style.width = c.style.height = s + 'px'; c.style.left = Math.random() * 100 + '%'; c.style.top = Math.random() * 100 + '%'; c.animate([{ transform: 'translateY(0)' }, { transform: `translateY(${-20 - Math.random() * 30}px)` }], { duration: 2500 + Math.random() * 2500, iterations: Infinity, direction: 'alternate', easing: 'ease-in-out' }); cta.prepend(c); }
observe();

/* ---------- load content ---------- */
function fromDb([st, pr, te]) {
  const x = st && st[0] || {};
  return {
    whatsapp: x.whatsapp, email: x.email, orderingOpen: x.ordering_open, notice: x.notice,
    heroImage: x.hero_image, storyImage: x.story_image, storyImage2: x.story_image2, whyImage: x.why_image,
    products: (pr || []).map(p => ({ id: p.id, name: p.name, tagline: p.tagline, price: p.price, weight: p.weight, image: p.image, ingredients: p.ingredients, categories: p.categories, available: p.available })),
    laddus: { show: x.laddus_show, title: x.laddus_title, text: x.laddus_text, image: x.laddus_image },
    testimonials: (te || []).map(t => ({ quote: t.quote, from: t.from_label }))
  };
}
const fromFile = () => fetch('content/site.json', { cache: 'no-cache' }).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); });
const load = SB
  ? Promise.all([sbGet('settings?select=*&id=eq.1'), sbGet('products?select=*&order=sort_order.asc,created_at.asc'), sbGet('testimonials?select=*&order=sort_order.asc,created_at.asc')]).then(fromDb).catch(fromFile)
  : fromFile();
load
  .then(d => { S = clean(d); P = S.products; renderContent(); })
  .catch(() => {
    S = { whatsapp: '', open: false, products: [], notes: [], imgs: {}, laddus: { show: false }, notice: '' };
    const g = $('#grid'); g.replaceChildren(el('p', 'empty', 'The cookie shelf could not load. Please refresh the page.'));
  });

['#navwa', '#ladwa'].forEach(s => $(s).addEventListener('click', () => { if ($(s).href.startsWith('https://wa.me/')) track('whatsapp'); }));

/* ---------- count the visit (no personal data) ---------- */
if (SB) {
  const vid = VID;
  const w = Math.min(screen.width, innerWidth), device = /Mobi|Android|iPhone/i.test(navigator.userAgent) ? 'mobile' : /iPad|Tablet/i.test(navigator.userAgent) || w < 1024 && 'ontouchend' in document ? 'tablet' : 'desktop';
  let seen = false; try { seen = sessionStorage.getItem('kz-seen') === '1'; sessionStorage.setItem('kz-seen', '1'); } catch (e) { seen = false; }
  if (!seen) geoReady.then(() => sbRpc('log_view', { p_path: '/', p_ref: refHost(), p_device: device, p_visitor: vid, ...geoArgs() })).catch(() => {});
}
})();

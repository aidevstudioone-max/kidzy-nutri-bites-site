/* Owner login screen for /admin.
   This site has no server, so this screen is a front door only: it keeps
   casual visitors out of the admin links. The real protection for editing is
   the Pages CMS sign-in behind "Open the admin panel".
   The login lives in content/admin.json; the password is stored only as a
   SHA-256 code, never as plain text. */
(() => {
'use strict';
const $ = id => document.getElementById(id);
const views = ['login', 'forgot', 'panel', 'change'];
const show = v => views.forEach(x => { $(x).hidden = x !== v; });
const sha = async s => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))].map(b => b.toString(16).padStart(2, '0')).join('');
const same = (a, b) => { if (a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; };

let cfg = null, fails = 0, lockUntil = 0;
try { fails = +sessionStorage.getItem('kz-fails') || 0; lockUntil = +sessionStorage.getItem('kz-lock') || 0; } catch (e) { /* storage unavailable */ }

fetch('../content/admin.json', { cache: 'no-cache' })
  .then(r => { if (!r.ok) throw new Error(r.status); return r.json(); })
  .then(d => {
    const u = typeof d.username === 'string' ? d.username.trim().slice(0, 60) : '';
    const h = typeof d.passwordSha256 === 'string' && /^[0-9a-f]{64}$/i.test(d.passwordSha256) ? d.passwordSha256.toLowerCase() : '';
    cfg = u && h ? { u, h } : null;
    const rc = typeof d.resetContact === 'string' ? d.resetContact.trim().slice(0, 80) : '';
    if (rc) $('rc').textContent = rc;
    if (!cfg) $('err').textContent = 'Login is not set up yet. Contact your website team.';
  })
  .catch(() => { $('err').textContent = 'Could not load. Check your connection and refresh.'; });

let signedIn = false;
try { signedIn = sessionStorage.getItem('kz-admin') === '1'; } catch (e) { /* storage unavailable */ }
show(signedIn ? 'panel' : 'login');
if (!signedIn) $('u').focus();

$('lf').addEventListener('submit', async e => {
  e.preventDefault();
  const err = $('err'), go = $('go');
  const now = Date.now();
  if (now < lockUntil) { err.textContent = `Too many tries. Wait ${Math.ceil((lockUntil - now) / 1000)} seconds.`; return; }
  if (!cfg) { err.textContent = 'Login is not set up yet. Contact your website team.'; return; }
  const u = $('u').value.trim(), p = $('p').value;
  if (!u || !p) { err.textContent = 'Enter your username and password.'; return; }
  go.disabled = true; err.textContent = '';
  const h = await sha(p);
  await new Promise(r => setTimeout(r, 600));
  go.disabled = false;
  if (same(u.toLowerCase(), cfg.u.toLowerCase()) && same(h, cfg.h)) {
    fails = 0;
    try { sessionStorage.setItem('kz-admin', '1'); sessionStorage.removeItem('kz-fails'); } catch (x) { /* ignore */ }
    $('p').value = '';
    show('panel');
  } else {
    fails++;
    if (fails >= 5) { lockUntil = Date.now() + 60000 * Math.min(10, fails - 4); }
    try { sessionStorage.setItem('kz-fails', fails); sessionStorage.setItem('kz-lock', lockUntil); } catch (x) { /* ignore */ }
    err.textContent = fails >= 5 ? 'Too many wrong tries. Please wait a minute.' : 'That username or password is not right.';
    $('p').value = ''; $('p').focus();
  }
});

$('fp').addEventListener('click', () => show('forgot'));
$('back').addEventListener('click', () => { show('login'); $('u').focus(); });
$('out').addEventListener('click', () => { try { sessionStorage.removeItem('kz-admin'); } catch (e) { /* ignore */ } show('login'); });
$('chg').addEventListener('click', () => { $('cres').hidden = true; $('cf').hidden = false; $('cerr').textContent = ''; show('change'); $('nu').focus(); });
$('cback').addEventListener('click', () => show('panel'));

$('cf').addEventListener('submit', async e => {
  e.preventDefault();
  const ce = $('cerr'), u = $('nu').value.trim(), p = $('np').value, p2 = $('np2').value;
  if (!/^[\w.@-]{3,40}$/.test(u)) { ce.textContent = 'Username: 3 to 40 letters, numbers, dots, dashes or @.'; return; }
  if (p.length < 10) { ce.textContent = 'Password must be at least 10 characters.'; return; }
  if (p !== p2) { ce.textContent = 'The two passwords do not match.'; return; }
  $('ru').textContent = u;
  $('rh').textContent = await sha(p);
  $('np').value = $('np2').value = '';
  $('cf').hidden = true; $('cres').hidden = false;
});
})();

const $ = id => document.getElementById(id);
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---------- Header, opening video, bottom menu ----------
const bar = $('bar'), onScroll = () => bar.classList.toggle('solid', scrollY > 60);
addEventListener('scroll', onScroll, { passive: true }); onScroll();

const sky = $('sky'), pause = $('pause');
let wantSky = !calm && !(navigator.connection && navigator.connection.saveData);
const label = () => { pause.textContent = wantSky ? 'Pause video' : 'Play video'; };
pause.hidden = false; label();
pause.onclick = () => { wantSky = !wantSky; label(); wantSky ? sky.play().catch(() => {}) : sky.pause(); };
new IntersectionObserver(([e]) => { e.isIntersecting && wantSky ? sky.play().catch(() => {}) : sky.pause(); }).observe(sky);

const thumbs = [...document.querySelectorAll('.thumb a')];
const seen = new IntersectionObserver(es => es.forEach(e => {
  const a = thumbs.find(t => t.hash === '#' + e.target.id);
  if (a) e.isIntersecting ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current');
}), { rootMargin: '-50% 0px -50% 0px' });
thumbs.forEach(a => seen.observe(document.querySelector(a.hash)));

// Videos only load from YouTube once someone presses play
document.querySelectorAll('.player a').forEach(a => a.addEventListener('click', e => {
  if (e.ctrlKey || e.metaKey || e.shiftKey) return;
  e.preventDefault();
  const box = a.parentElement, f = document.createElement('iframe');
  f.src = `https://www.youtube-nocookie.com/embed/${box.dataset.id}?autoplay=1&rel=0`;
  f.title = box.dataset.title; f.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen'; f.allowFullscreen = true;
  f.referrerPolicy = 'strict-origin-when-cross-origin';
  a.replaceWith(f); f.focus();
}));

// If a picture fails to load, ask for a fresh copy, up to four times
document.querySelectorAll('img').forEach(img => {
  let tries = 0;
  const again = () => { if (tries < 4) setTimeout(() => { img.removeAttribute('srcset'); img.src = img.src.split('?')[0] + '?r=' + Date.now(); }, 300 * ++tries); };
  img.addEventListener('error', again);
  if (img.complete && !img.naturalWidth && img.loading !== 'lazy') again();
});

// ---------- The thrust levers ----------
const REV = 0, IDLE = 1, CL = 2, FLX = 3, TOGA = 4;
const DETENT = [
  { t: 'REV', a: -30, d: 'Reverse. The engines help slow you down. Only used once the wheels are on the runway.' },
  { t: 'IDLE', a: 0, d: 'Idle. The lowest thrust. Pulling back to here also switches the autothrust off.' },
  { t: 'CL', a: 25, d: 'Climb. The autothrust looks after your speed, and the levers stay still while it works.' },
  { t: 'FLX', a: 35, d: 'Flex. A gentler take-off that saves wear on the engines. Used for most take-offs.' },
  { t: 'TOGA', a: 45, d: 'Take-off / go-around. Everything the engines have got.' }
];
const turn = a => a * 1.35 - 12;   // slightly exaggerated so the clicks are easy to see
DETENT.forEach((d, i) => {
  const l = document.createElementNS('http://www.w3.org/2000/svg', 'line');
  for (const [k, v] of Object.entries({ x1: 260, x2: 260, y1: 82, y2: 108, transform: `rotate(${turn(d.a)} 260 300)` })) l.setAttribute(k, v);
  $('ticks').append(l);
  const b = document.createElement('button'); b.type = 'button'; b.textContent = d.t; b.onclick = () => move(i); $('stops').append(b);
});
$('lv').addEventListener('input', e => move(+e.target.value));
const grab = e => {
  const r = $('quad').getBoundingClientRect(), k = Math.min(r.width / 520, r.height / 300);
  const x = (e.clientX - r.left - r.width / 2) / k, y = (r.bottom - e.clientY) / k, a = Math.atan2(x, Math.max(y, 1)) * 180 / Math.PI;
  let best = 0; DETENT.forEach((d, i) => { if (Math.abs(turn(d.a) - a) < Math.abs(turn(DETENT[best].a) - a)) best = i; });
  if (best !== S.lever) move(best);
};
$('quad').addEventListener('pointerdown', e => { $('quad').setPointerCapture(e.pointerId); grab(e); });
$('quad').addEventListener('pointermove', e => { if (e.buttons) grab(e); });

// ---------- The flight. Times are squeezed, the modes follow the A320 ----------
let S;
const fresh = () => ({ phase: 'ready', lever: IDLE, spd: 0, alt: 0, pitch: 0, t: 0, hdg: 270, vs: 0, tgt: 160, said: {}, man: FLX, clb: false, ga: false });
const near = (v, to, step) => v < to ? Math.min(to, v + step) : Math.max(to, v - step);
function say(word, key = word) {
  if (S.said[key]) return; S.said[key] = 1;
  const c = $('callout'); c.textContent = word; c.classList.remove('on'); void c.offsetWidth; c.classList.add('on');
}
let shown = '';
function task(title, why, want) {
  if (shown === title) return; shown = title;
  $('task').textContent = title; $('why').textContent = why;
  [...$('stops').children].forEach((b, i) => b.classList.toggle('want', [].concat(want ?? []).includes(i)));
  [...$('ticks').children].forEach((b, i) => b.classList.toggle('want', [].concat(want ?? []).includes(i)));
  $('after').hidden = S.phase !== 'done';
}
function go(phase) { S.phase = phase; S.t = 0; }
function move(i) {
  S.lever = i;
  $('lv').value = i; $('lv').setAttribute('aria-valuetext', DETENT[i].d);
  $('lever').style.transform = `rotate(${turn(DETENT[i].a)}deg)`; $('detent').textContent = DETENT[i].d;
  [...$('stops').children].forEach((b, n) => b.setAttribute('aria-pressed', n === i));
  if (S.phase === 'ready') {
    if (i >= FLX) { S.man = i; go('roll'); }
    else if (i === CL) { shown = ''; task('A bit more than that', 'Climb thrust is for later. Take-off needs FLX, or TOGA if you want all of it.', [FLX, TOGA]); }
    else if (i === REV) { shown = ''; task('Wrong way', 'That\'s reverse. Push the levers forward to FLX.', FLX); }
  } else if (i === TOGA && ['down', 'land'].includes(S.phase)) { S.man = TOGA; S.ga = true; S.clb = false; S.said = {}; say('Go around'); go('climb'); }
  else if (S.phase === 'climb' && i >= FLX) S.man = i;
  wake();
}
function step(dt) {
  S.t += dt; const L = S.lever;
  if (S.phase === 'ready') { if (!shown) task('Push the levers to FLX', 'You\'re lined up on the runway. Tap FLX, or drag the lever forward.', FLX); }
  if (S.phase === 'roll') {
    const p = L === TOGA ? 17 : L === FLX ? 14 : L === CL ? 5 : -16;
    S.spd = Math.max(0, S.spd + p * dt);
    if (L <= IDLE) { task('Stopping', 'You closed the levers, so the take-off is off. Push them back to FLX to try again.', FLX); if (S.spd <= 0) { go('ready'); shown = 'x'; S.said = {}; } }
    else if (L === CL) task('Keep the levers in FLX', 'You need take-off thrust until you\'re well clear of the ground.', FLX);
    else task('Leave them there', 'The engines are speeding up. Watch the speed on the left. You lift off at about 140 knots.');
    if (S.spd > 100) say('One hundred');
    if (S.spd > 132) say('V1');
    if (S.spd > 140) { say('Rotate'); if (S.spd > 144) go('climb'); }
    S.pitch = S.spd > 140 ? near(S.pitch, 6, 8 * dt) : 0;
  }
  if (S.phase === 'climb') {
    const red = S.alt >= 1500 && !S.clb;
    if (red && L === CL) { S.clb = true; }
    if (L <= IDLE && S.alt < 4600) { S.spd = near(S.spd, 135, 6 * dt); S.pitch = near(S.pitch, 3, 6 * dt); S.vs = near(S.vs, 0, 900 * dt); task('Don\'t close them up here', 'You\'ve taken the power away in the climb. Put the levers in CL.', CL); }
    else {
      S.pitch = near(S.pitch, S.clb ? 9 : 15, 7 * dt); S.vs = near(S.vs, S.clb ? 2600 : 2300, 1600 * dt);
      S.tgt = S.clb ? 220 : 155; S.spd = near(S.spd, S.tgt, (S.spd > S.tgt ? 5 : 9) * dt);
      if (S.alt < 1500) task(S.ga ? 'Going around' : 'You\'re flying', S.ga ? 'You pushed TOGA, so the aircraft climbs away for another try. Pilots do this for real whenever a landing doesn\'t look right.' : 'Leave the levers alone. Something will start flashing at the top left of the screen in a moment.');
      else if (!S.clb) task('LVR CLB is flashing', 'Lever climb. The aircraft is asking you to pull the levers back to CL so the autothrust can take over.', CL);
      else task('The levers live here now', 'The autothrust controls the engines, and the levers don\'t move. Leave them in CL until you land.');
    }
    if (S.alt > 60) say('Positive climb');
    S.alt += S.vs * dt / 13;
    if (S.alt >= 4500 && !S.clb) { S.alt = 4500; S.vs = 0; S.pitch = near(S.pitch, 4, 12 * dt); }   // waits for the levers
    if (S.alt >= 4600 && S.clb) go('level');
  }
  if (S.phase === 'level') {
    S.vs = near(S.vs, (5000 - S.alt) * 7, 3000 * dt); S.alt = near(S.alt, 5000, Math.max(12, (5000 - S.alt) * .9) * dt);
    S.pitch = near(S.pitch, 2.5, 4 * dt); S.tgt = 220; S.spd = near(S.spd, 220, 6 * dt);
    task('Level at 5,000 feet', 'The mode at the top left changed to SPEED. The autothrust is now holding 220 knots by itself.');
    if (S.t > 6) { S.ga = false; go('down'); }
  }
  if (S.phase === 'down') {
    const app = S.alt < 3000; S.tgt = app ? 138 : 200; S.spd = near(S.spd, S.tgt, 7 * dt);
    S.vs = near(S.vs, S.alt > 1000 ? -2300 : S.alt > 300 ? -1500 : -700, 1400 * dt); S.pitch = near(S.pitch, app ? 2.5 : -1.5, 3 * dt); S.alt += S.vs * dt / 13;
    task(app ? 'On the glideslope' : 'Coming home', app ? 'The autopilot is following the beam down to the runway. Don\'t like the look of it? Push TOGA to go around.' : 'The aircraft is descending. Nothing to do with the levers yet.');
    if (S.alt < 1000) say('One thousand'); if (S.alt < 500) say('Five hundred'); if (S.alt < 100) say('One hundred', 'h');
    if (S.alt <= 50) { say('Fifty'); go('land'); }
  }
  if (S.phase === 'land') {
    S.vs = near(S.vs, -110, 500 * dt); S.pitch = near(S.pitch, 5, 3 * dt);
    S.alt = near(S.alt, S.lever <= IDLE ? 0 : 8, (S.alt > 22 ? 17 : 9) * dt); S.spd = near(S.spd, 130, 2 * dt);
    if (S.alt < 30) say('Thirty');
    if (S.alt < 21) { task('"Retard, retard"', 'That\'s the aircraft telling you to pull the levers back to IDLE for touchdown.', IDLE); say('Retard'); if (S.t > 4 && S.lever > IDLE) { S.t = 2; delete S.said.Retard; } }
    if (S.alt <= 0) { S.alt = 0; S.vs = 0; go('stop'); }
  }
  if (S.phase === 'stop') {
    S.pitch = near(S.pitch, 0, 4 * dt); const r = S.lever === REV; S.spd = near(S.spd, 0, (S.lever > IDLE ? 0 : r ? 17 : 8) * dt);
    if (S.spd > 70) r ? task('Slowing down', 'Reverse is pushing air forwards. Come out of it at 70 knots.') : task('You\'re down. Pull into REV', 'Wheels on the ground, so reverse is allowed now.', REV);
    else if (r) { say('Seventy knots'); task('Seventy knots, back to IDLE', 'Reverse at low speed can throw stones into the engines.', IDLE); S.spd = Math.max(S.spd, 30); }
    else if (S.lever > IDLE) task('Levers to IDLE', 'You\'re trying to stop, not take off again.', IDLE);
    if (S.spd <= 0) { go('done'); task('Nice landing', 'FLX, CL, IDLE, REV, IDLE. On a normal flight that\'s all you do with the thrust levers. The rest of the cockpit is harder.'); }
  }
}

// ---------- Drawing the screen ----------
const cv = $('pfd'), g = cv.getContext('2d');
const G = '#27e36b', W = '#f4f6f8', B = '#4fd2ff', Y = '#ffe13d', GREY = '#5d666f';
const txt = (s, x, y, c = W, size = 20, al = 'center') => { g.fillStyle = c; g.font = `${size}px "B612 Mono", monospace`; g.textAlign = al; g.textBaseline = 'middle'; g.fillText(s, x, y); };
const line = (x1, y1, x2, y2, c = W, w = 2) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); };
function modes() {   // the five columns along the top
  const p = S.phase, m = { a: [], b: [], c: [], d: [], e: [] }, air = !['ready', 'roll', 'done'].includes(p);
  const man = () => { m.a = S.man === TOGA ? [['MAN', W], ['TOGA', W]] : [['MAN', W], ['FLX 50', W]]; };
  if (p === 'roll' && S.lever >= FLX) { man(); m.b = [['SRS', G], ['CLB', B]]; m.c = [['RWY', G], ['NAV', B]]; }
  if (p === 'climb') {
    if (S.clb) { m.a = [['THR CLB', G]]; m.b = [['CLB', G], ['ALT', B]]; } else { man(); m.b = [['SRS', G], ['CLB', B]]; }
    m.c = [[S.ga && !S.clb ? 'GA TRK' : 'NAV', G]];
    if (S.alt >= 1500 && !S.clb && Math.floor(performance.now() / 450) % 2) m.a[2] = ['LVR CLB', W];
  }
  if (p === 'level') { m.a = [['SPEED', G]]; m.b = [[S.alt < 4950 ? 'ALT*' : 'ALT', G]]; m.c = [['NAV', G]]; }
  if (p === 'down') {
    const app = S.alt < 3000; m.a = [[app ? 'SPEED' : 'THR IDLE', G]]; m.b = app ? [['G/S', G]] : [['DES', G], ['G/S', B]]; m.c = app ? [['LOC', G]] : [['NAV', G], ['LOC', B]];
    if (S.alt < 400) { m.b = [['LAND', G]]; m.c = []; m.wide = 1; }
    if (app) m.d = [['CAT 3', W], ['DUAL', W]];
  }
  if (p === 'land') { m.a = S.lever > IDLE ? [['SPEED', G]] : []; m.b = [['FLARE', G]]; m.wide = 1; m.d = [['CAT 3', W], ['DUAL', W]]; }
  if (p === 'stop') { m.b = [['ROLL OUT', G]]; m.wide = 1; }
  const ap = p === 'climb' && S.alt > 400 || p === 'level' || p === 'down' && S.alt >= 3000 ? 'AP1' : ['down', 'land', 'stop'].includes(p) ? 'AP1+2' : '';
  const thr = S.clb && ['climb', 'level', 'down'].includes(p) || p === 'land' && S.lever > IDLE ? W : ['roll', 'climb'].includes(p) && S.lever >= FLX ? B : '';
  m.e = [[ap, W], ['1FD2', W], [thr ? 'A/THR' : '', thr || W]];
  return m;
}
function tape(x, w, v, px, stepv, big, fmt, side) {
  g.save(); g.beginPath(); g.rect(x, 130, w, 330); g.clip(); g.fillStyle = '#39424c'; g.fillRect(x, 130, w, 330);
  for (let n = Math.floor((v - 165 / px) / stepv) * stepv; n < v + 165 / px; n += stepv) {
    if (n < 0) continue; const y = 295 - (n - v) * px;
    side === 'l' ? line(x + w - 12, y, x + w, y) : line(x, y, x + 10, y);
    if (n % big === 0) txt(fmt(n), side === 'l' ? x + w - 18 : x + w - 8, y, W, 21, 'right');
  }
  g.restore();
}
function draw() {
  const m = modes(); g.fillStyle = '#05070b'; g.fillRect(0, 0, 600, 600);
  // flight modes
  [120, 240, 360, 480].forEach(x => { if (S.phase !== 'ready' && !(m.wide && x === 240)) line(x, 12, x, 92, GREY); });
  [['a', 60], ['b', m.wide ? 240 : 180], ['c', 300], ['d', 420], ['e', 540]].forEach(([k, x]) => m[k].forEach((r, i) => r && r[0] && txt(r[0], x, 26 + i * 27, r[1], 21)));
  if (S.phase === 'ready') txt('READY FOR TAKE-OFF', 300, 52, G, 21);
  // attitude
  g.save(); g.beginPath(); g.roundRect(135, 130, 300, 330, 90); g.clip();
  const py = 295 + S.pitch * 9; g.fillStyle = '#1689d8'; g.fillRect(135, 130, 300, 330); g.fillStyle = '#8a4f24'; g.fillRect(135, py, 300, 600); line(135, py, 435, py, W, 3);
  for (let d = -20; d <= 30; d += 2.5) { if (!d) continue; const y = py - d * 9, h = d % 10 === 0 ? 48 : d % 5 === 0 ? 24 : 11; line(285 - h, y, 285 + h, y); if (d % 10 === 0) { txt(Math.abs(d), 285 - h - 20, y, W, 18); txt(Math.abs(d), 285 + h + 20, y, W, 18); } }
  g.restore();
  g.fillStyle = Y; g.beginPath(); g.moveTo(285, 136); g.lineTo(275, 152); g.lineTo(295, 152); g.fill();
  g.lineJoin = 'round'; for (const [c, w] of [[Y, 13], ['#05070b', 7]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(165, 295); g.lineTo(222, 295); g.lineTo(222, 312); g.moveTo(405, 295); g.lineTo(348, 295); g.lineTo(348, 312); g.stroke(); }
  g.fillStyle = '#05070b'; g.fillRect(279, 289, 12, 12); g.strokeStyle = Y; g.lineWidth = 3; g.strokeRect(279, 289, 12, 12);
  if (!['ready', 'done'].includes(S.phase)) { line(225, 295, 345, 295, G, 3); line(285, 235, 285, 355, G, 3); }
  if (S.alt < 2500 && S.phase !== 'ready' && S.alt > 0) txt(S.alt > 50 ? Math.round(S.alt / 10) * 10 : S.alt > 10 ? Math.round(S.alt / 5) * 5 : Math.round(S.alt), 285, 436, S.alt < 400 ? Y : G, 27);
  // speed and altitude
  tape(28, 82, Math.max(S.spd, 30), 3.1, 10, 20, n => n < 30 ? '' : String(n).padStart(3, '0'), 'l');
  line(110, 130, 110, 460); g.fillStyle = Y; g.beginPath(); g.moveTo(112, 295); g.lineTo(130, 286); g.lineTo(130, 304); g.fill(); line(20, 295, 36, 295, Y, 4);
  if (S.phase !== 'ready' && S.phase !== 'done' && S.phase !== 'stop') { const y = 295 - (S.tgt - Math.max(S.spd, 30)) * 3.1; if (y > 134 && y < 456) { g.strokeStyle = '#e07bff'; g.lineWidth = 3; g.beginPath(); g.moveTo(112, y); g.lineTo(132, y - 11); g.lineTo(132, y + 11); g.closePath(); g.stroke(); } else txt(Math.round(S.tgt), 72, y < 200 ? 117 : 474, '#e07bff', 20); }
  tape(455, 74, S.alt, .33, 100, 500, n => String(n / 100).padStart(3, '0'), 'r');
  g.fillStyle = '#05070b'; g.fillRect(449, 276, 92, 38); g.strokeStyle = Y; g.lineWidth = 2; g.strokeRect(449, 276, 92, 38);
  const a = Math.round(S.alt / 20) * 20; txt(Math.floor(a / 100), 507, 296, G, 28, 'right'); txt(String(a % 100).padStart(2, '0'), 538, 296, G, 21, 'right');
  if (S.phase !== 'ready' && S.phase !== 'done') txt(['down', 'land', 'stop'].includes(S.phase) ? '3000' : '5000', 492, ['roll', 'climb'].includes(S.phase) ? 117 : 474, B, 21);
  // vertical speed
  g.fillStyle = '#39424c'; g.beginPath(); g.moveTo(553, 170); g.lineTo(572, 170); g.lineTo(590, 235); g.lineTo(590, 355); g.lineTo(572, 420); g.lineTo(553, 420); g.fill();
  line(590, 295, 556, 295 - Math.max(-2600, Math.min(2600, S.vs)) / 24, G, 4); if (Math.abs(S.vs) > 200) txt(Math.round(Math.abs(S.vs) / 100), 577, S.vs > 0 ? 156 : 434, G, 17);
  // heading
  g.save(); g.beginPath(); g.rect(135, 505, 300, 62); g.clip(); g.fillStyle = '#39424c'; g.fillRect(135, 505, 300, 62);
  for (let h = 240; h <= 300; h += 5) { const x = 285 + (h - S.hdg) * 9; line(x, 505, x, h % 10 ? 513 : 520); if (h % 10 === 0) txt(h / 10, x, 540, W, h % 30 ? 19 : 25); }
  g.restore(); line(135, 505, 435, 505); line(285, 488, 285, 520, Y, 5);
}
let last = 0, running = false, visible = false;
function frame(now) {
  if (!visible || document.hidden) { running = false; return; }
  const dt = Math.min(.05, (now - last) / 1000); last = now; step(dt); draw();
  const still = ['ready', 'done'].includes(S.phase);
  if (still) running = false; else requestAnimationFrame(frame);
}
function wake() { draw(); if (!running && visible && !document.hidden) { running = true; last = performance.now(); requestAnimationFrame(frame); } }
function size() { const k = Math.min(2, devicePixelRatio || 1) * Math.min(1, cv.clientWidth / 600) || 1, n = Math.max(300, Math.round(600 * k)); if (cv.width !== n) { cv.width = cv.height = n; } g.setTransform(cv.width / 600, 0, 0, cv.height / 600, 0, 0); draw(); }
function restart() { S = fresh(); shown = ''; move(IDLE); step(0); }
$('again').onclick = () => { restart(); $('stops').children[FLX].focus({ preventScroll: true }); };
S = fresh(); size(); restart();
addEventListener('resize', size); document.addEventListener('visibilitychange', wake);
new IntersectionObserver(([e]) => { visible = e.isIntersecting; wake(); }).observe(cv);
if (document.fonts) Promise.all(['20px "B612 Mono"'].map(f => document.fonts.load(f))).then(draw);

// ---------- Departure board: each letter flips through a few others before it lands ----------
const FLAPS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
const rows = [...document.querySelectorAll('#board a')].map(a => {
  const cells = [];
  a.dataset.row.split('|').forEach((w, n) => {
    const word = document.createElement('span'); word.className = 'word'; word.ariaHidden = 'true';
    [...w.padEnd(n ? 8 : 17)].forEach(ch => { const c = document.createElement('i'); c.textContent = ch; word.append(c); cells.push([c, ch]); });
    a.append(word);
  });
  a.addEventListener('click', e => {
    const box = a.dataset.play && document.querySelector(`.player[data-id="${a.dataset.play}"]`);
    if (!box || e.ctrlKey || e.metaKey || e.shiftKey) return;
    e.preventDefault(); box.scrollIntoView({ block: 'center', behavior: calm ? 'auto' : 'smooth' });
    const link = box.querySelector('a'); if (link) link.click();
  });
  return cells;
});
if (!calm) new IntersectionObserver(([e], o) => {
  if (!e.isIntersecting) return; o.disconnect();
  rows.forEach((cells, r) => cells.forEach(([c, ch], i) => {
    let left = 5 + r * 4 + Math.floor(i / 2) + Math.floor(Math.random() * 4);
    const flip = () => {
      c.textContent = left-- > 0 ? FLAPS[Math.floor(Math.random() * 36)] : ch;
      c.animate([{ transform: 'scaleY(.55)' }, { transform: 'none' }], 60);
      if (left >= 0) setTimeout(flip, 62);
    };
    flip();
  }));
}, { threshold: .4 }).observe($('board'));

// ---------- Flight path above the pictures ----------
const pics = $('pictures'), figs = [...pics.querySelectorAll('figure')], route = $('route');
const [ahead, flown, jet] = route.querySelectorAll('path'), rsvg = route.querySelector('svg');
const legs = ['Pushback', 'Climb', 'Sunset', 'Dusk', 'Night', 'Landing'].map((t, i) => {
  const b = document.createElement('button'); b.type = 'button'; b.textContent = t;
  b.onclick = () => scrollTo({ top: picsTop() + i * figs[0].offsetHeight + 1, behavior: calm ? 'auto' : 'smooth' });
  route.querySelector('.legs').append(b); return b;
});
const picsTop = () => pics.getBoundingClientRect().top + scrollY;
const ease = t => t * t * (3 - 2 * t), height = p => p < .06 ? 0 : p < .36 ? ease((p - .06) / .3) : p < .66 ? 1 : p < .97 ? 1 - ease((p - .66) / .31) : 0;
let drawnW = 0, len = 0;
function flyRoute() {
  const w = rsvg.clientWidth, h = rsvg.clientHeight; if (!w) return;
  const at = p => [20 + p * (w - 40), h - 8 - height(p) * (h - 20)];
  if (w !== drawnW) {
    drawnW = w; route.firstElementChild.style.top = bar.offsetHeight - 1 + 'px';
    const d = 'M' + Array.from({ length: 121 }, (_, i) => at(i / 120).map(n => n.toFixed(1)).join(' ')).join('L');
    ahead.setAttribute('d', d); flown.setAttribute('d', d); len = flown.getTotalLength();
  }
  const p = Math.max(0, Math.min(1, (scrollY - picsTop()) / (figs[0].offsetHeight * (figs.length - 1))));
  const [x, y] = at(p), [x2, y2] = at(Math.min(1, p + .01)), [x1, y1] = at(Math.max(0, p - .01));
  // find how much of the line is behind the aircraft
  let lo = 0, hi = len; for (let i = 0; i < 12; i++) { const m = (lo + hi) / 2; flown.getPointAtLength(m).x < x ? lo = m : hi = m; }
  flown.style.strokeDasharray = `${lo} ${len + 10}`;
  jet.setAttribute('transform', `translate(${x} ${y - 5}) rotate(${Math.atan2(y2 - y1, x2 - x1) * 180 / Math.PI})`);
  const now = Math.round(p * (figs.length - 1));
  legs.forEach((b, i) => i === now ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current'));
}
let queued = false;
const queueRoute = () => { if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; flyRoute(); }); } };
addEventListener('scroll', queueRoute, { passive: true }); addEventListener('resize', queueRoute); flyRoute();

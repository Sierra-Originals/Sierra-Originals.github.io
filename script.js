// Thrust lever demo: angle is the lever angle in degrees, as used on the A320
const detents = [
  { short: 'REV', angle: -30, mode: 'REV', name: 'Reverse', what: 'Pull back past idle and the engines help slow you down.', when: 'Only after the wheels are on the runway.' },
  { short: 'IDLE', angle: 0, mode: 'IDLE', name: 'Idle', what: 'Lowest thrust. Pulling back to here also switches the autothrust off.', when: 'In the flare, when the aircraft calls "Retard", and while parked.' },
  { short: 'CL', angle: 25, mode: 'THR CLB', name: 'Climb', what: 'The autothrust looks after your speed. The levers stay still even when the engines change power.', when: 'From just after take-off until you land. This is where the levers live.' },
  { short: 'FLX', angle: 35, mode: 'MAN FLX', name: 'Flex / MCT', what: 'A gentler take-off that saves wear on the engines. You enter a flex temperature in the MCDU first.', when: 'For most normal take-offs. With one engine out, it gives maximum continuous thrust.' },
  { short: 'TOGA', angle: 45, mode: 'MAN TOGA', name: 'Take-off / go-around', what: 'Everything the engines have got.', when: 'On short or wet runways, and any time you decide not to land.' }
];
const $ = id => document.getElementById(id);
const turn = a => a * 1.35 - 12;   // slightly exaggerated so the clicks are easy to see
detents.forEach((d, i) => {
  const t = document.createElementNS('http://www.w3.org/2000/svg', 'line');
  for (const [k, v] of Object.entries({ x1: 260, x2: 260, y1: 118, y2: 142, transform: `rotate(${turn(d.angle)} 260 330)` })) t.setAttribute(k, v);
  $('ticks').append(t);
  const b = document.createElement('button');
  b.type = 'button'; b.textContent = d.short; b.onclick = () => set(i);
  $('stops').append(b);
});
function set(i) {
  const d = detents[i];
  $('lv').value = i; $('lv').setAttribute('aria-valuetext', d.name);
  $('lever').style.transform = `rotate(${turn(d.angle)}deg)`;
  $('mode').textContent = d.mode; $('name').textContent = d.name; $('what').textContent = d.what; $('when').textContent = d.when;
  [...$('ticks').children].forEach((t, n) => t.classList.toggle('on', n === i));
  [...$('stops').children].forEach((b, n) => b.setAttribute('aria-pressed', n === i));
}
$('lv').addEventListener('input', e => set(+e.target.value));
set(2);

// If a picture fails to load, ask for a fresh copy, up to four times
document.querySelectorAll('img').forEach(img => {
  let tries = 0;
  const again = () => {
    if (!img.getAttribute('src') || tries >= 4) return;
    const file = img.src.split('?')[0];
    setTimeout(() => { if (img.src.split('?')[0] === file) img.src = file + '?r=' + Date.now(); }, 300 * ++tries);
  };
  img.addEventListener('error', again);
  img.addEventListener('load', () => { tries = 0; });
  if (img.complete && !img.naturalWidth) again();
});

// Click a screenshot to see it bigger
const viewer = $('viewer');
document.querySelectorAll('.zoom').forEach(a => a.addEventListener('click', e => {
  if (e.ctrlKey || e.metaKey || e.shiftKey || !viewer.showModal) return;
  e.preventDefault();
  const small = a.querySelector('img'), big = viewer.querySelector('img');
  big.src = small.src; big.alt = small.alt;
  viewer.querySelector('p').textContent = a.parentElement.querySelector('figcaption').textContent;
  viewer.showModal();
}));
viewer.querySelector('button').addEventListener('click', () => viewer.close());
viewer.addEventListener('click', e => { if (e.target === viewer) viewer.close(); });

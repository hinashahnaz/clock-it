const $ = s => document.querySelector(s), T = TTTimes, P = TTPlaces, mine = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
const el = (t, p, ...k) => { const e = Object.assign(document.createElement(t), p); e.append(...k); return e; };
const run = m => chrome.runtime.sendMessage(m);
const auto24 = new Intl.DateTimeFormat(navigator.language, { hour: 'numeric' }).resolvedOptions().hour12 === false;
let h24 = auto24;
const nowIn = z => { const w = T.wall(z, Date.now()); return T.clock(w[3], w[4], h24).replace(/^(\d+)(am|pm)$/, '$1:00$2'); };
const { el: svg } = TTHand;

/* the sky: the dotted arch is one day, midnight to midnight, with noon at the top */
const spot = h => { const a = Math.PI * (1 - h / 24); return [150 + 122 * Math.cos(a), 158 - 122 * Math.sin(a)]; };
const orb = svg('g', { class: 'orb' }), pals = svg('g', {}), stars = svg('g', {});
$('#sky').append(stars, svg('path', { class: 'path', d: 'M28 158A122 122 0 0 1 272 158' }), orb, pals);
orb.style.transform = 'translate(28px,158px)';
let lit = null;
function sky() {
  const h = hour(), day = isDay(h), [x, y] = spot(h);
  if (lit !== day) {
    lit = day;
    const sky = { fill: 'var(--sky)' };
    orb.replaceChildren(svg('circle', { r: 21, ...sky }), day
      ? svg('g', { class: 'sun' }, svg('circle', { r: 8, fill: 'currentColor' }), svg('g', { class: 'rays', stroke: 'currentColor', 'stroke-width': 2.6, 'stroke-linecap': 'round' }, ...[0, 45, 90, 135, 180, 225, 270, 315].map(a => svg('path', { d: 'M0 -12.5V-16', transform: `rotate(${a})` }))))
      : svg('path', { fill: 'currentColor', d: 'M4 -12A12.5 12.5 0 1 0 12 5A10 10 0 0 1 4 -12Z' }));
    stars.replaceChildren(...(day ? [] : [[32, 40], [262, 52], [70, 22], [232, 20], [20, 226], [280, 214], [46, 292], [262, 300]].map(([cx, cy], i) => { const c = svg('circle', { class: 'star', cx, cy, r: i % 3 ? 1.3 : 2, fill: 'currentColor' }); c.style.animationDelay = i * -0.7 + 's'; return c; })));
    paint();
  }
  requestAnimationFrame(() => { orb.style.transform = `translate(${x}px,${y}px)`; });
}
// friends stand on the arch at their own hour, only while the list is open
function stand(list) {
  const put = [spot(hour())];
  pals.replaceChildren(...list.filter(([, p]) => p.zone).slice(0, 12).map(([, p], i) => {
    // people at the same hour stand next to each other
    const h = hour(p.zone); let k = 0, at = spot(h);
    while (put.some(q => Math.hypot(q[0] - at[0], q[1] - at[1]) < 25) && k++ < 60) { const x = h + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.2; if (x >= 0 && x <= 24) at = spot(x); }
    put.push(at);
    const g = svg('g', { class: 'pal' }, svg('circle', { cx: at[0], cy: at[1], r: 12, fill: 'var(--onsky)' }), svg('text', { x: at[0], y: at[1] + 4.5, 'text-anchor': 'middle', 'font-size': 13, 'font-weight': 800, fill: 'var(--sky)' }, [...p.name.replace(/^[^\p{L}\p{N}]+/u, '')][0]?.toUpperCase() || '?'));
    g.style.animationDelay = i * 60 + 120 + 'ms'; return g;
  }));
}

let shown = '';
function clock() {
  const t = nowIn(mine);
  if (t !== shown) {
    const [, num, ap] = /^([\d:]+)(.*)$/.exec(t), old = [...$('#now').children];
    const parts = [...num].map((c, i) => old[i]?.textContent === c && old.length === num.length + !!ap ? old[i] : Object.assign(el('span', { textContent: c, className: c === ':' ? 'colon' : '' })));
    if (ap) parts.push(old.at(-1)?.textContent === ap && old.length === num.length + 1 ? old.at(-1) : el('span', { className: 'ap', textContent: ap }));
    parts.forEach((e, i) => e.style.setProperty('--i', i)); $('#now').replaceChildren(...parts); shown = t;
  }
  $('#here').textContent = P.cityOf(mine); sky();
}
async function draw() {
  const { people = {}, settings = {} } = await chrome.storage.local.get(['people', 'settings']);
  h24 = settings.h24 ?? auto24; clock();
  $('#notify').checked = settings.notify !== false; $('#h24').checked = h24; $('#motion').checked = settings.motion !== false;
  colors(settings.color || TTTheme.DEFAULT);
  const where = { wa: 'WhatsApp', tg: 'Telegram' }, list = Object.entries(people).sort((a, b) => a[1].name.localeCompare(b[1].name));
  pals2 = list.map(([, p]) => p); answer();
  if (open === 'friends') stand(list); else pals.replaceChildren();
  $('#friends').replaceChildren(...(list.length ? list.map(([id, p]) => el('li', { className: 'friend' }, el('b', { textContent: p.name }), el('span', { className: 't', textContent: p.skip ? '' : nowIn(p.zone) }),
    el('span', { className: 'quiet', textContent: p.skip ? 'Not asking' : p.label, title: where[id.split('|')[0]] + (p.from === 'them' ? ', shared by them' : '') }),
    el('span', { className: 'acts' }, el('button', { className: 'link', textContent: p.skip ? 'Set city' : 'Change', onclick: () => run({ do: 'ask', id, name: p.name }) }), el('button', { className: 'link', textContent: 'Remove', onclick: () => run({ do: 'forget', id }) }))))
    : [el('li', { className: 'quiet', textContent: 'Nobody yet. They show up here once you know their city.' })]));
}

/* the box: type a time from anywhere and see it in yours */
let pals2 = [], flipped = false, said = '', pause = 0;
function answer(typing) {
  const text = $('#when').value, out = $('#answer'); $('#mid').hidden = !!text.trim();
  if (!text.trim()) { said = ''; return out.replaceChildren(); }
  const a = TTQuick(text, pals2, mine, Date.now(), flipped);
  clearTimeout(pause);
  if (typing && a.ask === 'unknown') { a.ask = 'place'; pause = setTimeout(() => answer(), 1000); } // maybe still typing the name
  const hint = { time: /\d/.test(text) ? 'Add am or pm, and a place' : 'Start with a time, like 5pm', place: 'Now add a place, like Berlin or EST', unknown: "I don't know that place. Try the nearest big city." }[a.ask];
  const key = hint || JSON.stringify(a.list) + h24; if (key === said) return; said = key;
  if (hint) return out.replaceChildren(el('p', { textContent: hint }));
  const flip = a.list.every(x => x.t.sure) ? [] : [el('button', { type: 'button', textContent: a.list[0].t.h < 12 ? 'Meant pm?' : 'Meant am?', onclick: () => { flipped = !flipped; answer(); $('#when').focus(); } })];
  const [x] = a.list, from = `in ${x.place}`;
  if (a.list.length === 1) out.replaceChildren(el('p', {}, `${T.quote(x.t, h24)} ${from} is`, ...flip), el('p', { className: 'yes', textContent: T.say(x.r, h24) }));
  else out.replaceChildren(...a.list.map(y => el('p', { className: 'line' }, `${T.quote(y.t, h24)} is `, el('b', { textContent: T.say(y.r, h24) }))), ...flip);
  tap();
}
$('#when').oninput = () => { flipped = false; answer(true); };

let open = '';
function sheet(which) {
  open = which;
  for (const k of ['friends', 'settings']) { $(`#${k}Sheet`).classList.toggle('up', k === which); $(k === 'friends' ? '#toFriends' : '#toSettings').ariaExpanded = k === which; }
  if (which) $(`#${which}Sheet .close`).focus({ preventScroll: true, focusVisible: false });
  draw();
}
$('#toFriends').onclick = () => sheet('friends'); $('#toSettings').onclick = () => sheet('settings');
document.querySelectorAll('.close').forEach(b => b.onclick = () => { const back = open === 'friends' ? '#toFriends' : '#toSettings'; sheet(''); $(back).focus({ preventScroll: true, focusVisible: false }); });

// the ready-made colors, then a circle that opens the full color picker
function colors(now) {
  const box = $('#colors'), pick = color => run({ do: 'settings', change: { color } }), own = !Object.values(TTTheme.COLORS).includes(now);
  if (!box.children.length) {
    for (const [name, c] of Object.entries(TTTheme.COLORS)) { const b = el('button', { className: 'dot', type: 'button', title: name, ariaLabel: name, value: c, onclick: () => pick(c) }); b.setAttribute('role', 'radio'); b.style.setProperty('--c', c); box.append(b); }
    box.append(el('span', { className: 'dot any', title: 'Any color' }, el('input', { type: 'color', ariaLabel: 'Any color', oninput: e => pick(e.target.value) })));
  }
  box.querySelectorAll('button').forEach(b => b.setAttribute('aria-checked', b.value === now));
  const any = box.querySelector('.any'), input = any.firstChild; any.classList.toggle('on', own); any.style.setProperty('--c', now); if (document.activeElement !== input) input.value = now;
}
async function page() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  const s = await chrome.tabs.sendMessage(tab.id, { do: 'status' }).catch(() => null);
  const say = t => $('#mid').replaceChildren(el('p', { textContent: t }));
  if (!s) return;
  if (s.mail) return;
  if (!s.chat) return;
  if (!s.count) return say("I can't find any messages in this chat.");
  $('#mid').replaceChildren(el('button', { className: 'pill', textContent: 'Share my time zone', onclick: async () => {
    const r = await chrome.tabs.sendMessage(tab.id, { do: 'share' }).catch(() => null);
    if (!r?.ok) await navigator.clipboard.writeText(r?.text || T.shareText(mine));
    tap(); say(r?.ok ? "It's in the message box. Press send." : 'Copied. Paste it into the chat.');
  } }));
}
$('#notify').onchange = e => run({ do: 'settings', change: { notify: e.target.checked } });
$('#h24').onchange = e => run({ do: 'settings', change: { h24: e.target.checked } });
$('#motion').onchange = e => run({ do: 'settings', change: { motion: e.target.checked } });
$('#test').onclick = () => run({ do: 'test' });
chrome.storage.onChanged.addListener(draw); setInterval(clock, 1000); setInterval(draw, 30000); draw(); page();

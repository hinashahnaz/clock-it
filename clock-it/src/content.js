// Watches the open page: shows your time beside messages, and tells the background script about new ones.
(() => {
  const site = globalThis.TTSite, T = globalThis.TTTimes, P = globalThis.TTPlaces;
  if (!site) return;
  const MIN = 60000;
  let state = { people: {}, settings: {}, flips: {}, shares: {} }, count = 0, dead = false;
  const mine = () => Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  const h24 = () => state.settings.h24 ?? new Intl.DateTimeFormat(navigator.language, { hour: 'numeric' }).resolvedOptions().hour12 === false;
  const norm = n => n.replace(/^~\s*/, '').trim().toLowerCase();
  const idOf = name => site.id + '|' + norm(name);
  const person = name => state.people[idOf(name)];
  const send = msg => { try { return chrome.runtime.sendMessage(msg).catch(() => {}); } catch { stop(); } };
  // the extension was updated or removed while this page stayed open
  const stop = () => { dead = true; watch.disconnect(); clearInterval(tick); };

  /* ---------- what a message says in your time ---------- */
  function readings(text, sender, said, key) {
    const them = !site.mail && sender ? person(sender) : null, out = [];
    for (const [i, raw] of T.findTimes(text).entries()) {
      if (raw.whose === 'yours') continue;
      const id = key + '#' + i, t = state.flips[id] ? T.flip(raw) : raw;
      const zone = raw.zone?.zone || them?.zone;
      if (!zone) { out.push({ id, t, raw, unknown: true }); continue; }
      const r = T.convert(t, zone, mine(), said || Date.now());
      if (r.same) continue;
      const lit = raw.zone?.literal;
      const note = lit !== undefined && T.offsetAt(zone, r.start) !== lit ? `Read as ${raw.zone.label} time on that day.` : '';
      out.push({ id, t, raw, r, place: raw.zone?.label || them.label, note, start: r.start });
    }
    // "3pm ET / 12pm PT" is one moment, so say it once
    return out.filter((x, i) => !x.r || !out.slice(0, i).some(y => y.start === x.start && y.raw.zone && x.raw.zone));
  }

  /* ---------- drawing ---------- */
  const css = () => { const c = globalThis.TTTheme.theme(state.settings.color); return `:host{all:initial}*{box-sizing:border-box}
  .line,.chip{font:600 12.5px/1.45 "Clock It Jakarta",system-ui,sans-serif;color:${c.text};background:${c.soft};border-radius:12px}
  .line{display:block;width:fit-content;max-width:100%;padding:3px 8px;margin-top:4px}
  .chip{display:inline;padding:1px 6px;margin:0 2px;white-space:nowrap}
  .line b,.chip b{font-weight:800}.dim{color:#5f5870}
  .hand{width:17px;height:21px;flex:none;clip-path:inset(-6px -6px 0);color:${c.text}}.line:has(.hand){display:flex;gap:7px;align-items:center}
  ${state.settings.motion === false ? '' : globalThis.TTHand.CSS + '.new{animation:ci-in .4s cubic-bezier(.3,1.5,.5,1) both;transform-origin:0 50%}@keyframes ci-in{from{transform:scale(.7);opacity:0}}'}
  button{font:inherit;color:${c.text};background:none;border:0;padding:0 0 0 6px;cursor:pointer;text-decoration:underline;text-underline-offset:2px}
  button:focus-visible{outline:2px solid ${c.main};outline-offset:1px;border-radius:3px}`; };
  const h = (tag, props, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
  const fresh = new Set(); // messages that already made their entrance
  function mark(cls, ...kids) {
    const host = document.createElement('clock-it'), sh = host.attachShadow({ mode: 'open' });
    host.style.cssText = cls === 'line' ? 'display:block;clear:both' : 'display:inline';
    sh.append(h('style', { textContent: css() }), h('span', { className: cls }, ...kids));
    for (const ev of ['click', 'mousedown', 'mouseup', 'pointerdown', 'dblclick']) host.addEventListener(ev, e => e.stopPropagation());
    return host;
  }
  const flipBtn = x => h('button', { type: 'button', title: 'The message did not say am or pm', textContent: x.t.h < 12 ? 'Meant pm?' : 'Meant am?', onclick: () => send({ do: 'flip', id: x.id }) });
  const yours = () => ` in ${P.cityOf(mine())}`;

  function chatLine(m, list) {
    const known = list.filter(x => !x.unknown), kids = [];
    known.forEach((x, i) => {
      const row = h('span', { title: x.note, style: 'display:block' }, h('span', { className: 'dim', textContent: `${T.quote(x.t, h24())} in ${x.place} is ` }), h('b', { textContent: T.say(x.r, h24()) }), i ? '' : ' for you');
      if (!x.raw.sure) row.append(flipBtn(x));
      kids.push(row);
    });
    if (!known.length) {
      const id = idOf(m.sender);
      if (state.people[id]?.skip) return null;
      kids.push(h('span', { textContent: `Where is ${m.sender}?` }), h('button', { type: 'button', textContent: 'Set their city', onclick: () => send({ do: 'ask', id, name: m.sender }) }));
    }
    const line = mark('line', globalThis.TTHand.hand(), h('span', {}, ...kids));
    if (!fresh.has(m.key)) { fresh.add(m.key); line.shadowRoot.querySelector('.line').classList.add('new', 'tap'); }
    return line;
  }

  // e-mails do not change once open, so the time can sit right after the words
  function mailChips(m) {
    const body = m.holder, walker = document.createTreeWalker(body, NodeFilter.SHOW_TEXT, { acceptNode: n => n.parentElement.closest('.gmail_quote,.gmail_attr,blockquote,style,script,clock-it') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT });
    // times are read per block, so that a zone in bold right after the time still counts
    const blocks = new Map();
    while (walker.nextNode()) { const n = walker.currentNode, b = n.parentElement.closest('p,div,li,td,h1,h2,h3,h4,pre') || body; if (!blocks.has(b)) blocks.set(b, []); blocks.get(b).push(n); }
    let asked = false; const todo = [];
    let bi = 0;
    for (const nodes of blocks.values()) {
      const full = nodes.map(n => n.data).join('').replace(/[\u00a0\u202f\n]/g, ' ');
      for (const x of readings(full, '', m.at, m.key + '/' + bi++)) {
        if (x.unknown && (asked || /^\s*(?:On|Sent|Date|Am)\b.*(?:wrote|\d{4})/.test(full))) continue;
        if (x.unknown) asked = true;
        let at = x.unknown ? x.raw.end : x.raw.zoneEnd, node;
        for (node of nodes) { if (at <= node.data.length) break; at -= node.data.length; }
        todo.push({ x, node, at });
      }
    }
    for (const { x, node, at } of todo.reverse()) {
      const chip = x.unknown ? mark('chip', h('span', { className: 'dim', title: 'This e-mail does not say which time zone it means.', textContent: 'time zone unknown' }))
        : mark('chip', h('b', { textContent: T.say(x.r, h24()) }), yours(), ...(x.raw.sure ? [] : [flipBtn(x)]));
      if (x.note) chip.title = x.note;
      const r = document.createRange(); r.setStart(node, Math.min(at, node.data.length)); r.insertNode(chip); chip.before(' ');
    }
  }

  /* ---------- reading the page ---------- */
  const done = new Map();       // element -> what we last drew for it
  let chat = null, lastKey = null, stamp = 0;
  const freshClock = s => { // a clock on the page that is within a few minutes of now
    const n = new Date(), now = n.getHours() * 60 + n.getMinutes();
    return [...(s || '').matchAll(/(\d{1,2})[:.](\d{2})/g)].some(m => { const d = Math.abs((+m[1] % 12) * 60 + +m[2] - now % 720); return Math.min(d, 720 - d) <= 3; });
  };

  function scan() {
    if (dead) return;
    const list = site.messages(), title = site.title();
    count = list.length;
    for (const el of done.keys()) if (!el.isConnected) done.delete(el);
    for (const m of list) {
      if (m.mine === null || !m.holder) continue;
      if (site.mail) {
        const sig = m.key + stamp;
        if (m.mine || done.get(m.el) === sig) continue;
        done.set(m.el, sig); m.holder.querySelectorAll('clock-it').forEach(x => x.remove()); mailChips(m); continue;
      }
      const share = T.readShare(m.text);
      if (share) { onShare(m, share, title); continue; }
      if (m.mine) continue;
      const sig = m.key + '\n' + m.text + '\n' + m.sender + stamp, old = m.holder.querySelector(':scope > clock-it');
      if (done.get(m.el) === sig + !!old) continue;
      old?.remove();
      const found = m.sender ? readings(m.text, m.sender, m.at, m.key) : [], line = found.length ? chatLine(m, found) : null;
      if (line) m.holder.append(line);
      done.set(m.el, sig + !!line);
    }
    if (!site.mail) newInChat(list, title);
    newInList();
    travelled(title);
    watch.takeRecords(); // ignore what we just drew
  }

  function newInChat(list, title) {
    const last = list.at(-1)?.key;
    if (title !== chat) { chat = title; lastKey = last; return; }
    const from = list.findIndex(m => m.key === lastKey);
    if (from >= 0) for (const m of list.slice(from + 1)) {
      const fresh = m.at ? Date.now() - m.at < 3 * MIN : freshClock(m.clock);
      if (m.mine === false && fresh) announce(m.sender, m.text, m.at);
    }
    lastKey = last;
  }

  const seen = new Map(); let listReady = false;
  function newInList() {
    const rows = site.rows().filter(r => r.key);
    for (const r of rows) {
      const before = seen.get(r.key); seen.set(r.key, r.text);
      if (!listReady || !r.unread || before === r.text) continue;
      if ((before === undefined || site.mail) && !freshClock(r.clock)) continue;
      fromOutside(r.title, r.text, r.sender);
    }
    if (rows.length) listReady = true;
  }

  // a chat that is not open: groups put "Lena: " before the text
  function fromOutside(title, text, sender) {
    if (site.mail || sender) return announce(sender || title, text);
    const at = title.split(' @ '); // Telegram writes "Lena @ Group"
    if (at.length > 1) return announce(at[0], text);
    const m = /^([^:\n]{1,40}): ?(.+)$/s.exec(text);
    if (person(title) && !(m && person(m[1]))) return announce(title, text);
    if (m) { if (person(m[1])) announce(m[1], m[2]); return; } // a group and someone we don't know: the chat itself will ask
    announce(title, text);
  }
  document.addEventListener('clock-it-message', e => {
    try { const { title, body } = JSON.parse(e.detail); if (!site.mail && title && body) fromOutside(title.replace(/ 🔕$/, ''), body); } catch {}
  });

  function announce(sender, text, at) {
    if (!sender || state.settings.notify === false) return;
    const list = readings(text, sender, at, ''), known = list.filter(x => !x.unknown);
    const id = idOf(sender);
    if (known.length) {
      const x = known[0], q = T.quote(x.t, h24());
      const more = known.slice(1).map(y => `${T.quote(y.t, h24())} is ${T.say(y.r, h24())}.`).join(' ');
      send({ do: 'notify', id, name: sender, sig: known.map(y => y.start).join(), title: `${sender}'s ${q} is ${T.say(x.r, h24())} for you`,
        body: [`${x.place} to ${P.cityOf(mine())}.`, more, x.raw.sure ? '' : `They didn't say am or pm, so this is a guess.`, `“${text.replace(/\s+/g, ' ').slice(0, 120)}”`].filter(Boolean).join(' ') });
    } else if (list.length && !site.mail && !state.people[id]?.skip)
      send({ do: 'notify', ask: true, id, name: sender, sig: 'ask', title: `${sender} wrote ${list[0].t.text}. Where are they?`, body: 'Click to set their city. You only do this once.' });
  }

  /* ---------- sharing time zones ---------- */
  function onShare(m, zone, title) {
    const key = site.id + ':' + m.key;
    if (state.shares[key]) return;
    state.shares[key] = 1;
    const at = m.at ? (Date.now() - m.at < 2 * MIN ? Date.now() : m.at) : freshClock(m.clock) ? Date.now() : 0; // sites only give the minute
    if (m.mine) return void send({ do: 'shared', key, chat: idOf(title), name: title, zone, at });
    if (!m.sender) return;
    const id = idOf(m.sender);
    send({ do: 'friend', key, id, name: m.sender, zone, at }).then?.(r => {
      if (!r?.used) return;
      const back = !state.sent?.[idOf(title)];
      toast(`${m.sender} shared their time zone. Their times now convert from ${P.cityOf(zone)}.`, ['Undo', () => send({ do: 'forget', id })], ...(back ? [['Share mine too', shareHere]] : []));
    });
  }
  function shareHere() {
    const box = site.composer?.(), text = T.shareText(mine());
    if (!box) return false;
    if (box.textContent.trim()) return false; // never touch something half written
    box.focus();
    const s = getSelection(); s.selectAllChildren(box); s.collapseToEnd();
    document.execCommand('insertText', false, text);
    return box.textContent.includes(text);
  }
  let told = '';
  function travelled(title) {
    const s = state.sent?.[idOf(title || '')], now = mine();
    if (!s || s.zone === now || told === title + now) return;
    told = title + now;
    toast(`${title} still has you on ${P.cityOf(s.zone)} time. You're on ${P.cityOf(now)} time now.`, ['Tell them', shareHere]);
  }
  let box;
  function toast(text, ...acts) {
    box?.remove();
    box = document.createElement('clock-it'); box.style.cssText = 'position:fixed;right:20px;bottom:84px;z-index:2147483647';
    const sh = box.attachShadow({ mode: 'open' }), bye = h('button', { type: 'button', textContent: 'Close', onclick: () => box.remove() });
    sh.append(h('style', { textContent: css() + '.t{display:block;max-width:300px;padding:12px 14px;background:#fff;border-radius:10px;color:#1f1a29;font-size:13.5px;box-shadow:0 4px 18px #0003}.t p{margin:0 0 8px}.t button{padding:0 14px 0 0}' }),
      h('div', { className: 'line t', role: 'status' }, h('p', { textContent: text }), ...acts.map(([t, f]) => h('button', { type: 'button', textContent: t, onclick: () => { if (f() === false) { copyInstead(); } else box.remove(); } })), bye));
    document.documentElement.append(box);
  }
  const copyInstead = () => navigator.clipboard.writeText(T.shareText(mine())).then(() => toast('Copied. Paste it into the chat and send it.'), () => toast('Clear the message box first, then try again.'));

  chrome.runtime.onMessage.addListener((msg, _, reply) => {
    if (msg.do === 'status') reply({ site: site.name, mail: !!site.mail, chat: site.title(), count, composer: !!site.composer?.() });
    if (msg.do === 'share') reply({ ok: shareHere(), text: T.shareText(mine()) });
  });

  /* ---------- start ---------- */
  // the font is handed over as data, because these sites only allow fonts of their own
  for (const [file, range] of [['jakarta', 'U+0-FF,U+2000-206F'], ['jakarta-ext', 'U+100-2BA,U+1E00-1EFF']])
    fetch(chrome.runtime.getURL(`fonts/${file}.woff2`)).then(r => r.arrayBuffer()).then(b => new FontFace('Clock It Jakarta', b, { weight: '200 800', unicodeRange: range }).load()).then(f => document.fonts.add(f)).catch(() => {});
  let timer = 0;
  const soon = () => { timer ||= setTimeout(() => { timer = 0; try { scan(); } catch (e) { console.debug('Clock It:', e); } }, 200); };
  const watch = new MutationObserver(soon);
  const tick = setInterval(() => { if (!chrome.runtime?.id) stop(); else soon(); }, 5000);
  const load = async () => { state = { people: {}, settings: {}, flips: {}, shares: {}, sent: {}, ...await chrome.storage.local.get(['people', 'settings', 'flips', 'shares', 'sent']) }; stamp++; soon(); };
  chrome.storage.onChanged.addListener(load);
  load().then(() => watch.observe(document.body, { childList: true, subtree: true, characterData: true }));
})();

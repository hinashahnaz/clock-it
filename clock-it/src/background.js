// Keeps the friends list, and shows the notifications.
importScripts('places.js', 'times.js');
const T = TTTimes, P = TTPlaces;
const get = async (k, d) => (await chrome.storage.local.get(k))[k] ?? d;
const trim = (o, n) => Object.fromEntries(Object.entries(o).slice(-n));
let line = Promise.resolve(); // one change at a time

const jobs = {
  async notify(m, tab) {
    if ((await get('settings', {})).notify === false) return;
    // the page, the chat list and the site's own notification can all report the same message
    const { recent = {} } = await chrome.storage.session.get('recent'), k = m.id + m.sig, now = Date.now();
    if (now - (recent[k] || 0) < (m.ask ? 36e5 : 12e4)) return;
    await chrome.storage.session.set({ recent: trim({ ...recent, [k]: now }, 200) });
    const id = `tt-${now}`;
    await chrome.storage.session.set({ [id]: { tab: tab?.id, win: tab?.windowId, ask: m.ask && { id: m.id, name: m.name } } });
    await chrome.notifications.create(id, { type: 'basic', iconUrl: chrome.runtime.getURL('icons/128.png'), title: m.title, message: m.body });
  },
  async ask(m) {
    const q = new URLSearchParams({ id: m.id, name: m.name });
    await chrome.windows.create({ url: 'pages/ask.html?' + q, type: 'popup', width: 420, height: 460 });
  },
  async flip(m) {
    const f = await get('flips', {}); if (f[m.id]) delete f[m.id]; else f[m.id] = 1;
    await chrome.storage.local.set({ flips: trim(f, 500) });
  },
  // a friend sent their time zone in a chat
  async friend(m) {
    const shares = await get('shares', {}); if (shares[m.key]) return { used: false };
    const people = await get('people', {}), old = people[m.id];
    // scrolling up can bring back an older one: the newest wins, and so does what you typed after it
    const used = T.validZone(m.zone) && (!old?.zone || m.at > (old.at || 0));
    if (used) people[m.id] = { name: m.name, zone: m.zone, label: P.cityOf(m.zone), from: 'them', at: m.at };
    await chrome.storage.local.set({ people, shares: trim({ ...shares, [m.key]: 1 }, 2000) });
    return { used };
  },
  // you sent yours
  async shared(m) {
    const shares = await get('shares', {}); if (shares[m.key]) return;
    const sent = await get('sent', {}), old = sent[m.chat];
    if (!old || m.at >= old.at) sent[m.chat] = { name: m.name, zone: m.zone, at: m.at };
    await chrome.storage.local.set({ sent, shares: trim({ ...shares, [m.key]: 1 }, 2000) });
  },
  async set(m) {
    const people = await get('people', {});
    people[m.id] = m.skip ? { name: m.name, skip: true } : { name: m.name, zone: m.zone, label: m.label, from: 'you', at: Date.now() };
    await chrome.storage.local.set({ people });
  },
  async forget(m) { const people = await get('people', {}); delete people[m.id]; await chrome.storage.local.set({ people }); },
  async settings(m) { await chrome.storage.local.set({ settings: { ...await get('settings', {}), ...m.change } }); },
  async test() { await chrome.notifications.create('', { type: 'basic', iconUrl: chrome.runtime.getURL('icons/128.png'), title: "Lena's 9am is 5pm for you", message: 'This is only a test. Notifications work.' }); },
};
chrome.runtime.onMessage.addListener((m, from, reply) => {
  if (from.id !== chrome.runtime.id || !Object.hasOwn(jobs, m.do)) return;
  line = line.then(() => jobs[m.do](m, from.tab)).then(r => reply(r ?? {}), e => { console.error(e); reply({ error: String(e) }); });
  return true;
});
chrome.notifications.onClicked.addListener(async id => {
  const n = (await chrome.storage.session.get(id))[id]; chrome.notifications.clear(id);
  if (n?.ask) jobs.ask(n.ask);
  else if (n?.tab) { await chrome.tabs.update(n.tab, { active: true }).catch(() => {}); chrome.windows.update(n.win, { focused: true }).catch(() => {}); }
});

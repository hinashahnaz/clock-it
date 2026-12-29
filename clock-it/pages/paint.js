// Colors, hand and motion shared by both windows. After dark the sky takes a deeper shade of the same color.
const hour = z => { const w = TTTimes.wall(z || Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC', Date.now()); return w[3] + w[4] / 60; };
const isDay = h => h >= 6 && h < 18;
async function paint() {
  const { settings = {} } = await chrome.storage.local.get('settings'), t = TTTheme.theme(settings.color), s = document.documentElement.style;
  for (const [k, v] of Object.entries(t)) s.setProperty('--' + k, v);
  const sky = isDay(hour()) ? t.main : TTTheme.mix(t.main, '#120726', 0.42);
  s.setProperty('--sky', sky); s.setProperty('--onsky', TTTheme.on(sky));
  document.documentElement.classList.toggle('still', settings.motion === false);
}
document.head.append(Object.assign(document.createElement('style'), { textContent: TTHand.CSS }));
const box = document.querySelector('#hand'); box.append(TTHand.hand());
const tap = () => TTHand.tap(box);
box.addEventListener('click', tap); setTimeout(tap, 650); setInterval(tap, 7000);
chrome.storage.onChanged.addListener(paint); paint();

const q = new URLSearchParams(location.search), id = q.get('id'), name = q.get('name'), $ = s => document.querySelector(s);
$('#q').textContent = `Where is ${name}?`;
let hits = [], on = 0;
const save = async p => { tap(); await chrome.runtime.sendMessage({ do: 'set', id, name, ...p }); setTimeout(() => window.close(), 700); };
function draw() {
  $('#hits').replaceChildren(...hits.map((p, i) => {
    const w = TTTimes.wall(p.zone, Date.now()), b = document.createElement('button'), t = document.createElement('span');
    b.type = 'button'; b.className = i === on ? 'on' : ''; t.textContent = `${TTTimes.clock(w[3], w[4])} now`; b.style.setProperty('--i', i); b.append(p.label, t); b.onclick = () => save({ zone: p.zone, label: p.label }); return b;
  }));
  if (!hits.length && $('#city').value.trim()) $('#hits').textContent = 'No match. Try the nearest big city.';
}
$('#city').oninput = e => { hits = TTPlaces.search(e.target.value, 4); on = 0; draw(); };
$('#city').onkeydown = e => {
  if (e.key === 'Enter' && hits[on]) save({ zone: hits[on].zone, label: hits[on].label });
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); on = Math.max(0, Math.min(hits.length - 1, on + (e.key === 'ArrowDown' ? 1 : -1))); draw(); }
};
$('#never').onclick = () => save({ skip: true });

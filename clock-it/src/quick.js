// The box in the window: "5pm EST", "9am berlin", "lena 7pm", or a whole pasted message.
(function (root) {
  const T = root.TTTimes || require('./times.js'), P = root.TTPlaces || require('./places.js');
  const SMALL = /(?<![\p{L}\p{N}])(?:at|in|on|for|from|around|by|time|the|my|our|your|is|o['’]?clock|today|tonight|tomorrow|tmrw|(?:mon|tues|wednes|thurs|fri|satur|sun)day)(?![\p{L}\p{N}])/giu;
  function placeIn(rest, friends) {
    const s = rest.replace(/['’]s(?!\p{L})/giu, '').replace(SMALL, ' ').replace(/[?!.,;:()“”"]/g, ' ').replace(/\s+/g, ' ').trim().toLowerCase();
    if (!s) return null;
    const pal = friends.find(f => f.zone && (f.name.toLowerCase() === s || f.name.toLowerCase().split(' ')[0] === s));
    if (pal) return { zone: pal.zone, label: `${pal.name}'s time` };
    if (Object.hasOwn(P.ABBR, s.toUpperCase())) { const a = P.ABBR[s.toUpperCase()]; return { zone: a[0], label: a[1] }; }
    const off = /^(?:utc|gmt)\s?(?:([+\-−])\s?(\d{1,2}))?$/.exec(s);
    if (off) return { zone: 'offset:' + (off[1] ? (off[1] === '+' ? 60 : -60) * off[2] : 0), label: s.toUpperCase() };
    if (P.PLACES.has(s)) return P.PLACES.get(s);
    return s.length > 2 && s.length < 26 ? P.search(s, 1)[0] || false : false;
  }
  // -> { ask: 'time' | 'place' | 'unknown' } or { list: [{ t, place, r }] }
  function quick(text, friends, mine, now, flipped) {
    text = text.trim();
    let used = text, found = T.findTimes(text);
    if (!found.length) { used = text.replace(/(?<![\p{L}\p{N}:.+\-−])(\d{1,2})(?![\p{N}:.])/u, 'at $1,'); found = T.findTimes(used); } // "5 berlin"
    if (!found.length) return { ask: 'time' };
    let rest = used; for (const f of [...found].reverse()) rest = rest.slice(0, f.start) + ' ' + rest.slice(f.end);
    const place = found.every(f => f.zone) ? null : placeIn(rest, friends), list = [];
    for (const f of found.slice(0, 3)) {
      const z = f.zone || place; if (!z) return { ask: place === false ? 'unknown' : 'place' };
      const t = flipped ? T.flip(f) : f; list.push({ t, place: z.label, r: T.convert(t, z.zone, mine, now) });
    }
    return { list };
  }
  root.TTQuick = quick;
  if (typeof module !== 'undefined') module.exports = quick;
})(typeof globalThis !== 'undefined' ? globalThis : this);

// Finds times written in a message and works out what they are somewhere else.
// No page access here, so it can be tested on its own (see test/times.test.js).
(function (root) {
  const P = root.TTPlaces || require('./places.js');

  /* ---------- reading ---------- */
  const NUM = /(?<![\p{L}\p{N}.,:/$€£¥#+_])(\d{1,2})(?:([:.])([0-5]\d))?(?![\d:]|[.,/]\d|%)(?:\s?(a\.m\.|p\.m\.|am|pm)(?![\p{L}\p{N}])|\s?(uhr|o['’]?clock)(?!\p{L})|(\s?-?ish)(?!\p{L}))?|(?<!\p{L})(noon|midday|midnight)(?!\p{L})/giu;
  const CUE = /(?:(?<!\p{L})(?:at|around|by|before|after|until|till|from|between|um|gegen)|@|~)\s*$/iu;
  const AFTER = /^\s*(?:$|[?!.,;:)\n]|(?:today|tomorrow|tmrw|tmr|tonight|on|or|and|if|is|works?|then|for (?:me|you|us)|my|your|here|there|please|pls|ok|okay|in (?:the )?\p{L}+|with|because|instead|but|so|maybe|sharp|latest|until|till|to|monday|tuesday|wednesday|thursday|friday|saturday|sunday)(?!\p{L})|[-–—]\s*\d|\p{Extended_Pictographic})/iu;
  const SOON = /^\s*(?:tonight|tomorrow (?:morning|afternoon|evening|night)|in the (?:morning|afternoon|evening)|at night)(?!\p{L})/iu;
  const MONTH = /(?<!\p{L})(?:jan|feb|mar|apr|may|june?|july?|aug|sept?|oct|nov|dec)\p{L}*\.?\s*$/iu;
  const MONTH_NEXT = /^(?:st|nd|rd|th)?\s*(?:of\s+)?(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)(?!\p{L})/iu;

  function findTimes(text) {
    const toks = [];
    for (const m of text.matchAll(NUM)) {
      const t = { start: m.index, end: m.index + m[0].length };
      const word = m[7]?.toLowerCase();
      const before = text.slice(0, t.start), after = text.slice(t.end);
      if (word) Object.assign(t, { h: word === 'midnight' ? 0 : 12, m: 0, sure: true, ok: true });
      else {
        t.h = +m[1]; t.m = +(m[3] || 0);
        const ap = m[4]?.[0].toLowerCase();
        if (t.h > 24 || (t.h === 24 && t.m)) continue;
        if (!ap && (MONTH.test(before) || MONTH_NEXT.test(after))) continue;
        t.cue = CUE.test(before);
        if (ap) {
          if (!t.h || t.h > 23) continue;
          if (t.h <= 12) t.h = t.h % 12 + (ap === 'p' ? 12 : 0);
          t.ap = ap; t.sure = t.ok = true;
        } else {
          t.sure = t.h > 12 || t.h === 0 || (m[1].length === 2 && m[1][0] === '0');
          if (t.h === 24) t.h = 0;
          const colon = m[2] === ':';
          t.follows = AFTER.test(after);
          t.ok = colon || !!m[5] || !!m[6] || SOON.test(after) || (t.cue && t.follows && (+m[1] <= 12 || /^\s*(?:$|[?!.,)])/.test(after)));
          t.strong = colon || !!m[5];
          // "2:30-1" or "covid-19" style leftovers
          if (/[-–—]$/.test(before) && !/\d\s?(?:[ap]\.?m\.?)?\s*[-–—]$/i.test(before)) t.ok = false;
        }
      }
      toks.push(t);
    }

    // join "7-9pm", "between 3 and 5", "7 or 8pm"
    const groups = [];
    for (const t of toks) {
      const g = groups.at(-1), last = g?.at(-1);
      if (last) {
        const gap = text.slice(last.end, t.start);
        const range = /^\s*(?:-|–|—|to|til|till|until)\s*$/i.test(gap) || (/^\s*and\s*$/i.test(gap) && /between\s*$/i.test(text.slice(0, last.start)));
        const list = /^\s*(?:or|or at|or around|and|and at|\/|,)\s*$/i.test(gap);
        const back = range || /or/i.test(gap);
        if ((range && (last.ok || t.ok) && (last.ok || t.ap || t.strong) && !g.range) ||
            (list && last.ok && (t.ok || t.follows)) || (list && back && t.ok)) {
          last.ok = t.ok = true; if (range) g.range = true; g.push(t); continue;
        }
      }
      groups.push([t]);
    }

    const out = [];
    for (const g0 of groups) {
      const g = g0.filter(t => t.ok);
      if (!g.length) continue;
      settle(g, g0.range, text);
      const tail = zoneAfter(text, g.at(-1).end);
      const mine = g.map((t, i) => i === g.length - 1 ? tail : zoneAfter(text, t.end));
      const day = dayCue(text, g[0].start, g.at(-1).end);
      const items = g0.range && g.length === 2 ? [[g[0], g[1]]] : g.map(t => [t]);
      items.forEach((pair, i) => {
        const z = (items.length === 1 ? tail : mine[i]) || tail;
        const a = pair[0], b = pair[1];
        out.push({ start: a.start, end: (b || a).end, text: text.slice(a.start, (b || a).end), h: a.h, m: a.m,
          to: b ? { h: b.h, m: b.m } : null, sure: pair.every(t => t.sure), zone: z?.zone ? z : null, whose: z?.whose || null,
          zoneEnd: z?.end ?? (b || a).end, day });
      });
    }
    return out;
  }

  const sentenceAt = (text, a, b) => {
    const s = Math.max(...['\n', '? ', '! ', '. '].map(x => text.lastIndexOf(x, a - 1) + 1), 0);
    const ends = ['\n', '? ', '! ', '. '].map(x => text.indexOf(x, b)).filter(i => i >= 0);
    return [s, Math.min(text.length, ...ends)];
  };

  // decide am or pm where the message did not say
  function settle(g, range, text) {
    const known = g.find(t => t.ap), h12 = t => t.h % 12;
    const [s, e] = sentenceAt(text, g[0].start, g.at(-1).end);
    const near = text.slice(s, e).replace(/good (?:morning|afternoon|evening|night)/gi, '');
    const part = /(?<!\p{L})(breakfast|morning|lunch|afternoon|evening|dinner|tonight|night)(?!\p{L})/iu.exec(near)?.[1].toLowerCase();
    const guess = h => {
      const x = h % 12;
      if (part === 'morning' || part === 'breakfast') return x;
      if (part === 'afternoon' || part === 'evening' || part === 'dinner') return x + 12;
      if (part === 'lunch') return x === 11 || x === 10 ? x : x + 12;
      if (part === 'night' || part === 'tonight') return x < 5 ? x : x + 12;
      return x >= 8 ? x : x + 12;
    };
    if (g.some(t => t.sure && !t.ap)) g.forEach(t => { if (!known) t.sure = true; });
    g.forEach((t, i) => {
      if (t.sure) return;
      if (known) {
        const ap = known.h >= 12 ? 12 : 0;
        if (!range) t.h = h12(t) + ap;
        else if (t === g[0]) t.h = h12(t) >= h12(known) ? h12(t) + (12 - ap) : h12(t) + ap;
        else { t.h = h12(t) + ap; if (h12(t) <= h12(known)) t.h = (t.h + 12) % 24; }
        t.sure = true;
      } else if (i) {
        const x = h12(t); t.h = x > h12(g[0]) ? x + (g[0].h >= 12 ? 12 : 0) : (x + (g[0].h >= 12 ? 0 : 12)) % 24;
      } else { t.h = guess(t.h); if (part) t.sure = true; }
    });
  }

  const names = [...P.PLACES.keys()].sort((a, b) => b.length - a.length).map(n => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|');
  const FILLER = /^(?:\s*,?\s*(?:sharp|today|tonight|tomorrow|tmrw|(?:on |this |next )?(?:mon|tues?|wed(?:nes)?|thu(?:rs)?|fri|sat(?:ur)?|sun)(?:day)?|in the (?:morning|afternoon|evening)|at night)(?!\p{L}))+/iu;
  const TIME_WORD = '(?:\\s+(?:standard|daylight|summer))?\\s+time';
  const CITY = new RegExp(`^(${names})(?:'s)?${TIME_WORD}(?!\\p{L})`, 'iu');
  const IN_CITY = new RegExp(`^(?:in|for) (${names})(?!\\p{L})`, 'iu');
  const BARE_CITY = new RegExp(`^(${names})(?=\\))`, 'iu');
  const LOWER_OK = /^(?:pst|pdt|edt|cet|cest|jst|pkt|kst)$/; // the others are ordinary words in some language

  function zoneAfter(text, at) {
    let i = at;
    const fill = FILLER.exec(text.slice(i)); if (fill) i += fill[0].length;
    const lead = /^\s*,?\s*\(?\s*/.exec(text.slice(i))[0]; i += lead.length;
    const s = text.slice(i), paren = lead.includes('(');
    let m;
    if ((m = /^(?:my|our) time(?!\p{L})|^(?:for me|here)(?!\p{L})/iu.exec(s))) return { whose: 'theirs', end: i + m[0].length };
    if ((m = /^(?:your|ur) time(?!\p{L})|^(?:for you|there)(?!\p{L})/iu.exec(s))) return { whose: 'yours', end: i + m[0].length };
    if ((m = /^(?:UTC|GMT|Z(?![\p{L}\d]))(?:\s?([+\-−])\s?(\d{1,2})(?::?([0-5]\d))?(?!\d))?(?!\p{L})/iu.exec(s))) {
      const off = m[1] ? (m[1] === '+' ? 1 : -1) * (+m[2] * 60 + +(m[3] || 0)) : 0;
      if (Math.abs(off) <= 840) return { zone: 'offset:' + off, label: m[0].replace(/\s/g, '').toUpperCase(), end: i + m[0].length };
    }
    if ((m = /^\p{L}{2,4}(?!\p{L})/u.exec(s))) {
      const up = m[0].toUpperCase(), a = Object.hasOwn(P.ABBR, up) && P.ABBR[up];
      if (a && (m[0] === up || LOWER_OK.test(m[0]))) return { zone: a[0], label: a[1], written: up, literal: a[2], end: i + m[0].length };
    }
    if ((m = CITY.exec(s) || IN_CITY.exec(s) || (paren && BARE_CITY.exec(s)))) {
      const word = m[1], p = P.PLACES.get(word.toLowerCase());
      if (word.length > 2 || word === word.toUpperCase()) return { zone: p.zone, label: p.label, end: i + m[0].length };
    }
    return null;
  }

  const DAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
  const MON = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
  function dayCue(text, a, b) {
    const [s, e] = sentenceAt(text, a, b), t = text.slice(s, e);
    if (/(?<!\p{L})(?:tomorrow|tmrw|tmr)(?!\p{L})/iu.test(t)) return { plus: 1 };
    if (/(?<!\p{L})yesterday(?!\p{L})/iu.test(t)) return { plus: -1 };
    if (/(?<!\p{L})(?:today|tonight)(?!\p{L})/iu.test(t)) return { plus: 0 };
    const mon = '(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)\\p{L}*';
    let m = new RegExp(`(?<!\\p{L})${mon}\\.?\\s+(\\d{1,2})(?!\\d|:)`, 'iu').exec(t), d = m && [m[1], m[2]];
    if (!m && (m = new RegExp(`(?<!\\d)(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?${mon}`, 'iu').exec(t))) d = [m[2], m[1]];
    if (d && +d[1] >= 1 && +d[1] <= 31) return { month: MON.indexOf(d[0].toLowerCase()) + 1, date: +d[1] };
    m = /(?<!\p{L})(sunday|monday|tuesday|wednesday|thursday|friday|saturday)(?!\p{L})/iu.exec(t);
    return m ? { weekday: DAYS.indexOf(m[1].toLowerCase()) } : null;
  }

  /* ---------- converting ---------- */
  const fmts = new Map();
  function wall(zone, ms) {
    if (zone.startsWith('offset:')) {
      const d = new Date(ms + zone.slice(7) * 60000);
      return [d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate(), d.getUTCHours(), d.getUTCMinutes()];
    }
    if (!fmts.has(zone)) fmts.set(zone, new Intl.DateTimeFormat('en-US', { timeZone: zone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' }));
    const o = {}; for (const p of fmts.get(zone).formatToParts(ms)) o[p.type] = +p.value;
    return [o.year, o.month, o.day, o.hour, o.minute];
  }
  const asUTC = w => Date.UTC(w[0], w[1] - 1, w[2], w[3] || 0, w[4] || 0);
  const offsetAt = (zone, ms) => Math.round((asUTC(wall(zone, ms)) - Math.floor(ms / 60000) * 60000) / 60000);
  function instant(zone, w) {
    const guess = asUTC(w); let ms = guess - offsetAt(zone, guess) * 60000;
    return guess - offsetAt(zone, ms) * 60000;
  }
  const validZone = z => { try { if (typeof z !== 'string' || !/^(?:UTC|[A-Za-z]+(?:\/[A-Za-z0-9_+-]+){1,2})$/.test(z)) return false; new Intl.DateTimeFormat('en', { timeZone: z }); return true; } catch { return false; } };

  // time: from findTimes. zone: where it was said. mine: where you are. said: when the message was sent.
  function convert(time, zone, mine, said) {
    const now = wall(zone, said), today = Date.UTC(now[0], now[1] - 1, now[2]), day = 864e5, c = time.day;
    let d = today;
    if (c?.month) { d = Date.UTC(now[0], c.month - 1, c.date); if (d < today - 60 * day) d = Date.UTC(now[0] + 1, c.month - 1, c.date); }
    else if (c?.weekday !== undefined) d = today + (c.weekday - new Date(today).getUTCDay() + 7) % 7 * day;
    else if (c) d = today + c.plus * day;
    else if (time.h * 60 + time.m < now[3] * 60 + now[4]) d = today + day;
    const at = (h, m, dd) => { const x = new Date(dd); return instant(zone, [x.getUTCFullYear(), x.getUTCMonth() + 1, x.getUTCDate(), h, m]); };
    const start = at(time.h, time.m, d);
    const end = time.to ? at(time.to.h, time.to.m, time.to.h * 60 + time.to.m <= time.h * 60 + time.m ? d + day : d) : null;
    const w = wall(mine, start), w2 = end && wall(mine, end);
    const shift = x => Math.round((Date.UTC(x[0], x[1] - 1, x[2]) - d) / day);
    return { start, end, h: w[3], m: w[4], days: shift(w), to: w2 && { h: w2[3], m: w2[4] }, same: offsetAt(zone, start) === offsetAt(mine, start) };
  }

  const clock = (h, m, h24) => h24 ? `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}` : `${h % 12 || 12}${m ? ':' + String(m).padStart(2, '0') : ''}${h < 12 ? 'am' : 'pm'}`;
  const say = (r, h24) => clock(r.h, r.m, h24) + (r.to ? ' to ' + clock(r.to.h, r.to.m, h24) : '') + (r.days > 0 ? ' the next day' : r.days < 0 ? ' the day before' : '');
  const flip = t => ({ ...t, h: (t.h + 12) % 24, to: t.to && { h: (t.to.h + 12) % 24, m: t.to.m } });
  // what was written, with the am or pm spelled out when we had to guess it
  const quote = (t, h24) => t.sure && !/^\d{1,2}$/.test(t.text) ? t.text : clock(t.h, t.m, h24) + (t.to ? ' to ' + clock(t.to.h, t.to.m, h24) : '');

  /* ---------- sharing a time zone inside a chat ---------- */
  const shareText = zone => `My time zone is ${P.cityOf(zone)} (${zone})`;
  function readShare(text) {
    const m = /^\s*My time zone is [^()\n]{1,40} \(([\w/+-]{3,40})\)\s*$/.exec(text);
    return m && validZone(m[1]) ? m[1] : null;
  }

  root.TTTimes = { findTimes, convert, say, clock, flip, quote, wall, offsetAt, validZone, shareText, readShare };
  if (typeof module !== 'undefined') module.exports = root.TTTimes;
})(typeof globalThis !== 'undefined' ? globalThis : this);

// The "clock it" hand, in one place: the window, the city page and the lines in chats all use it.
(function (root) {
  const NS = 'http://www.w3.org/2000/svg';
  const el = (t, a, ...k) => { const e = document.createElementNS(NS, t); for (const [n, v] of Object.entries(a)) e.setAttribute(n, v); e.append(...k); return e; };
  function hand() {
    const line = { fill: 'none', stroke: 'currentColor', 'stroke-width': 13, 'stroke-linecap': 'round' };
    return el('svg', { viewBox: '14 10 100 122', class: 'hand', 'aria-hidden': 'true' },
      el('g', { class: 'sparks', ...line, 'stroke-width': 4.5 }, el('path', { d: 'M27 42L20 34' }), el('path', { d: 'M23 54H16' }), el('path', { d: 'M27 66L20 74' })),
      el('g', { class: 'rest', ...line }, el('path', { d: 'M80 60L66 24' }), el('path', { d: 'M90 62L87 20' }), el('path', { d: 'M99 68L108 32' })),
      el('path', { class: 'finger', ...line, d: 'M38 50C46 35 62 34 72 50L80 66' }),
      el('path', { class: 'thumb', ...line, d: 'M38 58C48 66 54 74 62 88' }),
      el('path', { fill: 'currentColor', d: 'M58 84C64 74 72 62 84 56C96 54 106 62 105 74C104 88 98 96 98 112V160H70V112C70 102 62 96 58 84Z' }));
  }
  // two taps: open, touch, open, touch
  const CSS = `.hand{overflow:visible;display:block}.hand .finger{transform-origin:80px 62px}.hand .thumb{transform-origin:62px 88px}.hand .rest{transform-origin:90px 70px}
.hand .sparks{opacity:0;transform-origin:42px 54px}
.tap .finger{animation:ci-f .9s both}.tap .thumb{animation:ci-t .9s both}.tap .rest{animation:ci-r .9s both}.tap .sparks{animation:ci-s .9s both}
@keyframes ci-f{0%,45%,100%{transform:none}22%,68%{transform:rotate(20deg)}}
@keyframes ci-t{0%,45%,100%{transform:none}22%,68%{transform:rotate(-17deg)}}
@keyframes ci-r{0%,45%,100%{transform:none}22%,68%{transform:rotate(3deg)}}
@keyframes ci-s{0%,40%,58%,86%{opacity:0;transform:scale(.6)}47%,93%{opacity:1;transform:none}100%{opacity:0;transform:scale(1.15)}}`;
  const tap = box => { box.classList.remove('tap'); void box.getBoundingClientRect(); box.classList.add('tap'); };
  root.TTHand = { hand, tap, CSS, el };
})(globalThis);

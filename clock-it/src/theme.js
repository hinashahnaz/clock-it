// One chosen color, turned into a small set that stays readable whatever was picked.
(function (root) {
  const COLORS = { Purple: '#7c3aed', Pink: '#db2777', Red: '#dc2626', Orange: '#ea580c', Green: '#15803d', Blue: '#2563eb' };
  const DEFAULT = COLORS.Purple;
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const hex = c => '#' + c.map(x => Math.round(x).toString(16).padStart(2, '0')).join('');
  const mix = (a, b, t) => hex(rgb(a).map((x, i) => x * (1 - t) + rgb(b)[i] * t));
  const light = h => { const [r, g, b] = rgb(h).map(x => (x /= 255) <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const contrast = (a, b) => { const [x, y] = [light(a), light(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
  const on = c => contrast(c, '#ffffff') >= 4 ? '#ffffff' : '#1c1626';
  function theme(color) {
    const main = /^#[0-9a-f]{6}$/i.test(color || '') ? color.toLowerCase() : DEFAULT, soft = mix(main, '#ffffff', 0.9);
    let text = main; for (let t = 0.05; contrast(text, soft) < 5 && t <= 1; t += 0.05) text = mix(main, '#000000', t);
    return { main, soft, text, on: on(main) };
  }
  root.TTTheme = { COLORS, DEFAULT, theme, contrast, mix, on };
  if (typeof module !== 'undefined') module.exports = root.TTTheme;
})(typeof globalThis !== 'undefined' ? globalThis : this);

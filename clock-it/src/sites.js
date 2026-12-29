// How each site marks its messages. If a site redesigns and the extension goes quiet, fix it here.
(() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const clean = s => (s || '').replace(/[\u200e\u200f\u202a-\u202e]/g, '').replace(/\s+/g, ' ').trim();
  // message text without the parts the site adds to it (its own clock, reactions, quoted replies)
  function textOf(el, drop) {
    if (!el) return '';
    const c = el.cloneNode(true);
    if (drop) $$(drop, c).forEach(x => x.remove());
    $$('br', c).forEach(b => b.replaceWith('\n'));
    $$('p,div,li,tr,blockquote,h1,h2,h3', c).forEach(b => b.append('\n'));
    return c.textContent.replace(/[\u200e\u200f\u202a-\u202e]/g, '').replace(/\u00a0|\u202f/g, ' ').trim();
  }

  /* ---------- WhatsApp Web ---------- */
  // "[10:13 AM, 12/28/2026] Lena: " -> when and who. Day and month order depends on the language, so take the reading closest to now.
  function prePlain(raw) {
    const m = /^\[(.+?)\]\s*(.*?):\s*$/s.exec(raw || ''); if (!m) return {};
    const t = /(\d{1,2})[:.](\d{2})(?::\d{2})?\s*([ap])?/i.exec(m[1].replace(/[\u202f\u00a0]/g, ' '));
    const d = /(\d{1,4})[./-]\s?(\d{1,2})[./-]\s?(\d{1,4})/.exec(m[1]);
    let at = null;
    if (t && d) {
      const h = t[3] ? t[1] % 12 + (t[3].toLowerCase() === 'p' ? 12 : 0) : +t[1], [a, b, c] = d.slice(1).map(Number);
      const tries = d[1].length === 4 ? [[a, b, c]] : [[c, b, a], [c, a, b]];
      at = tries.filter(([, mo, da]) => mo >= 1 && mo <= 12 && da >= 1 && da <= 31).map(([y, mo, da]) => new Date(y < 100 ? 2000 + y : y, mo - 1, da, h, +t[2]).getTime())
        .filter(x => x < Date.now() + 36e5).sort((x, y) => y - x)[0] ?? null;
    }
    return { at, author: clean(m[2]) };
  }
  const QUOTED = '[data-testid="quoted-message"],[aria-label*="uoted" i],.quoted-mention';
  const whatsapp = {
    id: 'wa', name: 'WhatsApp Web', test: () => location.hostname === 'web.whatsapp.com',
    title: () => clean(($('#main header [data-testid="conversation-info-header-chat-title"]') || $('#main header span[dir="auto"][title]') || $('#main header span[dir="auto"]'))?.textContent),
    messages() {
      const main = $('#main'); if (!main) return [];
      const rows = $$('[data-id]', main).filter(r => $('[data-pre-plain-text]', r) && !r.parentElement.closest('[data-id]'));
      const side = new Map(), box = main.getBoundingClientRect();
      const out = rows.map(r => {
        const pre = $('[data-pre-plain-text]', r), { at, author } = prePlain(pre.getAttribute('data-pre-plain-text')), id = r.dataset.id;
        let mine = null;
        if (/^true_/.test(id) || $('.message-out,[data-testid="tail-out"],[data-icon^="msg-check"],[data-icon^="msg-dblcheck"],[data-icon="msg-time"]', r)) mine = true;
        else if (/^false_/.test(id) || $('.message-in,[data-testid="tail-in"]', r)) mine = false;
        if (mine !== null && author) side.set(author, mine);
        return { r, pre, at, author, id, mine };
      });
      return out.map(({ r, pre, at, author, id, mine }) => {
        if (mine === null) mine = side.get(author) ?? null;
        if (mine === null) { // no mark at all: your own bubbles sit on the right
          const b = ($('[data-testid="msg-container"]', r) || pre).getBoundingClientRect();
          const left = b.left - box.left, right = box.right - b.right;
          if (b.width && Math.abs(left - right) > 24) mine = right < left;
        }
        const parts = $$('.selectable-text,[data-testid="selectable-text"]', pre).filter(x => !x.closest(QUOTED) && !x.parentElement.closest('.selectable-text,[data-testid="selectable-text"]'));
        return { el: r, key: id, text: parts.map(p => textOf(p)).join('\n'), mine, sender: author, at, holder: pre };
      });
    },
    rows: () => $$('#pane-side [role="listitem"],#pane-side [role="row"]').map(el => {
      const t = $('[data-testid="cell-frame-title"] span[title]', el) || $('span[title][dir="auto"]', el) || $('span[title]', el);
      const last = $('[data-testid="last-msg-status"]', el) || $$('span[title]', el).find(s => s !== t && !s.contains(t)) ;
      const badge = $('[data-testid="icon-unread-count"]', el) || $$('span', el).find(s => !s.children.length && /^\d{1,3}$/.test(s.textContent.trim()) && !t?.contains(s) && !last?.contains(s));
      return { key: clean(t?.textContent), title: clean(t?.textContent), text: clean(last?.textContent), unread: !!badge, clock: el.textContent };
    }),
    composer: () => $('#main footer [contenteditable="true"]'),
  };

  /* ---------- Telegram Web, both versions ---------- */
  const telegramK = {
    id: 'tg', name: 'Telegram Web', test: () => location.hostname === 'web.telegram.org' && location.pathname.startsWith('/k'),
    title: () => clean($('.chat.active .chat-info .peer-title, .chat-info .user-title .peer-title, .chat-info .peer-title')?.textContent),
    messages() {
      const box = $('.chat.active .bubbles') || $('.bubbles'); if (!box) return [];
      const group = !!$('.is-chat', box) || box.classList.contains('is-chat'), title = this.title();
      return $$('.bubble[data-mid]', box).filter(b => !b.matches('.service,.is-date')).map(b => {
        const m = $('.message', b), who = group ? clean($('.name .peer-title', b.closest('.bubbles-group') || b)?.textContent) : title;
        return { el: b, key: b.dataset.peerId + '_' + b.dataset.mid, text: textOf(m, '.time,.time-inner,.reactions,reactions-element,.reply,.web,.name,.document-container,.webpage'), mine: b.classList.contains('is-out'),
          sender: who, at: b.dataset.timestamp ? b.dataset.timestamp * 1000 : null, holder: m };
      });
    },
    rows: () => $$('.chatlist-chat').map(el => {
      const sub = $('.row-subtitle', el)?.cloneNode(true); if (sub) $$('.dialog-subtitle-badge,.badge', sub).forEach(x => x.remove());
      return { key: el.dataset.peerId, title: clean($('.user-title .peer-title,.peer-title', el)?.textContent), text: clean(sub?.textContent),
        unread: !!$('.dialog-subtitle-badge-unread', el) && $('.dialog-subtitle-badge-unread', el).textContent.trim() !== '', clock: $('.message-time', el)?.textContent || '' };
    }),
    composer: () => $('.chat.active .input-message-input[contenteditable="true"]:not(.input-field-input-fake)') || $('.input-message-input[contenteditable="true"]:not(.input-field-input-fake)'),
  };
  const telegramA = {
    id: 'tg', name: 'Telegram Web', test: () => location.hostname === 'web.telegram.org',
    title: () => clean($('.MiddleHeader .ChatInfo .fullName')?.textContent),
    messages() {
      const list = $$('.MessageList').at(-1); if (!list) return [];
      const group = !!$('.MiddleHeader .group-status'), title = this.title();
      return $$('.Message[data-message-id]', list).map(b => {
        const m = $('.text-content', b), box = b.closest('.sender-group-container') || b;
        const who = group ? clean($('.message-title .sender-title', box)?.textContent) : title;
        return { el: b, key: title + '_' + b.dataset.messageId, text: textOf(m, '.MessageMeta,.Reactions,.message-time,.EmbeddedMessage'), mine: b.classList.contains('own'), sender: who, at: null,
          clock: $('.message-time', b)?.textContent || '', holder: m };
      });
    },
    rows: () => $$('.chat-list .Chat, .ChatFolders .Chat').map(el => {
      const from = clean($('.last-message .sender-name', el)?.textContent), t = clean($('.fullName', el)?.textContent);
      return { key: $('a[href]', el)?.getAttribute('href') || t, title: t, sender: from, text: clean($('.last-message-summary', el)?.textContent), unread: !!$('[data-testid="chat-unread"]', el), clock: $('.time', el)?.textContent || '' };
    }),
    composer: () => $('.Transition_slide-active #editable-message-text') || $('#editable-message-text'),
  };

  /* ---------- Gmail ---------- */
  const gmail = {
    id: 'gm', name: 'Gmail', mail: true, test: () => location.hostname === 'mail.google.com',
    title: () => clean($('h2.hP')?.textContent),
    messages() {
      const me = /([\w.+-]+@[\w.-]+\.\w+) - [^-]*$/.exec(document.title)?.[1]?.toLowerCase();
      return $$('.adn .a3s').filter(b => !b.closest('[contenteditable="true"]')).map(b => {
        const m = b.closest('.adn'), from = $('.gD', m), when = Date.parse(($('.g3', m)?.getAttribute('title') || '').replace(/[\u202f\u00a0]/g, ' ').replace(/ at /, ' '));
        return { el: b, key: m.dataset.legacyMessageId || m.dataset.messageId || '', holder: b, sender: clean(from?.getAttribute('name') || from?.textContent), mine: !!me && from?.getAttribute('email')?.toLowerCase() === me, at: when || null };
      });
    },
    rows: () => $$('tr.zA').map(el => {
      const from = $('.yW [email]', el), id = $('[data-legacy-last-message-id]', el);
      return { key: id?.dataset.legacyLastMessageId || clean(from?.textContent) + clean($('.bog', el)?.textContent), title: clean(from?.getAttribute('name') || from?.textContent),
        text: clean($('.bog', el)?.textContent) + '\n' + clean($('.y2', el)?.textContent).replace(/^\s*[-–—]\s*/, ''), unread: el.classList.contains('zE'), clock: $('.xW', el)?.textContent || '' };
    }),
  };

  globalThis.TTSite = [whatsapp, telegramK, telegramA, gmail].find(s => s.test());
})();

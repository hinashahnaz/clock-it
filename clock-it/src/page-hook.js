// Runs inside WhatsApp and Telegram pages. When the page announces a new message with its own
// notification, pass the same title and text to the extension. This is what makes it work while
// the chat tab is in the background. Nothing is changed or blocked.
(() => {
  const tell = (title, body) => { try { document.dispatchEvent(new CustomEvent('clock-it-message', { detail: JSON.stringify({ title: String(title || ''), body: String(body || '') }) })); } catch {} };
  const Real = window.Notification;
  if (Real) window.Notification = new Proxy(Real, { construct(T, a, N) { tell(a[0], a[1]?.body); return Reflect.construct(T, a, N === window.Notification ? T : N); } });
  const reg = window.ServiceWorkerRegistration?.prototype, show = reg?.showNotification;
  if (show) reg.showNotification = function (t, o) { tell(t, o?.body); return show.apply(this, arguments); };
  // Telegram's "A" version asks its service worker to show the notification
  const sw = window.ServiceWorker?.prototype, post = sw?.postMessage;
  if (post) sw.postMessage = function (d) { if (d?.type === 'showMessageNotification' && d.payload?.kind !== 'reaction') tell(d.payload?.title, d.payload?.body); return post.apply(this, arguments); };
})();

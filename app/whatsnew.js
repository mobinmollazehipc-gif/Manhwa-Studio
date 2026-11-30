/* «تازه‌ها» — after the app updates, show this version's CHANGELOG section once.
   The section is taken from CHANGELOG.md at build time (assemble.py) and shipped
   as window.MS_WHATS_NEW, so the text can never drift from the changelog. */
(function initWhatsNew() {
  'use strict';
  const DATA = window.MS_WHATS_NEW;
  if (!DATA || !Array.isArray(DATA.groups) || !DATA.groups.length) return;
  const META = document.querySelector('meta[name="ms-version"]');
  const VERSION = (META && META.content) || DATA.version || '';
  if (!VERSION) return;
  const ov = document.getElementById('ovNew');
  if (!ov) return;
  const KEY = 'ms6.seenWhatsNew';
  let seen = '';
  try { seen = localStorage.getItem(KEY) || ''; } catch (e) { seen = ''; }
  if (seen === VERSION) return;          // this version was already introduced

  const title = ov.querySelector('h2');
  if (title) title.textContent = 'تازه‌ها در نسخهٔ ' + VERSION;
  const body = ov.querySelector('.mb');
  if (body) {
    body.textContent = '';
    for (const g of DATA.groups) {
      if (g.h) {
        const h = document.createElement('h3');
        h.className = 'wnh';
        h.textContent = g.h;
        body.append(h);
      }
      const ul = document.createElement('ul');
      ul.className = 'wnl';
      for (const item of g.items || []) {
        const li = document.createElement('li');
        li.innerHTML = item;             // built from our own CHANGELOG (escaped, then <b>/<code>)
        ul.append(li);
      }
      if (ul.children.length) body.append(ul);
    }
    if (!body.children.length) return;
  }

  let closed = false;
  const close = () => {
    if (closed) return;
    closed = true;
    ov.classList.remove('on');
    try { localStorage.setItem(KEY, VERSION); } catch (e) { }
  };
  for (const b of ov.querySelectorAll('[data-close]')) b.addEventListener('click', close);
  ov.addEventListener('click', e => { if (e.target === ov) close(); });
  addEventListener('keydown', e => {
    if (e.key === 'Escape' && ov.classList.contains('on')) { close(); e.stopPropagation(); }
  });
  /* let the editor paint first; the overlay must never delay the first page */
  setTimeout(() => { if (!closed) ov.classList.add('on'); }, 900);
})();

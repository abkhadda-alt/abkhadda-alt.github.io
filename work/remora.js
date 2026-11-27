/* Remora Care case study: renders screens into the hero and runs the clickable prototype. */
(() => {
  const tpl = name => document.getElementById('tpl-' + name).content.firstElementChild.cloneNode(true);

  // hero: three static screens
  const shots = document.getElementById('hero-shots');
  ['p-remind', 'p-home', 'c-today'].forEach(name => {
    const phone = document.createElement('div');
    phone.className = 'phone';
    phone.setAttribute('inert', '');
    phone.setAttribute('aria-hidden', 'true');
    phone.appendChild(tpl(name));
    shots.appendChild(phone);
  });

  // prototype
  const phone = document.getElementById('proto-phone');
  const tabBtns = [...document.querySelectorAll('.proto-tabs [data-go]')];
  const notes = [...document.querySelectorAll('[data-note]')];
  const names = ['p-home', 'p-remind', 'p-people', 'p-help', 'c-today', 'c-new', 'c-week'];
  const screens = {};
  names.forEach(n => { const s = tpl(n); s.hidden = true; screens[n] = s; phone.appendChild(s); });

  function go(name) {
    names.forEach(n => { screens[n].hidden = n !== name; });
    tabBtns.forEach(b => b.setAttribute('aria-pressed', b.dataset.go === name));
    notes.forEach(n => { n.hidden = n.dataset.note !== name; });
    const sc = screens[name].querySelector('.scroll');
    if (sc) sc.scrollTop = 0;
  }

  function pillsTaken() {
    const next = screens['p-home'].querySelector('[data-next]');
    next.innerHTML = '<p class="r-lbl">Well done</p><p class="r-t">Morning pills: done ✓</p><p class="r-p">Next: lunch at 12:00. We\'ll remind you.</p>';
    const rows = screens['c-today'];
    rows.querySelector('[data-progress]').textContent = '3 of 5 reminders done today';
  }

  phone.addEventListener('click', e => {
    const btn = e.target.closest('button');
    if (!btn) return;

    if (btn.hasAttribute('data-took')) pillsTaken();

    if (btn.hasAttribute('data-call')) {
      phone.querySelectorAll('[data-call]').forEach(p => p.classList.remove('calling'));
      btn.classList.add('calling');
      btn.querySelector('small').textContent = 'Calling…';
      return;
    }

    if (btn.dataset.say) {
      const toast = btn.closest('.screen').querySelector('[data-toast]');
      toast.textContent = btn.dataset.say;
      toast.hidden = false;
      return;
    }

    if (btn.dataset.saySelf) { btn.textContent = btn.dataset.saySelf; return; }

    const group = btn.closest('[data-group]');
    if (group) { group.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b === btn)); return; }

    if (btn.hasAttribute('data-save')) {
      const list = screens['c-today'].querySelector('[data-rows]');
      if (!list.querySelector('.new')) {
        list.insertAdjacentHTML('beforeend', '<div class="r-row new"><span class="tm">18:00</span><span class="ti">Evening pills</span><span class="r-chip up">New</span></div>');
        screens['c-today'].querySelector('[data-progress]').textContent = '3 of 6 reminders done today';
      }
      go('c-today');
      const sc = screens['c-today'].querySelector('.scroll');
      sc.scrollTop = sc.scrollHeight;
      return;
    }

    if (btn.dataset.go) go(btn.dataset.go);
  });

  tabBtns.forEach(b => b.addEventListener('click', () => go(b.dataset.go)));
  go('p-home');
})();

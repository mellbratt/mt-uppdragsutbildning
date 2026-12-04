// Sök och filter i kurskatalogen, enligt sh.se:s mönster med filterrutor i ett gult band.
// Filterläget sparas i URL:en så att en filtrerad vy kan delas som länk.
(function () {
  const data = JSON.parse(document.getElementById('data').textContent);
  const q = document.getElementById('q');
  const form = document.getElementById('query');
  const filtersEl = document.getElementById('filters');
  const activeEl = document.getElementById('active');
  const countEl = document.getElementById('count');
  const emptyEl = document.getElementById('empty');
  const rows = new Map([...document.querySelectorAll('.row')].map((el) => [el.dataset.slug, el]));
  const chevron = '<svg viewBox="0 0 10 10" aria-hidden="true"><path d="M1 3l4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>';

  const groups = [
    { key: 'amnen', label: 'Ämne' },
    { key: 'malgrupper', label: 'Målgrupp' },
    { key: 'format', label: 'Format' },
    { key: 'tid', label: 'Tid' },
    { key: 'hp', label: 'Högskolepoäng' },
  ];
  const state = Object.fromEntries(groups.map((g) => [g.key, new Set()]));
  const boxes = {};

  // Läs in läget från URL:en
  const params = new URLSearchParams(location.search);
  q.value = params.get('q') || '';
  groups.forEach((g) => params.getAll(g.key).forEach((v) => state[g.key].add(v)));

  // En filterruta per grupp: knapp med etikett och valt värde, och en panel med kryssrutor
  groups.forEach((g) => {
    const values = [...new Set(data.flatMap((d) => d[g.key]))].sort((a, b) => a.localeCompare(b, 'sv'));
    const box = document.createElement('div');
    box.className = 'filter-box';
    const id = `panel-${g.key}`;
    box.innerHTML = `
      <button class="filter-box__button" type="button" aria-expanded="false" aria-controls="${id}">
        <span class="filter-box__label">${g.label}</span>
        <span class="filter-box__value"><span class="v">Alla</span>${chevron}</span>
      </button>
      <div class="filter-box__panel" id="${id}" hidden></div>`;
    const panel = box.querySelector('.filter-box__panel');
    values.forEach((v, i) => {
      const label = document.createElement('label');
      label.innerHTML = `<input type="checkbox" id="${g.key}-${i}">`;
      label.append(' ' + v);
      const input = label.querySelector('input');
      input.value = v;
      input.checked = state[g.key].has(v);
      input.addEventListener('change', () => {
        input.checked ? state[g.key].add(v) : state[g.key].delete(v);
        if (input.checked) window.spara(`filter/${g.label}/${v}`);
        update();
      });
      panel.appendChild(label);
    });
    const button = box.querySelector('button');
    button.addEventListener('click', () => toggle(g.key, button.getAttribute('aria-expanded') !== 'true'));
    boxes[g.key] = { box, button, panel };
    filtersEl.appendChild(box);
  });

  function toggle(key, open) {
    Object.entries(boxes).forEach(([k, b]) => {
      const isOpen = k === key && open;
      b.button.setAttribute('aria-expanded', isOpen);
      b.panel.hidden = !isOpen;
    });
  }
  document.addEventListener('click', (e) => { if (!filtersEl.contains(e.target)) toggle(null, false); });
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    const open = Object.values(boxes).find((b) => !b.panel.hidden);
    if (open) { toggle(null, false); open.button.focus(); }
  });

  function clearAll() {
    q.value = '';
    groups.forEach((g) => state[g.key].clear());
    filtersEl.querySelectorAll('input').forEach((i) => { i.checked = false; });
    update();
  }

  function update() {
    const terms = q.value.toLowerCase().split(/\s+/).filter(Boolean);
    let shown = 0;
    data.forEach((d) => {
      // Inom en grupp räcker ett av värdena (ELLER). Mellan grupper måste alla stämma (OCH).
      const ok = terms.every((t) => d.text.includes(t)) &&
        groups.every((g) => state[g.key].size === 0 || d[g.key].some((v) => state[g.key].has(v)));
      rows.get(d.slug).hidden = !ok;
      if (ok) shown++;
    });
    countEl.textContent = shown === data.length ? `${data.length} kurser` : `${shown} av ${data.length} kurser`;
    emptyEl.hidden = shown > 0;

    // Rutornas värde och listan med valda filter
    activeEl.innerHTML = '';
    groups.forEach((g) => {
      const sel = [...state[g.key]];
      boxes[g.key].box.querySelector('.v').textContent = sel.length === 0 ? 'Alla' : sel.length === 1 ? sel[0] : `${sel.length} valda`;
      boxes[g.key].box.classList.toggle('filter-box--active', sel.length > 0);
      sel.forEach((v) => {
        const chip = document.createElement('button');
        chip.type = 'button';
        chip.className = 'active-chip';
        chip.setAttribute('aria-label', `Ta bort filtret ${v}`);
        chip.innerHTML = '<span aria-hidden="true">×</span>';
        chip.prepend(v + ' ');
        chip.addEventListener('click', () => {
          state[g.key].delete(v);
          boxes[g.key].panel.querySelectorAll('input').forEach((i) => { if (i.value === v) i.checked = false; });
          update();
        });
        activeEl.appendChild(chip);
      });
    });
    if (q.value || groups.some((g) => state[g.key].size)) {
      const reset = document.createElement('button');
      reset.type = 'button';
      reset.className = 'linklike';
      reset.textContent = 'Rensa alla';
      reset.addEventListener('click', clearAll);
      activeEl.appendChild(reset);
    }

    const p = new URLSearchParams();
    if (q.value) p.set('q', q.value);
    groups.forEach((g) => state[g.key].forEach((v) => p.append(g.key, v)));
    history.replaceState(null, '', p.toString() ? `?${p}` : location.pathname);

    // Ett valt format eller en vald tid följer med till kurssidan och är förvalt där
    const slugify = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    const val = new URLSearchParams();
    ['format', 'tid'].forEach((k) => { if (state[k].size === 1) val.set(k, slugify([...state[k]][0])); });
    document.querySelectorAll('a[data-kurslank]').forEach((a) => { a.href = a.getAttribute('href').split('?')[0] + (val.toString() ? `?${val}` : ''); });
  }

  // Statistik: sökord räknas när användaren har slutat skriva en stund
  let sokTimer;
  let senast = '';
  q.addEventListener('input', () => {
    clearTimeout(sokTimer);
    sokTimer = setTimeout(() => {
      const term = q.value.trim().toLowerCase();
      if (term.length >= 3 && term !== senast) { senast = term; window.spara(`sok/${term}`); }
    }, 1500);
  });

  q.addEventListener('input', update);
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    update();
    document.getElementById('results').scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
  update();
})();

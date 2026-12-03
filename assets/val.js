// Val av format och tid på kurssidan och i bokningen.
// Visar datum och plats för valt upplägg, för med valet till bokningen och räknar valen i statistiken.
(function () {
  const root = document.querySelector('[data-val]');
  if (!root) return;
  const slug = root.dataset.val;
  const slugify = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const radios = (name) => [...root.querySelectorAll(`input[name="${name}"]`)];
  const checked = (name) => radios(name).find((r) => r.checked);

  // Valet kan komma från länken, till exempel ?format=distans&tid=kvallstid
  const params = new URLSearchParams(location.search);
  ['format', 'tid'].forEach((name) => {
    const r = radios(name).find((x) => slugify(x.value) === params.get(name));
    if (r) r.checked = true;
  });

  function apply() {
    const f = slugify(checked('format').value);
    const t = slugify(checked('tid').value);
    document.querySelectorAll('[data-variant]').forEach((el) => {
      const [vf, vt] = el.dataset.variant.split('|');
      el.hidden = !((vf === '*' || vf === f) && (vt === '*' || vt === t));
    });
    const q = `?format=${f}&tid=${t}`;
    document.querySelectorAll('a[data-boka]').forEach((a) => { a.href = a.getAttribute('href').split('?')[0] + q; });
    const form = document.getElementById('boka');
    if (form) form.dataset.start = checked('tid').dataset.start;
    history.replaceState(null, '', location.pathname + q);
  }

  // Klick på Boka plats räknas med det upplägg som är valt, även om besökaren behållit förvalet
  document.querySelectorAll('a[data-boka]').forEach((a) => a.addEventListener('click', () => {
    window.spara(`boka-knapp/${slug}/${checked('format').value}/${checked('tid').value}`);
  }));

  root.addEventListener('change', (e) => {
    if (!e.target.name) return;
    apply();
    window.spara(`val/${slug}/${e.target.name}/${e.target.value}`);
  });
  apply();
})();

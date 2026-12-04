// Bokningsformuläret: validerar, visar fel och skickar bokningen.
// Med data-endpoint skickas bokningen som JSON dit. Utan endpoint öppnas ett ifyllt mejl till kontaktadressen.
(function () {
  const form = document.getElementById('boka');
  if (!form) return;
  const errors = document.getElementById('fel');
  const thanks = document.getElementById('tack');
  const slug = form.dataset.slug;

  // Statistik: att någon börjat fylla i formuläret
  form.addEventListener('input', () => window.spara(`bokning/paborjad/${slug}`), { once: true });

  const labelFor = (el) => {
    const l = form.querySelector(`label[for="${el.id}"]`) || el.closest('label');
    return (l ? l.textContent : el.name).replace(/\s*\*\s*$/, '').replace(/\s+/g, ' ').trim();
  };

  function message(el) {
    if (el.validity.valueMissing && el.tagName === 'SELECT') return `Välj ${labelFor(el).toLowerCase()}.`;
    if (el.validity.valueMissing) return el.type === 'checkbox' ? 'Kryssa i rutan för att godkänna villkoren.' : `Fyll i ${labelFor(el).toLowerCase()}.`;
    if (el.validity.typeMismatch && el.type === 'email') return 'Skriv e-postadressen i formatet namn@organisation.se.';
    if (el.validity.patternMismatch && el.name === 'orgnr') return 'Organisationsnumret ska ha tio siffror, till exempel 556677-8899.';
    if (el.validity.rangeUnderflow || el.validity.rangeOverflow) return `Antalet deltagare ska vara mellan ${el.min} och ${el.max}.`;
    return el.validationMessage;
  }

  function clear() {
    form.querySelectorAll('.field__error').forEach((e) => e.remove());
    form.querySelectorAll('[aria-invalid]').forEach((e) => e.removeAttribute('aria-invalid'));
    errors.hidden = true;
    errors.innerHTML = '';
  }

  function validate() {
    clear();
    const bad = [...form.elements].filter((el) => el.willValidate && !el.checkValidity());
    if (!bad.length) return true;
    window.spara(`bokning/fel/${slug}`);
    const items = bad.map((el) => {
      const msg = message(el);
      el.setAttribute('aria-invalid', 'true');
      if (el.id) {
        const p = document.createElement('span');
        p.className = 'field__error';
        p.id = `${el.id}-fel`;
        p.textContent = msg;
        el.insertAdjacentElement('afterend', p);
        el.setAttribute('aria-describedby', [el.getAttribute('aria-describedby'), p.id].filter(Boolean).join(' '));
      }
      const target = el.id || (el.closest('label') && el.closest('label').querySelector('input').name);
      return `<li><a href="#${el.id || ''}" data-name="${target}">${msg}</a></li>`;
    });
    errors.innerHTML = `<h2>Bokningen kunde inte skickas</h2><ul>${items.join('')}</ul>`;
    errors.hidden = false;
    errors.focus();
    errors.querySelectorAll('a').forEach((a) => a.addEventListener('click', (e) => {
      e.preventDefault();
      const el = document.getElementById(a.dataset.name) || form.querySelector(`[name="${a.dataset.name}"]`);
      if (el) el.focus();
    }));
    return false;
  }

  function collect() {
    const data = { kurs: form.dataset.kurs, start: form.dataset.start };
    for (const [k, v] of new FormData(form).entries()) data[k] = v;
    return data;
  }

  function showThanks(data) {
    thanks.querySelectorAll('[data-fill]').forEach((el) => { el.textContent = data[el.dataset.fill] || ''; });
    form.hidden = true;
    thanks.hidden = false;
    thanks.focus();
    window.scrollTo({ top: 0 });
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!validate()) return;
    const data = collect();
    window.spara(`bokning/skickad/${slug}/${data.format}/${data.tid}`);
    if (data.sektor) window.spara(`bokning/sektor/${data.sektor}`);
    const endpoint = form.dataset.endpoint;
    if (endpoint) {
      try {
        const res = await fetch(endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
        if (!res.ok) throw new Error(res.status);
      } catch (err) {
        errors.innerHTML = `<h2>Något gick fel</h2><p>Bokningen kunde inte skickas. Försök igen, eller mejla <a href="mailto:${form.dataset.kontakt}">${form.dataset.kontakt}</a>.</p>`;
        errors.hidden = false;
        errors.focus();
        return;
      }
    } else {
      const body = Object.entries(data).map(([k, v]) => `${k}: ${v}`).join('\n');
      window.location.href = `mailto:${form.dataset.kontakt}?subject=${encodeURIComponent(`Bokning: ${data.kurs}`)}&body=${encodeURIComponent(body)}`;
    }
    showThanks(data);
  });
})();

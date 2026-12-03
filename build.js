#!/usr/bin/env node
// Bygger kurskatalogen: läser kurser/*.md (YAML-frontmatter + Markdown) och skriver en statisk sajt till dist/.
// Kör: npm run build   (förhandsgranska: npm run serve)

const fs = require('fs');
const path = require('path');
const yaml = require('js-yaml');
const { marked } = require('marked');
const { execFileSync } = require('child_process');
const crypto = require('crypto');

const ROOT = __dirname;
const SRC = path.join(ROOT, 'kurser');
const OUT = path.join(ROOT, 'dist');
const site = yaml.load(fs.readFileSync(path.join(ROOT, 'site.yml'), 'utf8'));

const FONTS = [
  ['@fontsource/roboto', ['roboto-latin-400-normal', 'roboto-latin-400-italic', 'roboto-latin-700-normal', 'roboto-latin-900-normal']],
  ['@fontsource/bodoni-moda', ['bodoni-moda-latin-400-normal', 'bodoni-moda-latin-400-italic', 'bodoni-moda-latin-500-normal']],
];

// Versionsnummer per fil, så att webbläsaren hämtar en ny version när filen ändras.
const v = (f) => crypto.createHash('sha1').update(fs.readFileSync(path.join(__dirname, 'assets', f))).digest('hex').slice(0, 8);
const asset = (f) => `assets/${f}?v=${v(f)}`;
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const slugify = (s) => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const plain = (html) => html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
const hp = (c) => (c.omfattning && c.omfattning.hp ? `${String(c.omfattning.hp).replace('.', ',')} hp` : 'Utan hp');
const statusLabel = { utkast: 'Under utveckling', planerad: 'Planerad', oppen: 'Öppen för bokning' };
const fmtDate = (d, opts = { day: 'numeric', month: 'long', year: 'numeric' }) =>
  (d instanceof Date ? d.toLocaleDateString('sv-SE', { ...opts, timeZone: 'UTC' }) : String(d ?? ''));
const kr = (n) => (typeof n === 'number' ? `${n.toLocaleString('sv-SE')} kr` : String(n ?? ''));
const klockslag = (tid) => (String(tid || '').match(/\d.*$/) || [''])[0];
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
// h2 → h3, h3 → h4: kursplanen hamnar under rubriken "Kursplan".
const demote = (html) => html.replace(/<(\/?)h3/g, '<$1h4').replace(/<(\/?)h2/g, '<$1h3');
const siteUrl = fs.existsSync(path.join(ROOT, 'CNAME')) ? `https://${fs.readFileSync(path.join(ROOT, 'CNAME'), 'utf8').trim()}` : (site.url || '');

// Chrome används för att skriva ut underlaget till chefen som PDF. Saknas Chrome blir underlaget en webbsida.
const CHROME = [process.env.CHROME_PATH, '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser']
  .find((p) => p && fs.existsSync(p));
const chevron = '<svg viewBox="0 0 10 10" aria-hidden="true"><path d="M1 3l4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>';

function parse(file) {
  const raw = fs.readFileSync(file, 'utf8');
  const m = raw.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
  if (!m) throw new Error(`Saknar frontmatter: ${file}`);
  const meta = yaml.load(m[1]);
  const html = marked.parse(m[2]);
  return { ...meta, slug: meta.slug || slugify(meta.titel), html, text: plain(html) };
}

const courses = fs.readdirSync(SRC)
  .filter((f) => f.endsWith('.md') && !f.startsWith('_'))
  .map((f) => parse(path.join(SRC, f)))
  .filter((c) => c.status !== 'dold')
  .sort((a, b) => a.titel.localeCompare(b.titel, 'sv'));

// ---------- Gemensam ram ----------
const layout = ({ title, desc, body, depth = 0, current = 'kurser', crumbs = [] }) => {
  const base = depth ? '../'.repeat(depth) : './';
  const nav = [
    ['kurser', 'Kurser', base],
    ['ingar', 'Det här ingår', `${base}#ingar`],
    ['om', 'Så fungerar det', `${base}#om`],
    ['kontakt', 'Kontakt', `mailto:${site.kontakt}`],
  ];
  return `<!doctype html>
<html lang="sv">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<meta name="robots" content="noindex, nofollow">
<link rel="preload" href="${base}assets/fonts/roboto-latin-400-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="${base}assets/fonts/bodoni-moda-latin-400-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="${base}${asset('tokens.css')}">
<link rel="stylesheet" href="${base}${asset('style.css')}">
${site.goatcounter ? `<script>window.goatcounter={path:function(){return location.pathname}}</script>
<script>window.spara=function(p){var g=function(){var gc=window.goatcounter;if(gc&&gc.count)gc.count({path:p,title:p,event:true})};if(window.goatcounter&&window.goatcounter.count)g();else window.addEventListener('load',g)}</script>
<script data-goatcounter="${esc(site.goatcounter)}" async src="https://gc.zgo.at/count.js"></script>` : '<script>window.spara=function(){}</script>'}
</head>
<body>
<a class="visually-hidden" href="#main">Gå till innehåll</a>
<header class="site-header">
  <div class="wrap">
    <a class="brand" href="${base}">
      <span class="brand-name">${esc(site.titel)}</span>
      <span class="brand-sub">${esc(site.avsandare)}</span>
    </a>
    <div class="header-nav">
      <nav class="utility" aria-label="Genvägar">
        <a href="https://www.sh.se">Södertörns högskola</a>
        <a href="https://www.sh.se/om-oss/samverkan/samverka-for-fortbildning-och-kompetensutveckling">Uppdragsutbildning på SH</a>
      </nav>
      <nav class="mainnav" aria-label="Huvudmeny">
        ${nav.map(([k, label, href]) => `<a href="${href}"${k === current ? ' aria-current="page"' : ''}>${label}</a>`).join('')}
      </nav>
    </div>
  </div>
</header>
<nav class="crumbs" aria-label="Du är här">
  <ol class="wrap">
    <li><a href="${base}">Kurskatalog</a></li>
    ${crumbs.map((c) => (Array.isArray(c) ? `<li><a href="${c[1]}">${esc(c[0])}</a></li>` : `<li><span aria-current="page">${esc(c)}</span></li>`)).join('')}
  </ol>
</nav>
<main id="main">
${body}
</main>
<footer class="site-footer">
  <div class="wrap">
    <div>
      <h2>${esc(site.titel)}</h2>
      <p>${esc(site.sidfot)}</p>
    </div>
    <div>
      <p>Frågor om kurserna och bokning:</p>
      <p><a href="mailto:${esc(site.kontakt)}" data-goatcounter-click="kontakt-mejl">${esc(site.kontakt)}</a></p>
      ${site.goatcounter ? '<p class="small">Vi räknar besök och klick för att förstå vilka kurser som efterfrågas. Det sker anonymt, utan kakor och utan personuppgifter.</p>' : ''}
    </div>
  </div>
</footer>
</body>
</html>`;
};

const traffar = (c) => (c.omgang && c.omgang.traffar) || [];

// ---------- Val av format och tid ----------
// Alla kurser kan ges på distans, som hybrid eller på campus, dagtid eller kvällstid.
// Datum och klockslag för dagtid står i omgang, för kvällstid i kvall. Utan kvall.traffar gäller samma datum.
const FORMAT = Object.keys(site.format_val || { Distans: '', Hybrid: '', 'På campus': '' });
const formatVal = (c) => c.val_format || FORMAT;
const defFormat = (c) => { const f = c.format === 'Campus' ? 'På campus' : c.format; return formatVal(c).includes(f) ? f : formatVal(c)[0]; };
const tider = (c) => (c.omgang ? [{ namn: 'Dagtid', tid: c.omgang.tid, traffar: traffar(c) }].concat(c.kvall ? [{ namn: 'Kvällstid', tid: c.kvall.tid, traffar: c.kvall.traffar || traffar(c) }] : []) : []);
const vkey = (f, t) => `${f === '*' ? '*' : slugify(f)}|${t === '*' ? '*' : slugify(t.namn || t)}`;
// Var träffen hålls: hybrid har första och sista träffen på campus (vid två träffar bara den första).
const where = (f, i, n) => (f === 'Distans' ? 'Digitalt' : f === 'På campus' ? 'Campus' : i === 0 || (n > 2 && i === n - 1) ? 'Campus' : 'Digitalt');
const platsText = (c, f) => (f === 'Distans' ? 'Digitalt via Zoom' : f === 'På campus' ? c.omgang.plats : `${c.omgang.plats} och digitalt`);
// Ett block per kombination av format och tid. Skriptet val.js visar det block som matchar valet.
const variant = (key, isDef, html) => `<div data-variant="${key}"${isDef ? '' : ' hidden'}>${html}</div>`;
const perVariant = (c, fn) => formatVal(c).flatMap((f) => tider(c).map((t, ti) => variant(vkey(f, t), f === defFormat(c) && ti === 0, fn(f, t)))).join('');
const perTid = (c, fn) => tider(c).map((t, ti) => variant(vkey('*', t), ti === 0, fn(t))).join('');
const inline = (html) => html.replace(/<div data-variant="([^"]+)"( hidden)?>/g, '<span data-variant="$1"$2>').replace(/<\/div>/g, '</span>');
const valRadios = (c, compact) => `
      <fieldset class="seg">
        <legend>Format</legend>
        <div class="seg__opts">${formatVal(c).map((f) => `
          <label class="seg__opt"><input type="radio" name="format" value="${esc(f)}"${f === defFormat(c) ? ' checked' : ''}>
            <span><strong>${esc(f)}</strong>${compact ? '' : `<small>${esc((site.format_val || {})[f] || '')}</small>`}</span></label>`).join('')}
        </div>
      </fieldset>
      <fieldset class="seg">
        <legend>Tid</legend>
        <div class="seg__opts">${tider(c).map((t, i) => `
          <label class="seg__opt"><input type="radio" name="tid" value="${t.namn}" data-start="${esc(fmtDate(t.traffar[0]))}"${i === 0 ? ' checked' : ''}>
            <span><strong>${t.namn}</strong><small>${t.traffar.length} träffar, ${esc(t.tid)}</small></span></label>`).join('')}
        </div>
      </fieldset>`;

// ---------- Startsida: sök och träfflista ----------
const row = (c) => `
<li class="row" data-slug="${esc(c.slug)}">
  <div class="row__name">
    <a href="kurser/${esc(c.slug)}/" data-kurslank>${esc(c.titel)}</a>
    ${c.undertitel ? `<span class="row__sub">${esc(c.undertitel)}</span>` : ''}
  </div>
  <div class="row__cell"><span class="row__label">Omfattning</span>${esc(hp(c))}${c.omfattning && c.omfattning.upplagg ? `<small>${esc(c.omfattning.upplagg)}</small>` : ''}</div>
  <div class="row__cell"><span class="row__label">Format</span>${c.omgang ? `${formatVal(c).length === FORMAT.length ? 'Alla format' : esc(formatVal(c).join(', '))}<small>${tider(c).map((t) => t.namn).join(' eller ')}</small>` : esc(c.format || '–')}</div>
  <div class="row__cell"><span class="row__label">Start</span>${c.omgang ? `${esc(fmtDate(c.omgang.start, { day: 'numeric', month: 'short', year: 'numeric' }))}<small>Sista anmälan ${esc(fmtDate(c.omgang.sista_anmalan, { day: 'numeric', month: 'short' }))}</small>` : `<span><span class="status">${esc(statusLabel[c.status] || c.status)}</span></span>`}</div>
</li>`;

const index = layout({
  title: site.titel,
  desc: site.beskrivning,
  body: `
<section class="band" aria-labelledby="rubrik">
  <div class="wrap">
    <div>
      <h1 id="rubrik">${esc(site.rubrik)}</h1>
      <p class="lead">${esc(site.beskrivning)}</p>
    </div>
    ${courses.length ? `<div id="filters" class="filterbar" role="group" aria-label="Filtrera kurser"></div>
    <div class="query-row">
      <form class="query" id="query" role="search">
        <label for="q">Sök bland våra uppdragsutbildningar</label>
        <div class="query__field">
          <input id="q" name="q" type="search" placeholder="Hej, vad letar du efter?" autocomplete="off">
          <button class="btn btn--yellow-border" type="submit">Sök</button>
        </div>
      </form>
      <a class="btn btn--dark btn--sm" href="#om">Så fungerar uppdragsutbildning</a>
    </div>` : ''}
  </div>
</section>

<div class="wrap">
  ${courses.length ? `<div class="result-bar">
    <p id="count" class="count" aria-live="polite">${courses.length} kurser</p>
    <div id="active" class="ds-stack"></div>
  </div>
  <section class="list" id="results" aria-labelledby="list-heading">
    <div class="list__head" aria-hidden="true">
      <span id="list-heading">Uppdragsutbildningar</span><span>Omfattning</span><span>Format</span><span>Start</span>
    </div>
    <ul class="rows">
${courses.map(row).join('\n')}
    </ul>
    <p id="empty" class="empty" hidden>Inga kurser matchar din sökning. Ta bort ett filter, eller <a href="mailto:${esc(site.kontakt)}">hör av dig</a> så tar vi fram en utbildning som passar er.</p>
  </section>` : `<section class="list" style="margin-top:var(--space-5)">
    <div class="list__head"><span>Uppdragsutbildningar</span></div>
    <p class="empty">Kurserna publiceras inom kort. Vi tar fram utbildningar inom AI, tillgänglighet, klarspråk, tjänstedesign, framsyn, foto och podd. Vill du veta mer redan nu? <a href="mailto:${esc(site.kontakt)}">Hör av dig</a>.</p>
  </section>`}

  ${(site.ingar || []).length ? `<section class="perks" id="ingar" aria-labelledby="ingar-rubrik">
    <h2 id="ingar-rubrik">Det här ingår</h2>
    ${site.ingar_intro ? `<p class="perks__intro">${esc(site.ingar_intro)}</p>` : ''}
    <ul class="perks__grid">
      ${site.ingar.map((f) => `<li class="perk"><h3>${esc(f.rubrik)}</h3><p>${esc(f.text)}</p></li>`).join('\n      ')}
    </ul>
  </section>` : ''}

  <section class="about" id="om">
    <h2>Så fungerar uppdragsutbildning</h2>
    ${marked.parse(site.om || '')}
  </section>
</div>

<script id="data" type="application/json">${JSON.stringify(courses.map((c) => ({
    slug: c.slug, amnen: c.amnen || [], malgrupper: c.malgrupper || [], format: c.omgang ? formatVal(c) : [], tid: tider(c).map((t) => t.namn),
    hp: [c.omfattning && c.omfattning.hp ? 'Med högskolepoäng' : 'Utan högskolepoäng'],
    text: [c.titel, c.undertitel, c.sammanfattning, (c.amnen || []).join(' '), (c.nyckelord || []).join(' '), c.text].join(' ').toLowerCase(),
  }))).replace(/</g, '\\u003c')}</script>
${courses.length ? `<script src="${asset('app.js')}"></script>` : ''}`,
});

// ---------- Kurssida ----------
const fact = (k, v) => (v ? `<div><dt>${esc(k)}</dt><dd>${v}</dd></div>` : '');
const tags = (list) => `<span class="taglist">${(list || []).map((t) => `<span class="tag">${esc(t)}</span>`).join('')}</span>`;
const pdfName = (c) => `underlag-${c.slug}.pdf`;
const underlagHref = (c) => (CHROME ? pdfName(c) : 'underlag/');
const datumLista = (c, f, t) => `<ol class="dates">${t.traffar.map((d, i, all) => `
      <li><span class="dates__n">${i + 1}</span><span><strong>${esc(cap(fmtDate(d, { weekday: 'long', day: 'numeric', month: 'long' })))}</strong> ${esc(klockslag(t.tid))} <span class="dates__where">${where(f, i, all.length)}</span></span></li>`).join('')}
    </ol>`;

const saljblock = (c) => `
    ${(c.efter_kursen || []).length ? `<h2>Efter kursen kan du</h2>
    <ul class="checklist">${c.efter_kursen.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>` : ''}
    ${(c.passar || []).length ? `<h2>Kursen passar dig som</h2>
    <ul>${c.passar.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>` : ''}
    ${c.tidsatgang ? `<h2>Så mycket tid tar det</h2><p>${esc(c.tidsatgang)}</p>` : ''}
    ${c.omgang ? `<h2>Välj upplägg</h2>
    <p>Innehållet är detsamma oavsett om du läser på distans, hybrid eller på campus, dagtid eller kvällstid.</p>
    <div class="val" data-val="${esc(c.slug)}">${valRadios(c)}
    </div>
    <h3>Kursdatum vårterminen ${c.omgang.start.getUTCFullYear()}</h3>
    ${perVariant(c, (f, t) => `${datumLista(c, f, t)}
    <p class="muted">${esc(platsText(c, f))}. Sista anmälningsdag är ${esc(fmtDate(c.omgang.sista_anmalan))}.</p>`)}` : ''}
    <div class="cta-row">
      <a class="btn btn--yellow" href="boka/" data-boka data-goatcounter-click="boka-knapp/${esc(c.slug)}">Boka plats</a>
      <a class="btn btn--outline" href="${underlagHref(c)}" download data-goatcounter-click="pdf/${esc(c.slug)}">Underlag till din chef (PDF)</a>
    </div>`;

const coursePage = (c) => layout({
  title: `${c.titel} – ${site.titel}`,
  desc: c.sammanfattning,
  depth: 2,
  crumbs: [c.titel],
  body: `
<section class="band course-band">
  <div class="wrap">
    <div>
      <span class="status">${c.omgang ? inline(perTid(c, (t) => `Start ${esc(fmtDate(t.traffar[0]))}`)) : esc(statusLabel[c.status] || c.status)}</span>
      <h1>${esc(c.titel)}</h1>
      ${c.undertitel ? `<p class="undertitel">${esc(c.undertitel)}</p>` : ''}
    </div>
  </div>
</section>
<div class="wrap course-grid">
  <article class="prose">
    <p class="lead">${esc(c.sammanfattning)}</p>
    ${saljblock(c)}
    <section class="kursplan" id="kursplan" aria-labelledby="kursplan-rubrik">
      <h2 id="kursplan-rubrik">Kursplan</h2>
      ${demote(c.html)}
    </section>
  </article>
  <aside class="factbox" aria-labelledby="fakta">
    <h2 id="fakta">Snabbfakta</h2>
    <dl>
      ${c.omgang ? fact('Start', inline(perTid(c, (t) => `${esc(fmtDate(t.traffar[0]))}<br><span class="note-inline">${t.traffar.length} träffar, ${esc(t.tid)}</span>`))) : ''}
      ${c.omgang ? fact('Upplägg', `${esc(formatVal(c).join(', ').toLowerCase().replace(/^./, (x) => x.toUpperCase()).replace(/, ([^,]+)$/, ' eller $1'))}<br><span class="note-inline">${tider(c).map((t) => t.namn.toLowerCase()).join(' eller ').replace(/^./, (x) => x.toUpperCase())}</span>`) : ''}
      ${fact('Omfattning', esc(hp(c)) + (c.omfattning && c.omfattning.upplagg ? ` · ${esc(c.omfattning.upplagg)}` : ''))}
      ${fact('Studietid', c.omfattning && c.omfattning.timmar ? `ca ${esc(c.omfattning.timmar)} timmar` : '')}
      ${fact('Pris', `${esc(kr(c.pris))} per deltagare<br><span class="note-inline">${c.omfattning && c.omfattning.hp ? 'Kursmaterial och examination ingår.' : 'Kursmaterial och kursintyg ingår.'}</span>`)}
      ${c.omgang ? fact('Sista anmälan', `${esc(fmtDate(c.omgang.sista_anmalan))}${c.omgang.platser ? `<br><span class="note-inline">${esc(c.omgang.platser)} platser</span>` : ''}`) : ''}
      ${fact('Målgrupp', tags(c.malgrupper))}
      ${(site.ingar || []).length ? fact('Det här ingår', `<ul class="factbox__list">${site.ingar.map((f) => `<li>${esc(f.rubrik)}</li>`).join('')}</ul>${c.natverk ? `<span class="note-inline">Ert fokus i nätverket: ${esc(c.natverk)}</span>` : ''}<br><a class="factbox__link" href="../../#ingar">Läs mer om förmånerna</a>`) : ''}
    </dl>
    <a class="btn btn--yellow btn--block" href="boka/" data-boka data-goatcounter-click="boka-knapp/${esc(c.slug)}">Boka plats</a>
    <a class="btn btn--outline-light btn--block" href="${underlagHref(c)}" download data-goatcounter-click="pdf/${esc(c.slug)}">Underlag till din chef (PDF)</a>
    <p class="note">Bokningen görs av din arbetsgivare, och fakturan skickas till organisationen. Du kan avboka utan kostnad fram till sista anmälningsdag.</p>
  </aside>
</div>
${c.omgang ? `<script src="../../${asset('val.js')}"></script>` : ''}`,
});

// ---------- Bokningssida ----------
const field = (id, label, input, hint) => `
      <div class="field"><label for="${id}">${label}</label>${hint ? `<span class="field__hint" id="${id}-hint">${hint}</span>` : ''}${input}</div>`;
const inp = (id, type = 'text', attrs = '') => `<input id="${id}" name="${id}" type="${type}" ${attrs}>`;
const bookingPage = (c) => layout({
  title: `Boka plats: ${c.titel} – ${site.titel}`,
  desc: `Boka plats på ${c.titel}.`,
  depth: 3,
  crumbs: [[c.titel, '../'], 'Boka plats'],
  body: `
<section class="band course-band">
  <div class="wrap"><div>
    <span class="status">${inline(perTid(c, (t) => `Start ${esc(fmtDate(t.traffar[0]))}`))}</span>
    <h1>Boka plats</h1>
    <p class="undertitel">${esc(c.titel)}</p>
  </div></div>
</section>
<div class="wrap course-grid">
  <div>
    <form class="form" id="boka" novalidate data-kurs="${esc(c.titel)}" data-slug="${esc(c.slug)}" data-start="${esc(fmtDate(c.omgang.start))}" data-endpoint="${esc(site.bokning_endpoint || '')}" data-kontakt="${esc(site.kontakt)}">
      <p class="lead">Fyll i uppgifterna nedan. Vi bekräftar bokningen inom två arbetsdagar och skickar fakturan till organisationen när kursen har börjat. Fält märkta * är obligatoriska.</p>
      <div class="form__errors" id="fel" tabindex="-1" hidden></div>

      <fieldset>
        <legend>Kursomgång</legend>
        <input type="hidden" name="omgang" value="Vårterminen ${c.omgang.start.getUTCFullYear()}">
        <div class="val" data-val="${esc(c.slug)}">${valRadios(c, true)}
        </div>
        ${perVariant(c, (f, t) => `<p class="muted">Vårterminen ${c.omgang.start.getUTCFullYear()}, start ${esc(fmtDate(t.traffar[0]))}. ${t.traffar.length} träffar, ${esc(t.tid)}. ${esc(platsText(c, f))}.</p>`)}
        ${c.omfattning && c.omfattning.hp ? `<p class="field__label">Vill du ha högskolepoäng? *</p>
        <label class="choice"><input type="radio" name="variant" value="Med examination (${esc(hp(c))})" checked> <span>Ja, med examination (${esc(hp(c))})<br><span class="muted">Kräver grundläggande behörighet. Vi hjälper dig att registrera dig.</span></span></label>
        <label class="choice"><input type="radio" name="variant" value="Utan examination"> <span>Nej, utan examination</span></label>` : ''}
      </fieldset>

      <fieldset>
        <legend>Deltagare</legend>
        <div class="field-row">
        ${field('fornamn', 'Förnamn *', inp('fornamn', 'text', 'required autocomplete="given-name"'))}
        ${field('efternamn', 'Efternamn *', inp('efternamn', 'text', 'required autocomplete="family-name"'))}
        </div>
        <div class="field-row">
        ${field('epost', 'E-post i tjänsten *', inp('epost', 'email', 'required autocomplete="email"'))}
        ${field('telefon', 'Telefon', inp('telefon', 'tel', 'autocomplete="tel"'))}
        </div>
        ${field('roll', 'Roll eller titel *', inp('roll', 'text', 'required autocomplete="organization-title"'))}
        ${field('antal', 'Antal deltagare från er organisation *', inp('antal', 'number', 'required min="1" max="' + (c.omgang.platser || 30) + '" value="1" inputmode="numeric"'))}
        ${field('fler', 'Fler deltagare', '<textarea id="fler" name="fler" rows="3" aria-describedby="fler-hint"></textarea>', 'Namn, roll och e-post för övriga deltagare, en per rad.')}
      </fieldset>

      <fieldset>
        <legend>Organisation och faktura</legend>
        <div class="field-row">
        ${field('organisation', 'Organisation *', inp('organisation', 'text', 'required autocomplete="organization"'))}
        ${field('orgnr', 'Organisationsnummer *', inp('orgnr', 'text', 'required inputmode="numeric" pattern="\\d{6}-?\\d{4}" placeholder="556677-8899" aria-describedby="orgnr-hint"'), 'Tio siffror.')}
        </div>
        ${field('sektor', 'Sektor *', `<select id="sektor" name="sektor" required><option value="">Välj</option>${['Statlig myndighet', 'Kommun eller region', 'Idéburen organisation', 'Företag', 'Annan'].map((o) => `<option>${o}</option>`).join('')}</select>`)}
        ${field('faktura', 'Fakturaadress *', '<textarea id="faktura" name="faktura" rows="3" required autocomplete="street-address"></textarea>')}
        <div class="field-row">
        ${field('referens', 'Fakturareferens *', inp('referens', 'text', 'required aria-describedby="referens-hint"'), 'Referenskod eller beställar-id.')}
        ${field('peppol', 'Peppol-id för e-faktura', inp('peppol', 'text', 'aria-describedby="peppol-hint"'), 'Gäller offentliga köpare.')}
        </div>
        ${field('godkannare', 'Den som godkänner kostnaden *', inp('godkannare', 'text', 'required aria-describedby="godkannare-hint"'), 'Namn och e-post till din chef eller beställare.')}
        ${field('finansiering', 'Hur finansieras utbildningen?', `<select id="finansiering" name="finansiering"><option>Egen budget</option><option>Omställningsfonden</option><option>Trygghetsrådet TRS</option><option>Vet inte än</option></select>`)}
      </fieldset>

      <fieldset>
        <legend>Övrigt</legend>
        ${field('anpassning', 'Behöver du någon anpassning?', '<textarea id="anpassning" name="anpassning" rows="2" aria-describedby="anpassning-hint"></textarea>', 'Till exempel tillgänglighet, kost eller tekniska hjälpmedel.')}
        ${field('meddelande', 'Vad hoppas du få ut av kursen?', '<textarea id="meddelande" name="meddelande" rows="3"></textarea>')}
        <label class="choice"><input type="checkbox" name="natverk" value="Ja"> <span>Ja, jag vill gå med i nätverket för deltagare och få nyhetsbrevet med ny forskning.</span></label>
        <label class="choice"><input type="checkbox" name="villkor" value="Ja" required> <span>Jag har godkännande från min arbetsgivare och accepterar villkoren: bokningen blir bindande efter sista anmälningsdag, och platsen kan då överlåtas till en kollega. *</span></label>
        <p class="muted small">Vi behandlar uppgifterna för att administrera bokningen, enligt dataskyddsförordningen (GDPR). Uppgifter om nätverket sparar vi bara om du har kryssat i rutan ovan.</p>
      </fieldset>

      <button class="btn btn--yellow" type="submit">Skicka bokning</button>
    </form>
    <div class="confirm" id="tack" tabindex="-1" hidden>
      <h2>Tack för din bokning!</h2>
      <p>Vi har tagit emot din bokning av <strong>${esc(c.titel)}</strong> med start <span data-fill="start"></span> (<span data-fill="format"></span>, <span data-fill="tid"></span>). En bekräftelse skickas till <strong data-fill="epost"></strong> inom två arbetsdagar.</p>
      <p><a href="../">Tillbaka till kursen</a></p>
    </div>
  </div>
  <aside class="factbox" aria-labelledby="fakta">
    <h2 id="fakta">${esc(c.titel)}</h2>
    <dl>
      ${fact('Kursdatum', inline(perVariant(c, (f, t) => t.traffar.map((d, i, all) => `${esc(fmtDate(d, { day: 'numeric', month: 'short' }))}${f === 'Hybrid' ? ` (${where(f, i, all.length).toLowerCase()})` : ''}`).join(', ') + `<br><span class="note-inline">${esc(t.tid)} · ${esc(platsText(c, f))}</span>`)))}
      ${fact('Pris', `${esc(kr(c.pris))} per deltagare`)}
      ${fact('Sista anmälan', esc(fmtDate(c.omgang.sista_anmalan)))}
    </dl>
    <a class="btn btn--outline-light btn--block" href="../${underlagHref(c)}" download>Underlag till din chef (PDF)</a>
  </aside>
</div>
<script src="../../../${asset('val.js')}"></script>
<script src="../../../${asset('boka.js')}"></script>`,
});

// ---------- Underlag till chefen (skrivs ut som PDF) ----------
const underlagPage = (c) => `<!doctype html>
<html lang="sv"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>Underlag: ${esc(c.titel)}</title>
<link rel="stylesheet" href="../../../${asset('tokens.css')}"><link rel="stylesheet" href="../../../${asset('underlag.css')}">
</head><body class="underlag">
<header class="u-band">
  <p class="u-kicker">Underlag för beslut om kompetensutveckling</p>
  <h1>${esc(c.titel)}</h1>
  <p class="u-sub">${esc(c.undertitel || '')}</p>
  <p class="u-from">${esc(site.avsandare)}</p>
</header>
<p class="u-intro">Jag vill gå kursen <strong>${esc(c.titel)}</strong>. Här är en sammanfattning av vad den ger vår verksamhet, vad den kostar och hur mycket tid den tar.</p>
<div class="u-grid">
  <div>
    ${(c.nytta || []).length ? `<h2>Vad verksamheten får</h2><ul>${c.nytta.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>` : ''}
    ${(c.efter_kursen || []).length ? `<h2>Efter kursen kan jag</h2><ul>${c.efter_kursen.map((t) => `<li>${esc(t.charAt(0).toLowerCase() + t.slice(1))}</li>`).join('')}</ul>` : ''}
    <h2>Det här ingår</h2>
    <ul>${(site.ingar || []).map((f) => `<li><strong>${esc(f.rubrik)}.</strong> ${esc(f.kort || '')}</li>`).join('')}</ul>
  </div>
  <aside class="u-facts">
    <dl>
      ${c.omgang ? `<dt>Kursdatum dagtid</dt><dd>${traffar(c).map((d) => esc(fmtDate(d, { weekday: 'short', day: 'numeric', month: 'short' }))).join('<br>')}<br>${esc(klockslag(c.omgang.tid))}</dd>` : ''}
      ${c.omgang ? `<dt>Upplägg</dt><dd>${esc(formatVal(c).join(', ').toLowerCase().replace(/, ([^,]+)$/, ' eller $1').replace(/^./, (x) => x.toUpperCase()))}.${c.kvall ? ` Går även på kvällstid: ${esc(klockslag(c.kvall.tid))}, ${(c.kvall.traffar || traffar(c)).length} träffar.` : ''}</dd>` : ''}
      ${c.franvaro ? `<dt>Tid från arbetet</dt><dd>${esc(c.franvaro)}</dd>` : ''}
      <dt>Omfattning</dt><dd>${esc(hp(c))}${c.omfattning && c.omfattning.timmar ? `, ca ${esc(c.omfattning.timmar)} timmars studier` : ''}</dd>
      <dt>Pris</dt><dd><strong>${esc(kr(c.pris))}</strong> per deltagare, inklusive kursmaterial och ${c.omfattning && c.omfattning.hp ? 'examination' : 'kursintyg'}</dd>
      ${c.omgang ? `<dt>Sista anmälan</dt><dd>${esc(fmtDate(c.omgang.sista_anmalan))}</dd>` : ''}
    </dl>
  </aside>
</div>
<section class="u-foot">
  <div><h2>Finansiering</h2><p>Kommuner och regioner kan söka stöd för kompetensutveckling hos Omställningsfonden. Idéburna organisationer kan söka hos Trygghetsrådet TRS.</p></div>
  <div><h2>Så bokar vi</h2><p>Boka via kurssidan${c.omgang ? ` senast ${esc(fmtDate(c.omgang.sista_anmalan))}` : ''}${siteUrl ? `: <a class="u-url" href="${esc(siteUrl)}/kurser/${esc(c.slug)}/">${esc(siteUrl.replace(/^https?:\/\//, ''))}/kurser/${esc(c.slug)}/</a>` : ''}. Fakturan skickas till organisationen när kursen har börjat. Frågor: ${esc(site.kontakt)}</p></div>
</section>
</body></html>`;

// ---------- Designsystem ----------
const EXEMPEL = [{ slug: 'exempel', titel: 'Exempelkurs', undertitel: 'Undertitel som förklarar kursen', status: 'utkast', format: 'Distans', omfattning: { hp: 3, upplagg: '5 webbinarier' } }];
const swatch = (name, token, hex, note) => `
<div class="swatch"><div class="swatch__chip" style="background:var(${token})"></div>
<div class="swatch__meta"><strong>${name}</strong><br><code>${token}</code><br><code>${hex}</code>${note ? `<br>${note}` : ''}</div></div>`;
const dsPage = layout({
  title: `Designsystem – ${site.titel}`,
  desc: 'Färger, typografi och komponenter för kurskatalogen, baserade på sh.se.',
  depth: 1,
  current: '',
  crumbs: ['Designsystem'],
  body: `
<section class="band"><div class="wrap"><div>
  <h1>Designsystem</h1>
  <p class="lead">Färger, typografi och komponenter för kurskatalogen. Systemet bygger på Södertörns högskolas webbplats. Tokens finns i <code>assets/tokens.css</code> och dokumentationen i <code>docs/designsystem.md</code>.</p>
</div></div></section>
<div class="wrap ds">
  <section>
    <h2>Färger</h2>
    <p class="muted">Värdena kommer från sh.se:s stilmall. Komponenterna använder bara de semantiska tokens, så att mörkt läge fungerar.</p>
    <div class="swatches">
      ${swatch('Sun yellow', '--sh-sun-yellow', '#ffd618', 'Huvudaccent, knappar, band')}
      ${swatch('Kournikova', '--sh-kournikova', '#ffe468', 'Filterrutor i bandet')}
      ${swatch('Ljus gul', '--sh-yellow-pale', '#fff5c5', 'Status, hover på rad')}
      ${swatch('Cloudy blue', '--sh-cloudy-blue', '#c5e1de', 'Listrubrik, sekundärknapp')}
      ${swatch('Light blue grey', '--sh-light-blue-grey', '#added8', 'Reserv')}
      ${swatch('Dark blue grey', '--sh-dark-blue-grey', '#546b7e', 'Dämpad text (5,5:1)')}
      ${swatch('Black', '--sh-black', '#2c2f34', 'Text, faktaruta, sidfot')}
      ${swatch('Hot cinnamon', '--sh-hot-cinnamon', '#e75918', 'Sparsamt, inte för brödtext')}
      ${swatch('Focus', '--sh-focus', '#257cc3', 'Fokusram')}
    </div>
  </section>
  <section class="ds-type">
    <h2>Typografi</h2>
    <p class="muted">Rubriker sätts i Bodoni Moda, ett fritt alternativ till SH:s Bodoni. Brödtext och gränssnitt sätts i Roboto. Båda typsnitten ligger på egen server.</p>
    <p class="display" style="font-size:var(--fs-3xl);line-height:1.05">Vad vill du lära dig?</p>
    <p class="display" style="font-size:var(--fs-2xl)">Framsyn och scenarier</p>
    <p class="display" style="font-size:var(--fs-xl)">Lärandemål</p>
    <p style="font-size:var(--fs-lg)">Ingress, 18 px. Kort sammanfattning av vad kursen ger.</p>
    <p>Brödtext, 16 px Roboto. Organisationer behöver kunna hantera snabba förändringar.</p>
    <p class="caps" style="font-size:var(--fs-sm);font-weight:900">Huvudmeny · versaler 13 px</p>
  </section>
  <section>
    <h2>Knappar</h2>
    <p class="muted">Knapparna är kantiga och skrivs med versaler i fet stil. Standardhöjden är 55 px, som på sh.se. Text på gul bakgrund är alltid mörk, aldrig vit.</p>
    <div class="ds-stack">
      <a class="btn btn--yellow" href="#">Boka plats</a>
      <a class="btn btn--blue" href="#">Anpassa</a>
      <a class="btn btn--dark btn--sm" href="#">Så fungerar uppdragsutbildning</a>
      <button class="btn btn--yellow-border" type="button" style="min-width:96px">Sök</button>
    </div>
  </section>
  <section>
    <h2>Sökband med filter</h2>
    <p class="muted">Bandet är gult. Varje filter är en ruta med etikett och valt värde, och klick öppnar en lista med kryssrutor. Det följer sh.se:s "Alla program och kurser".</p>
    <div class="band" style="padding:var(--space-4)">
      <div class="filterbar">
        <div class="filter-box"><button class="filter-box__button" type="button" aria-expanded="false"><span class="filter-box__label">Ämne</span><span class="filter-box__value">Alla ${chevron}</span></button></div>
        <div class="filter-box filter-box--active"><button class="filter-box__button" type="button" aria-expanded="true"><span class="filter-box__label">Målgrupp</span><span class="filter-box__value">Offentlig sektor ${chevron}</span></button></div>
        <div class="filter-box"><button class="filter-box__button" type="button" aria-expanded="false"><span class="filter-box__label">Format</span><span class="filter-box__value">Alla ${chevron}</span></button></div>
      </div>
      <div class="filter-box__panel ds-demo-panel" style="max-width:280px;margin-top:var(--space-2)">
        <label><input type="checkbox" checked> Offentlig sektor</label>
        <label><input type="checkbox"> Idéburen sektor</label>
        <label><input type="checkbox"> Företag</label>
      </div>
    </div>
  </section>
  <section>
    <h2>Träfflista</h2>
    <p class="muted">Listan har ett blått rubrikband med kolumnnamn i versaler. Raderna är minst 55 px höga, med fetstilt och understruket kursnamn och kolumner avdelade med linjer. På mobil staplas kolumnerna och får egna etiketter.</p>
    <div class="list">
      <div class="list__head"><span>Uppdragsutbildningar</span><span>Omfattning</span><span>Format</span><span>Start</span></div>
      <ul class="rows">${(courses.length ? courses.slice(0, 2) : EXEMPEL).map(row).join('').replace(/href="kurser\//g, 'href="../kurser/')}</ul>
    </div>
  </section>
  <section>
    <h2>Faktaruta och etiketter</h2>
    <p class="muted">Faktarutan är mörk med vit Bodoni-rubrik och gul knapp, som kursrutan på sh.se. Etiketterna är små och ljusblå. Statusen visas på ljus gul bakgrund.</p>
    <div class="ds-stack" style="align-items:flex-start">
      <aside class="factbox" style="position:static;max-width:340px">
        <h2>Snabbfakta</h2>
        <dl><div><dt>Omfattning</dt><dd>3 hp · 4 heldagar</dd></div><div><dt>Målgrupp</dt><dd>${tags(['Offentlig sektor', 'Företag'])}</dd></div></dl>
        <a class="btn btn--yellow btn--block" href="#">Boka plats</a>
      </aside>
      <div class="ds-stack">${tags(['AI', 'Kommunikation', 'Framsyn'])}<span class="status">Start 19 januari 2027</span><button class="active-chip" type="button">Distans <span aria-hidden="true">×</span></button></div>
    </div>
  </section>
</div>`,
});

// ---------- Skriv ut ----------
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(path.join(OUT, 'assets', 'fonts'), { recursive: true });
fs.writeFileSync(path.join(OUT, 'index.html'), index);
for (const c of courses) {
  const dir = path.join(OUT, 'kurser', c.slug);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'index.html'), coursePage(c));
  if (c.omgang) {
    fs.mkdirSync(path.join(dir, 'boka'));
    fs.writeFileSync(path.join(dir, 'boka', 'index.html'), bookingPage(c));
  }
  fs.mkdirSync(path.join(dir, 'underlag'));
  fs.writeFileSync(path.join(dir, 'underlag', 'index.html'), underlagPage(c));
}
fs.mkdirSync(path.join(OUT, 'designsystem'));
fs.writeFileSync(path.join(OUT, 'designsystem', 'index.html'), dsPage);
for (const f of fs.readdirSync(path.join(ROOT, 'assets'))) {
  if (fs.statSync(path.join(ROOT, 'assets', f)).isFile()) fs.copyFileSync(path.join(ROOT, 'assets', f), path.join(OUT, 'assets', f));
}
for (const [pkg, files] of FONTS) {
  for (const f of files) fs.copyFileSync(path.join(ROOT, 'node_modules', pkg, 'files', `${f}.woff2`), path.join(OUT, 'assets', 'fonts', `${f}.woff2`));
}
fs.writeFileSync(path.join(OUT, 'kurser.json'), JSON.stringify(courses.map(({ html, text, ...c }) => c), null, 2));
if (fs.existsSync(path.join(ROOT, 'CNAME'))) fs.copyFileSync(path.join(ROOT, 'CNAME'), path.join(OUT, 'CNAME'));
fs.writeFileSync(path.join(OUT, '.nojekyll'), '');
fs.writeFileSync(path.join(OUT, 'robots.txt'), 'User-agent: *\nDisallow: /\n');

// Underlagen skrivs ut till PDF när alla filer, även typsnitten, finns på plats.
if (CHROME) {
  for (const c of courses) {
    const dir = path.join(OUT, 'kurser', c.slug);
    execFileSync(CHROME, ['--headless', '--disable-gpu', '--no-pdf-header-footer', '--print-to-pdf-no-header',
      `--print-to-pdf=${path.join(dir, pdfName(c))}`, `file://${path.join(dir, 'underlag', 'index.html')}`], { stdio: 'ignore', timeout: 60000 });
    const sidor = (fs.readFileSync(path.join(dir, pdfName(c)), 'latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;
    if (sidor !== 1) console.warn(`VARNING: underlaget för ${c.titel} blev ${sidor} sidor. Korta texten (nytta, efter_kursen, franvaro).`);
    fs.rmSync(path.join(dir, 'underlag'), { recursive: true });
  }
} else {
  console.warn('Chrome hittades inte. Underlagen blir webbsidor i stället för PDF (sätt CHROME_PATH).');
}
console.log(`Byggde ${courses.length} kurser + designsystem → dist/`);

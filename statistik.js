#!/usr/bin/env node
// Sammanställer GoatCounter-statistiken per kurs: visningar, val, klick och bokningar.
// Kurserna läses från kurser/*.md, så nya kurser kommer med automatiskt.
// Kör: npm run statistik            (senaste 30 dagarna)
//      npm run statistik -- 7       (senaste 7 dagarna)
// API-nyckel: GOATCOUNTER_TOKEN eller filen .goatcounter-token (finns inte i git).
const fs = require('fs');
const path = require('path');
const yaml = require('js-yaml');

const ROOT = __dirname;
const site = yaml.load(fs.readFileSync(path.join(ROOT, 'site.yml'), 'utf8'));
const API = site.goatcounter.replace(/\/count$/, '/api/v0');
const tokenFile = path.join(ROOT, '.goatcounter-token');
const TOKEN = process.env.GOATCOUNTER_TOKEN || (fs.existsSync(tokenFile) ? fs.readFileSync(tokenFile, 'utf8').trim() : '');
if (!TOKEN) {
  console.error('Saknar API-nyckel. Skapa en i GoatCounter (ditt namn → API) och spara den i .goatcounter-token.');
  process.exit(1);
}
const dagar = Number(process.argv[2]) || 30;

const kurser = fs.readdirSync(path.join(ROOT, 'kurser'))
  .filter((f) => f.endsWith('.md') && !f.startsWith('_'))
  .map((f) => {
    const meta = yaml.load(fs.readFileSync(path.join(ROOT, 'kurser', f), 'utf8').split(/^---$/m)[1]);
    return { slug: meta.slug || f.replace(/\.md$/, ''), titel: meta.titel, status: meta.status };
  })
  .filter((k) => k.status !== 'dold');

async function hamta() {
  const hour = (d) => { d.setUTCMinutes(0, 0, 0); return d.toISOString().replace('.000', ''); };
  const end = new Date(); end.setUTCHours(end.getUTCHours() + 1);
  const start = new Date(Date.now() - dagar * 864e5);
  const alla = [];
  for (let varv = 0; varv < 50; varv++) {
    const q = new URLSearchParams({ start: hour(start), end: hour(end), limit: '100' });
    alla.forEach((h) => q.append('exclude_paths', String(h.path_id)));
    const res = await fetch(`${API}/stats/hits?${q}`, { headers: { Authorization: `Bearer ${TOKEN}`, 'Content-Type': 'application/json' } });
    if (!res.ok) throw new Error(`GoatCounter svarade ${res.status} på ${q}: ${await res.text()}`);
    const data = await res.json();
    alla.push(...(data.hits || []));
    if (!data.more || !(data.hits || []).length) break;
    await new Promise((r) => setTimeout(r, 300));
  }
  return alla;
}

(async () => {
  const hits = await hamta();
  // Sökvägar normaliseras: utan ledande snedstreck, utan sajtens undermapp och utan ?parametrar.
  const sum = {};
  for (const h of hits) {
    const p = h.path.replace(/\?.*$/, '').replace(/^\/+/, '').replace(/^mt-uppdragsutbildning(\/|$)/, '').replace(/\/+$/, '');
    sum[p] = (sum[p] || 0) + (h.count || 0);
  }
  const n = (p) => sum[p.replace(/\/+$/, '')] || 0;
  const borjar = (pre) => Object.entries(sum).filter(([p]) => p.startsWith(pre)).reduce((a, [, c]) => a + c, 0);

  const rader = kurser.map((k) => ({
    Kurs: k.titel,
    Visningar: n(`kurser/${k.slug}/`),
    'Val av upplägg': borjar(`val/${k.slug}/`),
    'PDF chef': n(`pdf/${k.slug}`),
    'Boka-klick': n(`boka-knapp/${k.slug}`) + borjar(`boka-knapp/${k.slug}/`),
    Bokningssida: n(`kurser/${k.slug}/boka/`),
    'Påbörjade': n(`bokning/paborjad/${k.slug}`),
    Skickade: borjar(`bokning/skickad/${k.slug}/`),
  })).sort((a, b) => b.Visningar - a.Visningar);

  console.log(`\nStatistik per kurs, senaste ${dagar} dagarna (unika besökare per sida och händelse)\n`);
  console.table(rader);

  const lista = (rubrik, pre) => {
    const r = Object.entries(sum).filter(([p]) => p.startsWith(pre)).sort((a, b) => b[1] - a[1]);
    if (!r.length) return;
    console.log(`\n${rubrik}`);
    r.forEach(([p, c]) => console.log(`  ${String(c).padStart(5)}  ${p.slice(pre.length)}`));
  };
  // Upplägg per kurs. "Valt" räknar när besökaren byter format eller tid på kurssidan eller i bokningen.
  // "Boka-klick" och "Skickade" räknar det upplägg som var valt när besökaren klickade eller skickade.
  const UPPLAGG = ['Distans', 'Hybrid', 'På campus', 'Dagtid', 'Kvällstid'];
  const perKurs = (rubrik, fn) => {
    const t = {};
    kurser.forEach((k) => {
      const r = Object.fromEntries(UPPLAGG.map((u) => [u, fn(k.slug, u)]));
      if (Object.values(r).some(Boolean)) t[k.titel] = r;
    });
    console.log(`\n${rubrik}`);
    if (Object.keys(t).length) console.table(t); else console.log('  Inga ännu.');
  };
  const typ = (u) => (u.endsWith('tid') ? 'tid' : 'format');
  perKurs('Valt upplägg på kurssidan och i bokningen', (slug, u) => n(`val/${slug}/${typ(u)}/${u}`));
  const kombo = (pre) => (slug, u) => Object.entries(sum)
    .filter(([p]) => p.startsWith(`${pre}/${slug}/`))
    .filter(([p]) => p.split('/')[pre.split('/').length + (typ(u) === 'format' ? 1 : 2)] === u)
    .reduce((a, [, c]) => a + c, 0);
  perKurs('Upplägg vid klick på Boka plats', kombo('boka-knapp'));
  perKurs('Upplägg i skickade bokningar', kombo('bokning/skickad'));

  // Val av format och tid summerat över alla kurser
  const val = {};
  Object.entries(sum).filter(([p]) => p.startsWith('val/')).forEach(([p, c]) => {
    const [, , typ, v] = p.split('/');
    val[`${typ}/${v}`] = (val[`${typ}/${v}`] || 0) + c;
  });
  if (Object.keys(val).length) {
    console.log('\nValt upplägg, alla kurser');
    Object.entries(val).sort((a, b) => b[1] - a[1]).forEach(([v, c]) => console.log(`  ${String(c).padStart(5)}  ${v}`));
  }
  lista('Filter i katalogen', 'filter/');
  lista('Sökord', 'sok/');
  lista('Skickade bokningar per format och tid', 'bokning/skickad/');
  lista('Sektor i bokningar', 'bokning/sektor/');
  console.log(`\nStartsidan: ${n('')} besökare. Mejl till kontakt: ${n('kontakt-mejl')} klick.\n`);
})().catch((e) => { console.error(e.message); process.exit(1); });

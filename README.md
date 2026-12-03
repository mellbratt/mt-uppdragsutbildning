# Kompetens mitt i karriären – uppdragsutbildningar, Medieteknik SH

Här finns kursplaner och en sökbar kurskatalog för uppdragsutbildningar som Medieteknik vid
Södertörns högskola kan ge. Kurserna riktar sig till yrkesverksamma i offentlig sektor,
idéburen sektor och företag.

## Struktur

| Sökväg | Innehåll |
|---|---|
| `kurser/*.md` | En kursplan per fil, med YAML-frontmatter för katalogdata och Markdown för kursplanen. |
| `kurser/_mall.md` | Mall för nya kurser. Filer som börjar med `_` publiceras inte. |
| `site.yml` | Sajtens rubrik, kontaktadress och texten "Så fungerar uppdragsutbildning". |
| `research/` | Marknadsanalyser. |
| `build.js`, `assets/` | Bygger den statiska sajten till `dist/`. |
| `.github/workflows/pages.yml` | Bygger och publicerar till GitHub Pages. Startas manuellt tills vidare. |

## Opublicerade kurser

Kursfilerna (`kurser/*.md`) och det interna materialet (`research/`, `SESSIONSLOGG.md`) ligger
**inte** i git förrän kurserna är spikade. Se `.gitignore`. Utan kursfilerna visar sajten texten
"Kurserna publiceras inom kort". För att publicera en kurs tar du bort undantaget i
`.gitignore` och committar filen.

## Lägga till eller ändra en kurs

1. Kopiera `kurser/_mall.md` till `kurser/nytt-namn.md` och fyll i.
2. Återanvänd befintliga ämnen och målgrupper. De blir filterknappar, så stavningen måste vara exakt samma.
3. `npm run serve` visar sajten på http://localhost:8080.

`status` styr märkningen: `utkast`, `planerad`, `oppen` (öppen för bokning) eller `dold` (publiceras inte).

Varje kurs med `omgang` får:
- en bokningssida, `/kurser/<slug>/boka/`. Formuläret skickas som JSON till `bokning_endpoint` i `site.yml`, och om den är tom öppnas ett ifyllt mejl till kontaktadressen.
- ett underlag till chefen, `underlag-<slug>.pdf`, som skrivs ut med Chrome vid bygget. Om Chrome saknas blir underlaget en webbsida. Sökvägen kan anges med `CHROME_PATH`.

Alla kurser kan väljas på distans, som hybrid eller på campus, dagtid eller kvällstid. Formaten och deras förklaringar står i `format_val` i `site.yml`. Kvällstiden står i `kvall` i kursfilen. På kurssidan och i bokningen visar `assets/val.js` datum och plats för valt upplägg, och valet följer med i bokningen.

Statistik per kurs: `npm run statistik` (senaste 30 dagarna) eller `npm run statistik -- 7`. Skriptet kräver en API-nyckel från GoatCounter i filen `.goatcounter-token`, som inte finns i git. Nya kurser kommer med automatiskt.

Besök och klick räknas med GoatCounter, utan kakor (`goatcounter` i `site.yml`). Statistiken finns på https://uppdragsutbildning.goatcounter.com. Händelserna heter:
- `filter/<grupp>/<värde>` och `sok/<sökord>` i katalogen
- `val/<kurs>/format/<format>` och `val/<kurs>/tid/<tid>` när någon väljer upplägg
- `boka-knapp/<kurs>`, `pdf/<kurs>` och `kontakt-mejl`
- `bokning/paborjad/<kurs>`, `bokning/fel/<kurs>`, `bokning/skickad/<kurs>/<format>/<tid>` och `bokning/sektor/<sektor>`

Sajten ska inte indexeras. Alla sidor har `noindex, nofollow` och `robots.txt` stänger ute sökmotorer.

## Publicera

Sajten ligger på https://mellbratt.github.io/mt-uppdragsutbildning/. Den byggs lokalt, eftersom
kursfilerna inte finns i git, och publiceras med:

```
npm run deploy
```

Skriptet `deploy.sh` bygger `dist/` och lägger det på grenen `gh-pages`, som GitHub Pages
publicerar från. Arbetsflödet i `.github/workflows/pages.yml` används inte så länge kursfilerna
ligger utanför git.

### Egen domän

1. Skapa ett repo på GitHub och pusha till `main`.
2. Gå till *Settings → Pages → Source* och välj **GitHub Actions**.
3. Skapa filen `CNAME` i projektroten med domänen, till exempel `kurser.dindoman.se`. Den kopieras med vid bygget.
4. Hos din DNS-leverantör: lägg till en CNAME-post `kurser` → `<användarnamn>.github.io`.
5. Kryssa i *Enforce HTTPS* när certifikatet är klart.

## Faser

- [x] **Fas 1 – Grund.** Marknadsscan, kursplansmall, fyra kursutkast och en katalogsajt med sök och filter.
- [~] **Fas 2 – Skärpning.** Klart: marknadsanalysen sammanfattad i `research/sammanfattning.md`, den nya kursen *AI för kommunikatörer* och regeltexten om privatpersoner. Kvar: sätta prisnivåer och stämma av med SH:s uppdragsutbildningsfunktion. Frågorna finns i sammanfattningen.
- [ ] **Fas 3 – Lansering.** Egen domän, intresseanmälan (formulär), kontaktvägar och en pilotkurs med en eller två beställare.
- [ ] **Fas 4 – Drift.** Kursomgångar med datum, utvärderingar och flera ämnen eller lärare från andra institutioner.

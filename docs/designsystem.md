# Designsystem för kurskatalogen

Designsystemet bygger på Södertörns högskolas webbplats, främst söksidan **Alla program och kurser**
(sh.se/program--kurser/alla-program--kurser). Färger, mått och knappstilar är hämtade ur sh.se:s
stilmall (`main.css`) i november 2026. En levande översikt med alla komponenter finns på
`/designsystem/` i den byggda sajten.

| Fil | Innehåll |
|---|---|
| `assets/tokens.css` | Typsnitt, SH-paletten, semantiska tokens, typskala, mått, mörkt läge |
| `assets/style.css` | Komponenter. Använder bara semantiska tokens. |
| `assets/app.js` | Filterrutor, sökning och valda filter |

> Designsystemet är ett internt utkast. Logotyp och grafisk profil ska stämmas av med SH:s
> kommunikationsavdelning före lansering. Katalogen använder inte SH:s logotyp.

## Principer

1. **Känns som sh.se.** Gult band, Bodoni-rubriker, kantiga knappar med versaler och tabellik
   träfflista. Den som har sökt kurser på sh.se ska känna igen sig.
2. **Semantiska tokens.** Komponenterna använder `--band`, `--accent`, `--text` och liknande,
   aldrig råa hexvärden. Därför fungerar mörkt läge, och profilen kan bytas på ett ställe.
3. **Tillgänglighet först.** Text på gul bakgrund är alltid mörk (ca 9,7:1). Fokus visas med en blå
   ram på 3 px. Kryssrutor och knappar går att använda med tangentbordet, och Esc stänger
   filterlistor.
4. **Inga anrop till andra servrar.** Typsnitten ligger på egen server (via `@fontsource`), så att
   inga IP-adresser skickas till Google.

## Färger

| SH-token | Värde | Semantisk roll |
|---|---|---|
| `--sh-sun-yellow` | `#ffd618` | `--band`, `--accent`: sökband, primärknapp, aktiv meny |
| `--sh-kournikova` | `#ffe468` | `--band-box`: filterrutor i bandet |
| `--sh-yellow-hover` | `#ffe25d` | `--accent-hover` |
| `--sh-yellow-pale` | `#fff5c5` | `--status-bg`, `--row-hover` |
| `--sh-cloudy-blue` | `#c5e1de` | `--list-head`, `--secondary`: listrubrik, taggar, sekundärknapp |
| `--sh-black` | `#2c2f34` | `--text`, `--inverse-bg`, `--btn-dark`: text, faktaruta, sidfot |
| `--sh-dark-blue-grey` | `#546b7e` | `--muted`: dämpad text (5,5:1 mot vitt) |
| `--sh-focus` | `#257cc3` | `--focus` |
| `--sh-hot-cinnamon` | `#e75918` | Reserv. Inte för brödtext (4,2:1 med vit text). |
| `--sh-light-blue-grey` | `#added8` | Reserv |

**Mörkt läge** (SH har inget): bandet blir `#2c2f34`, filterrutorna `#363a40` och listrubriken
mörk blågrön `#2f4447`. Gult behålls som accent och den mörka knappen blir ljus.

## Typografi

| Roll | Typsnitt | Användning |
|---|---|---|
| Rubriker | Bodoni Moda 400 (motsvarar SH:s licensierade Bodoni) | h1 och h2, faktarutans rubrik, undertitel i kursiv |
| Brödtext och gränssnitt | Roboto 400/700/900 | Allt annat |

Typskala: 11 / 13 / 15 / 16 / 18 / 26 / 36 px, och startsidans frågerubrik med `clamp(36px, 5vw, 52px)`.
Menyer, knappar och kolumnrubriker har versaler med spärrningen `0.025rem`, som sh.se.

## Mått

- Gutter **15 px**, maxbredd **1410 px** (som sh.se).
- Knapp- och radhöjd **55 px**, sökfält och små knappar **44 px**.
- Listradernas vänsterindrag är **37 px**.
- Hörnradie **0**. Taggar och etiketter har 2 px.

## Komponenter

| Komponent | Förebild på sh.se | Klass |
|---|---|---|
| Sidhuvud med en rad genvägar och en huvudmeny i versaler med gul understrykning | `sh-header` | `.site-header`, `.utility`, `.mainnav` |
| Brödsmulor, aktuell sida understruken i gult | breadcrumb | `.crumbs` |
| Gult band med Bodoni-rubrik | `sh-top-text` | `.band` |
| Filterrutor: etikett, valt värde och pil, med en panel med kryssrutor | `sh-course-listing-filter-listbox` | `.filterbar`, `.filter-box` |
| Sökfält med Sök-knapp och mörk knapp till höger | `sh-list-query`, "Vad betyder begreppen?" | `.query`, `.btn--dark` |
| Träfflista: blått rubrikband och rader på 55 px med kolumnlinjer | `sh-course-list`, `sh-course-list-item` | `.list`, `.list__head`, `.row` |
| Mörk faktaruta med vit Bodoni-rubrik och gul knapp | `sh-course-widget` | `.factbox` |
| Förmåner: fyra kolumner under en gul linje, med kolumnlinjer som i träfflistan | – | `.perks`, `.perk` |
| Checklista med gula bockar, och kursdatum med numrerade rutor | – | `.checklist`, `.dates` |
| Formulär: fält på 44 px, felruta överst och fel vid fältet | – | `.form`, `.field`, `.choice`, `.form__errors` |
| Underlag till chefen, A4 som PDF | – | `assets/underlag.css` |
| Knappar: gul, gul med kant, blå, mörk | `sh-button--yellow/--black` m.fl. | `.btn`, `.btn--*` |

Tre saker finns i katalogen men inte på sh.se:
- valda filter som chips som går att ta bort (`.active-chip`)
- en statusetikett (`.status`)
- filterläget sparas i URL:en, så att en filtrerad vy kan delas som länk

**Mobil (under 768 px):** filterrutorna ligger två i bredd. Listraderna staplas och varje kolumn får
en egen etikett, som på sh.se. Faktarutan flyttas upp ovanför kurstexten.

## Lägga till något nytt

1. Behövs en ny färg? Lägg den som semantisk token i `tokens.css`, i alla tre blocken: ljust
   läge, `prefers-color-scheme: dark` och `[data-theme="dark"]`.
2. Ny komponent? Skriv den i `style.css` med befintliga tokens och lägg till ett exempel på
   designsystemsidan i `build.js`.

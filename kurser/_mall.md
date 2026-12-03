---
# MALL FÖR EN KURS
# 1. Kopiera filen till kurser/kursens-namn.md (utan "_" först). Filer som börjar med "_" visas inte.
# 2. Fyll i fälten nedan och kursplanen under strecken.
# 3. Förhandsgranska med "npm run serve" och publicera med "npm run deploy".
# Text efter # är kommentarer. Listor skrivs med ett streck per punkt.

# --- Katalogen ------------------------------------------------------------
titel: Kursens namn
undertitel: En kort rad som förklarar kursen
slug: kursens-namn              # blir adressen /kurser/kursens-namn/ (små bokstäver, inga å/ä/ö)
status: oppen                   # oppen = bokningsbar | planerad | utkast | dold (visas inte)
sammanfattning: >-
  En till två meningar om vad kursen ger. Syns överst på kurssidan och används i sökningen.
amnen:                          # blir filter, så stava exakt som i andra kurser
  - AI
  - Kommunikation
malgrupper:
  - Offentlig sektor
  - Idéburen sektor
  - Företag
format: Hybrid                  # förvalt format: Distans | Hybrid | På campus
omfattning:
  hp: 3                         # ta bort raden om kursen ges utan högskolepoäng
  timmar: 80                    # total studietid (1,5 hp ≈ 40 timmar)
  upplagg: 4 halvdagar + projekt
niva: Grundnivå
sprak: Svenska
pris: 14900                     # kr per deltagare, bara siffror
natverk: AI i kommunikation     # kursens fokus i nätverket ("Det här ingår")

# --- Kursomgång (ger kursen en bokningssida) ----------------------------
omgang:
  start: 2027-01-19             # datum skrivs ÅÅÅÅ-MM-DD
  sista_anmalan: 2026-12-11
  traffar:
    - 2027-01-19
    - 2027-01-26
    - 2027-02-09
  tid: tisdagar 9.00–11.30      # dagtid: veckodag + klockslag
  plats: Campus Flemingsberg    # var campusträffarna hålls
  platser: 20
kvall:                          # kvällstid
  tid: tisdagar 17.30–20.00
  # traffar:                    # bara om kvällsdatumen skiljer sig från dagtid,
  #   - 2027-01-19              # t.ex. fler och kortare träffar för heldagskurser
# val_format: [Distans, Hybrid] # bara om kursen INTE ska gå att välja i alla format

# --- Säljblocket överst på kurssidan --------------------------------------
efter_kursen:                   # "Efter kursen kan du …" – en mening per punkt, stor bokstav
  - Göra något konkret som deltagaren inte kunde förut.
  - Göra ytterligare en sak.
  - Göra en tredje sak.
passar:                         # "Kursen passar dig som …" – fortsätt meningen, liten bokstav
  - arbetar som …
  - vill …
tidsatgang: Ungefär 6 timmar i veckan under sex veckor, varav en halvdag på träff.

# --- Underlaget till chefen (PDF, max en A4-sida) -----------------------
nytta:                          # vad verksamheten får – en mening per punkt
  - Medarbetaren kan …
  - Organisationen får …
franvaro: 4 halvdagar. Resten görs i det ordinarie arbetet.

nyckelord:                      # extra sökord som inte står i texten
  - sökord
---

## Kursens syfte

## Målgrupp och förkunskaper

## Lärandemål

Efter genomgången kurs ska deltagaren kunna:

### Kunskap och förståelse

### Färdighet och förmåga

### Värderingsförmåga och förhållningssätt

## Innehåll

## Upplägg och arbetsformer

## Examination

## Betyg

## Kurslitteratur och resurser (förslag)

## Anpassning för er organisation

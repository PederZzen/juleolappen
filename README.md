# Juleølappen 🍺🎄

En lettvekts ølsmakingsapp for julebordet, i Kahoot-stil. Verten viser spillet på TV-en, og gjestene blir med fra mobilen med en kode.

## Slik funker det

1. **Verten** åpner appen på laptopen som er koblet til TV-en og trykker **«📺 Start nytt spill på TV-en»**. TV-en viser en kode og en QR-kode.
2. **Gjestene** skanner QR-koden eller går til nettsiden og skriver inn koden. De velger navn og figur.
3. Alle **registrerer ølene de har med seg** (fanen 🍺 Ølene) med bilde, strekkode (Open Food Facts) eller manuell utfylling. Ølene havner i **ølkøen**.
4. Verten klikker på et øl på TV-en eller trykker **🎡 Snurr hjulet**. Alle stemmer på mobilen i fire kategorier og kan skrive notater:
   - 👅 Smak
   - 👀 Utseende
   - 👃 Lukt
   - 🎅 Julefølelse
5. TV-en viser hvem som har stemt. Verten trykker **Avslør! 🥁**, og da kommer snitt, søyler, notater og konfetti 🎉.
6. **🏆 Finale** viser pall, utmerkelser, rangering og en notatvegg. Statistikken finnes også på mobilene under 📊 Stats.

## Oppsett av Supabase (ca. 5 min)

1. Lag en konto og et nytt prosjekt på [supabase.com](https://supabase.com). Velg regionen **Frankfurt (eu-central-1)**.
2. Åpne **SQL Editor**, lim inn hele innholdet i [`supabase/schema.sql`](supabase/schema.sql) og trykk **Run**. Filen lager:
   - tabellene
   - tilgangsreglene (RLS)
   - sanntid
   - lagringsbøtta `beer-images`
3. Gå til **Authentication → Sign In / Providers** og slå på **«Allow anonymous sign-ins»**. Det gjør at gjestene slipper å lage konto.
4. Gå til **Project Settings → API Keys / Data API** og kopier **Project URL** og **anon public key**. Den heter «publishable key» i nyere dashbord.
5. Lag filen `.env` i prosjektmappen:

   ```bash
   cp .env.example .env
   # og fyll inn verdiene
   ```

## Kjøre lokalt

```bash
npm install
npm run dev
```

Appen kjører på `http://localhost:5300`. Mobiler på samme wifi kan bruke adressen Vite skriver ut under «Network».

> 📷 Strekkodeskanning krever **https** på mobilen, så den virker først etter publisering. Å ta bilde og fylle inn ølet manuelt virker også lokalt.

## Publisere (gratis)

**Vercel:**

1. Legg prosjektet på GitHub og importer det på [vercel.com](https://vercel.com).
2. Legg inn `VITE_SUPABASE_URL` og `VITE_SUPABASE_ANON_KEY` under Environment Variables.
3. Deploy.

`vercel.json` er allerede med og sørger for at lenker som `/j/ABCD` virker.

**Netlify:** Bygg med `npm run build` og publiser mappen `dist`. Filen `public/_redirects` er allerede med.

## Teknologi

- Vite, React, TypeScript og Tailwind CSS
- Supabase: Postgres, Realtime, Storage og anonym innlogging
- `barcode-detector`: native BarcodeDetector på Android, ZXing-WASM-polyfill på iOS
- [Open Food Facts](https://world.openfoodfacts.org) for oppslag på strekkoder. Det er åpent og krever ingen nøkkel, men har ikke alle norske øl
- `qrcode.react` og `canvas-confetti`. Lydene lages med Web Audio, så det er ingen lydfiler

## Sikkerhet

- Alle får en anonym bruker som lagres i nettleseren.
- Bare verten (nettleseren som laget spillet) kan styre runder og avslutte spillet.
- Bare den som eier et øl kan redigere det, og stemmer kan kun avgis mens runden pågår.
- Supabase begrenser anonyme innlogginger til 30 i timen per IP-adresse, som holder godt for et julebord.

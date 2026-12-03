# Spot My Twin

Find your Wrapped 2026 audio twin. You enter what your card says about your twin and a few facts about yourself; when two people's cards describe each other, both get an email, and their addresses are swapped once both confirm.

Fan-made. Not affiliated with Spotify.

## Run locally

```bash
npm install
npm run dev
```

Without any environment variables the site stores data in `.data/db.json` and prints emails to the terminal.

## Deploy (Vercel + Supabase + Resend)

1. **Supabase**: create a project, open the SQL editor and run `supabase/schema.sql`.
2. **Resend**: create an API key and verify your sending domain.
3. **Vercel**: import this repository and set the variables from `.env.example`.

## How it fits together

- `components/Flow.tsx`: the three steps (screenshot, their card, you).
- `lib/parse.ts`: reads the card text. OCR runs in the browser (Tesseract.js, served from `/public/ocr`, copied there on `npm install`); the image is never uploaded.
- `lib/match.ts`: the matching rule. Two signals match when each card describes the other person: same star sign, age within a year, city within 250 km, with join date and shared artists as bonus.
- `lib/store.ts`: Supabase in production, a JSON file in development.
- `lib/email.ts`: the three emails, sent through Resend.
- `data/cities.json`: cities over 50k people (GeoNames), rebuilt with `npm run cities`.

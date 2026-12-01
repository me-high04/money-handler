# Money Handler

Aplicație web (PWA) pentru cheltuieli, venituri, recurente și obiective de economisire.
Fără AI: textul („45 cafea”, „+5200 salariu”) e recunoscut local, pe cuvinte-cheie, iar recomandările sunt calculate.

- Frontend: React + Vite, instalabilă pe telefon (PWA)
- Date: Supabase, schema `money` (RLS: fiecare cont își vede doar datele lui)
- Hosting: Netlify (`netlify.toml`)

## Local
```
npm install
npm run dev
npm test
```
Cheile din `.env` sunt cele publice (publishable) — securitatea vine din RLS.

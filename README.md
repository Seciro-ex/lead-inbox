# Lead Inbox

Pieteikuma forma, datubāze, ar PIN aizsargāts inbox, AI vērtējums un tūlītējs Telegram paziņojums.

**Steks:** Next.js (App Router), Material UI, Supabase (Postgres), Gemini API, Telegram Bot API, Vercel.

## Kā tas strādā

1. Forma `/` nosūta pieteikumu uz `/api/leads`, tas tiek saglabāts datubāzē.
2. Apmeklētājs uzreiz saņem atbildi. Fonā AI novērtē līdu (Karsts, Silts, Auksts), uzraksta iemeslu un pirmo teikumu sarunai.
3. Telegram saņem paziņojumu. Ja AI neatbild, paziņojums aiziet bez vērtējuma, un to var palaist vēlreiz no inbox.
4. `/inbox` atjaunojas pats ik pēc dažām sekundēm: taimeris, zvana poga, WhatsApp, statusi, filtri un meklēšana.

## Drošība

- Datubāzei piekļūst tikai serveris; RLS ieslēgts, publiskām lomām tiesību nav.
- PIN tiek pārbaudīts serverī, ar mēģinājumu ierobežojumu; sesija ir parakstīta `httpOnly` sīkdatne.
- AI netiek sūtīts telefons un pilna e-pasta adrese. Formas teksts AI ir dati, nevis instrukcijas.

## Palaišana

1. Supabase projektā izpildi `supabase.sql`.
2. Nokopē `.env.example` uz `.env.local` un aizpildi.
3. Telegram: aizraksti savam botam un palaid `node scripts/telegram-chat-id.mjs`.
4. `npm install` un `npm run dev`.

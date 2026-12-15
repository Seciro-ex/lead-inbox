<div align="center">

# ⚡ Lead Inbox

**Jauns līds parādās uzreiz. Pārdevējs redz, vai tas ir karsts, un zvana pirmais.**

[![Next.js](https://img.shields.io/badge/Next.js-16-000000?logo=nextdotjs&logoColor=white)](https://nextjs.org)
[![Material UI](https://img.shields.io/badge/Material_UI-9-007FFF?logo=mui&logoColor=white)](https://mui.com)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![Supabase](https://img.shields.io/badge/Supabase-Postgres-3FCF8E?logo=supabase&logoColor=white)](https://supabase.com)
[![Gemini](https://img.shields.io/badge/AI-Gemini-8E75B2?logo=googlegemini&logoColor=white)](https://ai.google.dev)
[![Telegram](https://img.shields.io/badge/Alerts-Telegram-26A5E4?logo=telegram&logoColor=white)](https://core.telegram.org/bots)
[![Vercel](https://img.shields.io/badge/Deploy-Vercel-000000?logo=vercel&logoColor=white)](https://vercel.com)

[**📝 Pieteikuma forma**](https://sharpify-lead-inbox.vercel.app) · [**📥 Inbox (ar PIN)**](https://sharpify-lead-inbox.vercel.app/inbox)

<img src="docs/inbox-grid.png" alt="Lead Inbox režģa skatā" width="900">

</div>

---

## ✨ Ko tas prot

| | |
|---|---|
| 🤖 **AI vērtējums** | Katrs līds saņem **Karsts / Silts / Auksts** un vienu teikumu, kāpēc |
| 💬 **Ar ko sākt sarunu** | AI uzraksta pirmo teikumu zvanam, vārdu uzrunā lietojot vokatīvu |
| 🔔 **Tūlītējs paziņojums** | Telegram ziņa ar visiem datiem, vērtējumu un WhatsApp pogu |
| ⏱ **Gaidīšanas taimeris** | Zaļš līdz 5 min, dzeltens līdz 30 min, pēc tam sarkans |
| 📞 **Zvans vienā pieskārienā** | Telefonā atver zvanu, datorā parāda numuru un ļauj to nokopēt |
| 🔎 **Filtri un meklēšana** | Pēc statusa, vērtējuma, vārda, uzņēmuma vai telefona |
| 🗂 **Saraksts vai režģis** | Datorā var izvēlēties skatu, izvēle tiek atcerēta |
| 🔄 **Dzīvs inbox** | Jauni līdi parādās paši, lapa nav jāpārlādē |

## 📱 Telefonā

<table>
  <tr>
    <td align="center" width="50%"><img src="docs/form-mobile.png" alt="Pieteikuma forma telefonā" width="320"><br><sub>Pieteikuma forma</sub></td>
    <td align="center" width="50%"><img src="docs/inbox-mobile.png" alt="Inbox telefonā" width="320"><br><sub>Inbox: zvana poga uzreiz pie vārda</sub></td>
  </tr>
</table>

## 🖥 Datorā

| Forma | Saraksta skats |
|---|---|
| <img src="docs/form-desktop.png" alt="Forma datorā"> | <img src="docs/inbox-list.png" alt="Inbox saraksta skatā"> |

<div align="center">
<img src="docs/call-dialog.png" alt="Paziņojums, ka zvanīt var tikai no telefona" width="600">
<br><sub>Zvana poga datorā</sub>
</div>

> Ekrānšāviņos ir izdomāti demo dati.

## ⚙️ Kā tas strādā

```mermaid
sequenceDiagram
    participant K as Klients
    participant S as Next.js serveris
    participant DB as Supabase
    participant AI as Gemini
    participant T as Telegram
    participant P as Pārdevējs

    K->>S: Aizpilda formu
    S->>DB: Saglabā līdu
    S-->>K: "Pieteikums saņemts"
    Note over S: Tālāk viss notiek fonā
    S->>AI: Nozare, apgrozījums, mērķis
    AI-->>S: Vērtējums, iemesls, pirmais teikums
    S->>DB: Papildina līdu
    S->>T: Paziņojums
    T-->>P: 🔥 Karsts līds
    P->>S: Atver inbox, zvana, maina statusu
```

Testā uz publiskās saites forma atbildēja aptuveni **1 sekundē**, un Telegram paziņojums ar AI vērtējumu aizgāja **2,6 sekundes** pēc pieteikuma.

### Ja AI ir pārslogots

Bezmaksas modeļi mēdz atbildēt ar kļūdu, tāpēc viena modeļa nepietiek:

1. Vispirms tiek prasīts ātrākajam modelim.
2. Ja tas atgriež kļūdu vai klusē 5 sekundes, paralēli startē nākamais. Uzvar pirmā derīgā atbilde.
3. Ja neatbild neviens, paziņojums aiziet bez vērtējuma, un serveris pēc brīža mēģina vēlreiz.
4. Nenovērtētu līdu inbox mēģina novērtēt arī pats, un ir poga «Novērtēt ar AI».

Līds nekad nepazūd AI dēļ: tas tiek saglabāts pirms jebkā cita.

## 🔐 Drošība

- Datubāzei piekļūst tikai serveris. RLS ieslēgts, publiskām lomām tiesību nav.
- PIN tiek pārbaudīts serverī, ar ierobežotu mēģinājumu skaitu. Sesija ir parakstīta `httpOnly` sīkdatne.
- AI netiek sūtīts telefons un pilna e-pasta adrese.
- Formas teksts AI ir **dati, nevis instrukcijas**: mēģinājums pašam uzprasīt «Karsts» vērtējumu pazemina.
- Visi ievaddati tiek validēti serverī, formai ir slēpts lauks pret botiem.

## 🧭 Ko es izvēlējos pats

Uzdevumā ne viss bija noteikts, tāpēc:

- **Bizness:** pieņēmu, ka līdi nāk mārketinga un pārdošanas izaugsmes aģentūrai. No tā atkarīgi AI kritēriji (`lib/ai.ts`).
- **Karsts līds:** apgrozījums no 20 000 € un konkrēts mērķis, vai no 5 000 € ar skaidru steidzamību.
- **Valoda:** interfeiss un AI teksti latviešu valodā.
- **Paziņojumi:** Telegram, jo tas telefonā pienāk sekundēs.
- **Apgrozījums un nozare:** izvēlnes, nevis brīvs teksts, lai telefonā aizpildīt būtu ātri.

## ✅ Testi

Trīs līmeņi, visi palaižami ar vienu komandu:

| Komanda | Ko pārbauda | Apjoms |
|---|---|---|
| `npm test` | Loģiku un API: formas validāciju, telefona formātu, AI atbilžu apstrādi un rezerves modeļus, PIN un sesiju, mēģinājumu ierobežojumu, Telegram ziņas, lidu apstrādes ķēdi | 155 testi, ~1 s |
| `npm run test:e2e` | Interfeisu īstā pārlūkā, gan datora, gan telefona izmērā: forma, PIN ekrāns, saraksts, filtri, meklēšana, statusi, zvana poga, saraksts/režģis, jauna līda parādīšanās | 116 testi, ~45 s |
| `npm run test:smoke` | Dzīvo vietni bez PIN: lapas atveras, inbox ir aizvērts, drošības galvenes | 9 pārbaudes |

Testi nepieskaras īstai datubāzei, Gemini vai Telegram: API pieprasījumi pārlūka testos tiek aizstāti, bet loģikas testos datubāze ir atmiņā.
Pārlūka testiem vajag Microsoft Edge (vai nomaini `channel` failā `playwright.config.ts`).

Lai pārliecinātos, ka testi tiešām kaut ko pārbauda, es apzināti salaboju kodu 18 vietās (piemēram, izņēmu PIN mēģinājumu ierobežojumu, slēptā lauka pārbaudi pret botiem, HTML aizsardzību Telegram ziņā) un pārbaudīju, ka testi krīt.

## 🚀 Palaišana

```bash
git clone https://github.com/Seciro-ex/lead-inbox.git
cd lead-inbox
npm install
cp .env.example .env.local
```

1. Supabase projekta SQL redaktorā izpildi [`supabase.sql`](supabase.sql).
2. Aizpildi `.env.local`: Supabase, Gemini un Telegram atslēgas, PIN un `SESSION_SECRET`.
3. Aizraksti savam Telegram botam un palaid `node scripts/telegram-chat-id.mjs`.
4. `npm run dev` un atver http://localhost:3000.

## 📁 Struktūra

```text
app/          lapas un API (forma, inbox, leads, auth, ping)
components/   forma, inbox, līda kartīte, PIN un zvana logi
lib/          datubāze, AI, Telegram, autorizācija, validācija
tests/        loģikas un API testi (unit) un pārlūka testi (e2e)
scripts/      Telegram čata piesaiste, dzīvās vietnes pārbaude (smoke)
supabase.sql  tabulas un piekļuves tiesības
```

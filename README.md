# ClinicVoice Rx

**Voice-first OPD scribe and multilingual WhatsApp prescription generator for small-clinic doctors in India.**

Built by **Aryan Pardeshi** for **Build for Bharat · Scaler × Wispr Flow Hackathon** *(Theme: Healthcare Access)*.

- **Live Demo:** https://clinicvoice-rx.vercel.app
- **GitHub Repository:** https://github.com/aryanpardeshi11/clinicvoice-rx

---

## What It Does
1. **10-Second Voice OPD Capture:** Doctors tap **Tap to Dictate Visit** (or press `Spacebar`, or dictate via **Wispr Flow** directly into the capture area) and speak naturally in Indian English (`en-IN`) or Hinglish (`hi-IN`), e.g.:
   > *"Rohan Verma, 34 male, bukhar aur gala kharab 2 din se. Diagnosis acute pharyngitis. Tab Dolo 650 SOS for fever, Azithral 500 once daily khane ke baad for 3 days, warm salt water gargles twice daily. Review after 3 days."*
2. **Instant Structured Prescription:** Extracts patient demographics, complaints, diagnosis, medications (`1-0-0`, `1-0-1`, `1-1-1`, `0-0-1`, `SOS`), food timing (`Before Breakfast`, `After Food`, `At Bedtime`), duration, advice, and follow-up.
3. **Voice Delta Edits (`E`):** Press `E` or click **Voice Edit** to speak only what changed (e.g., *"Change Azithral to 5 days and add Pan-D empty stomach subah"*)—updating only those fields in place without re-dictating the entire prescription.
4. **Clinical Safety Guardrails:** Never silently guesses critical drug strengths or unrecognized medicines. Missing strength (e.g., `Azithral` without `250 mg` / `500 mg`) or unknown drugs are flagged in amber and lock WhatsApp/PDF export until resolved via 1-tap quick chips or **Voice Fix**.
5. **WhatsApp (`English` / `हिन्दी`) & Print PDF:** Generates a clean, patient-friendly WhatsApp summary in English or Hindi, formats an A4/A5 printable clinic letterhead (`Print / PDF Rx`), and saves consultations to the **Recent Visits** history drawer.

---

## Quick Start with Docker (Zero `.env` required)

```bash
docker compose up --build
```

Open **http://localhost:3000** in Chrome or Edge.

> No API keys or `.env` files are required—ClinicVoice Rx ships with a built-in Indian OPD drug glossary & Hinglish clinical parsing engine. Optionally, set `GEMINI_API_KEY` in `.env` (see `.env.example`) to enable Gemini LLM parsing with automatic fallback.

---

## Local Development & Tests

```bash
npm install
npm run build
npm start
```

Run the clinical parser test suite:

```bash
npm test
```

---

## Project Structure

- `src/` — React + Vite + Tailwind CSS clinical frontend (`VoiceCaptureBar`, `PrescriptionCard`, `WhatsAppPreviewCard`, `VisitsDrawer`, `SettingsModal`, `ClinicHeader`)
- `server/` — Express API (`index.js`), Hinglish clinical NLP & WhatsApp formatter (`clinicalParser.js`), Indian OPD drug glossary (`drugGlossary.js`), optional Gemini adapter (`llmParser.js`)
- `api/index.js` & `vercel.json` — Vercel serverless API entry point and static rewrite configuration
- `tests/clinicalParser.test.js` — Automated unit tests covering Hinglish parsing, ambiguity locking, phonetic matching, delta edits, and EN/HI WhatsApp summaries
- `Dockerfile` & `docker-compose.yml` — Containerized production build exposed on port `3000`

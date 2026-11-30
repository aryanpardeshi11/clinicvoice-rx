# ClinicVoice Rx

**Voice-first OPD scribe and WhatsApp prescription generator for small-clinic doctors in India.**

Built for **Build for Bharat · Scaler × Wispr Flow Hackathon (Healthcare Access)**.

## What it does
1. **10-Second Voice OPD Capture:** Doctors tap **Dictate Visit** (or press `Spacebar`, or use **Wispr Flow** directly into the active capture area) and speak naturally in Indian English or Hinglish (*"Rohan Verma, 34 male, bukhar aur gala kharab 2 din se. Tab Dolo 650 SOS, Azithral 500 once daily khane ke baad for 3 days..."*).
2. **Instant Structured Prescription:** Parses patient details, symptoms, diagnosis, medications (`1-0-0`, `1-0-1`, `SOS`), food timing (`Before Breakfast`, `After Food`, `At Bedtime`), duration, advice, and follow-up.
3. **Voice Delta Edits:** Press `E` or click **Voice Edit** to speak only what changed (e.g., *"Change Azithral to 5 days and add Pan-D empty stomach subah"*).
4. **Clinical Safety Guardrails:** Never silently guesses critical drug strengths or unrecognized medicines—flags missing strength (`Azithral 250 mg vs 500 mg`) or low-confidence drugs in amber and locks patient export until confirmed.
5. **WhatsApp & Print PDF Output:** Generates a patient-friendly summary in **English** or **हिन्दी (Hindi)**, ready for one-click WhatsApp sharing or A4/A5 PDF printing, and saves visits to the local clinic log.

## Quick Start with Docker (Zero `.env` required)

```bash
docker compose up --build
```

Open **http://localhost:3000** in Chrome or Edge.

> No API keys are required—ClinicVoice Rx ships with a built-in Indian OPD drug glossary & Hinglish clinical parsing engine. Optionally, set `GEMINI_API_KEY` in `.env` (see `.env.example`) to enable Gemini LLM parsing with automatic fallback.

## Local Development

```bash
npm install
npm run build
npm start
```

Run tests:

```bash
npm test
```

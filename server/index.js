import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { INDIAN_DRUG_GLOSSARY } from './drugGlossary.js';
import { generateWhatsAppSummary } from './clinicalParser.js';
import { parseWithOptionalLLM, editWithOptionalLLM } from './llmParser.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const DATA_DIR = process.env.VERCEL ? '/tmp/clinicvoice-data' : path.join(ROOT_DIR, 'data');
const VISITS_FILE = path.join(DATA_DIR, 'visits.json');

const DEFAULT_VISITS = [
  {
    id: 'visit_seed_1',
    createdAt: new Date(Date.now() - 1000 * 60 * 95).toISOString(),
    transcript: 'Sunita Patil, 46 female, acidity aur pet mein jalan 4 din se. Cap Pan-D once daily khali pet for 7 days, avoid spicy food. Review after 1 week.',
    patient: { name: 'Sunita Patil', age: '46', gender: 'Female', phone: '' },
    symptoms: 'Acidity / Gastritis (4 days)',
    diagnosis: 'Acute Gastritis / Acid Peptic Disease',
    medicines: [
      {
        id: 'med_seed_1',
        form: 'Cap',
        name: 'Pan-D',
        generic: 'Pantoprazole + Domperidone',
        strength: '40 mg / 30 mg',
        regimen: '1-0-0',
        timing: 'Before Breakfast',
        duration: '7 days',
        hindiNote: 'खाली पेट, नाश्ते से 30 मिनट पहले',
        needsClarification: false,
        ambiguityReason: '',
        suggestedStrengths: ['40 mg / 30 mg'],
        confidence: 0.96,
      },
    ],
    advice: ['Avoid spicy, oily, and outside food'],
    followUp: 'Review after 1 week',
  },
  {
    id: 'visit_seed_2',
    createdAt: new Date(Date.now() - 1000 * 60 * 40).toISOString(),
    transcript: 'Vikram Singh, 28 male, sardi aur khansi 3 din se. Tab Montair LC at bedtime for 5 days, Syp Ascoril LS 10 ml thrice daily after food for 5 days, steam inhalation.',
    patient: { name: 'Vikram Singh', age: '28', gender: 'Male', phone: '' },
    symptoms: 'Cold / Coryza, Cough (3 days)',
    diagnosis: 'Upper Respiratory Tract Infection',
    medicines: [
      {
        id: 'med_seed_2a',
        form: 'Tab',
        name: 'Montair LC',
        generic: 'Montelukast + Levocetirizine',
        strength: '10 mg / 5 mg',
        regimen: '0-0-1',
        timing: 'At Bedtime',
        duration: '5 days',
        hindiNote: 'रात को सोने से पहले',
        needsClarification: false,
        ambiguityReason: '',
        suggestedStrengths: ['10 mg / 5 mg'],
        confidence: 0.95,
      },
      {
        id: 'med_seed_2b',
        form: 'Syp',
        name: 'Ascoril LS',
        generic: 'Levosalbutamol + Ambroxol + Guaifenesin',
        strength: '10 ml',
        regimen: '1-1-1',
        timing: 'After Food',
        duration: '5 days',
        hindiNote: 'खांसी की सिरप, पानी के साथ न पिएं',
        needsClarification: false,
        ambiguityReason: '',
        suggestedStrengths: ['5 ml', '10 ml'],
        confidence: 0.94,
      },
    ],
    advice: ['Steam inhalation twice daily'],
    followUp: '',
  },
];

function ensureVisitsStore() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(VISITS_FILE)) {
    fs.writeFileSync(VISITS_FILE, JSON.stringify(DEFAULT_VISITS, null, 2));
  }
}

function readVisits() {
  ensureVisitsStore();
  try {
    const raw = fs.readFileSync(VISITS_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : DEFAULT_VISITS;
  } catch {
    return DEFAULT_VISITS;
  }
}

function writeVisits(visits) {
  ensureVisitsStore();
  fs.writeFileSync(VISITS_FILE, JSON.stringify(visits, null, 2));
}

const app = express();
app.use(express.json({ limit: '1mb' }));

app.get('/api/health', (_req, res) => {
  const hasGeminiKey = Boolean(process.env.GEMINI_API_KEY?.trim());
  res.json({
    ok: true,
    service: 'clinicvoice-rx',
    hasGeminiKey,
    parserMode: hasGeminiKey ? 'gemini-api' : 'local-clinical-engine',
    glossaryCount: INDIAN_DRUG_GLOSSARY.length,
  });
});

app.get('/api/glossary', (_req, res) => {
  res.json({
    count: INDIAN_DRUG_GLOSSARY.length,
    drugs: INDIAN_DRUG_GLOSSARY.map((d) => ({
      canonical: d.canonical,
      generic: d.generic,
      form: d.form,
      validStrengths: d.validStrengths,
    })),
  });
});

app.post('/api/parse', async (req, res) => {
  const { transcript, clinicName } = req.body || {};
  if (typeof transcript !== 'string') {
    return res.status(400).json({ error: 'transcript string is required' });
  }
  const rx = await parseWithOptionalLLM(transcript);
  res.json({
    rx,
    whatsapp: {
      en: generateWhatsAppSummary(rx, 'en', clinicName),
      hi: generateWhatsAppSummary(rx, 'hi', clinicName),
    },
  });
});

app.post('/api/edit', async (req, res) => {
  const { currentRx, editTranscript, clinicName } = req.body || {};
  if (!currentRx || typeof editTranscript !== 'string') {
    return res.status(400).json({ error: 'currentRx and editTranscript are required' });
  }
  const result = await editWithOptionalLLM(currentRx, editTranscript);
  res.json({
    ...result,
    whatsapp: {
      en: generateWhatsAppSummary(result.rx, 'en', clinicName),
      hi: generateWhatsAppSummary(result.rx, 'hi', clinicName),
    },
  });
});

app.post('/api/whatsapp', (req, res) => {
  const { rx, language = 'en', clinicName } = req.body || {};
  if (!rx) {
    return res.status(400).json({ error: 'rx payload is required' });
  }
  res.json({
    text: generateWhatsAppSummary(rx, language, clinicName),
  });
});

app.get('/api/visits', (_req, res) => {
  res.json({ visits: readVisits() });
});

app.post('/api/visits', (req, res) => {
  const { rx } = req.body || {};
  if (!rx) {
    return res.status(400).json({ error: 'rx is required' });
  }
  const visits = readVisits();
  const entry = {
    ...rx,
    id: rx.id || `visit_${Date.now()}`,
    createdAt: new Date().toISOString(),
  };
  const updated = [entry, ...visits.filter((v) => v.id !== entry.id)].slice(0, 50);
  writeVisits(updated);
  res.status(201).json({ visit: entry, visits: updated });
});

app.delete('/api/visits/:id', (req, res) => {
  const visits = readVisits();
  const updated = visits.filter((v) => v.id !== req.params.id);
  writeVisits(updated);
  res.json({ visits: updated });
});

const distDir = path.join(ROOT_DIR, 'dist');
if (!process.env.VERCEL && fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get('*', (_req, res) => {
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

if (!process.env.VERCEL) {
  const PORT = Number(process.env.PORT) || 3000;
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ClinicVoice Rx listening on http://0.0.0.0:${PORT}`);
  });
}

export default app;

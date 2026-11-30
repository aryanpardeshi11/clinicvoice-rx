import { INDIAN_DRUG_GLOSSARY } from './drugGlossary.js';
import { parseConsultationTranscript, applyVoiceEditToRx } from './clinicalParser.js';

const GLOSSARY_NAMES = INDIAN_DRUG_GLOSSARY.map(
  (d) => `${d.form}. ${d.canonical} (${d.validStrengths.join('/')}${d.requireExplicitStrength ? ', requireExplicit' : ''})`
).join('; ');

function normalizeMedicine(m, idx) {
  const name = (m?.name || '').trim();
  const glossaryMatch = INDIAN_DRUG_GLOSSARY.find(
    (d) =>
      d.canonical.toLowerCase() === name.toLowerCase() ||
      d.aliases.some((a) => a.toLowerCase() === name.toLowerCase())
  );

  const strength = (m?.strength || '').trim() || (glossaryMatch?.requireExplicitStrength ? '?' : glossaryMatch?.defaultStrength || '?');
  const regimen = (m?.regimen || '').trim() || '?';
  const needsStrength = glossaryMatch?.requireExplicitStrength && (!strength || strength === '?');
  const needsRegimen = !regimen || regimen === '?';
  const needsClarification = Boolean(m?.needsClarification || needsStrength || needsRegimen);

  return {
    id: m?.id || `med_llm_${idx}_${Date.now()}`,
    form: m?.form || glossaryMatch?.form || 'Tab',
    name: glossaryMatch?.canonical || name || 'Medicine',
    generic: m?.generic || glossaryMatch?.generic || 'Clinical entry',
    strength,
    regimen,
    timing: m?.timing || glossaryMatch?.typicalTiming || 'After Food',
    duration: m?.duration || (regimen === 'SOS' ? 'As needed' : '3 days'),
    hindiNote: m?.hindiNote || glossaryMatch?.hindiNote || 'डॉक्टर के निर्देशानुसार लें',
    needsClarification,
    ambiguityReason:
      m?.ambiguityReason ||
      (needsStrength
        ? `Specify ${glossaryMatch.canonical} strength (${glossaryMatch.validStrengths.join(' or ')})`
        : needsRegimen
          ? `Specify frequency for ${glossaryMatch?.canonical || name}`
          : ''),
    suggestedStrengths:
      Array.isArray(m?.suggestedStrengths) && m.suggestedStrengths.length > 0
        ? m.suggestedStrengths
        : glossaryMatch?.validStrengths || ['250 mg', '500 mg'],
    confidence: typeof m?.confidence === 'number' ? m.confidence : needsClarification ? 0.6 : 0.95,
  };
}

async function callGeminiJSON(prompt, apiKey) {
  const models = ['gemini-3.1-flash-lite', 'gemini-3.5-flash'];
  let lastError = null;

  for (const model of models) {
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: 'POST',
          signal: AbortSignal.timeout(3800),
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: { responseMimeType: 'application/json', temperature: 0.1 },
          }),
        }
      );
      if (res.ok) {
        const data = await res.json();
        const rawJson = data?.candidates?.[0]?.content?.parts?.[0]?.text;
        if (!rawJson) throw new Error(`Empty response from ${model}`);
        return JSON.parse(rawJson);
      }
      const errBody = await res.text().catch(() => '');
      lastError = new Error(`${model} HTTP ${res.status}: ${errBody.slice(0, 160)}`);
      if (![404, 429, 503].includes(res.status)) break;
    } catch (err) {
      lastError = err;
    }
  }

  throw lastError || new Error('Gemini request failed');
}

/**
 * Optional Gemini LLM parser used ONLY when GEMINI_API_KEY is explicitly configured.
 * Falls back transparently to the deterministic local Indian clinical engine when no key is set.
 */
export async function parseWithOptionalLLM(transcript) {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return parseConsultationTranscript(transcript);
  }

  try {
    const prompt = `You are a clinical OPD prescription parser for Indian neighborhood clinics.
Doctors speak naturally in Indian English mixed with Hinglish (e.g. "bukhar 2 din se", "gala kharab", "khane ke baad", "khali pet", "subah shaam", "raat ko sone se pehle").
Normalize Indian brand names using this reference glossary where relevant:
- ${GLOSSARY_NAMES}

Return ONLY valid JSON matching this exact schema:
{
  "patient": { "name": string, "age": string, "gender": "Male"|"Female"|"", "phone": string },
  "symptoms": string,
  "diagnosis": string,
  "medicines": [
    {
      "form": "Tab"|"Cap"|"Syp"|"Drops"|"Sachet",
      "name": string,
      "generic": string,
      "strength": string,
      "regimen": "1-0-0"|"0-0-1"|"1-0-1"|"1-1-1"|"SOS"|"?",
      "timing": "Before Breakfast"|"Before Food"|"After Food"|"At Bedtime"|"When Required"|"Throughout Day",
      "duration": string,
      "hindiNote": string,
      "needsClarification": boolean,
      "ambiguityReason": string,
      "suggestedStrengths": string[],
      "confidence": number
    }
  ],
  "advice": string[],
  "followUp": string
}

Clinical safety rules:
1. Map Hinglish frequency/timing cleanly ("subah shaam" -> "1-0-1", "khali pet" -> "Before Breakfast", "khane ke baad" -> "After Food", "sone se pehle" -> "At Bedtime", "bukhar hone par" -> "SOS").
2. NEVER guess missing strength when requireExplicitStrength is true (e.g. Azithral without 250mg/500mg, Augmentin without 375mg/625mg, Metformin, Telma) — set strength to "?" and needsClarification to true with suggestedStrengths.
3. Keep hindiNote concise and patient-friendly in Devanagari Hindi.

Transcript: ${JSON.stringify(transcript)}`;

    const parsed = await callGeminiJSON(prompt, apiKey);

    return {
      empty: false,
      transcript,
      patient: {
        name: parsed?.patient?.name || '',
        age: String(parsed?.patient?.age || ''),
        gender: parsed?.patient?.gender || '',
        phone: parsed?.patient?.phone || '',
      },
      symptoms: parsed?.symptoms || '',
      diagnosis: parsed?.diagnosis || '',
      medicines: (parsed?.medicines || []).map((m, idx) => normalizeMedicine(m, idx)),
      advice: Array.isArray(parsed?.advice) ? parsed.advice : [],
      followUp: parsed?.followUp || '',
      parserMode: 'gemini-api',
    };
  } catch (err) {
    console.warn('Gemini fallback to local clinical engine:', err.message);
    return parseConsultationTranscript(transcript);
  }
}

/**
 * Applies a delta voice-edit instruction using Gemini when GEMINI_API_KEY is set,
 * falling back cleanly to the deterministic delta-edit engine.
 */
export async function editWithOptionalLLM(currentRx, editTranscript) {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return applyVoiceEditToRx(currentRx, editTranscript);
  }

  try {
    const prompt = `You are updating an existing structured Indian OPD prescription based on a short spoken doctor edit instruction.
Current prescription JSON:
${JSON.stringify(currentRx)}

Spoken edit instruction:
${JSON.stringify(editTranscript)}

Return ONLY valid JSON:
{
  "rx": {
    "patient": { "name": string, "age": string, "gender": "Male"|"Female"|"", "phone": string },
    "symptoms": string,
    "diagnosis": string,
    "medicines": [
      {
        "id": string,
        "form": "Tab"|"Cap"|"Syp"|"Drops"|"Sachet",
        "name": string,
        "generic": string,
        "strength": string,
        "regimen": "1-0-0"|"0-0-1"|"1-0-1"|"1-1-1"|"SOS"|"?",
        "timing": "Before Breakfast"|"Before Food"|"After Food"|"At Bedtime"|"When Required"|"Throughout Day",
        "duration": string,
        "hindiNote": string,
        "needsClarification": boolean,
        "ambiguityReason": string,
        "suggestedStrengths": string[],
        "confidence": number
      }
    ],
    "advice": string[],
    "followUp": string
  },
  "changes": string[],
  "changedIds": string[]
}
Rules: Preserve existing medicine ids for unchanged/edited items; create a new unique id for newly added items and list modified/added medicine ids in changedIds. Summarize each change concisely in changes.`;

    const result = await callGeminiJSON(prompt, apiKey);
    if (!result?.rx) throw new Error('Missing rx in Gemini edit response');

    const normalizedRx = {
      ...currentRx,
      ...result.rx,
      patient: {
        ...currentRx.patient,
        ...(result.rx.patient || {}),
      },
      medicines: (result.rx.medicines || []).map((m, idx) => normalizeMedicine(m, idx)),
      advice: Array.isArray(result.rx.advice) ? result.rx.advice : currentRx.advice || [],
      followUp: result.rx.followUp ?? currentRx.followUp ?? '',
      parserMode: 'gemini-api',
    };

    return {
      rx: normalizedRx,
      changes: Array.isArray(result.changes) ? result.changes : ['Prescription updated via Voice Edit'],
      changedIds: Array.isArray(result.changedIds) ? result.changedIds : [],
    };
  } catch (err) {
    console.warn('Gemini edit fallback to local engine:', err.message);
    return applyVoiceEditToRx(currentRx, editTranscript);
  }
}

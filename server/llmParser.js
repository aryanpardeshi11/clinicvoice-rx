import { parseConsultationTranscript, applyVoiceEditToRx } from './clinicalParser.js';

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
Doctors dictate in Indian English mixed with Hinglish (e.g. "bukhar 2 din se", "khane ke baad", "khali pet", "subah shaam").
Return ONLY valid JSON matching this schema:
{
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
      "regimen": "1-0-0"|"0-0-1"|"1-0-1"|"1-1-1"|"SOS"|"",
      "timing": "Before Breakfast"|"Before Food"|"After Food"|"At Bedtime"|"When Required",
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
NEVER guess missing medicine strength for drugs like Azithral (250mg/500mg), Augmentin (375mg/625mg), Metformin, or Telma—set strength to "?" and needsClarification to true with suggestedStrengths.
Transcript: ${JSON.stringify(transcript)}`;

    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { responseMimeType: 'application/json', temperature: 0.1 },
        }),
      }
    );

    if (!res.ok) throw new Error(`Gemini API HTTP ${res.status}`);
    const data = await res.json();
    const rawJson = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    const parsed = JSON.parse(rawJson);

    return {
      empty: false,
      transcript,
      ...parsed,
      medicines: (parsed.medicines || []).map((m, idx) => ({
        ...m,
        id: m.id || `med_llm_${idx}_${Date.now()}`,
      })),
      parserMode: 'gemini-api',
    };
  } catch (err) {
    console.warn('Gemini fallback to local clinical engine:', err.message);
    return parseConsultationTranscript(transcript);
  }
}

export async function editWithOptionalLLM(currentRx, editTranscript) {
  return applyVoiceEditToRx(currentRx, editTranscript);
}

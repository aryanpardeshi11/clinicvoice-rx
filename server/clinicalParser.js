import { INDIAN_DRUG_GLOSSARY, HINGLISH_SYMPTOMS } from './drugGlossary.js';

const NUMBER_WORDS = {
  one: '1',
  ek: '1',
  two: '2',
  do: '2',
  three: '3',
  teen: '3',
  four: '4',
  char: '4',
  five: '5',
  paanch: '5',
  panch: '5',
  six: '6',
  chhe: '6',
  seven: '7',
  saat: '7',
  eight: '8',
  aath: '8',
  ten: '10',
  das: '10',
  fourteen: '14',
  fifteen: '15',
  twenty: '20',
  thirty: '30',
  'six fifty': '650',
  'five hundred': '500',
  'two fifty': '250',
  'six twenty five': '625',
  forty: '40',
};

function normalizeSpokenNumbers(text) {
  let out = text;
  for (const [word, digit] of Object.entries(NUMBER_WORDS)) {
    const regex = new RegExp(`\\b${word}\\b`, 'gi');
    out = out.replace(regex, digit);
  }
  return out;
}

function makeId(prefix = 'med') {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}`;
}

function extractPatient(text) {
  const patient = {
    name: '',
    age: '',
    gender: '',
    phone: '',
  };

  const phoneMatch = text.match(/\b(\+?91[\s-]?)?([6-9]\d{9})\b/);
  if (phoneMatch) {
    patient.phone = phoneMatch[2];
  }

  // Pattern 1: "Rohan Verma, 34 male" or "Rohan Verma 34M" or "Meena Devi, 52 female"
  const p1 = text.match(
    /^(?:patient\s+)?([A-Z][a-z]+(?:\s+[A-Z][a-z]+){0,2})[,\s]+(\d{1,3})\s*(?:yrs?|years?|y\/o|saal)?\s*(?:,|\s)*(male|female|m|f|boy|girl)?\b/i
  );
  if (p1) {
    const candidateName = p1[1].trim();
    const stopWords = ['Diagnosis', 'Fever', 'Bukhar', 'Tab', 'Cap', 'Syp', 'Review', 'Take', 'Add', 'Change'];
    if (!stopWords.some((w) => w.toLowerCase() === candidateName.toLowerCase())) {
      patient.name = candidateName;
      patient.age = p1[2] || '';
      if (p1[3]) {
        const g = p1[3].toLowerCase();
        patient.gender = g === 'm' || g === 'male' || g === 'boy' ? 'Male' : 'Female';
      }
      return patient;
    }
  }

  // Pattern 2: "Patient name Rohan Verma"
  const p2 = text.match(/\b(?:patient|name)\s+(?:is\s+)?([A-Za-z]+(?:\s+[A-Za-z]+){0,2})/i);
  if (p2) {
    patient.name = p2[1].trim();
  }

  const ageMatch = text.match(/\b(\d{1,3})\s*(?:yrs?|years?|year old|y\/o|saal)\b/i);
  if (ageMatch) patient.age = ageMatch[1];

  const genderMatch = text.match(/\b(male|female|man|woman)\b/i);
  if (genderMatch) {
    patient.gender = genderMatch[1].toLowerCase().startsWith('m') ? 'Male' : 'Female';
  }

  return patient;
}

function extractSymptomsAndDiagnosis(text) {
  const symptoms = [];
  for (const sym of HINGLISH_SYMPTOMS) {
    if (sym.pattern.test(text) && !symptoms.includes(sym.label)) {
      symptoms.push(sym.label);
    }
  }

  const durationMatch = text.match(/(?:since|for|from|pichle)?\s*(\d+\s*(?:days?|din|weeks?|hafte|months?))\s*(?:se)?/i);
  const symptomDuration = durationMatch ? durationMatch[1].replace(/\bdin\b/i, 'days').replace(/\bhafte\b/i, 'weeks') : '';

  let diagnosis = '';
  const dxMatch = text.match(/\b(?:diagnosis|dx|impression|diagnosed with)\s*[:\-]?\s*([^.,;\n]+)/i);
  if (dxMatch) {
    diagnosis = dxMatch[1].trim();
  } else if (symptoms.includes('Fever') && symptoms.includes('Sore throat')) {
    diagnosis = 'Acute Pharyngitis / URTI';
  } else if (symptoms.includes('Fever') && symptoms.includes('Cough')) {
    diagnosis = 'Upper Respiratory Tract Infection';
  } else if (symptoms.includes('Acidity / Gastritis')) {
    diagnosis = 'Acute Gastritis / Acid Peptic Disease';
  } else if (symptoms.includes('Loose motions')) {
    diagnosis = 'Acute Gastroenteritis';
  }

  return {
    symptoms: symptomDuration && symptoms.length > 0 ? `${symptoms.join(', ')} (${symptomDuration})` : symptoms.join(', '),
    diagnosis,
  };
}

function parseRegimen(clause) {
  const lower = clause.toLowerCase();
  if (/\b(sos|as needed|when required|when fever|if fever|for fever|zaroorat|bukhar hone par|dard hone par)\b/i.test(lower)) {
    return { regimen: 'SOS', label: 'As Needed (SOS)' };
  }
  const explicitGrid = lower.match(/\b([01])\s*[-/]\s*([01])\s*[-/]\s*([01])\b/);
  if (explicitGrid) {
    return { regimen: `${explicitGrid[1]}-${explicitGrid[2]}-${explicitGrid[3]}`, label: 'Custom Schedule' };
  }
  if (/\b(tds|thrice|3 times|three times|teen baar|subah dopahar shaam)\b/i.test(lower)) {
    return { regimen: '1-1-1', label: 'Morning - Afternoon - Night' };
  }
  if (/\b(bd|bid|twice|2 times|two times|do baar|subah shaam|morning and night|morning evening)\b/i.test(lower)) {
    return { regimen: '1-0-1', label: 'Morning - Night' };
  }
  if (/\b(hs|bedtime|night only|at night|raat ko|sone se pehle)\b/i.test(lower)) {
    return { regimen: '0-0-1', label: 'Night Only' };
  }
  if (/\b(od|once daily|once a day|ek baar|subah|morning|daily)\b/i.test(lower)) {
    return { regimen: '1-0-0', label: 'Morning Only' };
  }
  return { regimen: '', label: '' };
}

function parseTiming(clause, defaultTiming) {
  const lower = clause.toLowerCase();
  if (/\b(khali pet|empty stomach|before breakfast|nashte se pehle)\b/i.test(lower)) {
    return 'Before Breakfast';
  }
  if (/\b(before food|before meal|before meals|khane se pehle)\b/i.test(lower)) {
    return 'Before Food';
  }
  if (/\b(after food|after meal|after meals|after lunch|after dinner|after breakfast|khane ke baad|nashte ke baad)\b/i.test(lower)) {
    return 'After Food';
  }
  if (/\b(bedtime|sone se pehle|at night)\b/i.test(lower)) {
    return 'At Bedtime';
  }
  if (/\b(sos|when required)\b/i.test(lower)) {
    return 'When Required';
  }
  return defaultTiming || 'After Food';
}

function parseDuration(clause) {
  const m = clause.match(/\b(?:for|x)?\s*(\d+)\s*(days?|din|weeks?|hafte|months?)\b/i);
  if (!m) return '';
  const unit = m[2].toLowerCase().startsWith('din')
    ? Number(m[1]) === 1
      ? 'day'
      : 'days'
    : m[2].toLowerCase().startsWith('hafte')
      ? Number(m[1]) === 1
        ? 'week'
        : 'weeks'
      : m[2].toLowerCase();
  return `${m[1]} ${unit}`;
}

function findDrugInClause(clause) {
  const lower = clause.toLowerCase();
  // Sort aliases longest-first so "montair lc" matches before "montair"
  const candidates = [];
  for (const drug of INDIAN_DRUG_GLOSSARY) {
    for (const alias of drug.aliases) {
      if (new RegExp(`\\b${alias.replace(/[-/\\^$*+?.()|[\]{}]/g, '\\$&')}\\b`, 'i').test(lower)) {
        candidates.push({ drug, aliasLength: alias.length });
      }
    }
  }
  if (candidates.length === 0) return null;
  candidates.sort((a, b) => b.aliasLength - a.aliasLength);
  return candidates[0].drug;
}

function parseStrengthFromClause(clause, drug) {
  const explicitMatch = clause.match(/\b(\d+(?:\.\d+)?)\s*(mg|mcg|g|ml|%)\b/i);
  if (explicitMatch) {
    return `${explicitMatch[1]} ${explicitMatch[2].toLowerCase()}`;
  }
  // Bare number right after drug name like "Dolo 650" or "Azithral 500" or "Augmentin 625"
  if (drug) {
    for (const valid of drug.validStrengths) {
      const numOnly = valid.split(' ')[0];
      if (new RegExp(`\\b${numOnly}\\b`).test(clause)) {
        return valid;
      }
    }
    if (drug.requireExplicitStrength) {
      return '';
    }
    return drug.defaultStrength || '';
  }
  return '';
}

function extractMedicines(normalizedText) {
  // Split into sentence-like clauses by punctuation, advice cues, or conjunctions before medicine cues
  const rawClauses = normalizedText
    .split(
      /[.;\n]+|,\s*(?=(?:tab|tablet|cap|capsule|syp|syrup|drops|add|and|also|warm|steam|drink|avoid|rest|review|follow|plenty|soft|salt|monitor|dolo|azithral|pan|augmentin|montair|cetirizine|zerodol|combiflam|ascoril|alex|cyclopam|ondem|ors|shelcal|metformin|telma|oflox|becosules|otrivin|[a-z]+\s+\d+))/i
    )
    .flatMap((chunk) => chunk.split(/\s+\band\b\s+(?=(?:tab|tablet|cap|capsule|syp|syrup|dolo|azithral|pan|augmentin|montair|cetirizine|zerodol|combiflam|ascoril|alex|cyclopam|ondem|ors|shelcal|metformin|telma|oflox|becosules|otrivin))/i))
    .map((c) => c.trim())
    .filter(Boolean);

  const medicines = [];
  const seenNames = new Set();

  for (const clause of rawClauses) {
    // Skip pure follow-up or diagnosis clauses if no drug keyword is present
    const drug = findDrugInClause(clause);
    const explicitFormMatch = clause.match(/\b(tab|tablet|cap|capsule|syp|syrup|drops)\s+([a-zA-Z][a-zA-Z0-9-]{2,})/i);

    if (!drug && !explicitFormMatch) continue;

    if (drug) {
      const strength = parseStrengthFromClause(clause, drug);
      const { regimen } = parseRegimen(clause);
      const timing = parseTiming(clause, drug.typicalTiming);
      const duration = parseDuration(clause);

      const ambiguities = [];
      if (!strength && drug.requireExplicitStrength) {
        ambiguities.push(`Specify ${drug.canonical} strength (${drug.validStrengths.join(' or ')})`);
      }
      const effectiveRegimen = regimen || (timing === 'When Required' ? 'SOS' : '');
      if (!effectiveRegimen) {
        ambiguities.push(`Specify frequency for ${drug.canonical} (e.g., 1-0-0, 1-0-1, or SOS)`);
      }

      const key = `${drug.canonical.toLowerCase()}-${strength}`;
      if (seenNames.has(key)) continue;
      seenNames.add(key);

      medicines.push({
        id: makeId('med'),
        form: drug.form,
        name: drug.canonical,
        generic: drug.generic,
        strength: strength || '?',
        regimen: effectiveRegimen || '?',
        timing,
        duration: duration || (effectiveRegimen === 'SOS' ? 'As needed' : '3 days'),
        hindiNote: drug.hindiNote,
        needsClarification: ambiguities.length > 0,
        ambiguityReason: ambiguities[0] || '',
        suggestedStrengths: drug.validStrengths,
        confidence: ambiguities.length > 0 ? 0.58 : 0.94,
      });
    } else if (explicitFormMatch) {
      const rawForm = explicitFormMatch[1].toLowerCase();
      const form = rawForm.startsWith('cap') ? 'Cap' : rawForm.startsWith('syp') || rawForm.startsWith('syrup') ? 'Syp' : rawForm.startsWith('drop') ? 'Drops' : 'Tab';
      const medName = explicitFormMatch[2];
      const { regimen } = parseRegimen(clause);
      const timing = parseTiming(clause, 'After Food');
      const duration = parseDuration(clause);
      const strengthMatch = clause.match(/\b(\d+(?:\.\d+)?\s*(?:mg|mcg|g|ml))\b/i);

      medicines.push({
        id: makeId('med'),
        form,
        name: medName.charAt(0).toUpperCase() + medName.slice(1),
        generic: 'Unverified / Custom entry',
        strength: strengthMatch ? strengthMatch[1] : '?',
        regimen: regimen || '?',
        timing,
        duration: duration || '3 days',
        hindiNote: 'डॉक्टर के निर्देशानुसार लें',
        needsClarification: true,
        ambiguityReason: `"${medName}" is not in the standard Indian OPD glossary — verify spelling & strength`,
        suggestedStrengths: ['250 mg', '500 mg', '650 mg'],
        confidence: 0.45,
      });
    }
  }

  return medicines;
}

function extractAdviceAndFollowUp(text) {
  const advice = [];
  const adviceRules = [
    { pattern: /\b(warm salt(?: water)? gargles?|salt water gargle|namak ke pani se garare|garare)\b/i, text: 'Warm salt water gargles twice daily' },
    { pattern: /\b(steam inhalation|bhap|steam)\b/i, text: 'Steam inhalation twice daily' },
    { pattern: /\b(plenty of fluids|hydration|hydrate|drink water|zyada pani|pani pina)\b/i, text: 'Drink plenty of warm fluids and stay hydrated' },
    { pattern: /\b(rest|bed rest|aaram)\b/i, text: 'Adequate rest' },
    { pattern: /\b(avoid spicy|spicy food|oily food|tala bhuna|masaledar)\b/i, text: 'Avoid spicy, oily, and outside food' },
    { pattern: /\b(avoid cold|thanda pani|cold drinks|ice cream)\b/i, text: 'Avoid cold drinks and refrigerated items' },
    { pattern: /\b(soft diet|khichdi|light diet|halka khana)\b/i, text: 'Take light, soft home-cooked diet' },
    { pattern: /\b(bp check|blood pressure check|monitor bp)\b/i, text: 'Monitor blood pressure regularly' },
  ];

  for (const rule of adviceRules) {
    if (rule.pattern.test(text) && !advice.includes(rule.text)) {
      advice.push(rule.text);
    }
  }

  let followUp = '';
  const fuMatch = text.match(/\b(?:review|follow[\s-]?up|revisit|come back|dikhayein|aana)\s*(?:after|in|on)?\s*(\d+\s*(?:days?|din|weeks?|hafte)|next\s+\w+|sos|if symptoms persist)\b/i);
  if (fuMatch) {
    followUp = `Review after ${fuMatch[1].replace(/\bdin\b/i, 'days').replace(/\bhafte\b/i, 'weeks')}`;
  } else if (/\bif fever persists\b/i.test(text)) {
    followUp = 'Review if fever persists beyond 48 hours';
  }

  return { advice, followUp };
}

/**
 * Deterministic Indian English + Hinglish clinical consultation parser.
 */
export function parseConsultationTranscript(rawTranscript) {
  const cleaned = (rawTranscript || '').trim();
  if (!cleaned) {
    return {
      empty: true,
      transcript: '',
      patient: { name: '', age: '', gender: '', phone: '' },
      symptoms: '',
      diagnosis: '',
      medicines: [],
      advice: [],
      followUp: '',
      parserMode: 'local-clinical-engine',
    };
  }

  const normalized = normalizeSpokenNumbers(cleaned);
  const patient = extractPatient(normalized);
  const { symptoms, diagnosis } = extractSymptomsAndDiagnosis(normalized);
  const medicines = extractMedicines(normalized);
  const { advice, followUp } = extractAdviceAndFollowUp(normalized);

  return {
    empty: false,
    transcript: cleaned,
    patient,
    symptoms,
    diagnosis,
    medicines,
    advice,
    followUp,
    parserMode: 'local-clinical-engine',
  };
}

/**
 * Applies a delta voice-edit instruction onto an existing structured prescription.
 */
export function applyVoiceEditToRx(currentRx, editTranscript) {
  const normalized = normalizeSpokenNumbers((editTranscript || '').trim());
  const nextRx = structuredClone(currentRx);
  const changes = [];
  const changedIds = [];

  if (!normalized) {
    return { rx: nextRx, changes, changedIds };
  }

  // Split multi-clause delta edits like "Change Azithral to 5 days and add Pan-D empty stomach subah"
  const clauses = normalized
    .split(/\s+(?:and|aur|also)\s+(?=(?:change|make|update|set|add|remove|delete|hatao|hata|increase|reduce|review|follow))/i)
    .map((c) => c.trim())
    .filter(Boolean);

  for (const clause of clauses) {
    const lower = clause.toLowerCase();

    // 1. Remove medicine
    if (/^(remove|delete|drop|hata|hatao|cancel)\b/i.test(lower)) {
      const targetDrug = findDrugInClause(clause);
      if (targetDrug) {
        const beforeCount = nextRx.medicines.length;
        nextRx.medicines = nextRx.medicines.filter(
          (m) => m.name.toLowerCase() !== targetDrug.canonical.toLowerCase()
        );
        if (nextRx.medicines.length < beforeCount) {
          changes.push(`Removed ${targetDrug.canonical}`);
          continue;
        }
      }
    }

    // 2. Update follow-up
    if (/\b(review|follow[\s-]?up|dikhayein)\b/i.test(lower)) {
      const { followUp } = extractAdviceAndFollowUp(clause);
      if (followUp) {
        nextRx.followUp = followUp;
        changes.push(`Updated follow-up → ${followUp}`);
        continue;
      }
    }

    // 3. Add advice
    if (/\b(advice|add advice|tell patient|avoid|gargle|steam|rest|fluids)\b/i.test(lower) && !findDrugInClause(clause)) {
      const { advice } = extractAdviceAndFollowUp(clause);
      if (advice.length > 0) {
        for (const item of advice) {
          if (!nextRx.advice.includes(item)) {
            nextRx.advice.push(item);
            changes.push(`Added advice: ${item}`);
          }
        }
        continue;
      }
    }

    // 4. Add or update a medicine
    const drug = findDrugInClause(clause);
    if (drug) {
      const existingIdx = nextRx.medicines.findIndex(
        (m) => m.name.toLowerCase() === drug.canonical.toLowerCase()
      );
      const isExplicitAdd = /^(add|also add|give|start|prescribe)\b/i.test(lower);

      if (existingIdx !== -1 && !isExplicitAdd) {
        const med = { ...nextRx.medicines[existingIdx] };
        const duration = parseDuration(clause);
        const { regimen } = parseRegimen(clause);
        const explicitStrength = clause.match(/\b(\d+(?:\.\d+)?)\s*(mg|mcg|g|ml)\b/i)
          ? parseStrengthFromClause(clause, drug)
          : '';
        const hasTimingCue = /\b(khali pet|empty stomach|before breakfast|before food|after food|after meal|khane ke baad|bedtime|sone se pehle)\b/i.test(lower);
        const timing = hasTimingCue ? parseTiming(clause, med.timing) : med.timing;

        const updates = [];
        if (duration) {
          med.duration = duration;
          updates.push(duration);
        }
        if (regimen) {
          med.regimen = regimen;
          updates.push(regimen);
        }
        if (explicitStrength) {
          med.strength = explicitStrength;
          updates.push(explicitStrength);
        }
        if (hasTimingCue) {
          med.timing = timing;
          updates.push(timing);
        }

        // Re-evaluate ambiguity
        const ambiguities = [];
        if ((!med.strength || med.strength === '?') && drug.requireExplicitStrength) {
          ambiguities.push(`Specify ${drug.canonical} strength (${drug.validStrengths.join(' or ')})`);
        }
        if (!med.regimen || med.regimen === '?') {
          ambiguities.push(`Specify frequency for ${drug.canonical}`);
        }
        med.needsClarification = ambiguities.length > 0;
        med.ambiguityReason = ambiguities[0] || '';
        med.confidence = med.needsClarification ? 0.6 : 0.96;

        nextRx.medicines[existingIdx] = med;
        changedIds.push(med.id);
        changes.push(`Updated ${med.name}${updates.length ? ` (${updates.join(', ')})` : ''}`);
      } else {
        const parsedMeds = extractMedicines(clause);
        for (const newMed of parsedMeds) {
          if (existingIdx !== -1) {
            nextRx.medicines[existingIdx] = newMed;
          } else {
            nextRx.medicines.push(newMed);
          }
          changedIds.push(newMed.id);
          changes.push(`Added ${newMed.form}. ${newMed.name}${newMed.strength !== '?' ? ` ${newMed.strength}` : ''}`);
        }
      }
      continue;
    }

    // 5. Patient age/name/diagnosis updates
    const ageMatch = clause.match(/\bage\s*(?:is|to)?\s*(\d{1,3})\b/i);
    if (ageMatch) {
      nextRx.patient.age = ageMatch[1];
      changes.push(`Updated age → ${ageMatch[1]}`);
    }
    const dxMatch = clause.match(/\b(?:diagnosis|dx)\s*(?:is|to)?\s*(.+)/i);
    if (dxMatch) {
      nextRx.diagnosis = dxMatch[1].trim();
      changes.push(`Updated diagnosis → ${nextRx.diagnosis}`);
    }
  }

  return { rx: nextRx, changes, changedIds };
}

function regimenToHindi(regimen) {
  switch (regimen) {
    case '1-0-0':
      return 'सुबह (1 गोली)';
    case '0-0-1':
      return 'रात को (1 गोली)';
    case '1-0-1':
      return 'सुबह और रात (1-1)';
    case '1-1-1':
      return 'सुबह, दोपहर और रात (1-1-1)';
    case 'SOS':
      return 'ज़रूरत पड़ने पर (SOS)';
    default:
      return regimen;
  }
}

function timingToHindi(timing) {
  switch (timing) {
    case 'Before Breakfast':
      return 'सुबह खाली पेट (नाश्ते से पहले)';
    case 'Before Food':
      return 'खाने से पहले';
    case 'After Food':
      return 'खाने के बाद';
    case 'At Bedtime':
      return 'रात को सोने से पहले';
    case 'When Required':
      return 'लक्षण होने पर';
    default:
      return timing;
  }
}

export function generateWhatsAppSummary(rx, language = 'en', clinicName = 'Arogya Neighborhood Clinic') {
  const patientLabel = [
    rx.patient?.name || 'Patient',
    rx.patient?.age ? `${rx.patient.age}y` : '',
    rx.patient?.gender ? rx.patient.gender[0] : '',
  ]
    .filter(Boolean)
    .join(' · ');

  const dateStr = new Date().toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });

  if (language === 'hi') {
    const medLines = (rx.medicines || [])
      .map(
        (m, i) =>
          `${i + 1}. *${m.form}. ${m.name}${m.strength && m.strength !== '?' ? ` ${m.strength}` : ''}*\n   • मात्रा: ${regimenToHindi(m.regimen)} | ${timingToHindi(m.timing)}\n   • अवधि: ${m.duration}${m.hindiNote ? `\n   • निर्देश: ${m.hindiNote}` : ''}`
      )
      .join('\n');

    const adviceLines = (rx.advice || []).map((a) => `• ${a}`).join('\n');

    return [
      `*${clinicName} — डिजिटल पर्चा (Rx)*`,
      `दिनांक: ${dateStr} | मरीज़: *${patientLabel}*`,
      rx.diagnosis ? `जांच / निदान: ${rx.diagnosis}` : '',
      '',
      `*दवाइयां:*`,
      medLines || '• कोई दवाई दर्ज नहीं है',
      adviceLines ? `\n*सामान्य सलाह:*\n${adviceLines}` : '',
      rx.followUp ? `\n*अगली जांच:* ${rx.followUp}` : '',
      `\n_कृपया दवा लेने से पहले पर्चे की पुष्टि करें।_`,
    ]
      .filter((line) => line !== '')
      .join('\n');
  }

  const medLines = (rx.medicines || [])
    .map(
      (m, i) =>
        `${i + 1}. *${m.form}. ${m.name}${m.strength && m.strength !== '?' ? ` ${m.strength}` : ''}* — \`${m.regimen}\` (${m.timing}) for *${m.duration}*`
    )
    .join('\n');

  const adviceLines = (rx.advice || []).map((a) => `• ${a}`).join('\n');

  return [
    `*${clinicName} — Digital Prescription*`,
    `Date: ${dateStr} | Patient: *${patientLabel}*`,
    rx.symptoms ? `Complaints: ${rx.symptoms}` : '',
    rx.diagnosis ? `Diagnosis: ${rx.diagnosis}` : '',
    '',
    `*Rx:*`,
    medLines || '• No medications listed',
    adviceLines ? `\n*Advice:*\n${adviceLines}` : '',
    rx.followUp ? `\n*Follow-up:* ${rx.followUp}` : '',
    `\n_Generated via ClinicVoice Rx and verified by your doctor._`,
  ]
    .filter((line) => line !== '')
    .join('\n');
}

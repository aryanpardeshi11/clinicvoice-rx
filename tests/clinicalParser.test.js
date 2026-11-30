import test from 'node:test';
import assert from 'node:assert/strict';
import {
  parseConsultationTranscript,
  applyVoiceEditToRx,
  generateWhatsAppSummary,
} from '../server/clinicalParser.js';

test('parses Hinglish OPD consultation into structured Rx', () => {
  const input =
    'Rohan Verma, 34 male, bukhar aur gala kharab 2 din se. Diagnosis acute pharyngitis. Tab Dolo 650 SOS for fever, Azithral 500 once daily khane ke baad for 3 days, warm salt water gargles twice daily. Review after 3 days.';
  const rx = parseConsultationTranscript(input);

  assert.equal(rx.patient.name, 'Rohan Verma');
  assert.equal(rx.patient.age, '34');
  assert.equal(rx.patient.gender, 'Male');
  assert.match(rx.symptoms, /Fever/i);
  assert.match(rx.symptoms, /Sore throat/i);
  assert.equal(rx.diagnosis, 'acute pharyngitis');
  assert.equal(rx.medicines.length, 2);

  const dolo = rx.medicines.find((m) => m.name === 'Dolo');
  assert.ok(dolo);
  assert.equal(dolo.strength, '650 mg');
  assert.equal(dolo.regimen, 'SOS');
  assert.equal(dolo.needsClarification, false);

  const azithral = rx.medicines.find((m) => m.name === 'Azithral');
  assert.ok(azithral);
  assert.equal(azithral.strength, '500 mg');
  assert.equal(azithral.regimen, '1-0-0');
  assert.equal(azithral.timing, 'After Food');
  assert.equal(azithral.duration, '3 days');
  assert.equal(azithral.needsClarification, false);

  assert.equal(rx.followUp, 'Review after 3 days');
});

test('flags missing explicit strength for Azithral as safety clarification', () => {
  const input =
    'Meena Devi, 52 female, khansi aur bukhar 3 din se. Tab Azithral once daily after food for 3 days.';
  const rx = parseConsultationTranscript(input);

  const azithral = rx.medicines.find((m) => m.name === 'Azithral');
  assert.ok(azithral);
  assert.equal(azithral.strength, '?');
  assert.equal(azithral.needsClarification, true);
  assert.match(azithral.ambiguityReason, /Specify Azithral strength/i);
});

test('normalizes spoken phonetic drug names and flags unknown drugs', () => {
  const input =
    'Kavita Joshi, 41 female, headache. Tab dolo six fifty SOS, Tab Xylomed twice daily after food for 3 days.';
  const rx = parseConsultationTranscript(input);

  const dolo = rx.medicines.find((m) => m.name === 'Dolo');
  assert.ok(dolo);
  assert.equal(dolo.strength, '650 mg');
  assert.equal(dolo.needsClarification, false);

  const unknown = rx.medicines.find((m) => m.name === 'Xylomed');
  assert.ok(unknown);
  assert.equal(unknown.needsClarification, true);
});

test('applies delta voice edit to update duration and add Pan-D', () => {
  const initial = parseConsultationTranscript(
    'Rohan Verma, 34 male, bukhar. Tab Dolo 650 SOS, Azithral 500 once daily after food for 3 days.'
  );
  const { rx: edited, changes } = applyVoiceEditToRx(
    initial,
    'Change Azithral to 5 days and add Pan-D empty stomach subah'
  );

  const azithral = edited.medicines.find((m) => m.name === 'Azithral');
  assert.equal(azithral.duration, '5 days');

  const panD = edited.medicines.find((m) => m.name === 'Pan-D');
  assert.ok(panD);
  assert.equal(panD.timing, 'Before Breakfast');
  assert.equal(panD.regimen, '1-0-0');
  assert.ok(changes.length >= 2);
});

test('generates both English and Hindi WhatsApp summaries', () => {
  const rx = parseConsultationTranscript(
    'Rohan Verma, 34 male, bukhar. Tab Dolo 650 SOS, Pan-D once daily khali pet for 5 days.'
  );
  const en = generateWhatsAppSummary(rx, 'en');
  const hi = generateWhatsAppSummary(rx, 'hi');

  assert.match(en, /Digital Prescription/);
  assert.match(en, /Rohan Verma/);
  assert.match(hi, /डिजिटल पर्चा/);
  assert.match(hi, /सुबह खाली पेट/);
});

export const OPD_SAMPLE_DICTATIONS = [
  {
    id: 'hinglish-fever',
    label: 'Hinglish OPD · Fever & Throat',
    tag: 'Standard flow',
    transcript:
      'Rohan Verma, 34 male, bukhar aur gala kharab 2 din se. Diagnosis acute pharyngitis. Tab Dolo 650 SOS for fever, Azithral 500 once daily khane ke baad for 3 days, warm salt water gargles twice daily. Review after 3 days.',
    suggestedEdit: 'Change Azithral to 5 days and add Pan-D empty stomach subah',
  },
  {
    id: 'safety-ambiguity',
    label: 'Safety Check · Missing Strength',
    tag: 'Amber guardrail',
    transcript:
      'Meena Devi, 52 female, khansi aur bukhar 3 din se. Tab Azithral once daily after food for 3 days, Syrup Ascoril LS 10 ml thrice daily, steam inhalation. Review after 4 days.',
    suggestedEdit: 'Make Azithral 500 mg and add Dolo 650 SOS',
  },
  {
    id: 'gastric-hinglish',
    label: 'Hinglish · Acidity & Pain',
    tag: 'Regional timing',
    transcript:
      'Arjun Nair, 29 male, pet dard aur acidity 2 din se. Cap Pan-D empty stomach subah for 5 days, Tab Cyclopam SOS for stomach pain, avoid spicy food. Review after 5 days.',
    suggestedEdit: 'Change Pan-D to 7 days and review after 1 week',
  },
  {
    id: 'accent-phonetic',
    label: 'Accent & Typo · Phonetic Match',
    tag: 'Noise / misheard',
    transcript:
      'Kavita Joshi, 41 female, sar dard aur sardi 2 din se. Tab dolo six fifty SOS, Tab Xylomed twice daily after food for 3 days, steam inhalation.',
    suggestedEdit: 'Remove Xylomed and add Montair LC at bedtime for 5 days',
  },
];

export const DEFAULT_CLINIC_SETTINGS = {
  clinicName: 'Arogya Neighborhood Clinic',
  doctorName: 'Dr. Ananya Sharma, MBBS',
  regNumber: 'MCI-48291 · General Physician',
  clinicAddress: '12th Main, Indiranagar · Timings: 9 AM – 2 PM, 5 PM – 9 PM',
};

import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Plus,
  Trash2,
  Mic,
  FileText,
  User,
} from 'lucide-react';

export default function PrescriptionCard({
  rx,
  clinicSettings,
  changedIds,
  onUpdateRx,
  onResolveAmbiguity,
  onStartVoiceFix,
}) {
  const [showAddMed, setShowAddMed] = useState(false);
  const [newMed, setNewMed] = useState({
    form: 'Tab',
    name: '',
    strength: '500 mg',
    regimen: '1-0-1',
    timing: 'After Food',
    duration: '3 days',
  });

  if (!rx || rx.empty) {
    return (
      <div className="bg-white border border-[#E5E7EB] rounded-2xl p-8 text-center flex flex-col items-center justify-center min-h-[420px]">
        <div className="w-12 h-12 rounded-2xl bg-[#F3F4F6] text-[#6B7280] flex items-center justify-center mb-4">
          <FileText className="w-6 h-6" />
        </div>
        <h2 className="text-[16px] font-semibold text-[#111827]">
          Ready for your next OPD consultation
        </h2>
        <p className="text-[13.5px] text-[#6B7280] max-w-md mt-1.5 leading-relaxed">
          Speak naturally in English or Hinglish above—include patient name, symptoms, medicines,
          dosage, and follow-up. Your structured prescription and patient WhatsApp summary appear
          here in seconds.
        </p>
        <div className="mt-5 grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-left max-w-lg w-full">
          <div className="p-3 rounded-xl bg-[#FAFAFA] border border-[#E5E7EB]">
            <p className="text-[11px] font-semibold text-[#1D4ED8] uppercase tracking-wide">Step 1</p>
            <p className="text-[12.5px] text-[#374151] mt-0.5">Dictate visit in 10 seconds</p>
          </div>
          <div className="p-3 rounded-xl bg-[#FAFAFA] border border-[#E5E7EB]">
            <p className="text-[11px] font-semibold text-[#047857] uppercase tracking-wide">Step 2</p>
            <p className="text-[12.5px] text-[#374151] mt-0.5">Verify any amber drug flags</p>
          </div>
          <div className="p-3 rounded-xl bg-[#FAFAFA] border border-[#E5E7EB]">
            <p className="text-[11px] font-semibold text-[#374151] uppercase tracking-wide">Step 3</p>
            <p className="text-[12.5px] text-[#374151] mt-0.5">Send WhatsApp in EN / HI</p>
          </div>
        </div>
      </div>
    );
  }

  const unresolvedCount = (rx.medicines || []).filter((m) => m.needsClarification).length;

  function updatePatientField(field, value) {
    onUpdateRx({
      ...rx,
      patient: { ...rx.patient, [field]: value },
    });
  }

  function updateMedicineField(id, field, value) {
    const updatedMeds = rx.medicines.map((m) => {
      if (m.id !== id) return m;
      const next = { ...m, [field]: value };
      if (
        next.strength &&
        next.strength !== '?' &&
        next.regimen &&
        next.regimen !== '?' &&
        next.generic !== 'Unverified / Custom entry'
      ) {
        next.needsClarification = false;
        next.ambiguityReason = '';
      }
      return next;
    });
    onUpdateRx({ ...rx, medicines: updatedMeds });
  }

  function removeMedicine(id) {
    onUpdateRx({
      ...rx,
      medicines: rx.medicines.filter((m) => m.id !== id),
    });
  }

  function handleAddManualMed(e) {
    e.preventDefault();
    if (!newMed.name.trim()) return;
    const item = {
      id: `med_manual_${Date.now()}`,
      form: newMed.form,
      name: newMed.name.trim(),
      generic: 'Doctor added entry',
      strength: newMed.strength.trim() || 'Standard',
      regimen: newMed.regimen,
      timing: newMed.timing,
      duration: newMed.duration.trim() || '3 days',
      hindiNote: 'डॉक्टर के निर्देशानुसार लें',
      needsClarification: false,
      ambiguityReason: '',
      suggestedStrengths: [],
      confidence: 1,
    };
    onUpdateRx({ ...rx, medicines: [...(rx.medicines || []), item] });
    setNewMed({
      form: 'Tab',
      name: '',
      strength: '500 mg',
      regimen: '1-0-1',
      timing: 'After Food',
      duration: '3 days',
    });
    setShowAddMed(false);
  }

  const todayFormatted = new Date().toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });

  return (
    <div className="print-only-card bg-white border border-[#E5E7EB] rounded-2xl shadow-[0_1px_2px_rgba(0,0,0,0.03)] overflow-hidden">
      {/* Clinic Letterhead */}
      <div className="px-5 py-4 border-b border-[#E5E7EB] bg-[#FAFAFA] flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-[16px] font-bold text-[#111827]">{clinicSettings.clinicName}</h2>
          <p className="text-[12.5px] font-medium text-[#374151]">
            {clinicSettings.doctorName} ·{' '}
            <span className="text-[#6B7280] font-normal">{clinicSettings.regNumber}</span>
          </p>
          <p className="text-[11.5px] text-[#6B7280] mt-0.5">{clinicSettings.clinicAddress}</p>
        </div>
        <div className="text-right">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11.5px] font-medium bg-white border border-[#E5E7EB] text-[#374151]">
            Date: {todayFormatted}
          </span>
          <div className="mt-1.5">
            {unresolvedCount > 0 ? (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#FFFBEB] text-[#B45309] border border-[#FDE68A]">
                <AlertTriangle className="w-3 h-3" />
                {unresolvedCount} clinical check{unresolvedCount > 1 ? 's' : ''} needed
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#ECFDF5] text-[#047857] border border-[#A7F3D0]">
                <CheckCircle2 className="w-3 h-3" />
                Rx Verified
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Patient Info Strip */}
      <div className="px-5 py-3.5 border-b border-[#F3F4F6] grid grid-cols-2 sm:grid-cols-4 gap-3 bg-white">
        <div className="col-span-2 sm:col-span-1">
          <label className="block text-[10.5px] font-semibold uppercase tracking-wider text-[#6B7280]">
            Patient Name
          </label>
          <div className="flex items-center gap-1.5 mt-0.5">
            <User className="w-3.5 h-3.5 text-[#9CA3AF] shrink-0 no-print" />
            <input
              type="text"
              value={rx.patient?.name || ''}
              onChange={(e) => updatePatientField('name', e.target.value)}
              placeholder="Patient name"
              className="w-full text-[13.5px] font-semibold text-[#111827] bg-transparent border-b border-transparent focus:border-[#2563EB] focus:outline-none py-0.5"
            />
          </div>
        </div>
        <div>
          <label className="block text-[10.5px] font-semibold uppercase tracking-wider text-[#6B7280]">
            Age / Gender
          </label>
          <div className="flex items-center gap-1.5 mt-0.5">
            <input
              type="text"
              value={rx.patient?.age || ''}
              onChange={(e) => updatePatientField('age', e.target.value)}
              placeholder="Age"
              className="w-12 text-[13.5px] font-medium text-[#111827] bg-transparent border-b border-transparent focus:border-[#2563EB] focus:outline-none py-0.5"
            />
            <select
              value={rx.patient?.gender || ''}
              onChange={(e) => updatePatientField('gender', e.target.value)}
              className="text-[13px] text-[#374151] bg-transparent focus:outline-none py-0.5 cursor-pointer"
            >
              <option value="">Gender</option>
              <option value="Male">Male</option>
              <option value="Female">Female</option>
              <option value="Other">Other</option>
            </select>
          </div>
        </div>
        <div>
          <label className="block text-[10.5px] font-semibold uppercase tracking-wider text-[#6B7280]">
            WhatsApp Phone
          </label>
          <input
            type="tel"
            value={rx.patient?.phone || ''}
            onChange={(e) => updatePatientField('phone', e.target.value)}
            placeholder="+91 10-digit (optional)"
            className="mt-0.5 w-full text-[13px] text-[#111827] bg-transparent border-b border-transparent focus:border-[#2563EB] focus:outline-none py-0.5"
          />
        </div>
        <div>
          <label className="block text-[10.5px] font-semibold uppercase tracking-wider text-[#6B7280]">
            Follow-up
          </label>
          <input
            type="text"
            value={rx.followUp || ''}
            onChange={(e) => onUpdateRx({ ...rx, followUp: e.target.value })}
            placeholder="e.g. Review after 3 days"
            className="mt-0.5 w-full text-[13px] font-medium text-[#1D4ED8] bg-transparent border-b border-transparent focus:border-[#2563EB] focus:outline-none py-0.5"
          />
        </div>
      </div>

      {/* Symptoms & Diagnosis */}
      <div className="px-5 py-3 border-b border-[#F3F4F6] grid grid-cols-1 sm:grid-cols-2 gap-3 bg-[#FAFAFA]/60">
        <div>
          <label className="block text-[10.5px] font-semibold uppercase tracking-wider text-[#6B7280]">
            Chief Complaints
          </label>
          <input
            type="text"
            value={rx.symptoms || ''}
            onChange={(e) => onUpdateRx({ ...rx, symptoms: e.target.value })}
            placeholder="Symptoms & duration"
            className="mt-0.5 w-full text-[13px] text-[#111827] bg-transparent border-b border-transparent focus:border-[#2563EB] focus:outline-none py-0.5"
          />
        </div>
        <div>
          <label className="block text-[10.5px] font-semibold uppercase tracking-wider text-[#6B7280]">
            Provisional Diagnosis
          </label>
          <input
            type="text"
            value={rx.diagnosis || ''}
            onChange={(e) => onUpdateRx({ ...rx, diagnosis: e.target.value })}
            placeholder="Clinical impression"
            className="mt-0.5 w-full text-[13px] font-semibold text-[#111827] bg-transparent border-b border-transparent focus:border-[#2563EB] focus:outline-none py-0.5"
          />
        </div>
      </div>

      {/* Rx Medications */}
      <div className="p-5">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <span className="text-[18px] font-serif font-bold text-[#1D4ED8]">℞</span>
            <h3 className="text-[13.5px] font-semibold text-[#111827]">
              Medications ({rx.medicines?.length || 0})
            </h3>
          </div>
          <button
            type="button"
            onClick={() => setShowAddMed(!showAddMed)}
            className="no-print inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[12px] font-medium text-[#374151] border border-[#E5E7EB] hover:bg-[#F9FAFB] cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add medicine</span>
          </button>
        </div>

        <div className="space-y-2.5">
          {(rx.medicines || []).map((med, idx) => {
            const isHighlighted = changedIds?.includes(med.id);
            return (
              <div
                key={med.id}
                className={`rounded-xl border p-3.5 transition-colors ${
                  med.needsClarification
                    ? 'border-[#FCD34D] bg-[#FFFBEB]/70'
                    : isHighlighted
                      ? 'border-[#6EE7B7] bg-[#ECFDF5]/80'
                      : 'border-[#E5E7EB] bg-white'
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                  {/* Drug Name + Generic */}
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[12px] font-semibold text-[#6B7280]">
                        {idx + 1}.
                      </span>
                      <span className="text-[14px] font-semibold text-[#111827]">
                        {med.form}. {med.name}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-md text-[12px] font-semibold ${
                          med.strength === '?' || !med.strength
                            ? 'bg-[#FEF3C7] text-[#B45309] border border-[#FDE68A]'
                            : 'bg-[#F3F4F6] text-[#111827]'
                        }`}
                      >
                        {med.strength === '?' ? 'Strength ?' : med.strength}
                      </span>
                      {isHighlighted && (
                        <span className="px-2 py-0.5 rounded-full text-[10.5px] font-semibold bg-[#D1FAE5] text-[#065F46]">
                          Updated
                        </span>
                      )}
                    </div>
                    <p className="text-[11.5px] text-[#6B7280] mt-0.5 pl-4">{med.generic}</p>
                  </div>

                  {/* Dosage Regimen, Timing, Duration */}
                  <div className="flex flex-wrap items-center gap-2 pl-4 sm:pl-0">
                    <select
                      value={med.regimen}
                      onChange={(e) => updateMedicineField(med.id, 'regimen', e.target.value)}
                      className={`font-mono-rx text-[12.5px] font-semibold px-2.5 py-1 rounded-lg border cursor-pointer focus:outline-none ${
                        med.regimen === '?'
                          ? 'bg-[#FEF3C7] border-[#FCD34D] text-[#B45309]'
                          : 'bg-[#EFF6FF] border-[#DBEAFE] text-[#1D4ED8]'
                      }`}
                    >
                      <option value="?">Freq ?</option>
                      <option value="1-0-0">1-0-0 (OD)</option>
                      <option value="0-0-1">0-0-1 (HS)</option>
                      <option value="1-0-1">1-0-1 (BD)</option>
                      <option value="1-1-1">1-1-1 (TDS)</option>
                      <option value="SOS">SOS</option>
                    </select>

                    <select
                      value={med.timing}
                      onChange={(e) => updateMedicineField(med.id, 'timing', e.target.value)}
                      className="text-[12px] font-medium px-2.5 py-1 rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] text-[#374151] cursor-pointer focus:outline-none"
                    >
                      <option value="After Food">After Food</option>
                      <option value="Before Breakfast">Before Breakfast</option>
                      <option value="Before Food">Before Food</option>
                      <option value="At Bedtime">At Bedtime</option>
                      <option value="When Required">When Required</option>
                      <option value="Throughout Day">Throughout Day</option>
                    </select>

                    <input
                      type="text"
                      value={med.duration}
                      onChange={(e) => updateMedicineField(med.id, 'duration', e.target.value)}
                      className="w-22 text-[12px] font-medium px-2.5 py-1 rounded-lg border border-[#E5E7EB] bg-white text-[#111827] focus:border-[#2563EB] focus:outline-none"
                    />

                    <button
                      type="button"
                      onClick={() => removeMedicine(med.id)}
                      className="no-print p-1.5 rounded-lg text-[#9CA3AF] hover:text-[#DC2626] hover:bg-[#FEF2F2] cursor-pointer"
                      title="Remove medicine"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Amber Safety Guardrail Clarification Bar */}
                {med.needsClarification && (
                  <div className="no-print mt-3 pt-2.5 border-t border-[#FDE68A] flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-[12px] font-medium text-[#92400E]">
                      <AlertTriangle className="w-3.5 h-3.5 text-[#D97706] shrink-0" />
                      <span>{med.ambiguityReason}</span>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {(med.strength === '?' || !med.strength) &&
                        (med.suggestedStrengths || []).map((str) => (
                          <button
                            key={str}
                            type="button"
                            onClick={() => onResolveAmbiguity(med.id, { strength: str })}
                            className="px-2.5 py-1 rounded-lg text-[11.5px] font-semibold bg-white text-[#B45309] border border-[#FCD34D] hover:bg-[#FEF3C7] cursor-pointer"
                          >
                            Set {str}
                          </button>
                        ))}
                      {med.regimen === '?' &&
                        ['1-0-0', '1-0-1', 'SOS'].map((reg) => (
                          <button
                            key={reg}
                            type="button"
                            onClick={() => onResolveAmbiguity(med.id, { regimen: reg })}
                            className="px-2.5 py-1 rounded-lg text-[11.5px] font-semibold bg-white text-[#B45309] border border-[#FCD34D] hover:bg-[#FEF3C7] cursor-pointer"
                          >
                            Set {reg}
                          </button>
                        ))}
                      {med.generic === 'Unverified / Custom entry' && (
                        <button
                          type="button"
                          onClick={() => onResolveAmbiguity(med.id, { confirmCustom: true })}
                          className="px-2.5 py-1 rounded-lg text-[11.5px] font-semibold bg-white text-[#047857] border border-[#A7F3D0] hover:bg-[#ECFDF5] cursor-pointer"
                        >
                          Confirm spelling
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onStartVoiceFix(med)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11.5px] font-semibold bg-[#92400E] text-white hover:bg-[#78350F] cursor-pointer"
                      >
                        <Mic className="w-3 h-3" />
                        <span>Voice Fix</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Manual Quick Add Form */}
        {showAddMed && (
          <form
            onSubmit={handleAddManualMed}
            className="no-print mt-3 p-3 rounded-xl bg-[#F9FAFB] border border-[#E5E7EB] grid grid-cols-2 sm:grid-cols-6 gap-2"
          >
            <select
              value={newMed.form}
              onChange={(e) => setNewMed({ ...newMed, form: e.target.value })}
              className="px-2 py-1.5 rounded-lg border border-[#E5E7EB] bg-white text-[12.5px]"
            >
              <option>Tab</option>
              <option>Cap</option>
              <option>Syp</option>
              <option>Drops</option>
            </select>
            <input
              type="text"
              required
              value={newMed.name}
              onChange={(e) => setNewMed({ ...newMed, name: e.target.value })}
              placeholder="Medicine name"
              className="col-span-2 sm:col-span-2 px-2.5 py-1.5 rounded-lg border border-[#E5E7EB] bg-white text-[12.5px]"
            />
            <input
              type="text"
              value={newMed.strength}
              onChange={(e) => setNewMed({ ...newMed, strength: e.target.value })}
              placeholder="500 mg"
              className="px-2.5 py-1.5 rounded-lg border border-[#E5E7EB] bg-white text-[12.5px]"
            />
            <input
              type="text"
              value={newMed.duration}
              onChange={(e) => setNewMed({ ...newMed, duration: e.target.value })}
              placeholder="3 days"
              className="px-2.5 py-1.5 rounded-lg border border-[#E5E7EB] bg-white text-[12.5px]"
            />
            <button
              type="submit"
              className="px-3 py-1.5 rounded-lg bg-[#1D4ED8] text-white text-[12.5px] font-semibold hover:bg-[#1E40AF] cursor-pointer"
            >
              Add
            </button>
          </form>
        )}

        {/* Advice Section */}
        <div className="mt-5 pt-4 border-t border-[#F3F4F6]">
          <label className="block text-[10.5px] font-semibold uppercase tracking-wider text-[#6B7280] mb-1.5">
            Patient Advice & Instructions
          </label>
          <textarea
            rows={2}
            value={(rx.advice || []).join('\n')}
            onChange={(e) =>
              onUpdateRx({
                ...rx,
                advice: e.target.value
                  .split('\n')
                  .map((s) => s.trim())
                  .filter(Boolean),
              })
            }
            placeholder="General instructions (e.g. Warm salt water gargles, plenty of fluids)"
            className="w-full text-[13px] text-[#374151] bg-[#FAFAFA] border border-[#E5E7EB] rounded-xl px-3 py-2 focus:bg-white focus:border-[#2563EB] focus:outline-none"
          />
        </div>
      </div>
    </div>
  );
}

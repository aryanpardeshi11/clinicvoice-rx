import React, { useEffect, useState } from 'react';
import { CheckCircle2, Info } from 'lucide-react';
import ClinicHeader from './components/ClinicHeader.jsx';
import VoiceCaptureBar from './components/VoiceCaptureBar.jsx';
import PrescriptionCard from './components/PrescriptionCard.jsx';
import WhatsAppPreviewCard from './components/WhatsAppPreviewCard.jsx';
import VisitsDrawer from './components/VisitsDrawer.jsx';
import SettingsModal from './components/SettingsModal.jsx';
import { DEFAULT_CLINIC_SETTINGS } from './data/samples.js';

export default function App() {
  const [clinicSettings, setClinicSettings] = useState(() => {
    try {
      const saved = localStorage.getItem('clinicvoice_settings');
      return saved ? JSON.parse(saved) : DEFAULT_CLINIC_SETTINGS;
    } catch {
      return DEFAULT_CLINIC_SETTINGS;
    }
  });

  const [healthInfo, setHealthInfo] = useState(null);
  const [transcript, setTranscript] = useState('');
  const [rx, setRx] = useState(null);
  const [whatsappTexts, setWhatsappTexts] = useState({ en: '', hi: '' });
  const [summaryLang, setSummaryLang] = useState('en');
  const [isParsing, setIsParsing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [editMode, setEditMode] = useState(false);
  const [changedIds, setChangedIds] = useState([]);
  const [toast, setToast] = useState(null);
  const [visits, setVisits] = useState([]);
  const [visitsOpen, setVisitsOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  useEffect(() => {
    fetch('/api/health')
      .then((r) => r.json())
      .then(setHealthInfo)
      .catch(() => {});

    fetch('/api/visits')
      .then((r) => r.json())
      .then((d) => setVisits(d.visits || []))
      .catch(() => {});
  }, []);

  function showToast(message, type = 'success') {
    setToast({ message, type });
    setTimeout(() => {
      setToast((curr) => (curr?.message === message ? null : curr));
    }, 3400);
  }

  async function refreshWhatsApp(nextRx, clinicNameOverride) {
    if (!nextRx || nextRx.empty) {
      setWhatsappTexts({ en: '', hi: '' });
      return;
    }
    const cname = clinicNameOverride || clinicSettings.clinicName;
    try {
      const [enRes, hiRes] = await Promise.all([
        fetch('/api/whatsapp', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ rx: nextRx, language: 'en', clinicName: cname }),
        }).then((r) => r.json()),
        fetch('/api/whatsapp', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ rx: nextRx, language: 'hi', clinicName: cname }),
        }).then((r) => r.json()),
      ]);
      setWhatsappTexts({ en: enRes.text || '', hi: hiRes.text || '' });
    } catch {
      // ignore
    }
  }

  async function handleParse(textToParse) {
    const clean = (textToParse || '').trim();
    if (!clean) return;
    setIsParsing(true);
    setChangedIds([]);
    try {
      const res = await fetch('/api/parse', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          transcript: clean,
          clinicName: clinicSettings.clinicName,
        }),
      });
      const data = await res.json();
      setRx(data.rx);
      setWhatsappTexts(data.whatsapp || { en: '', hi: '' });
      const medCount = data.rx?.medicines?.length || 0;
      const patientName = data.rx?.patient?.name || 'patient';
      showToast(`Parsed Rx for ${patientName} (${medCount} medicine${medCount === 1 ? '' : 's'})`);
    } catch {
      showToast('Failed to parse transcript. Please try again.', 'info');
    } finally {
      setIsParsing(false);
    }
  }

  async function handleVoiceEdit(editText) {
    if (!rx || !editText.trim()) return;
    setIsParsing(true);
    try {
      const res = await fetch('/api/edit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          currentRx: rx,
          editTranscript: editText,
          clinicName: clinicSettings.clinicName,
        }),
      });
      const data = await res.json();
      setRx(data.rx);
      setWhatsappTexts(data.whatsapp || { en: '', hi: '' });
      setChangedIds(data.changedIds || []);
      setEditMode(false);
      setTranscript(rx.transcript || '');
      if (data.changes?.length) {
        showToast(data.changes.join(' · '));
      } else {
        showToast('No matching edit found — try "Change Azithral to 5 days"', 'info');
      }
      setTimeout(() => setChangedIds([]), 4000);
    } catch {
      showToast('Could not apply voice edit.', 'info');
    } finally {
      setIsParsing(false);
    }
  }

  function handleUpdateRx(nextRx) {
    setRx(nextRx);
    refreshWhatsApp(nextRx);
  }

  function handleResolveAmbiguity(medId, resolution) {
    if (!rx) return;
    const nextMeds = rx.medicines.map((m) => {
      if (m.id !== medId) return m;
      const updated = { ...m };
      if (resolution.strength) updated.strength = resolution.strength;
      if (resolution.regimen) updated.regimen = resolution.regimen;
      if (resolution.confirmCustom) updated.generic = 'Doctor verified';

      const stillMissingStrength = !updated.strength || updated.strength === '?';
      const stillMissingRegimen = !updated.regimen || updated.regimen === '?';
      const stillUnverified = updated.generic === 'Unverified / Custom entry';

      updated.needsClarification = stillMissingStrength || stillMissingRegimen || stillUnverified;
      updated.ambiguityReason = stillMissingStrength
        ? `Specify ${updated.name} strength`
        : stillMissingRegimen
          ? `Specify frequency for ${updated.name}`
          : '';
      return updated;
    });

    const nextRx = { ...rx, medicines: nextMeds };
    setRx(nextRx);
    setChangedIds([medId]);
    refreshWhatsApp(nextRx);
    showToast('Clinical check resolved');
  }

  function handleStartVoiceFix(med) {
    setEditMode(true);
    setTranscript(`Make ${med.name} `);
    showToast(`Speak fix for ${med.name} (e.g., "Make ${med.name} 500 mg")`, 'info');
  }

  async function handleSaveVisit() {
    if (!rx || rx.empty) return;
    setIsSaving(true);
    try {
      const res = await fetch('/api/visits', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rx }),
      });
      const data = await res.json();
      setVisits(data.visits || []);
      if (data.visit?.id) {
        setRx({ ...rx, id: data.visit.id });
      }
      showToast(`Saved visit for ${rx.patient?.name || 'patient'}`);
    } catch {
      showToast('Could not save visit to clinic log.', 'info');
    } finally {
      setIsSaving(false);
    }
  }

  async function handleDeleteVisit(id) {
    try {
      const res = await fetch(`/api/visits/${encodeURIComponent(id)}`, { method: 'DELETE' });
      const data = await res.json();
      setVisits(data.visits || []);
    } catch {
      // ignore
    }
  }

  function handleSelectVisit(visit) {
    setRx(visit);
    setTranscript(visit.transcript || '');
    setEditMode(false);
    refreshWhatsApp(visit);
    setVisitsOpen(false);
    showToast(`Loaded visit for ${visit.patient?.name || 'patient'}`);
  }

  function handleSaveSettings(nextSettings) {
    setClinicSettings(nextSettings);
    try {
      localStorage.setItem('clinicvoice_settings', JSON.stringify(nextSettings));
    } catch {
      // ignore
    }
    if (rx) {
      refreshWhatsApp(rx, nextSettings.clinicName);
    }
    showToast('Clinic settings saved');
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#FAFAFA]">
      <ClinicHeader
        clinicSettings={clinicSettings}
        healthInfo={healthInfo}
        visitCount={visits.length}
        onOpenVisits={() => setVisitsOpen(true)}
        onOpenSettings={() => setSettingsOpen(true)}
      />

      {/* Toast Notification */}
      {toast && (
        <div className="no-print fixed bottom-5 right-5 z-50 max-w-sm bg-[#111827] text-white px-4 py-2.5 rounded-xl shadow-lg flex items-center gap-2 text-[13px] font-medium">
          {toast.type === 'info' ? (
            <Info className="w-4 h-4 text-[#93C5FD] shrink-0" />
          ) : (
            <CheckCircle2 className="w-4 h-4 text-[#34D399] shrink-0" />
          )}
          <span>{toast.message}</span>
        </div>
      )}

      <main className="flex-1 max-w-[1320px] w-full mx-auto px-4 sm:px-6 py-5 space-y-5">
        <VoiceCaptureBar
          transcript={transcript}
          onTranscriptChange={setTranscript}
          onParse={handleParse}
          onVoiceEdit={handleVoiceEdit}
          hasActiveRx={Boolean(rx && !rx.empty)}
          isParsing={isParsing}
          editMode={editMode}
          onToggleEditMode={setEditMode}
          onClear={() => {
            setTranscript('');
            setRx(null);
            setWhatsappTexts({ en: '', hi: '' });
            setEditMode(false);
            setChangedIds([]);
          }}
          onNotify={(msg) => showToast(msg, 'info')}
        />

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-7 xl:col-span-8">
            <PrescriptionCard
              rx={rx}
              clinicSettings={clinicSettings}
              changedIds={changedIds}
              onUpdateRx={handleUpdateRx}
              onResolveAmbiguity={handleResolveAmbiguity}
              onStartVoiceFix={handleStartVoiceFix}
            />
          </div>

          <div className="lg:col-span-5 xl:col-span-4 lg:sticky lg:top-20">
            <WhatsAppPreviewCard
              rx={rx}
              whatsappTexts={whatsappTexts}
              language={summaryLang}
              onLanguageChange={setSummaryLang}
              onSaveVisit={handleSaveVisit}
              isSaving={isSaving}
            />
          </div>
        </div>
      </main>

      <VisitsDrawer
        open={visitsOpen}
        visits={visits}
        onClose={() => setVisitsOpen(false)}
        onSelectVisit={handleSelectVisit}
        onDeleteVisit={handleDeleteVisit}
      />

      <SettingsModal
        open={settingsOpen}
        settings={clinicSettings}
        onClose={() => setSettingsOpen(false)}
        onSave={handleSaveSettings}
      />
    </div>
  );
}

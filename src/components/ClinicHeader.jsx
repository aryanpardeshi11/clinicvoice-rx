import React from 'react';
import { Stethoscope, History, Settings, ShieldCheck } from 'lucide-react';

export default function ClinicHeader({
  clinicSettings,
  healthInfo,
  visitCount,
  onOpenVisits,
  onOpenSettings,
}) {
  return (
    <header className="no-print sticky top-0 z-30 bg-white border-b border-[#E5E7EB]">
      <div className="max-w-[1320px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-lg bg-[#1D4ED8] text-white flex items-center justify-center shrink-0">
            <Stethoscope className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="text-[15px] font-semibold text-[#111827] tracking-tight truncate">
                ClinicVoice Rx
              </h1>
              <span className="hidden sm:inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium bg-[#EFF6FF] text-[#1D4ED8] border border-[#DBEAFE]">
                Voice OPD Scribe
              </span>
            </div>
            <p className="text-[12px] text-[#6B7280] truncate">
              {clinicSettings.doctorName} · {clinicSettings.clinicName}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <div
            className={`hidden md:flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium border ${
              healthInfo?.hasGeminiKey
                ? 'bg-[#ECFDF5] text-[#047857] border-[#A7F3D0]'
                : 'bg-[#F9FAFB] text-[#4B5563] border-[#E5E7EB]'
            }`}
            title={
              healthInfo?.hasGeminiKey
                ? 'Using Gemini API + Indian Drug Glossary'
                : 'Running locally with built-in Indian OPD Clinical Engine (optional API key not set)'
            }
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>
              {healthInfo?.hasGeminiKey
                ? 'Gemini + Clinical Glossary'
                : `Local Clinical Engine (${healthInfo?.glossaryCount || 20}+ drugs · key not set)`}
            </span>
          </div>

          <button
            type="button"
            onClick={onOpenVisits}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[13px] font-medium text-[#374151] bg-white border border-[#E5E7EB] hover:bg-[#F9FAFB] transition-colors cursor-pointer"
          >
            <History className="w-4 h-4 text-[#6B7280]" />
            <span>Visits</span>
            <span className="px-1.5 py-0.2 rounded-md text-[11px] bg-[#F3F4F6] text-[#111827] font-semibold">
              {visitCount}
            </span>
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            className="inline-flex items-center justify-center w-9 h-9 rounded-lg text-[#4B5563] bg-white border border-[#E5E7EB] hover:bg-[#F9FAFB] transition-colors cursor-pointer"
            title="Clinic & Audio Settings"
            aria-label="Clinic & Audio Settings"
          >
            <Settings className="w-4 h-4" />
          </button>
        </div>
      </div>
    </header>
  );
}

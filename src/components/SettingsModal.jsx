import React, { useState } from 'react';
import { X } from 'lucide-react';

export default function SettingsModal({ open, settings, onClose, onSave }) {
  const [form, setForm] = useState(settings);

  if (!open) return null;

  function handleSubmit(e) {
    e.preventDefault();
    onSave(form);
    onClose();
  }

  return (
    <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/25 backdrop-blur-[1px] p-4">
      <div className="w-full max-w-md bg-white rounded-2xl border border-[#E5E7EB] shadow-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E5E7EB] flex items-center justify-between">
          <h2 className="text-[15px] font-semibold text-[#111827]">Clinic Letterhead & Preferences</h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-[#6B7280] hover:bg-[#F3F4F6] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-3.5">
          <div>
            <label className="block text-[12px] font-medium text-[#374151] mb-1">
              Clinic Name
            </label>
            <input
              type="text"
              value={form.clinicName}
              onChange={(e) => setForm({ ...form, clinicName: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-[#E5E7EB] text-[13.5px] focus:border-[#2563EB] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-[12px] font-medium text-[#374151] mb-1">
              Doctor Name & Degree
            </label>
            <input
              type="text"
              value={form.doctorName}
              onChange={(e) => setForm({ ...form, doctorName: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-[#E5E7EB] text-[13.5px] focus:border-[#2563EB] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-[12px] font-medium text-[#374151] mb-1">
              Medical Registration / Specialty
            </label>
            <input
              type="text"
              value={form.regNumber}
              onChange={(e) => setForm({ ...form, regNumber: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-[#E5E7EB] text-[13.5px] focus:border-[#2563EB] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-[12px] font-medium text-[#374151] mb-1">
              Clinic Address & Timings
            </label>
            <input
              type="text"
              value={form.clinicAddress}
              onChange={(e) => setForm({ ...form, clinicAddress: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-[#E5E7EB] text-[13.5px] focus:border-[#2563EB] focus:outline-none"
            />
          </div>

          <div className="pt-2 flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-[13px] font-medium text-[#374151] border border-[#E5E7EB] hover:bg-[#F9FAFB] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl text-[13px] font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] cursor-pointer"
            >
              Save Settings
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

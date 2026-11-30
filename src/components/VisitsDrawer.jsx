import React from 'react';
import { X, Trash2, Clock, ArrowUpRight } from 'lucide-react';

export default function VisitsDrawer({ open, visits, onClose, onSelectVisit, onDeleteVisit }) {
  if (!open) return null;

  return (
    <div className="no-print fixed inset-0 z-50 flex justify-end bg-black/25 backdrop-blur-[1px]">
      <div className="w-full max-w-md bg-white h-full border-l border-[#E5E7EB] shadow-xl flex flex-col">
        <div className="px-5 py-4 border-b border-[#E5E7EB] flex items-center justify-between">
          <div>
            <h2 className="text-[15px] font-semibold text-[#111827]">Recent Clinic Visits</h2>
            <p className="text-[12px] text-[#6B7280]">
              Click any record to reload or issue a follow-up Rx
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#6B7280] hover:bg-[#F3F4F6] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {visits.length === 0 ? (
            <div className="text-center py-12 text-[13px] text-[#6B7280]">
              No saved visits yet. Save a verified prescription to keep patient history.
            </div>
          ) : (
            visits.map((v) => {
              const dt = v.createdAt
                ? new Date(v.createdAt).toLocaleString('en-IN', {
                    day: '2-digit',
                    month: 'short',
                    hour: '2-digit',
                    minute: '2-digit',
                  })
                : '';

              return (
                <div
                  key={v.id}
                  className="rounded-xl border border-[#E5E7EB] bg-white p-3.5 hover:border-[#BFDBFE] transition-colors"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-[14px] font-semibold text-[#111827]">
                        {v.patient?.name || 'Unnamed Patient'}
                        {v.patient?.age ? (
                          <span className="font-normal text-[#6B7280]">
                            {' '}
                            · {v.patient.age}y {v.patient.gender?.[0] || ''}
                          </span>
                        ) : null}
                      </p>
                      <p className="text-[12px] text-[#1D4ED8] font-medium mt-0.5">
                        {v.diagnosis || v.symptoms || 'OPD Consultation'}
                      </p>
                    </div>
                    <div className="flex items-center gap-1 text-[11px] text-[#6B7280]">
                      <Clock className="w-3 h-3" />
                      <span>{dt}</span>
                    </div>
                  </div>

                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {(v.medicines || []).map((m) => (
                      <span
                        key={m.id}
                        className="px-2 py-0.5 rounded-md text-[11px] bg-[#F3F4F6] text-[#374151]"
                      >
                        {m.name} {m.strength !== '?' ? m.strength : ''}
                      </span>
                    ))}
                  </div>

                  <div className="mt-3 pt-2.5 border-t border-[#F3F4F6] flex items-center justify-between">
                    <button
                      type="button"
                      onClick={() => onSelectVisit(v)}
                      className="inline-flex items-center gap-1 text-[12px] font-semibold text-[#1D4ED8] hover:underline cursor-pointer"
                    >
                      <span>Load into editor</span>
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteVisit(v.id)}
                      className="p-1 rounded text-[#9CA3AF] hover:text-[#DC2626] cursor-pointer"
                      title="Delete visit"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}

import React, { useState } from 'react';
import {
  MessageCircle,
  Copy,
  Check,
  Printer,
  BookmarkCheck,
  AlertTriangle,
  Lock,
} from 'lucide-react';

export default function WhatsAppPreviewCard({
  rx,
  whatsappTexts,
  language,
  onLanguageChange,
  onSaveVisit,
  isSaving,
}) {
  const [copied, setCopied] = useState(false);

  const unresolvedCount = (rx?.medicines || []).filter((m) => m.needsClarification).length;
  const activeText = language === 'hi' ? whatsappTexts?.hi || '' : whatsappTexts?.en || '';
  const hasRx = Boolean(rx && !rx.empty);

  const cleanPhone = (rx?.patient?.phone || '').replace(/\D/g, '');
  const waHref =
    cleanPhone.length === 10
      ? `https://wa.me/91${cleanPhone}?text=${encodeURIComponent(activeText)}`
      : `https://wa.me/?text=${encodeURIComponent(activeText)}`;

  async function handleCopy() {
    if (!activeText) return;
    try {
      await navigator.clipboard.writeText(activeText);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  }

  return (
    <aside className="no-print bg-white border border-[#E5E7EB] rounded-2xl p-5 shadow-[0_1px_2px_rgba(0,0,0,0.03)] flex flex-col justify-between">
      <div>
        <div className="flex items-center justify-between gap-2 pb-3.5 border-b border-[#F3F4F6]">
          <div>
            <h3 className="text-[14px] font-semibold text-[#111827]">
              Patient WhatsApp Summary
            </h3>
            <p className="text-[12px] text-[#6B7280]">
              Clear instructions in English or Hindi
            </p>
          </div>

          <div className="inline-flex rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] p-0.5 text-[12px]">
            <button
              type="button"
              onClick={() => onLanguageChange('en')}
              className={`px-2.5 py-1 rounded-md font-medium transition-colors cursor-pointer ${
                language === 'en'
                  ? 'bg-white text-[#111827] shadow-xs'
                  : 'text-[#6B7280] hover:text-[#111827]'
              }`}
            >
              English
            </button>
            <button
              type="button"
              onClick={() => onLanguageChange('hi')}
              className={`px-2.5 py-1 rounded-md font-medium transition-colors cursor-pointer ${
                language === 'hi'
                  ? 'bg-white text-[#111827] shadow-xs'
                  : 'text-[#6B7280] hover:text-[#111827]'
              }`}
            >
              हिन्दी
            </button>
          </div>
        </div>

        {/* WhatsApp Message Bubble Preview */}
        <div className="mt-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-4 min-h-[240px]">
          {hasRx ? (
            <pre className="whitespace-pre-wrap font-sans text-[12.5px] leading-relaxed text-[#1F2937]">
              {activeText}
            </pre>
          ) : (
            <div className="h-[210px] flex items-center justify-center text-center text-[12.5px] text-[#9CA3AF]">
              Patient-friendly summary will appear here once a consultation is parsed.
            </div>
          )}
        </div>

        {/* Clinical Safety Lock Warning */}
        {hasRx && unresolvedCount > 0 && (
          <div className="mt-3 p-3 rounded-xl bg-[#FFFBEB] border border-[#FDE68A] flex items-start gap-2 text-[12px] text-[#92400E]">
            <AlertTriangle className="w-4 h-4 text-[#D97706] shrink-0 mt-0.5" />
            <span>
              <strong>Export locked for safety:</strong> Resolve the {unresolvedCount} amber drug
              clarification{unresolvedCount > 1 ? 's' : ''} on the prescription before sending to the
              patient.
            </span>
          </div>
        )}
      </div>

      {/* Action Buttons */}
      <div className="mt-4 pt-4 border-t border-[#F3F4F6] space-y-2.5">
        <div className="grid grid-cols-2 gap-2">
          <a
            href={hasRx && unresolvedCount === 0 ? waHref : undefined}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => {
              if (!hasRx || unresolvedCount > 0) e.preventDefault();
            }}
            className={`inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl text-[13px] font-semibold transition-colors ${
              !hasRx || unresolvedCount > 0
                ? 'bg-[#E5E7EB] text-[#9CA3AF] cursor-not-allowed'
                : 'bg-[#047857] text-white hover:bg-[#065F46]'
            }`}
          >
            {unresolvedCount > 0 ? (
              <Lock className="w-3.5 h-3.5" />
            ) : (
              <MessageCircle className="w-4 h-4" />
            )}
            <span>Send WhatsApp</span>
          </a>

          <button
            type="button"
            disabled={!hasRx || unresolvedCount > 0}
            onClick={handleCopy}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl text-[13px] font-semibold border border-[#E5E7EB] bg-white text-[#374151] hover:bg-[#F9FAFB] transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
          >
            {copied ? (
              <>
                <Check className="w-4 h-4 text-[#047857]" />
                <span className="text-[#047857]">Copied</span>
              </>
            ) : (
              <>
                <Copy className="w-4 h-4 text-[#6B7280]" />
                <span>Copy Text</span>
              </>
            )}
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            disabled={!hasRx || unresolvedCount > 0}
            onClick={() => window.print()}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-[12.5px] font-medium border border-[#E5E7EB] bg-[#FAFAFA] text-[#374151] hover:bg-[#F3F4F6] transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
          >
            <Printer className="w-3.5 h-3.5 text-[#6B7280]" />
            <span>Print / PDF Rx</span>
          </button>

          <button
            type="button"
            disabled={!hasRx || unresolvedCount > 0 || isSaving}
            onClick={onSaveVisit}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-[12.5px] font-medium border border-[#DBEAFE] bg-[#EFF6FF] text-[#1D4ED8] hover:bg-[#DBEAFE] transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
          >
            <BookmarkCheck className="w-3.5 h-3.5" />
            <span>{isSaving ? 'Saving…' : 'Save Visit'}</span>
          </button>
        </div>
      </div>
    </aside>
  );
}

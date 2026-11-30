import React, { useEffect, useRef, useState } from 'react';
import {
  Mic,
  Sparkles,
  Wand2,
  Volume2,
  RotateCcw,
  Keyboard,
} from 'lucide-react';
import { OPD_SAMPLE_DICTATIONS } from '../data/samples.js';

export default function VoiceCaptureBar({
  transcript,
  onTranscriptChange,
  onParse,
  onVoiceEdit,
  hasActiveRx,
  isParsing,
  editMode,
  onToggleEditMode,
  onClear,
  onNotify,
}) {
  const [wisprReady, setWisprReady] = useState(true);
  const [isSimulating, setIsSimulating] = useState(false);

  const textareaRef = useRef(null);
  const simTimerRef = useRef(null);
  const wisprTimerRef = useRef(null);
  const latestTranscriptRef = useRef(transcript);
  latestTranscriptRef.current = transcript;

  useEffect(() => {
    textareaRef.current?.focus();
    return () => {
      if (simTimerRef.current) clearInterval(simTimerRef.current);
      if (wisprTimerRef.current) clearTimeout(wisprTimerRef.current);
    };
  }, []);

  // Keyboard shortcuts: E for Voice Edit, Ctrl/Cmd+Enter to Parse immediately
  useEffect(() => {
    const handleKeyDown = (e) => {
      const tag = document.activeElement?.tagName?.toLowerCase();
      const isInputFocused = tag === 'input' || tag === 'textarea' || tag === 'select';

      if ((e.key === 'e' || e.key === 'E') && !isInputFocused && hasActiveRx) {
        e.preventDefault();
        onToggleEditMode(!editMode);
        setWisprReady(true);
        textareaRef.current?.focus();
      } else if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
        e.preventDefault();
        handleParseButtonClick();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [editMode, hasActiveRx]);

  function handleParseButtonClick() {
    if (wisprTimerRef.current) {
      clearTimeout(wisprTimerRef.current);
      wisprTimerRef.current = null;
    }
    const text = latestTranscriptRef.current.trim();
    if (!text) return;
    if (editMode && hasActiveRx) {
      onVoiceEdit(text);
    } else {
      onParse(text);
    }
  }

  function activateWisprFlowMode() {
    setWisprReady(true);
    if (textareaRef.current) {
      textareaRef.current.focus();
      const len = textareaRef.current.value.length;
      textareaRef.current.setSelectionRange(len, len);
    }
    onNotify?.('Capture box focused — press Ctrl + Win to dictate with Wispr Flow.');
  }

  function handleTextareaChange(value) {
    onTranscriptChange(value);
    if (wisprReady) {
      if (wisprTimerRef.current) clearTimeout(wisprTimerRef.current);
      if (value.trim().length >= 16) {
        wisprTimerRef.current = setTimeout(() => {
          wisprTimerRef.current = null;
          if (editMode && hasActiveRx) {
            onVoiceEdit(value.trim());
          } else {
            onParse(value.trim());
          }
        }, 1400);
      }
    }
  }

  function simulateSampleStream(sample) {
    if (simTimerRef.current) clearInterval(simTimerRef.current);
    if (wisprTimerRef.current) {
      clearTimeout(wisprTimerRef.current);
      wisprTimerRef.current = null;
    }
    onToggleEditMode(false);
    setIsSimulating(true);
    const words = sample.transcript.split(' ');
    let idx = 0;
    onTranscriptChange('');

    simTimerRef.current = setInterval(() => {
      idx += 2;
      const chunk = words.slice(0, idx).join(' ');
      onTranscriptChange(chunk);
      if (idx >= words.length) {
        clearInterval(simTimerRef.current);
        simTimerRef.current = null;
        setIsSimulating(false);
        onParse(sample.transcript);
      }
    }, 55);
  }

  return (
    <section className="no-print bg-white border border-[#E5E7EB] rounded-2xl p-4 sm:p-5 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
      {/* Top Action Row */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-4 border-b border-[#F3F4F6]">
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={activateWisprFlowMode}
            className={`inline-flex items-center gap-2.5 px-4 py-2.5 rounded-xl text-[14px] font-semibold transition-all cursor-pointer ${
              editMode
                ? 'bg-[#ECFDF5] text-[#047857] border border-[#A7F3D0] hover:bg-[#D1FAE5]'
                : 'bg-[#1D4ED8] text-white hover:bg-[#1E40AF]'
            }`}
            title="Focuses the capture box for Wispr Flow dictation (Press Ctrl + Win)"
          >
            <Mic className="w-4 h-4" />
            <span>
              {editMode ? 'Dictate Edit with Wispr Flow' : 'Dictate with Wispr Flow'}
            </span>
            <kbd
              className={`px-1.5 py-0.5 rounded text-[11px] font-medium ${
                editMode
                  ? 'bg-white text-[#047857] border border-[#A7F3D0]'
                  : 'bg-[#1E40AF] text-blue-100 border border-blue-400/30'
              }`}
            >
              Ctrl + Win
            </kbd>
          </button>

          {hasActiveRx && (
            <button
              type="button"
              onClick={() => {
                const next = !editMode;
                onToggleEditMode(next);
                setWisprReady(true);
                if (next) {
                  onTranscriptChange('');
                }
                textareaRef.current?.focus();
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl text-[13px] font-medium border transition-colors cursor-pointer ${
                editMode
                  ? 'bg-[#047857] text-white border-[#047857]'
                  : 'bg-white text-[#374151] border-[#E5E7EB] hover:bg-[#F9FAFB]'
              }`}
              title="Speak only what to change (Shortcut: E)"
            >
              <Wand2 className="w-3.5 h-3.5" />
              <span>{editMode ? 'Voice Edit Mode (Active)' : 'Voice Edit (E)'}</span>
            </button>
          )}
        </div>

        {/* Subtle Voice-First Powered by Wispr Flow Status */}
        <div className="flex flex-wrap items-center gap-2.5 text-[12px] text-[#6B7280]">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#F8FAFC] border border-[#E2E8F0] text-[#334155] font-medium">
            <span className="w-2 h-2 rounded-full bg-[#1D4ED8] animate-pulse" />
            <span>Voice-first OPD · Powered by Wispr Flow</span>
          </span>
          <span className="hidden sm:inline-flex items-center gap-1 text-[#6B7280]">
            <Keyboard className="w-3.5 h-3.5 text-[#9CA3AF]" />
            <span>
              <kbd className="px-1.5 py-0.5 bg-[#F3F4F6] border border-[#E5E7EB] rounded text-[11px] text-[#374151]">
                Ctrl + Enter
              </kbd>{' '}
              to parse
            </span>
          </span>
        </div>
      </div>

      {/* Wispr Flow Capture Hint */}
      {wisprReady && (
        <div className="mt-3 flex items-center justify-between gap-3 px-3.5 py-2 rounded-xl bg-[#EFF6FF]/70 border border-[#DBEAFE] text-[12.5px] text-[#1E3A8A]">
          <span>
            {editMode ? (
              <>
                <strong>Voice Edit active:</strong> Press{' '}
                <kbd className="px-1.5 py-0.5 bg-white border border-[#93C5FD] rounded text-[11px] font-semibold">
                  Ctrl + Win
                </kbd>{' '}
                and speak only what to change (e.g., <em>&ldquo;Change Azithral to 5 days&rdquo;</em>).
              </>
            ) : (
              <>
                <strong>Voice-first capture ready:</strong> Click inside the box, press{' '}
                <kbd className="px-1.5 py-0.5 bg-white border border-[#93C5FD] rounded text-[11px] font-semibold">
                  Ctrl + Win
                </kbd>{' '}
                to dictate in English or Hinglish with <strong>Wispr Flow</strong>—auto-parses when you finish.
              </>
            )}
          </span>
        </div>
      )}

      {/* Dictation Textbox */}
      <div className="mt-3 relative">
        <textarea
          ref={textareaRef}
          rows={3}
          value={transcript}
          onChange={(e) => handleTextareaChange(e.target.value)}
          placeholder={
            editMode
              ? 'Press Ctrl + Win with Wispr Flow and speak a change — e.g., "Change Azithral to 5 days and add Pan-D empty stomach subah"'
              : 'Press Ctrl + Win to dictate with Wispr Flow in English or Hinglish — e.g., "Rohan Verma, 34 male, bukhar aur gala kharab 2 din se. Tab Dolo 650 SOS, Azithral 500 once daily khane ke baad for 3 days..."'
          }
          className={`w-full rounded-xl border px-3.5 py-3 pr-36 text-[14px] leading-relaxed text-[#111827] placeholder:text-[#9CA3AF] focus:outline-none focus:ring-2 transition-all resize-y ${
            editMode
              ? 'border-[#A7F3D0] bg-[#F0FDF4]/40 focus:ring-[#10B981]/25 focus:border-[#059669]'
              : 'border-[#E5E7EB] bg-[#FAFAFA] focus:bg-white focus:ring-[#2563EB]/20 focus:border-[#2563EB]'
          }`}
        />
        <div className="absolute right-2.5 bottom-2.5 flex items-center gap-1.5">
          {transcript && (
            <button
              type="button"
              onClick={() => {
                if (wisprTimerRef.current) clearTimeout(wisprTimerRef.current);
                onClear();
                textareaRef.current?.focus();
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[12px] font-medium text-[#6B7280] hover:text-[#111827] hover:bg-[#F3F4F6] cursor-pointer"
              title="Reset consultation"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Clear</span>
            </button>
          )}
          <button
            type="button"
            disabled={!transcript.trim() || isParsing || isSimulating}
            onClick={handleParseButtonClick}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[12.5px] font-semibold text-white transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
              editMode
                ? 'bg-[#047857] hover:bg-[#065F46]'
                : 'bg-[#111827] hover:bg-[#1F2937]'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>{isParsing ? 'Parsing…' : editMode ? 'Apply Edit' : 'Parse Rx'}</span>
          </button>
        </div>
      </div>

      {/* Realistic Quick OPD Samples */}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 pt-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11.5px] font-medium text-[#6B7280] mr-1 flex items-center gap-1">
            <Volume2 className="w-3.5 h-3.5 text-[#9CA3AF]" />
            Try OPD voice scenarios:
          </span>
          {OPD_SAMPLE_DICTATIONS.map((sample) => (
            <button
              key={sample.id}
              type="button"
              disabled={isSimulating}
              onClick={() => simulateSampleStream(sample)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11.5px] font-medium bg-[#F9FAFB] text-[#374151] border border-[#E5E7EB] hover:bg-[#EFF6FF] hover:border-[#BFDBFE] hover:text-[#1D4ED8] transition-colors cursor-pointer disabled:opacity-50"
            >
              <span>{sample.label}</span>
              <span className="text-[10px] text-[#6B7280]">· {sample.tag}</span>
            </button>
          ))}
        </div>

        {hasActiveRx && !editMode && (
          <button
            type="button"
            onClick={() => {
              onToggleEditMode(true);
              onTranscriptChange('Change Azithral to 5 days and add Pan-D empty stomach subah');
            }}
            className="text-[11.5px] font-medium text-[#047857] hover:underline cursor-pointer"
          >
            Try delta edit example →
          </button>
        )}
      </div>
    </section>
  );
}

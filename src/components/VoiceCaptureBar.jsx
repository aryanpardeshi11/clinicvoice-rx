import React, { useEffect, useRef, useState } from 'react';
import {
  Mic,
  Square,
  Sparkles,
  AlertTriangle,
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
  const [isListening, setIsListening] = useState(false);
  const [wisprReady, setWisprReady] = useState(false);
  const [speechLang, setSpeechLang] = useState('en-IN');
  const [noiseLevel, setNoiseLevel] = useState('quiet'); // 'quiet' | 'moderate' | 'noisy'
  const [noiseBanner, setNoiseBanner] = useState('');
  const [speechSupported, setSpeechSupported] = useState(true);
  const [isSimulating, setIsSimulating] = useState(false);

  const recognitionRef = useRef(null);
  const audioCtxRef = useRef(null);
  const streamRef = useRef(null);
  const rafRef = useRef(null);
  const canvasRef = useRef(null);
  const textareaRef = useRef(null);
  const simTimerRef = useRef(null);
  const wisprTimerRef = useRef(null);
  const skipAutoParseOnEndRef = useRef(false);
  const transcriptAtStartRef = useRef('');
  const latestTranscriptRef = useRef(transcript);
  latestTranscriptRef.current = transcript;

  useEffect(() => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) {
      setSpeechSupported(false);
    }
    return () => {
      stopListeningCleanup();
      if (simTimerRef.current) clearInterval(simTimerRef.current);
      if (wisprTimerRef.current) clearTimeout(wisprTimerRef.current);
    };
  }, []);

  // Spacebar shortcut when not typing in an input, plus E for Voice Edit
  useEffect(() => {
    const handleKeyDown = (e) => {
      const tag = document.activeElement?.tagName?.toLowerCase();
      const isInputFocused = tag === 'input' || tag === 'textarea' || tag === 'select';

      if (e.key === ' ' && !isInputFocused && !e.repeat) {
        e.preventDefault();
        if (isListening) {
          stopListening();
        } else {
          startListening();
        }
      } else if ((e.key === 'e' || e.key === 'E') && !isInputFocused && hasActiveRx) {
        e.preventDefault();
        onToggleEditMode(!editMode);
        textareaRef.current?.focus();
      } else if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
        e.preventDefault();
        handleParseButtonClick();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isListening, editMode, hasActiveRx]);

  function stopListeningCleanup() {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (audioCtxRef.current && audioCtxRef.current.state !== 'closed') {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
  }

  async function startAudioMonitor() {
    try {
      if (!navigator.mediaDevices?.getUserMedia) return;
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          noiseSuppression: true,
          echoCancellation: true,
          autoGainControl: true,
        },
      });
      streamRef.current = stream;

      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      const ctx = new AudioCtx();
      audioCtxRef.current = ctx;
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 64;
      source.connect(analyser);

      const dataArray = new Uint8Array(analyser.frequencyBinCount);
      let highNoiseFrames = 0;

      const draw = () => {
        if (!canvasRef.current) return;
        analyser.getByteFrequencyData(dataArray);

        const canvas = canvasRef.current;
        const c = canvas.getContext('2d');
        c.clearRect(0, 0, canvas.width, canvas.height);

        const barCount = 24;
        const barWidth = 3;
        const gap = 3;
        let sum = 0;

        for (let i = 0; i < barCount; i++) {
          const val = dataArray[i] || 0;
          sum += val;
          const height = Math.max(4, (val / 255) * (canvas.height - 4));
          const x = i * (barWidth + gap);
          const y = (canvas.height - height) / 2;
          c.fillStyle = editMode ? '#047857' : '#1D4ED8';
          c.fillRect(x, y, barWidth, height);
        }

        const avg = sum / barCount;
        if (avg > 125) {
          highNoiseFrames += 1;
          setNoiseLevel('noisy');
          if (highNoiseFrames > 45) {
            setNoiseBanner(
              'High clinic background noise detected — move closer to the mic or verify highlighted drugs.'
            );
          }
        } else if (avg > 55) {
          highNoiseFrames = Math.max(0, highNoiseFrames - 1);
          setNoiseLevel('moderate');
        } else {
          highNoiseFrames = 0;
          setNoiseLevel('quiet');
        }

        rafRef.current = requestAnimationFrame(draw);
      };
      draw();
    } catch {
      // Mic monitor optional; SpeechRecognition may still prompt or fail gracefully
    }
  }

  function startListening() {
    setNoiseBanner('');
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) {
      setSpeechSupported(false);
      textareaRef.current?.focus();
      onNotify?.('Browser speech API unavailable here — use Wispr Flow hotkey or a sample stream.');
      return;
    }

    try {
      const recognition = new SR();
      recognition.lang = speechLang;
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.maxAlternatives = 1;

      transcriptAtStartRef.current = editMode ? '' : latestTranscriptRef.current.trim();
      let finalCaptured = '';

      recognition.onstart = () => {
        setIsListening(true);
        startAudioMonitor();
      };

      recognition.onresult = (event) => {
        let interim = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const res = event.results[i];
          const text = res[0]?.transcript || '';
          const conf = res[0]?.confidence;
          if (res.isFinal) {
            finalCaptured += (finalCaptured ? ' ' : '') + text.trim();
            if (typeof conf === 'number' && conf > 0 && conf < 0.6) {
              setNoiseBanner(
                'Low speech confidence (<60%) — clinic noise may have affected recognition. Please review highlighted fields.'
              );
            }
          } else {
            interim += text;
          }
        }

        const prefix = transcriptAtStartRef.current ? `${transcriptAtStartRef.current} ` : '';
        const combined = `${prefix}${finalCaptured}${interim ? ` ${interim}` : ''}`.trim();
        onTranscriptChange(combined);
      };

      recognition.onerror = (event) => {
        if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
          setNoiseBanner('Microphone access was denied. Enable mic permission or dictate directly via Wispr Flow.');
        } else if (event.error === 'no-speech') {
          setNoiseBanner('No speech heard — tap the mic and speak closer to the microphone.');
        } else if (event.error !== 'aborted') {
          setNoiseBanner(`Speech capture paused (${event.error}). Existing text was preserved.`);
        }
        setIsListening(false);
        stopListeningCleanup();
      };

      recognition.onend = () => {
        setIsListening(false);
        stopListeningCleanup();
        if (skipAutoParseOnEndRef.current) {
          skipAutoParseOnEndRef.current = false;
          return;
        }
        const currentText = latestTranscriptRef.current.trim();
        if (currentText) {
          if (editMode && hasActiveRx) {
            onVoiceEdit(currentText);
          } else {
            onParse(currentText);
          }
        }
      };

      skipAutoParseOnEndRef.current = false;
      setWisprReady(false);
      recognitionRef.current = recognition;
      recognition.start();
    } catch {
      setIsListening(false);
      stopListeningCleanup();
      setNoiseBanner('Could not start browser mic. Focus the box below and use Wispr Flow or type.');
    }
  }

  function stopListening(skipAutoParse = false) {
    skipAutoParseOnEndRef.current = skipAutoParse;
    setIsListening(false);
    stopListeningCleanup();
    if (recognitionRef.current) {
      try {
        if (skipAutoParse) {
          recognitionRef.current.abort();
        } else {
          recognitionRef.current.stop();
        }
      } catch {
        // ignore stop/abort errors
      }
    }
  }

  function handleParseButtonClick() {
    if (wisprTimerRef.current) {
      clearTimeout(wisprTimerRef.current);
      wisprTimerRef.current = null;
    }
    setWisprReady(false);
    if (isListening) {
      stopListening(true);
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
    if (isListening) {
      stopListening(true);
    }
    setNoiseBanner('');
    setWisprReady(true);
    if (textareaRef.current) {
      textareaRef.current.focus();
      const len = textareaRef.current.value.length;
      textareaRef.current.setSelectionRange(len, len);
    }
    onNotify?.('Box focused for Wispr Flow — press Ctrl + Win to dictate directly.');
  }

  function handleTextareaChange(value) {
    onTranscriptChange(value);
    if (wisprReady) {
      if (wisprTimerRef.current) clearTimeout(wisprTimerRef.current);
      if (value.trim().length >= 16) {
        wisprTimerRef.current = setTimeout(() => {
          wisprTimerRef.current = null;
          setWisprReady(false);
          if (editMode && hasActiveRx) {
            onVoiceEdit(value.trim());
          } else {
            onParse(value.trim());
          }
        }, 1500);
      }
    }
  }

  function simulateSampleStream(sample) {
    if (simTimerRef.current) clearInterval(simTimerRef.current);
    setNoiseBanner('');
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
            onClick={() => (isListening ? stopListening(false) : startListening())}
            className={`inline-flex items-center gap-2.5 px-4 py-2.5 rounded-xl text-[14px] font-semibold transition-all cursor-pointer ${
              isListening
                ? editMode
                  ? 'bg-[#047857] text-white mic-listening-ring'
                  : 'bg-[#DC2626] text-white mic-listening-ring'
                : editMode
                  ? 'bg-[#ECFDF5] text-[#047857] border border-[#A7F3D0] hover:bg-[#D1FAE5]'
                  : 'bg-[#1D4ED8] text-white hover:bg-[#1E40AF]'
            }`}
          >
            {isListening ? (
              <>
                <Square className="w-4 h-4 fill-current" />
                <span>{editMode ? 'Stop Voice Edit' : 'Stop & Parse Rx'}</span>
              </>
            ) : (
              <>
                <Mic className="w-4 h-4" />
                <span>{editMode ? 'Speak Delta Edit' : 'Tap to Dictate Visit'}</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={activateWisprFlowMode}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-[13px] font-semibold border transition-colors cursor-pointer ${
              wisprReady
                ? 'bg-[#EFF6FF] text-[#1D4ED8] border-[#93C5FD] ring-2 ring-[#2563EB]/20'
                : 'bg-white text-[#111827] border-[#E5E7EB] hover:bg-[#F9FAFB]'
            }`}
            title="Focuses the capture box so you can press Ctrl + Win to dictate with Wispr Flow"
          >
            <Keyboard className="w-4 h-4 text-[#1D4ED8]" />
            <span>{wisprReady ? 'Wispr Flow Ready (Press Ctrl+Win)' : 'Wispr Flow (Ctrl+Win)'}</span>
          </button>

          {hasActiveRx && (
            <button
              type="button"
              onClick={() => {
                const next = !editMode;
                onToggleEditMode(next);
                if (next) {
                  onTranscriptChange('');
                  textareaRef.current?.focus();
                }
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

          {/* Language Selector */}
          <div className="inline-flex items-center rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] p-0.5 text-[12px]">
            <button
              type="button"
              onClick={() => setSpeechLang('en-IN')}
              className={`px-2.5 py-1.5 rounded-lg font-medium transition-colors cursor-pointer ${
                speechLang === 'en-IN'
                  ? 'bg-white text-[#111827] shadow-xs'
                  : 'text-[#6B7280] hover:text-[#111827]'
              }`}
            >
              English / Hinglish (IN)
            </button>
            <button
              type="button"
              onClick={() => setSpeechLang('hi-IN')}
              className={`px-2.5 py-1.5 rounded-lg font-medium transition-colors cursor-pointer ${
                speechLang === 'hi-IN'
                  ? 'bg-white text-[#111827] shadow-xs'
                  : 'text-[#6B7280] hover:text-[#111827]'
              }`}
            >
              हिन्दी (IN)
            </button>
          </div>
        </div>

        {/* Live Audio Waveform + Shortcut & Wispr Flow Hint */}
        <div className="flex flex-wrap items-center gap-3">
          {isListening ? (
            <div className="flex items-center gap-2.5 px-3 py-1.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
              <canvas ref={canvasRef} width={140} height={26} className="block" />
              <span
                className={`text-[11px] font-medium px-2 py-0.5 rounded-full ${
                  noiseLevel === 'noisy'
                    ? 'bg-[#FFFBEB] text-[#B45309]'
                    : noiseLevel === 'moderate'
                      ? 'bg-[#EFF6FF] text-[#1D4ED8]'
                      : 'bg-[#ECFDF5] text-[#047857]'
                }`}
              >
                {noiseLevel === 'noisy'
                  ? 'Noisy clinic'
                  : noiseLevel === 'moderate'
                    ? 'Active voice'
                    : 'Noise-filtered'}
              </span>
            </div>
          ) : (
            <div className="flex items-center gap-2 text-[12px] text-[#6B7280]">
              <Keyboard className="w-3.5 h-3.5 text-[#9CA3AF]" />
              <span>
                <kbd className="px-1.5 py-0.5 bg-[#F3F4F6] border border-[#E5E7EB] rounded text-[11px] text-[#374151]">
                  Space
                </kbd>{' '}
                mic · or dictate via <strong>Wispr Flow</strong> into box below
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Wispr Flow Ready Banner */}
      {wisprReady && (
        <div className="mt-3 flex items-center justify-between gap-3 px-3.5 py-2 rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] text-[12.5px] text-[#1E3A8A]">
          <span>
            <strong>Wispr Flow capture active:</strong> Press{' '}
            <kbd className="px-1.5 py-0.5 bg-white border border-[#93C5FD] rounded text-[11px] font-semibold">
              Ctrl + Win
            </kbd>{' '}
            now and speak naturally—it will auto-parse once Wispr Flow finishes inserting text.
          </span>
          <button
            type="button"
            onClick={() => setWisprReady(false)}
            className="text-[11px] font-medium underline shrink-0 cursor-pointer"
          >
            Cancel
          </button>
        </div>
      )}

      {/* Noise / Fallback Banner */}
      {(noiseBanner || !speechSupported) && (
        <div className="mt-3 flex items-start justify-between gap-3 px-3.5 py-2.5 rounded-xl bg-[#FFFBEB] border border-[#FDE68A] text-[12.5px] text-[#92400E]">
          <div className="flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 text-[#D97706] shrink-0 mt-0.5" />
            <span>
              {noiseBanner ||
                'Web Speech API is not supported in this browser. You can still dictate directly with Wispr Flow into the text area below or run a live sample stream.'}
            </span>
          </div>
          {noiseBanner && (
            <button
              type="button"
              onClick={() => setNoiseBanner('')}
              className="text-[11px] font-medium underline shrink-0 cursor-pointer"
            >
              Dismiss
            </button>
          )}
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
              ? 'Speak or dictate a change — e.g., "Change Azithral to 5 days and add Pan-D empty stomach subah"'
              : 'Tap "Dictate Visit" or press your Wispr Flow hotkey and speak naturally: e.g., "Rohan Verma, 34 male, bukhar aur gala kharab 2 din se. Tab Dolo 650 SOS, Azithral 500 once daily khane ke baad for 3 days..."'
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
              onClick={onClear}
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
              disabled={isSimulating || isListening}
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

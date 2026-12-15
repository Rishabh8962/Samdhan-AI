import React, { useEffect, useRef, useState } from 'react';
import { Mic, MicOff, ShieldCheck, Volume2, VolumeX } from 'lucide-react';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionInstanceLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

interface VoiceAssistantControlsProps {
  language: 'en' | 'hi';
  onLanguageChange: (lang: 'en' | 'hi') => void;
  onTranscriptReady: (text: string, autoSubmit?: boolean) => void;
  textToReadAloud?: string;
}

export const VoiceAssistantControls: React.FC<VoiceAssistantControlsProps> = ({
  language,
  onLanguageChange,
  onTranscriptReady,
  textToReadAloud,
}) => {
  const [micConsentGranted, setMicConsentGranted] = useState(false);
  const [consentPromptOpen, setConsentPromptOpen] = useState(false);
  const [listening, setListening] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [speaking, setSpeaking] = useState(false);

  const recognitionRef = useRef<SpeechRecognitionInstanceLike | null>(null);

  const speechApiSupported =
    typeof window !== 'undefined' &&
    ('SpeechRecognition' in window || 'webkitSpeechRecognition' in window);

  const ttsSupported = typeof window !== 'undefined' && 'speechSynthesis' in window;

  useEffect(() => {
    return () => {
      try {
        recognitionRef.current?.stop();
        if (ttsSupported) {
          window.speechSynthesis.cancel();
        }
      } catch {
        // Ignore cleanup errors
      }
    };
  }, [ttsSupported]);

  const startRecognition = () => {
    setVoiceError(null);
    if (!speechApiSupported) {
      setVoiceError(
        'Browser speech recognition is unavailable in this browser environment. Please use the text query input below.',
      );
      return;
    }
    try {
      const win = window as unknown as {
        SpeechRecognition?: new () => SpeechRecognitionInstanceLike;
        webkitSpeechRecognition?: new () => SpeechRecognitionInstanceLike;
      };
      const RecognitionCtor = win.SpeechRecognition || win.webkitSpeechRecognition;
      if (!RecognitionCtor) {
        setVoiceError('Speech recognition API unavailable. Use typed input below.');
        return;
      }
      const recognition = new RecognitionCtor();
      recognition.lang = language === 'hi' ? 'hi-IN' : 'en-IN';
      recognition.interimResults = false;
      recognition.continuous = false;

      recognition.onresult = (event: SpeechRecognitionEventLike) => {
        const result = event.results?.[0];
        const transcript = result?.[0]?.transcript?.trim();
        if (transcript) {
          onTranscriptReady(transcript, true);
        }
      };

      recognition.onerror = (ev: { error: string }) => {
        setVoiceError(
          ev.error === 'not-allowed'
            ? 'Microphone permission was denied. You can continue using typed queries.'
            : `Voice capture ended (${ev.error}). You can type your question directly.`,
        );
        setListening(false);
      };

      recognition.onend = () => {
        setListening(false);
      };

      recognitionRef.current = recognition;
      setListening(true);
      recognition.start();
    } catch {
      setListening(false);
      setVoiceError('Unable to initialize microphone capture. Please type your query instead.');
    }
  };

  const handleMicToggle = () => {
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }
    if (!speechApiSupported) {
      setVoiceError(
        'Voice input (Web Speech API) is not supported in this browser. Type your English or Hindi query directly.',
      );
      return;
    }
    if (!micConsentGranted) {
      setConsentPromptOpen(true);
      return;
    }
    startRecognition();
  };

  const handleReadAloudToggle = () => {
    if (!ttsSupported || !textToReadAloud) return;
    if (speaking) {
      window.speechSynthesis.cancel();
      setSpeaking(false);
      return;
    }
    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(textToReadAloud);
      utterance.lang = language === 'hi' ? 'hi-IN' : 'en-IN';
      utterance.rate = 0.98;
      utterance.onend = () => setSpeaking(false);
      utterance.onerror = () => setSpeaking(false);
      setSpeaking(true);
      window.speechSynthesis.speak(utterance);
    } catch {
      setSpeaking(false);
    }
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex items-center p-0.5 bg-slate-900 border border-slate-700 rounded-lg text-[11px]">
          <button
            type="button"
            onClick={() => onLanguageChange('en')}
            className={`px-2.5 py-1 rounded-md font-medium transition-colors ${
              language === 'en' ? 'bg-sky-600 text-white' : 'text-slate-300 hover:text-white'
            }`}
          >
            English (en-IN)
          </button>
          <button
            type="button"
            onClick={() => onLanguageChange('hi')}
            className={`px-2.5 py-1 rounded-md font-medium transition-colors ${
              language === 'hi' ? 'bg-sky-600 text-white' : 'text-slate-300 hover:text-white'
            }`}
          >
            हिन्दी (hi-IN)
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleMicToggle}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors ${
              listening
                ? 'bg-rose-500/20 border-rose-400/50 text-rose-200 animate-pulse'
                : 'bg-slate-800/80 border-slate-600 text-slate-200 hover:bg-slate-700'
            }`}
          >
            {listening ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5 text-sky-400" />}
            {listening ? 'Stop Listening' : language === 'hi' ? 'आवाज़ से पूछें' : 'Voice Query'}
          </button>

          {textToReadAloud && (
            <button
              type="button"
              disabled={!ttsSupported}
              onClick={handleReadAloudToggle}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-slate-800/80 border border-slate-600 text-slate-200 hover:bg-slate-700 rounded-lg disabled:opacity-45"
            >
              {speaking ? (
                <>
                  <VolumeX className="w-3.5 h-3.5 text-rose-400" />
                  Stop Audio
                </>
              ) : (
                <>
                  <Volume2 className="w-3.5 h-3.5 text-emerald-400" />
                  Read Aloud
                </>
              )}
            </button>
          )}
        </div>
      </div>

      {consentPromptOpen && (
        <div className="bg-sky-500/15 border border-sky-400/35 rounded-lg p-3 text-xs text-sky-100 space-y-2">
          <div className="font-semibold flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-sky-300" />
            Microphone Consent Required for Voice Assistant
          </div>
          <p className="text-slate-200">
            Audio is processed locally via your browser Speech Recognition API ({language === 'hi' ? 'hi-IN' : 'en-IN'}) only while recording is active. No audio recordings are persisted on the server.
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setMicConsentGranted(true);
                setConsentPromptOpen(false);
                startRecognition();
              }}
              className="px-3 py-1 text-xs font-medium bg-sky-600 text-white rounded hover:bg-sky-500"
            >
              Allow Microphone &amp; Start
            </button>
            <button
              type="button"
              onClick={() => setConsentPromptOpen(false)}
              className="px-3 py-1 text-xs text-slate-300 hover:bg-slate-800 rounded"
            >
              Cancel (Use Text Input)
            </button>
          </div>
        </div>
      )}

      {!speechApiSupported && (
        <div className="text-[11px] text-slate-400 bg-slate-900/60 border border-slate-800 rounded-lg px-3 py-1.5">
          Browser Web Speech capture is unavailable in this headless/desktop engine; typed Hindi &amp; English queries work identically below.
        </div>
      )}

      {voiceError && (
        <div className="text-[11px] text-amber-200 bg-amber-500/15 border border-amber-400/30 rounded-lg px-3 py-1.5">
          {voiceError}
        </div>
      )}
    </div>
  );
};

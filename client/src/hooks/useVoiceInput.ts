import { useState, useRef, useCallback, useEffect } from "react";

type VoiceInputState = "idle" | "listening" | "processing";

interface UseVoiceInputOptions {
  onTranscript: (text: string) => void;
  onAutoSend?: (text: string) => void;
  autoSendDelay?: number; // ms after final result before auto-send (0 = disabled)
  language?: string;
}

interface UseVoiceInputReturn {
  state: VoiceInputState;
  isSupported: boolean;
  startListening: () => void;
  stopListening: () => void;
  toggleListening: () => void;
  interimText: string;
}

export function useVoiceInput({
  onTranscript,
  onAutoSend,
  autoSendDelay = 0,
  language = "en-US",
}: UseVoiceInputOptions): UseVoiceInputReturn {
  const [state, setState] = useState<VoiceInputState>("idle");
  const [interimText, setInterimText] = useState("");
  const recognitionRef = useRef<any>(null);
  const autoSendTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const accumulatedTextRef = useRef("");

  const isSupported =
    typeof window !== "undefined" &&
    ("SpeechRecognition" in window || "webkitSpeechRecognition" in window);

  const clearAutoSendTimer = useCallback(() => {
    if (autoSendTimerRef.current) {
      clearTimeout(autoSendTimerRef.current);
      autoSendTimerRef.current = null;
    }
  }, []);

  const stopListening = useCallback(() => {
    clearAutoSendTimer();
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {}
    }
    setState("idle");
    setInterimText("");
  }, [clearAutoSendTimer]);

  const startListening = useCallback(() => {
    if (!isSupported) return;

    clearAutoSendTimer();
    accumulatedTextRef.current = "";
    setInterimText("");

    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    const recognition = new SpeechRecognition();

    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = language;
    recognition.maxAlternatives = 1;

    recognition.onstart = () => {
      setState("listening");
    };

    recognition.onresult = (event: any) => {
      let interim = "";
      let finalTranscript = "";

      for (let i = event.resultIndex; i < event.results.length; i++) {
        const transcript = event.results[i][0].transcript;
        if (event.results[i].isFinal) {
          finalTranscript += transcript;
        } else {
          interim += transcript;
        }
      }

      if (finalTranscript) {
        accumulatedTextRef.current += (accumulatedTextRef.current ? " " : "") + finalTranscript.trim();
        onTranscript(accumulatedTextRef.current);
        setInterimText("");

        // Set up auto-send timer if enabled
        if (autoSendDelay > 0 && onAutoSend) {
          clearAutoSendTimer();
          autoSendTimerRef.current = setTimeout(() => {
            const text = accumulatedTextRef.current.trim();
            if (text) {
              onAutoSend(text);
              accumulatedTextRef.current = "";
            }
            stopListening();
          }, autoSendDelay);
        }
      } else if (interim) {
        setInterimText(interim);
      }
    };

    recognition.onerror = (event: any) => {
      console.warn("[VoiceInput] Error:", event.error);
      if (event.error === "no-speech" || event.error === "aborted") {
        // These are normal — silence timeout or manual stop
      } else {
        setState("idle");
      }
    };

    recognition.onend = () => {
      setState("idle");
      setInterimText("");
      // If we have accumulated text that wasn't auto-sent, make sure it's in the input
      if (accumulatedTextRef.current.trim()) {
        onTranscript(accumulatedTextRef.current);
      }
    };

    recognitionRef.current = recognition;

    try {
      recognition.start();
    } catch (err) {
      console.error("[VoiceInput] Failed to start:", err);
      setState("idle");
    }
  }, [isSupported, language, onTranscript, onAutoSend, autoSendDelay, clearAutoSendTimer, stopListening]);

  const toggleListening = useCallback(() => {
    if (state === "listening") {
      stopListening();
    } else {
      startListening();
    }
  }, [state, startListening, stopListening]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      clearAutoSendTimer();
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {}
      }
    };
  }, [clearAutoSendTimer]);

  return {
    state,
    isSupported,
    startListening,
    stopListening,
    toggleListening,
    interimText,
  };
}

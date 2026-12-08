import { useCallback, useEffect, useRef, useState } from "react";

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: SpeechRecognitionResultLike;
  };
}

interface SpeechRecognitionLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

export type VoiceInputStatus = "idle" | "recording" | "transcribing";

interface UseVoiceInputReturn {
  status: VoiceInputStatus;
  liveTranscript: string;
  durationSec: number;
  levels: number[];
  error: string | null;
  startRecording: () => Promise<void>;
  stopRecording: () => Promise<string>;
  cancelRecording: () => void;
  clearError: () => void;
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = typeof reader.result === "string" ? reader.result : "";
      const base64 = result.includes(",") ? result.split(",")[1] : result;
      resolve(base64);
    };
    reader.onerror = () => reject(new Error("Could not read recorded audio."));
    reader.readAsDataURL(blob);
  });
}

export function useVoiceInput(): UseVoiceInputReturn {
  const [status, setStatus] = useState<VoiceInputStatus>("idle");
  const [liveTranscript, setLiveTranscript] = useState<string>("");
  const [durationSec, setDurationSec] = useState<number>(0);
  const [levels, setLevels] = useState<number[]>([0.2, 0.3, 0.25, 0.35, 0.2, 0.3, 0.25]);
  const [error, setError] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const mimeTypeRef = useRef<string>("audio/webm");
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const finalSpeechTextRef = useRef<string>("");
  const interimSpeechTextRef = useRef<string>("");
  const analyserCtxRef = useRef<AudioContext | null>(null);
  const rafIdRef = useRef<number | null>(null);
  const timerIdRef = useRef<number | null>(null);

  const stopResources = useCallback(() => {
    if (rafIdRef.current !== null) {
      cancelAnimationFrame(rafIdRef.current);
      rafIdRef.current = null;
    }
    if (timerIdRef.current !== null) {
      window.clearInterval(timerIdRef.current);
      timerIdRef.current = null;
    }
    if (recognitionRef.current) {
      try {
        recognitionRef.current.onresult = null;
        recognitionRef.current.onerror = null;
        recognitionRef.current.onend = null;
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
      recognitionRef.current = null;
    }
    if (analyserCtxRef.current) {
      analyserCtxRef.current.close().catch(() => {});
      analyserCtxRef.current = null;
    }
    if (mediaStreamRef.current) {
      for (const track of mediaStreamRef.current.getTracks()) {
        track.stop();
      }
      mediaStreamRef.current = null;
    }
  }, []);

  const startRecording = useCallback(async () => {
    setError(null);
    finalSpeechTextRef.current = "";
    interimSpeechTextRef.current = "";
    setLiveTranscript("");
    setDurationSec(0);
    audioChunksRef.current = [];

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setError("Microphone access is not available in this browser.");
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;

      // Setup real-time audio meter bars
      try {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext })
            .webkitAudioContext;
        const audioCtx = new AudioCtx();
        analyserCtxRef.current = audioCtx;
        const source = audioCtx.createMediaStreamSource(stream);
        const analyser = audioCtx.createAnalyser();
        analyser.fftSize = 64;
        source.connect(analyser);
        const dataArray = new Uint8Array(analyser.frequencyBinCount);

        const updateLevels = () => {
          analyser.getByteFrequencyData(dataArray);
          const barCount = 7;
          const nextLevels: number[] = [];
          const step = Math.max(1, Math.floor(dataArray.length / barCount));
          for (let i = 0; i < barCount; i++) {
            const val = dataArray[i * step] ?? 0;
            nextLevels.push(Math.max(0.18, Math.min(1, val / 170)));
          }
          setLevels(nextLevels);
          rafIdRef.current = requestAnimationFrame(updateLevels);
        };
        rafIdRef.current = requestAnimationFrame(updateLevels);
      } catch {
        // Visualizer is optional; recording still proceeds
      }

      // Setup MediaRecorder for guaranteed Gemini 3.5 transcription fallback
      const preferredTypes = [
        "audio/webm;codecs=opus",
        "audio/webm",
        "audio/mp4",
        "audio/ogg",
      ];
      const supportedType =
        preferredTypes.find((t) =>
          typeof MediaRecorder !== "undefined" && MediaRecorder.isTypeSupported(t)
        ) || "";

      const recorder = supportedType
        ? new MediaRecorder(stream, { mimeType: supportedType })
        : new MediaRecorder(stream);

      mimeTypeRef.current = recorder.mimeType || supportedType || "audio/webm";
      recorder.ondataavailable = (evt) => {
        if (evt.data && evt.data.size > 0) {
          audioChunksRef.current.push(evt.data);
        }
      };
      recorder.start(250);
      mediaRecorderRef.current = recorder;

      // Simultaneously start Web Speech API if available for instant live transcript preview
      const SpeechRecCtor =
        (
          window as unknown as {
            SpeechRecognition?: new () => SpeechRecognitionLike;
            webkitSpeechRecognition?: new () => SpeechRecognitionLike;
          }
        ).SpeechRecognition ||
        (
          window as unknown as {
            webkitSpeechRecognition?: new () => SpeechRecognitionLike;
          }
        ).webkitSpeechRecognition;

      if (SpeechRecCtor) {
        try {
          const rec = new SpeechRecCtor();
          rec.continuous = true;
          rec.interimResults = true;
          rec.lang = "en-US";
          rec.onresult = (event) => {
            let finalText = "";
            let interimText = "";
            for (let i = 0; i < event.results.length; i++) {
              const result = event.results[i];
              const transcript = result[0]?.transcript ?? "";
              if (result.isFinal) {
                finalText += transcript + " ";
              } else {
                interimText += transcript;
              }
            }
            finalSpeechTextRef.current = finalText.trim();
            interimSpeechTextRef.current = interimText.trim();
            const combined = `${finalSpeechTextRef.current} ${interimSpeechTextRef.current}`.trim();
            setLiveTranscript(combined);
          };
          rec.onerror = () => {
            // Silently fall back to MediaRecorder + Gemini transcription on stop
          };
          rec.start();
          recognitionRef.current = rec;
        } catch {
          // Ignore browser speech errors; MediaRecorder is active
        }
      }

      const startedAt = Date.now();
      timerIdRef.current = window.setInterval(() => {
        setDurationSec(Math.floor((Date.now() - startedAt) / 1000));
      }, 250);

      setStatus("recording");
    } catch (err) {
      stopResources();
      const msg = err instanceof Error ? err.message : "";
      if (msg.toLowerCase().includes("denied") || msg.toLowerCase().includes("permission")) {
        setError("Microphone permission was denied. Please allow microphone access to speak your prompt.");
      } else {
        setError("Unable to access your microphone. Please check your audio input device.");
      }
      setStatus("idle");
    }
  }, [stopResources]);

  const stopRecording = useCallback(async (): Promise<string> => {
    if (status !== "recording") return "";

    // Stop live SpeechRecognition first
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
    }

    const recorder = mediaRecorderRef.current;
    const recordedBlob = await new Promise<Blob | null>((resolve) => {
      if (!recorder || recorder.state === "inactive") {
        resolve(
          audioChunksRef.current.length > 0
            ? new Blob(audioChunksRef.current, { type: mimeTypeRef.current })
            : null
        );
        return;
      }
      recorder.onstop = () => {
        const blob =
          audioChunksRef.current.length > 0
            ? new Blob(audioChunksRef.current, { type: mimeTypeRef.current })
            : null;
        resolve(blob);
      };
      recorder.stop();
    });

    mediaRecorderRef.current = null;
    stopResources();

    // Instant zero-latency path if Web Speech API captured clean text
    const browserCaptured = `${finalSpeechTextRef.current} ${interimSpeechTextRef.current}`.trim();
    if (browserCaptured.length > 0) {
      setStatus("idle");
      setLiveTranscript("");
      setDurationSec(0);
      return browserCaptured;
    }

    // Reliable Gemini 3.5 Transcribe path when browser SpeechRecognition isn't available
    if (!recordedBlob || recordedBlob.size < 400) {
      setStatus("idle");
      setLiveTranscript("");
      setDurationSec(0);
      setError("No speech was detected. Try speaking closer to the microphone.");
      return "";
    }

    setStatus("transcribing");
    try {
      const audioBase64 = await blobToBase64(recordedBlob);
      const response = await fetch("/api/transcribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          audioBase64,
          mimeType: mimeTypeRef.current,
        }),
      });
      const data = (await response.json()) as { text?: string; error?: string };
      if (!response.ok) {
        throw new Error(data.error || "Could not transcribe voice input.");
      }
      const transcript = (data.text || "").trim();
      if (!transcript) {
        setError("Could not catch any words. Please try speaking again.");
      }
      setStatus("idle");
      setLiveTranscript("");
      setDurationSec(0);
      return transcript;
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Voice transcription failed. Please try again."
      );
      setStatus("idle");
      setLiveTranscript("");
      setDurationSec(0);
      return "";
    }
  }, [status, stopResources]);

  const cancelRecording = useCallback(() => {
    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state !== "inactive") {
      try {
        recorder.onstop = null;
        recorder.stop();
      } catch {
        // ignore
      }
    }
    mediaRecorderRef.current = null;
    audioChunksRef.current = [];
    finalSpeechTextRef.current = "";
    interimSpeechTextRef.current = "";
    stopResources();
    setStatus("idle");
    setLiveTranscript("");
    setDurationSec(0);
  }, [stopResources]);

  const clearError = useCallback(() => setError(null), []);

  useEffect(() => {
    return () => {
      stopResources();
    };
  }, [stopResources]);

  return {
    status,
    liveTranscript,
    durationSec,
    levels,
    error,
    startRecording,
    stopRecording,
    cancelRecording,
    clearError,
  };
}

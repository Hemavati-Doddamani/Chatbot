import { useCallback, useEffect, useRef, useState } from "react";
import { VoiceEngineId } from "../types/story";
import { cleanVoiceText } from "../lib/storyParser";

export type NarratorStatus = "idle" | "loading" | "playing" | "paused";

interface UseStoryNarratorReturn {
  status: NarratorStatus;
  activeMessageId: string | null;
  activeExcerpt: string;
  voiceId: VoiceEngineId;
  speed: number;
  autoDictate: boolean;
  notice: string | null;
  setVoiceId: (v: VoiceEngineId) => void;
  setSpeed: (s: number) => void;
  setAutoDictate: (enabled: boolean) => void;
  speak: (messageId: string, text: string) => Promise<void>;
  pause: () => void;
  resume: () => void;
  stop: () => void;
  clearNotice: () => void;
}

const SAMPLE_RATE = 24000;

function base64ToInt16Array(base64: string): Int16Array {
  const binaryStr = window.atob(base64);
  const byteLength = binaryStr.length;
  // Ensure even byte count for 16-bit PCM
  const alignedLen = byteLength - (byteLength % 2);
  const bytes = new Uint8Array(alignedLen);
  for (let i = 0; i < alignedLen; i++) {
    bytes[i] = binaryStr.charCodeAt(i);
  }
  return new Int16Array(bytes.buffer);
}

export function useStoryNarrator(): UseStoryNarratorReturn {
  const [status, setStatus] = useState<NarratorStatus>("idle");
  const [activeMessageId, setActiveMessageId] = useState<string | null>(null);
  const [activeExcerpt, setActiveExcerpt] = useState<string>("");
  const [voiceId, setVoiceId] = useState<VoiceEngineId>("Kore");
  const [speed, setSpeed] = useState<number>(1.0);
  const [autoDictate, setAutoDictate] = useState<boolean>(false);
  const [notice, setNotice] = useState<string | null>(null);

  const abortControllerRef = useRef<AbortController | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const wavAudioRef = useRef<HTMLAudioElement | null>(null);
  const scheduledSourcesRef = useRef<AudioBufferSourceNode[]>([]);
  const nextStartTimeRef = useRef<number>(0);
  const streamFinishedRef = useRef<boolean>(false);
  const activeRunIdRef = useRef<number>(0);
  const usingBrowserTtsRef = useRef<boolean>(false);
  const studioTtsUnavailableRef = useRef<boolean>(false);
  const speedRef = useRef<number>(speed);

  useEffect(() => {
    speedRef.current = speed;
    if (wavAudioRef.current) {
      wavAudioRef.current.playbackRate = speed;
    }
  }, [speed]);

  const cleanupAudio = useCallback(() => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }

    if (wavAudioRef.current) {
      try {
        wavAudioRef.current.pause();
        wavAudioRef.current.onended = null;
        wavAudioRef.current.onerror = null;
        wavAudioRef.current.src = "";
      } catch {
        // ignore
      }
      wavAudioRef.current = null;
    }

    for (const src of scheduledSourcesRef.current) {
      try {
        src.onended = null;
        src.stop();
        src.disconnect();
      } catch {
        // Ignore already stopped sources
      }
    }
    scheduledSourcesRef.current = [];
    nextStartTimeRef.current = 0;
    streamFinishedRef.current = false;

    if (audioCtxRef.current) {
      const ctx = audioCtxRef.current;
      audioCtxRef.current = null;
      ctx.close().catch(() => {});
    }

    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    usingBrowserTtsRef.current = false;
  }, []);

  const stop = useCallback(() => {
    activeRunIdRef.current += 1;
    cleanupAudio();
    setStatus("idle");
    setActiveMessageId(null);
    setActiveExcerpt("");
  }, [cleanupAudio]);

  const speakWithBrowser = useCallback(
    (runId: number, messageId: string, cleanText: string) => {
      if (typeof window === "undefined" || !("speechSynthesis" in window)) {
        setStatus("idle");
        setActiveMessageId(null);
        setNotice("Speech playback is not supported in this browser.");
        return;
      }

      window.speechSynthesis.cancel();
      usingBrowserTtsRef.current = true;

      // Split into clean paragraph utterances to prevent Chrome long-text cutoffs
      const chunks = cleanText
        .split(/\n{2,}/)
        .map((c) => c.trim())
        .filter(Boolean);

      if (chunks.length === 0) {
        setStatus("idle");
        setActiveMessageId(null);
        return;
      }

      const voices = window.speechSynthesis.getVoices();
      const preferredVoice =
        voices.find(
          (v) =>
            v.lang.startsWith("en") &&
            (v.name.includes("Natural") ||
              v.name.includes("Google") ||
              v.name.includes("Samantha") ||
              v.name.includes("Daniel"))
        ) || voices.find((v) => v.lang.startsWith("en"));

      let index = 0;

      const speakNext = () => {
        if (activeRunIdRef.current !== runId) return;
        if (index >= chunks.length) {
          setStatus("idle");
          setActiveMessageId(null);
          setActiveExcerpt("");
          usingBrowserTtsRef.current = false;
          return;
        }

        const utterance = new SpeechSynthesisUtterance(chunks[index]);
        utterance.rate = speedRef.current;
        utterance.pitch = 1.0;
        if (preferredVoice) {
          utterance.voice = preferredVoice;
        }

        utterance.onstart = () => {
          if (activeRunIdRef.current === runId) {
            setStatus("playing");
          }
        };

        utterance.onend = () => {
          if (activeRunIdRef.current !== runId) return;
          index += 1;
          speakNext();
        };

        utterance.onerror = (event) => {
          if (activeRunIdRef.current !== runId) return;
          if (event.error !== "interrupted" && event.error !== "canceled") {
            setStatus("idle");
            setActiveMessageId(null);
            usingBrowserTtsRef.current = false;
          }
        };

        window.speechSynthesis.speak(utterance);
      };

      setActiveMessageId(messageId);
      setStatus("playing");
      speakNext();
    },
    []
  );

  const speak = useCallback(
    async (messageId: string, rawText: string) => {
      const cleanText = cleanVoiceText(rawText);
      if (!cleanText) return;

      // Toggle pause/resume if clicking the currently active message
      if (activeMessageId === messageId && status === "playing") {
        if (usingBrowserTtsRef.current && "speechSynthesis" in window) {
          window.speechSynthesis.pause();
        } else if (wavAudioRef.current) {
          wavAudioRef.current.pause();
        } else if (audioCtxRef.current && audioCtxRef.current.state === "running") {
          await audioCtxRef.current.suspend();
        }
        setStatus("paused");
        return;
      }

      if (activeMessageId === messageId && status === "paused") {
        if (usingBrowserTtsRef.current && "speechSynthesis" in window) {
          window.speechSynthesis.resume();
        } else if (wavAudioRef.current) {
          await wavAudioRef.current.play();
        } else if (audioCtxRef.current && audioCtxRef.current.state === "suspended") {
          await audioCtxRef.current.resume();
        }
        setStatus("playing");
        return;
      }

      // Stop any existing playback before starting new dictation
      activeRunIdRef.current += 1;
      const runId = activeRunIdRef.current;
      cleanupAudio();
      setNotice(null);

      const firstSentence =
        cleanText.split(/(?<=[.!?])\s+/)[0]?.slice(0, 72) || cleanText.slice(0, 72);
      setActiveExcerpt(firstSentence);
      setActiveMessageId(messageId);

      // Direct Browser Voice option (or instant session fallback if Studio Voice was unavailable)
      if (voiceId === "browser" || studioTtsUnavailableRef.current) {
        speakWithBrowser(runId, messageId, cleanText);
        return;
      }

      // Studio Voice: Streaming 24kHz PCM or WAV via /api/tts/stream (gemini-3.8-flash-lite-tts)
      setStatus("loading");
      const controller = new AbortController();
      abortControllerRef.current = controller;

      try {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext })
            .webkitAudioContext;
        const ctx = new AudioCtx({ sampleRate: SAMPLE_RATE });
        audioCtxRef.current = ctx;

        if (ctx.state === "suspended") {
          await ctx.resume();
        }

        const response = await fetch("/api/tts/stream", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            text: cleanText,
            voiceName: voiceId,
          }),
          signal: controller.signal,
        });

        if (!response.ok || !response.body) {
          throw new Error("Narrator stream unavailable");
        }

        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let sseBuffer = "";
        let startedPlaying = false;
        let playingWav = false;

        const schedulePcmChunk = (base64Pcm: string) => {
          if (activeRunIdRef.current !== runId || !audioCtxRef.current) return;
          const activeCtx = audioCtxRef.current;
          const int16 = base64ToInt16Array(base64Pcm);
          if (int16.length === 0) return;

          const float32 = new Float32Array(int16.length);
          for (let i = 0; i < int16.length; i++) {
            float32[i] = int16[i] / 32768;
          }

          const buffer = activeCtx.createBuffer(1, float32.length, SAMPLE_RATE);
          buffer.getChannelData(0).set(float32);

          const source = activeCtx.createBufferSource();
          source.buffer = buffer;
          source.playbackRate.value = speedRef.current;
          source.connect(activeCtx.destination);

          const now = activeCtx.currentTime;
          const startAt = Math.max(now + 0.03, nextStartTimeRef.current);
          source.start(startAt);
          const adjustedDuration = buffer.duration / speedRef.current;
          nextStartTimeRef.current = startAt + adjustedDuration;

          scheduledSourcesRef.current.push(source);
          source.onended = () => {
            scheduledSourcesRef.current = scheduledSourcesRef.current.filter(
              (s) => s !== source
            );
            if (
              activeRunIdRef.current === runId &&
              streamFinishedRef.current &&
              scheduledSourcesRef.current.length === 0
            ) {
              setStatus("idle");
              setActiveMessageId(null);
              setActiveExcerpt("");
              cleanupAudio();
            }
          };

          if (!startedPlaying) {
            startedPlaying = true;
            setStatus("playing");
          }
        };

        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          if (activeRunIdRef.current !== runId) return;

          sseBuffer += decoder.decode(value, { stream: true });
          const events = sseBuffer.split("\n\n");
          sseBuffer = events.pop() ?? "";

          for (const eventBlock of events) {
            const line = eventBlock
              .split("\n")
              .find((l) => l.startsWith("data: "));
            if (!line) continue;
            const jsonStr = line.slice(6);
            let parsed: { type?: string; data?: string; error?: string };
            try {
              parsed = JSON.parse(jsonStr);
            } catch {
              continue;
            }

            if (parsed.type === "audio" && parsed.data) {
              schedulePcmChunk(parsed.data);
            } else if (parsed.type === "wav" && parsed.data) {
              playingWav = true;
              startedPlaying = true;
              const wavEl = new Audio(`data:audio/wav;base64,${parsed.data}`);
              wavEl.playbackRate = speedRef.current;
              wavAudioRef.current = wavEl;
              wavEl.onended = () => {
                if (activeRunIdRef.current === runId) {
                  setStatus("idle");
                  setActiveMessageId(null);
                  setActiveExcerpt("");
                  cleanupAudio();
                }
              };
              wavEl.onerror = () => {
                if (activeRunIdRef.current === runId) {
                  cleanupAudio();
                  speakWithBrowser(runId, messageId, cleanText);
                }
              };
              await wavEl.play();
              setStatus("playing");
            } else if (parsed.type === "error") {
              throw new Error(parsed.error || "Studio narrator error");
            } else if (parsed.type === "done") {
              streamFinishedRef.current = true;
            }
          }
        }

        streamFinishedRef.current = true;

        if (!startedPlaying && activeRunIdRef.current === runId) {
          throw new Error("No studio audio received");
        }

        if (
          !playingWav &&
          activeRunIdRef.current === runId &&
          scheduledSourcesRef.current.length === 0
        ) {
          setStatus("idle");
          setActiveMessageId(null);
          setActiveExcerpt("");
          cleanupAudio();
        }
      } catch {
        if (controller.signal.aborted || activeRunIdRef.current !== runId) {
          return;
        }
        // Remember unavailability for this session so future dictations start in 0ms
        studioTtsUnavailableRef.current = true;
        cleanupAudio();
        setNotice("Using Device Voice for instant dictation.");
        speakWithBrowser(runId, messageId, cleanText);
      }
    },
    [activeMessageId, status, voiceId, cleanupAudio, speakWithBrowser]
  );

  const pause = useCallback(() => {
    if (status !== "playing") return;
    if (usingBrowserTtsRef.current && "speechSynthesis" in window) {
      window.speechSynthesis.pause();
    } else if (wavAudioRef.current) {
      wavAudioRef.current.pause();
    } else if (audioCtxRef.current && audioCtxRef.current.state === "running") {
      audioCtxRef.current.suspend().catch(() => {});
    }
    setStatus("paused");
  }, [status]);

  const resume = useCallback(() => {
    if (status !== "paused") return;
    if (usingBrowserTtsRef.current && "speechSynthesis" in window) {
      window.speechSynthesis.resume();
    } else if (wavAudioRef.current) {
      wavAudioRef.current.play().catch(() => {});
    } else if (audioCtxRef.current && audioCtxRef.current.state === "suspended") {
      audioCtxRef.current.resume().catch(() => {});
    }
    setStatus("playing");
  }, [status]);

  const clearNotice = useCallback(() => setNotice(null), []);

  useEffect(() => {
    return () => {
      cleanupAudio();
    };
  }, [cleanupAudio]);

  const handleSelectVoice = useCallback((v: VoiceEngineId) => {
    studioTtsUnavailableRef.current = false;
    setVoiceId(v);
  }, []);

  return {
    status,
    activeMessageId,
    activeExcerpt,
    voiceId,
    speed,
    autoDictate,
    notice,
    setVoiceId: handleSelectVoice,
    setSpeed,
    setAutoDictate,
    speak,
    pause,
    resume,
    stop,
    clearNotice,
  };
}

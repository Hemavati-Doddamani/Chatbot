import { KeyboardEvent, useEffect, useRef } from "react";
import { ArrowUp, Loader2, Mic, Square, X } from "lucide-react";
import { StoryMode } from "../types/story";
import { VoiceInputStatus } from "../hooks/useVoiceInput";

interface VoiceComposerProps {
  value: string;
  onChange: (value: string) => void;
  onSend: (text?: string) => void;
  disabled: boolean;
  currentMode: StoryMode;
  voiceStatus: VoiceInputStatus;
  liveTranscript: string;
  durationSec: number;
  levels: number[];
  voiceError: string | null;
  onStartVoice: () => void;
  onStopAndSendVoice: () => void;
  onStopAndInsertVoice: () => void;
  onCancelVoice: () => void;
  onDismissVoiceError: () => void;
}

function formatSeconds(sec: number): string {
  const mins = Math.floor(sec / 60);
  const rem = sec % 60;
  return `${mins}:${rem.toString().padStart(2, "0")}`;
}

export function VoiceComposer({
  value,
  onChange,
  onSend,
  disabled,
  currentMode,
  voiceStatus,
  liveTranscript,
  durationSec,
  levels,
  voiceError,
  onStartVoice,
  onStopAndSendVoice,
  onStopAndInsertVoice,
  onCancelVoice,
  onDismissVoiceError,
}: VoiceComposerProps) {
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 144)}px`;
  }, [value]);

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      if (!disabled && value.trim()) {
        onSend();
      }
    }
  };

  const placeholder =
    currentMode === "tell"
      ? "Speak or type a genre (1–15), or say Menu..."
      : currentMode === "interactive"
        ? "Speak or type A, B, C, or your own next move..."
        : currentMode === "create"
          ? "Tap the microphone or type any story idea, characters, or setting..."
          : "Tap the microphone or type 1, 2, 3, or Menu...";

  return (
    <div className="border-t border-zinc-200/80 bg-[#FAF9F7]/95 px-4 py-3 backdrop-blur-sm sm:px-6 sm:py-4 dark:border-zinc-800/80 dark:bg-[#111214]/95">
      <div className="mx-auto max-w-3xl">
        {/* Microphone Error Feedback */}
        {voiceError && (
          <div className="mb-2.5 flex items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2 text-xs text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300">
            <span>{voiceError}</span>
            <button
              type="button"
              onClick={onDismissVoiceError}
              aria-label="Dismiss microphone notice"
              className="shrink-0 rounded p-0.5 hover:bg-red-100 dark:hover:bg-red-900/50"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {/* Active Recording / Transcribing Bar */}
        {voiceStatus !== "idle" ? (
          <div className="flex flex-col gap-3 rounded-2xl border border-blue-600/40 bg-white px-4 py-3 shadow-xs dark:border-blue-500/50 dark:bg-[#17191E]">
            <div className="flex items-center justify-between gap-3">
              <div className="flex min-w-0 items-center gap-3">
                {voiceStatus === "recording" ? (
                  <div
                    className="flex h-6 items-center gap-[3px] shrink-0"
                    aria-hidden="true"
                  >
                    {levels.map((level, i) => (
                      <span
                        key={i}
                        className="w-[3px] rounded-full bg-red-600 transition-transform duration-75 dark:bg-red-500"
                        style={{
                          height: "20px",
                          transform: `scaleY(${level})`,
                        }}
                      />
                    ))}
                  </div>
                ) : (
                  <Loader2
                    className="h-4 w-4 shrink-0 animate-spin text-blue-600 dark:text-blue-400"
                    aria-hidden="true"
                  />
                )}

                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-xs font-medium text-[#111214] dark:text-zinc-100">
                    <span>
                      {voiceStatus === "recording"
                        ? "Listening to your voice prompt"
                        : "Transcribing voice prompt"}
                    </span>
                    {voiceStatus === "recording" && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums text-zinc-500 dark:text-zinc-400">
                          {formatSeconds(durationSec)}
                        </span>
                      </>
                    )}
                  </div>
                  {liveTranscript && (
                    <p className="mt-0.5 truncate text-sm text-zinc-600 dark:text-zinc-300">
                      &ldquo;{liveTranscript}&rdquo;
                    </p>
                  )}
                </div>
              </div>

              {voiceStatus === "recording" && (
                <div className="flex shrink-0 items-center gap-2">
                  <button
                    type="button"
                    onClick={onCancelVoice}
                    className="inline-flex h-10 items-center justify-center rounded-lg px-3 text-xs font-medium text-zinc-600 transition-colors hover:bg-zinc-100 hover:text-[#111214] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-blue-600 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={onStopAndInsertVoice}
                    className="hidden h-10 items-center gap-1.5 rounded-lg border border-zinc-200 px-3 text-xs font-medium text-[#111214] transition-colors hover:bg-zinc-50 whitespace-nowrap shrink-0 sm:inline-flex focus-visible:outline-2 focus-visible:outline-blue-600 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
                  >
                    <Square className="h-3 w-3" aria-hidden="true" />
                    Stop &amp; Edit
                  </button>
                  <button
                    type="button"
                    onClick={onStopAndSendVoice}
                    className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-blue-600 px-4 text-xs font-semibold text-white transition-colors hover:bg-blue-700 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
                  >
                    <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                    Send Voice
                  </button>
                </div>
              )}
            </div>
          </div>
        ) : (
          /* Standard Text + Microphone Composer */
          <div className="flex items-end gap-2 rounded-2xl border border-zinc-200/90 bg-white p-2 shadow-xs transition-colors focus-within:border-blue-600/60 dark:border-zinc-800 dark:bg-[#17191E] dark:focus-within:border-blue-500/70">
            <button
              type="button"
              disabled={disabled}
              onClick={onStartVoice}
              aria-label="Speak prompt using microphone"
              title="Speak your prompt"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-zinc-200/90 bg-[#FAF9F7] text-[#111214] transition-colors hover:border-blue-600/50 hover:bg-blue-50/60 hover:text-blue-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 disabled:cursor-not-allowed disabled:opacity-50 dark:border-zinc-700 dark:bg-[#111214] dark:text-zinc-200 dark:hover:border-blue-500 dark:hover:bg-blue-950/30 dark:hover:text-blue-300"
            >
              <Mic className="h-5 w-5" aria-hidden="true" />
            </button>

            <textarea
              ref={textareaRef}
              rows={1}
              value={value}
              onChange={(e) => onChange(e.target.value)}
              onKeyDown={handleKeyDown}
              disabled={disabled}
              placeholder={placeholder}
              aria-label="Type or dictate your storytelling prompt"
              className="max-h-36 min-h-[44px] flex-1 resize-none bg-transparent px-2 py-2.5 text-[15px] leading-relaxed text-[#111214] placeholder:text-zinc-400 focus:outline-none disabled:opacity-60 dark:text-zinc-100 dark:placeholder:text-zinc-500"
            />

            <button
              type="button"
              disabled={disabled || !value.trim()}
              onClick={() => onSend()}
              aria-label="Send message"
              className="inline-flex h-11 items-center justify-center gap-1.5 rounded-xl bg-[#111214] px-4 text-sm font-medium text-white transition-colors hover:bg-zinc-800 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 disabled:cursor-not-allowed disabled:opacity-40 dark:bg-blue-600 dark:hover:bg-blue-500"
            >
              {disabled ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <>
                  <span>Send</span>
                  <ArrowUp className="h-4 w-4" aria-hidden="true" />
                </>
              )}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

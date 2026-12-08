import { Loader2, Pause, Play, Square } from "lucide-react";
import { NarratorStatus } from "../hooks/useStoryNarrator";
import { NARRATOR_VOICES, VoiceEngineId } from "../types/story";

interface NarratorBarProps {
  status: NarratorStatus;
  excerpt: string;
  voiceId: VoiceEngineId;
  speed: number;
  notice: string | null;
  onPause: () => void;
  onResume: () => void;
  onStop: () => void;
  onDismissNotice: () => void;
}

export function NarratorBar({
  status,
  excerpt,
  voiceId,
  speed,
  notice,
  onPause,
  onResume,
  onStop,
  onDismissNotice,
}: NarratorBarProps) {
  if (status === "idle" && !notice) return null;

  const voiceLabel =
    NARRATOR_VOICES.find((v) => v.id === voiceId)?.label ?? "Kore";

  return (
    <div className="border-b border-zinc-200/80 bg-white/95 px-4 py-2.5 backdrop-blur-sm sm:px-6 dark:border-zinc-800/80 dark:bg-[#16181D]/95">
      <div className="mx-auto flex max-w-3xl items-center justify-between gap-4">
        <div className="flex min-w-0 items-center gap-3">
          {status === "loading" && (
            <Loader2
              className="h-4 w-4 shrink-0 animate-spin text-blue-600 dark:text-blue-400"
              aria-hidden="true"
            />
          )}

          {status === "playing" && (
            <div
              className="flex h-4 items-end gap-[2px] shrink-0"
              aria-hidden="true"
            >
              <span
                className="h-3.5 w-[2.5px] rounded-full bg-blue-600 animate-voice-bar dark:bg-blue-400"
                style={{ animationDelay: "0ms" }}
              />
              <span
                className="h-4 w-[2.5px] rounded-full bg-blue-600 animate-voice-bar dark:bg-blue-400"
                style={{ animationDelay: "180ms" }}
              />
              <span
                className="h-2.5 w-[2.5px] rounded-full bg-blue-600 animate-voice-bar dark:bg-blue-400"
                style={{ animationDelay: "320ms" }}
              />
              <span
                className="h-3.5 w-[2.5px] rounded-full bg-blue-600 animate-voice-bar dark:bg-blue-400"
                style={{ animationDelay: "120ms" }}
              />
            </div>
          )}

          {status === "paused" && (
            <Pause
              className="h-4 w-4 shrink-0 text-zinc-500 dark:text-zinc-400"
              aria-hidden="true"
            />
          )}

          <div className="min-w-0">
            {status !== "idle" ? (
              <>
                <div className="truncate font-serif text-sm text-[#111214] dark:text-zinc-100">
                  {excerpt || "Dictating story..."}
                </div>
                <div className="flex items-center gap-1.5 text-xs text-zinc-500 dark:text-zinc-400">
                  <span>
                    {status === "loading"
                      ? "Preparing narrator"
                      : status === "playing"
                        ? "Dictating now"
                        : "Paused"}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{voiceLabel}</span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">{speed}x</span>
                </div>
              </>
            ) : (
              <div className="text-xs text-zinc-600 dark:text-zinc-300">
                {notice}
              </div>
            )}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {status === "playing" && (
            <button
              type="button"
              onClick={onPause}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-zinc-200 px-3 text-xs font-medium text-[#111214] transition-colors hover:bg-zinc-100 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-blue-600 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
            >
              <Pause className="h-3.5 w-3.5" aria-hidden="true" />
              Pause
            </button>
          )}
          {status === "paused" && (
            <button
              type="button"
              onClick={onResume}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-blue-600 px-3 text-xs font-medium text-white transition-colors hover:bg-blue-700 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-blue-600"
            >
              <Play className="h-3.5 w-3.5" aria-hidden="true" />
              Resume
            </button>
          )}
          {status !== "idle" ? (
            <button
              type="button"
              onClick={onStop}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-zinc-200 px-3 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-100 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-blue-600 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
            >
              <Square className="h-3 w-3" aria-hidden="true" />
              Stop
            </button>
          ) : (
            <button
              type="button"
              onClick={onDismissNotice}
              className="rounded-md px-2 py-1 text-xs font-medium text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-200"
            >
              Dismiss
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

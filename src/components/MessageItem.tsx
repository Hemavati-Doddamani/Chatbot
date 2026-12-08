import { useState } from "react";
import {
  Check,
  Copy,
  Loader2,
  Pause,
  Play,
  Square,
  Volume2,
} from "lucide-react";
import {
  ChatMessage,
  CREATE_STORY_SPARKS,
  GENRES,
  STORY_MODES,
} from "../types/story";
import {
  modeDisplayLabel,
  parseInteractiveScene,
  splitCleanParagraphs,
} from "../lib/storyParser";
import { NarratorStatus } from "../hooks/useStoryNarrator";

interface MessageItemProps {
  message: ChatMessage;
  isLatest: boolean;
  isBusy: boolean;
  compact?: boolean;
  narratorStatus: NarratorStatus;
  activeNarratingId: string | null;
  onDictate: (messageId: string, text: string) => void;
  onStopDictate: () => void;
  onQuickSend: (text: string) => void;
}

export function MessageItem({
  message,
  isLatest,
  isBusy,
  compact = false,
  narratorStatus,
  activeNarratingId,
  onDictate,
  onStopDictate,
  onQuickSend,
}: MessageItemProps) {
  const [copied, setCopied] = useState(false);

  const isThisNarrating = activeNarratingId === message.id;
  const isPlaying = isThisNarrating && narratorStatus === "playing";
  const isPaused = isThisNarrating && narratorStatus === "paused";
  const isLoadingAudio = isThisNarrating && narratorStatus === "loading";

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(message.text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard unavailable
    }
  };

  if (message.role === "user") {
    return (
      <div className="flex justify-end">
        <div className="max-w-[82%] rounded-2xl bg-[#111214] px-4 py-3 text-[15px] leading-relaxed text-white sm:max-w-[70%] dark:bg-[#23262E] dark:text-zinc-100">
          {message.text}
        </div>
      </div>
    );
  }

  if (message.kind === "error") {
    return (
      <article className="rounded-xl border border-red-200 bg-red-50/70 px-5 py-4 text-sm text-red-800 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-200">
        <p className="font-medium">Unable to generate story</p>
        <p className="mt-1 leading-relaxed">{message.text}</p>
      </article>
    );
  }

  const interactiveParsed =
    message.kind === "interactive_scene" || message.mode === "interactive"
      ? parseInteractiveScene(message.text)
      : null;

  const showInteractiveChoices =
    interactiveParsed && interactiveParsed.choices.length >= 2;

  const paragraphs = showInteractiveChoices
    ? interactiveParsed.storyParagraphs
    : splitCleanParagraphs(message.text);

  const timestamp = new Date(message.createdAt).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });

  return (
    <article className="w-full border-b border-zinc-200/70 pb-7 last:border-b-0 dark:border-zinc-800/70">
      {/* Unboxed quiet metadata header */}
      <div className="mb-3 flex items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400">
        <span className="font-medium text-[#111214] dark:text-zinc-200">
          StorySphere
        </span>
        <span aria-hidden="true">·</span>
        <span>
          {message.genreLabel
            ? message.genreLabel
            : modeDisplayLabel(message.mode)}
        </span>
        <span aria-hidden="true">·</span>
        <span className="tabular-nums">{timestamp}</span>
      </div>

      {/* Special Rich Layout: Menu Mode */}
      {message.kind === "menu" ? (
        <div>
          <p className="font-serif text-[17px] leading-[1.7] text-[#111214] max-w-[66ch] dark:text-zinc-100">
            Welcome to StorySphere, where every voice sparks a new world. Choose how you would like our story to begin:
          </p>

          <div
            className={`mt-4 grid gap-2.5 ${
              compact ? "grid-cols-1" : "sm:grid-cols-3 sm:gap-3"
            }`}
          >
            {STORY_MODES.map((item) => (
              <button
                key={item.mode}
                type="button"
                disabled={isBusy}
                onClick={() => onQuickSend(item.title)}
                className="group flex flex-col justify-between rounded-xl border border-zinc-200/90 bg-white p-3.5 text-left transition-all duration-150 hover:border-blue-600/50 hover:shadow-xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 disabled:cursor-not-allowed disabled:opacity-60 dark:border-zinc-800 dark:bg-[#17191E] dark:hover:border-blue-500/60"
              >
                <div>
                  <span className="text-xs font-semibold tabular-nums text-blue-600 dark:text-blue-400">
                    0{item.number}.
                  </span>
                  <h3 className="mt-1 font-serif text-[15px] font-semibold text-[#111214] transition-colors group-hover:text-blue-600 dark:text-zinc-100 dark:group-hover:text-blue-400">
                    {item.title}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
                    {item.description}
                  </p>
                </div>
              </button>
            ))}
          </div>

          <p className="mt-4 text-xs text-zinc-500 dark:text-zinc-400">
            Select a mode above, type a number (1–3), or tap the microphone to speak your choice. Say &ldquo;Menu&rdquo; anytime to return here.
          </p>
        </div>
      ) : message.kind === "genre_picker" ? (
        /* Special Rich Layout: Mode 1 — 15 Exact Numbered Genres */
        <div>
          <p className="font-serif text-[17px] leading-[1.7] text-[#111214] max-w-[66ch] dark:text-zinc-100">
            Wonderful! Pick any of these 15 genres—by clicking, typing its number or name, or speaking into your microphone—and I will tell you a complete story right away.
          </p>

          <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-3">
            {GENRES.map((genre) => (
              <button
                key={genre.number}
                type="button"
                disabled={isBusy}
                onClick={() => onQuickSend(`${genre.number}. ${genre.name}`)}
                className="flex min-h-[44px] items-center gap-2.5 rounded-lg border border-zinc-200/90 bg-white px-3.5 py-2.5 text-left text-sm text-[#111214] transition-colors duration-150 hover:border-blue-600/60 hover:bg-blue-50/40 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-blue-600 disabled:cursor-not-allowed disabled:opacity-60 dark:border-zinc-800 dark:bg-[#17191E] dark:text-zinc-100 dark:hover:border-blue-500/60 dark:hover:bg-blue-950/20"
              >
                <span className="w-5 shrink-0 text-xs font-semibold tabular-nums text-zinc-400 dark:text-zinc-500">
                  {genre.number}.
                </span>
                <span className="truncate font-medium">{genre.name}</span>
              </button>
            ))}
          </div>
        </div>
      ) : message.kind === "create_prompt" ? (
        /* Special Rich Layout: Mode 3 — Create Your Own Story */
        <div>
          <p className="font-serif text-[17px] leading-[1.75] text-[#111214] max-w-[66ch] dark:text-zinc-100">
            {message.text}
          </p>
          {isLatest && (
            <div className="mt-4">
              <p className="mb-2 text-xs font-medium text-zinc-500 dark:text-zinc-400">
                Or try a starting spark
              </p>
              <div className="flex flex-col gap-2">
                {CREATE_STORY_SPARKS.map((spark) => (
                  <button
                    key={spark}
                    type="button"
                    disabled={isBusy}
                    onClick={() => onQuickSend(spark)}
                    className="rounded-lg border border-zinc-200/90 bg-white px-3.5 py-2.5 text-left text-sm text-zinc-700 transition-colors hover:border-blue-600/50 hover:text-[#111214] focus-visible:outline-2 focus-visible:outline-blue-600 disabled:opacity-60 dark:border-zinc-800 dark:bg-[#17191E] dark:text-zinc-300 dark:hover:border-blue-500/60 dark:hover:text-white"
                  >
                    &ldquo;{spark}&rdquo;
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      ) : (
        /* Standard Story Prose or Mode 2 Interactive Scene */
        <div>
          <div className="space-y-4 font-serif text-[17px] leading-[1.8] tracking-[0.005em] text-[#111214] max-w-[66ch] dark:text-zinc-100 dark:tracking-[0.01em]">
            {paragraphs.length > 0 ? (
              paragraphs.map((para, idx) => <p key={idx}>{para}</p>)
            ) : message.isStreaming ? (
              <p className="text-zinc-500 dark:text-zinc-400">
                Weaving your story...
              </p>
            ) : null}
          </div>

          {/* Mode 2 Interactive Choices */}
          {showInteractiveChoices && interactiveParsed && (
            <div className="mt-6 max-w-[66ch]">
              <p className="font-serif text-[17px] font-semibold text-[#111214] dark:text-white">
                {interactiveParsed.questionLine || "What will you do in this case?"}
              </p>
              <div className="mt-3 space-y-2.5">
                {interactiveParsed.choices.map((choice) => (
                  <button
                    key={choice.letter}
                    type="button"
                    disabled={!isLatest || isBusy || message.isStreaming}
                    onClick={() =>
                      onQuickSend(`${choice.letter}. ${choice.text}`)
                    }
                    className={`flex min-h-[46px] w-full items-start gap-3 rounded-xl border px-4 py-3 text-left text-sm leading-relaxed transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 ${
                      isLatest && !isBusy && !message.isStreaming
                        ? "border-zinc-200/90 bg-white text-[#111214] hover:border-blue-600 hover:bg-blue-50/40 dark:border-zinc-800 dark:bg-[#17191E] dark:text-zinc-100 dark:hover:border-blue-500 dark:hover:bg-blue-950/20"
                        : "cursor-default border-zinc-200/60 bg-zinc-50/60 text-zinc-500 dark:border-zinc-800/60 dark:bg-[#14161A] dark:text-zinc-400"
                    }`}
                  >
                    <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-blue-600/10 text-xs font-semibold text-blue-700 dark:bg-blue-500/20 dark:text-blue-300">
                      {choice.letter}
                    </span>
                    <span>{choice.text}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Clean Unboxed Action Footer: Dictate / Pause / Stop & Copy */}
      {!message.isStreaming && message.text.trim().length > 0 && (
        <div className="mt-5 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => onDictate(message.id, message.text)}
            className={`inline-flex h-9 items-center gap-2 rounded-lg border px-3.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 ${
              isPlaying || isLoadingAudio
                ? "border-blue-600/40 bg-blue-600/10 text-blue-700 dark:border-blue-500/50 dark:bg-blue-500/15 dark:text-blue-300"
                : "border-zinc-200/90 bg-white text-[#111214] hover:border-zinc-300 hover:bg-zinc-50 dark:border-zinc-800 dark:bg-[#17191E] dark:text-zinc-200 dark:hover:border-zinc-700 dark:hover:bg-zinc-800"
            }`}
          >
            {isLoadingAudio ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                Preparing voice
              </>
            ) : isPlaying ? (
              <>
                <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                Pause dictation
              </>
            ) : isPaused ? (
              <>
                <Play className="h-3.5 w-3.5" aria-hidden="true" />
                Resume dictation
              </>
            ) : (
              <>
                <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                Dictate story
              </>
            )}
          </button>

          {(isPlaying || isPaused || isLoadingAudio) && (
            <button
              type="button"
              onClick={onStopDictate}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-zinc-600 transition-colors hover:bg-zinc-200/60 hover:text-[#111214] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-blue-600 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
            >
              <Square className="h-3 w-3" aria-hidden="true" />
              Stop
            </button>
          )}

          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-zinc-500 transition-colors hover:bg-zinc-200/60 hover:text-[#111214] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-blue-600 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                Copied
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                Copy text
              </>
            )}
          </button>

          {message.kind === "story" && isLatest && !isBusy && (
            <button
              type="button"
              onClick={() => onQuickSend("Menu")}
              className="inline-flex h-9 items-center rounded-lg px-2.5 text-xs font-medium text-blue-600 transition-colors hover:bg-blue-50 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-blue-600 dark:text-blue-400 dark:hover:bg-blue-950/40"
            >
              Back to Menu
            </button>
          )}
        </div>
      )}
    </article>
  );
}

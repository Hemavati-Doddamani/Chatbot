import { useState } from "react";
import { ArrowRight, BookOpen, Moon, Sun } from "lucide-react";
import {
  FRONT_SCREEN_ARTWORK,
  SavedSession,
  STORY_MODES,
  StoryMode,
} from "../types/story";

interface FrontScreenProps {
  isDark: boolean;
  onToggleTheme: (dark: boolean) => void;
  onSelectMode: (mode: StoryMode, command: string) => void;
  onOpenChat: () => void;
  recentSession?: SavedSession;
  onResumeSession: (id: string) => void;
}

export function FrontScreen({
  isDark,
  onToggleTheme,
  onSelectMode,
  onOpenChat,
  recentSession,
  onResumeSession,
}: FrontScreenProps) {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <main className="flex-1 overflow-y-auto px-5 py-6 sm:px-8 sm:py-8">
      <div className="mx-auto max-w-[1280px]">
        {/* Consistent Signature Story Visual */}
        <section className="relative overflow-hidden rounded-2xl border border-zinc-200/90 bg-[#141926] dark:border-zinc-800">
          <div className="relative aspect-[16/10] w-full sm:aspect-[16/8.6] lg:aspect-[16/7.6]">
            {!imgFailed ? (
              <img
                src={FRONT_SCREEN_ARTWORK.src}
                alt={FRONT_SCREEN_ARTWORK.alt}
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className="h-full w-full object-cover object-center"
              />
            ) : (
              <div className="flex h-full w-full flex-col items-center justify-center gap-3 bg-gradient-to-br from-[#161B2E] via-[#1E2742] to-[#111214] p-8 text-center text-white">
                <BookOpen className="h-10 w-10 text-blue-300" aria-hidden="true" />
                <span className="font-serif text-xl font-medium">
                  {FRONT_SCREEN_ARTWORK.title}
                </span>
              </div>
            )}

            {/* Measured contrast scrim for crisp editorial legibility */}
            <div
              className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0B0E14]/90 via-[#0B0E14]/35 to-transparent"
              aria-hidden="true"
            />

            {/* Story Legend Overlay */}
            <div className="absolute inset-x-0 bottom-0 p-5 sm:p-8 lg:p-10">
              <div className="max-w-2xl">
                <p className="text-xs font-medium tracking-wide text-zinc-200/90 sm:text-sm">
                  {FRONT_SCREEN_ARTWORK.title} · StorySphere
                </p>
                <h1 className="mt-2 font-serif text-[clamp(1.65rem,3.4vw,3rem)] font-semibold leading-[1.12] tracking-tight text-white">
                  Every lantern holds a story waiting for your voice.
                </h1>
                <p className="mt-3 max-w-xl text-sm leading-relaxed text-zinc-200/90 sm:text-[15px]">
                  Tap the StorySphere icon in the bottom corner to begin—choose from 15 genres, step into an interactive adventure, or speak your own tale aloud.
                </p>

                <div className="mt-5 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={onOpenChat}
                    className="inline-flex h-11 items-center gap-2 rounded-lg bg-white px-5 text-sm font-semibold text-[#111214] transition-colors hover:bg-zinc-100 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-400"
                  >
                    <span>Start a Story</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </button>

                  {recentSession && (
                    <button
                      type="button"
                      onClick={() => onResumeSession(recentSession.id)}
                      className="inline-flex h-11 items-center rounded-lg border border-white/30 bg-black/30 px-4 text-sm font-medium text-white backdrop-blur-xs transition-colors hover:bg-black/50 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                    >
                      Continue last story
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Three Storytelling Worlds */}
        <section
          aria-label="Storytelling modes"
          className="mt-8 grid gap-4 md:grid-cols-3"
        >
          {STORY_MODES.map((item) => (
            <button
              key={item.mode}
              type="button"
              onClick={() => onSelectMode(item.mode, item.title)}
              className="group flex flex-col justify-between rounded-xl border border-zinc-200/90 bg-white p-5 text-left transition-all duration-150 hover:border-blue-600/50 hover:shadow-xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:border-zinc-800 dark:bg-[#17191E] dark:hover:border-blue-500/60"
            >
              <div>
                <span className="text-xs font-semibold tabular-nums text-blue-600 dark:text-blue-400">
                  0{item.number}.
                </span>
                <h2 className="mt-2 font-serif text-lg font-semibold text-[#111214] transition-colors group-hover:text-blue-600 dark:text-zinc-100 dark:group-hover:text-blue-400">
                  {item.title}
                </h2>
                <p className="mt-1.5 text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">
                  {item.description}
                </p>
              </div>
              <div className="mt-4 inline-flex items-center gap-1.5 text-xs font-medium text-zinc-500 transition-colors group-hover:text-blue-600 dark:text-zinc-400 dark:group-hover:text-blue-400">
                <span>Open in StorySphere</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </div>
            </button>
          ))}
        </section>

        {/* Quiet Editorial Footer Strip with Paper / Night Theme Switch */}
        <footer className="mt-8 flex flex-wrap items-center justify-between gap-4 border-t border-zinc-200/80 pt-5 pb-16 text-xs text-zinc-500 sm:pb-6 dark:border-zinc-800/80 dark:text-zinc-400">
          <div className="flex flex-wrap items-center gap-2">
            <span>15 Curated Genres</span>
            <span aria-hidden="true">·</span>
            <span>Microphone Voice Prompts</span>
            <span aria-hidden="true">·</span>
            <span>Live Story Dictation</span>
          </div>

          <div className="inline-flex items-center gap-1 rounded-lg bg-[#EFEFED] p-1 dark:bg-[#191B1F]">
            <button
              type="button"
              onClick={() => onToggleTheme(false)}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-blue-600 ${
                !isDark
                  ? "bg-white text-[#111214] shadow-xs dark:bg-zinc-800 dark:text-white"
                  : "text-zinc-600 hover:text-[#111214] dark:text-zinc-400 dark:hover:text-zinc-200"
              }`}
            >
              <Sun className="h-3.5 w-3.5" aria-hidden="true" />
              Paper
            </button>
            <button
              type="button"
              onClick={() => onToggleTheme(true)}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-blue-600 ${
                isDark
                  ? "bg-white text-[#111214] shadow-xs dark:bg-zinc-800 dark:text-white"
                  : "text-zinc-600 hover:text-[#111214] dark:text-zinc-400 dark:hover:text-zinc-200"
              }`}
            >
              <Moon className="h-3.5 w-3.5" aria-hidden="true" />
              Night
            </button>
          </div>
        </footer>
      </div>
    </main>
  );
}

import { useState } from "react";
import { BookOpen, Moon, Sun, Trash2, Volume2, X } from "lucide-react";
import {
  MODE_ARTWORK,
  NARRATOR_VOICES,
  PLAYBACK_SPEEDS,
  SavedSession,
  StoryMode,
  VoiceEngineId,
} from "../types/story";
import { modeDisplayLabel } from "../lib/storyParser";

interface StudioSidebarProps {
  currentMode: StoryMode;
  autoDictate: boolean;
  onToggleAutoDictate: (next: boolean) => void;
  voiceId: VoiceEngineId;
  onSelectVoice: (voice: VoiceEngineId) => void;
  speed: number;
  onSelectSpeed: (speed: number) => void;
  isDark: boolean;
  onToggleTheme: (dark: boolean) => void;
  sessions: SavedSession[];
  activeSessionId: string;
  onLoadSession: (id: string) => void;
  onDeleteSession: (id: string) => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export function StudioSidebar({
  currentMode,
  autoDictate,
  onToggleAutoDictate,
  voiceId,
  onSelectVoice,
  speed,
  onSelectSpeed,
  isDark,
  onToggleTheme,
  sessions,
  activeSessionId,
  onLoadSession,
  onDeleteSession,
  mobileOpen,
  onCloseMobile,
}: StudioSidebarProps) {
  const [imgFailed, setImgFailed] = useState<Record<string, boolean>>({});
  const artwork = MODE_ARTWORK[currentMode];
  const hasFailed = !!imgFailed[artwork.src];

  const railContent = (
    <div className="flex h-full flex-col overflow-y-auto px-5 py-6">
      {/* Mobile Drawer Header */}
      <div className="mb-5 flex items-center justify-between lg:hidden">
        <span className="font-serif text-base font-semibold text-[#111214] dark:text-[#F4F4F5]">
          Voice &amp; Archive
        </span>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close studio panel"
          className="flex h-10 w-10 items-center justify-center rounded-lg text-zinc-600 transition-colors hover:bg-zinc-200/70 hover:text-[#111214] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Editorial Cover Artwork */}
      <figure className="mb-7">
        <div className="relative aspect-[4/3] w-full overflow-hidden rounded-xl border border-zinc-200/90 bg-[#F2F2F0] dark:border-zinc-800 dark:bg-[#191B1F]">
          {!hasFailed ? (
            <img
              key={artwork.src}
              src={artwork.src}
              alt={artwork.alt}
              referrerPolicy="no-referrer"
              onError={() =>
                setImgFailed((prev) => ({ ...prev, [artwork.src]: true }))
              }
              className="h-full w-full object-cover transition-opacity duration-200"
            />
          ) : (
            <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-gradient-to-br from-zinc-100 to-zinc-200/70 p-4 text-center dark:from-zinc-900 dark:to-zinc-800">
              <BookOpen className="h-6 w-6 text-zinc-500 dark:text-zinc-400" />
              <span className="font-serif text-sm font-medium text-zinc-700 dark:text-zinc-300">
                {artwork.caption}
              </span>
            </div>
          )}
        </div>
        <figcaption className="mt-2.5 flex items-center justify-between text-xs text-zinc-500 dark:text-zinc-400">
          <span>{artwork.caption}</span>
          <span aria-hidden="true">·</span>
          <span>{modeDisplayLabel(currentMode)}</span>
        </figcaption>
      </figure>

      {/* Voice Dictation Studio */}
      <section className="border-t border-zinc-200/80 pt-5 dark:border-zinc-800/80">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-[#111214] dark:text-[#F4F4F5]">
            Story Dictation
          </h2>
          <Volume2
            className="h-4 w-4 text-zinc-500 dark:text-zinc-400"
            aria-hidden="true"
          />
        </div>

        {/* Auto-Dictate Switch */}
        <div className="mb-5 flex items-center justify-between gap-3">
          <div>
            <label
              htmlFor="auto-dictate-toggle"
              className="block text-sm font-medium text-[#111214] dark:text-zinc-200"
            >
              Auto-dictate replies
            </label>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Read each new story aloud automatically
            </p>
          </div>
          <button
            id="auto-dictate-toggle"
            type="button"
            role="switch"
            aria-checked={autoDictate}
            onClick={() => onToggleAutoDictate(!autoDictate)}
            className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 ${
              autoDictate
                ? "bg-blue-600"
                : "bg-zinc-300 dark:bg-zinc-700"
            }`}
          >
            <span
              className={`inline-block h-4 w-4 rounded-full bg-white shadow-sm transition-transform duration-200 ${
                autoDictate ? "translate-x-6" : "translate-x-1"
              }`}
            />
          </button>
        </div>

        {/* Narrator Voice Picker */}
        <div className="mb-5">
          <label
            htmlFor="narrator-voice-select"
            className="mb-1.5 block text-xs font-medium text-zinc-600 dark:text-zinc-400"
          >
            Narrator voice
          </label>
          <select
            id="narrator-voice-select"
            value={voiceId}
            onChange={(e) => onSelectVoice(e.target.value as VoiceEngineId)}
            className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2.5 text-sm text-[#111214] transition-colors hover:border-zinc-300 focus:border-blue-600 focus:outline-none dark:border-zinc-800 dark:bg-[#191B1F] dark:text-zinc-100 dark:hover:border-zinc-700"
          >
            {NARRATOR_VOICES.map((voice) => (
              <option key={voice.id} value={voice.id}>
                {voice.label} — {voice.tone}
              </option>
            ))}
          </select>
        </div>

        {/* Speed Segmented Control */}
        <div className="mb-5">
          <span className="mb-1.5 block text-xs font-medium text-zinc-600 dark:text-zinc-400">
            Reading pace
          </span>
          <div className="grid grid-cols-4 gap-1 rounded-lg bg-[#EFEFED] p-1 dark:bg-[#191B1F]">
            {PLAYBACK_SPEEDS.map((option) => {
              const active = speed === option;
              return (
                <button
                  key={option}
                  type="button"
                  onClick={() => onSelectSpeed(option)}
                  className={`rounded-md py-1.5 text-xs font-medium tabular-nums transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-blue-600 ${
                    active
                      ? "bg-white text-[#111214] shadow-xs dark:bg-zinc-800 dark:text-white"
                      : "text-zinc-600 hover:text-[#111214] dark:text-zinc-400 dark:hover:text-zinc-200"
                  }`}
                >
                  {option}x
                </button>
              );
            })}
          </div>
        </div>

        {/* Reading Theme Switch */}
        <div>
          <span className="mb-1.5 block text-xs font-medium text-zinc-600 dark:text-zinc-400">
            Reading appearance
          </span>
          <div className="grid grid-cols-2 gap-1 rounded-lg bg-[#EFEFED] p-1 dark:bg-[#191B1F]">
            <button
              type="button"
              onClick={() => onToggleTheme(false)}
              className={`flex items-center justify-center gap-1.5 rounded-md py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-blue-600 ${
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
              className={`flex items-center justify-center gap-1.5 rounded-md py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-blue-600 ${
                isDark
                  ? "bg-white text-[#111214] shadow-xs dark:bg-zinc-800 dark:text-white"
                  : "text-zinc-600 hover:text-[#111214] dark:text-zinc-400 dark:hover:text-zinc-200"
              }`}
            >
              <Moon className="h-3.5 w-3.5" aria-hidden="true" />
              Night
            </button>
          </div>
        </div>
      </section>

      {/* Saved Stories Archive */}
      <section className="mt-6 border-t border-zinc-200/80 pt-5 dark:border-zinc-800/80">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-[#111214] dark:text-[#F4F4F5]">
            Recent Stories
          </h2>
          <span className="text-xs tabular-nums text-zinc-500 dark:text-zinc-400">
            {sessions.length}
          </span>
        </div>

        {sessions.length === 0 ? (
          <p className="text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">
            Stories you explore appear here so you can return and listen again anytime.
          </p>
        ) : (
          <ul className="space-y-1">
            {sessions.map((session) => {
              const isCurrent = session.id === activeSessionId;
              return (
                <li
                  key={session.id}
                  className={`group flex items-center justify-between gap-2 rounded-lg px-2.5 py-2 transition-colors ${
                    isCurrent
                      ? "bg-[#EFEFED] text-[#111214] dark:bg-[#191B1F] dark:text-white"
                      : "text-zinc-700 hover:bg-zinc-200/50 dark:text-zinc-300 dark:hover:bg-zinc-800/60"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      onLoadSession(session.id);
                      onCloseMobile();
                    }}
                    className="min-w-0 flex-1 text-left focus-visible:outline-2 focus-visible:outline-blue-600"
                  >
                    <div className="truncate text-xs font-medium">
                      {session.title}
                    </div>
                    <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-zinc-500 dark:text-zinc-400">
                      <span>{modeDisplayLabel(session.mode)}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">
                        {new Date(session.updatedAt).toLocaleTimeString([], {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </span>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteSession(session.id)}
                    aria-label={`Delete ${session.title}`}
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-zinc-400 opacity-0 transition-opacity hover:bg-zinc-200/80 hover:text-zinc-700 focus-visible:opacity-100 group-hover:opacity-100 dark:hover:bg-zinc-700 dark:hover:text-zinc-200"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );

  return (
    <>
      {/* Desktop Rail */}
      <aside className="hidden w-[296px] shrink-0 border-r border-zinc-200/80 bg-[#F5F4F1] lg:block dark:border-zinc-800/80 dark:bg-[#14161A]">
        {railContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/40 backdrop-blur-[1px]"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 h-full w-[300px] max-w-[85vw] border-r border-zinc-200 bg-[#F5F4F1] shadow-xl dark:border-zinc-800 dark:bg-[#14161A]">
            {railContent}
          </aside>
        </div>
      )}
    </>
  );
}

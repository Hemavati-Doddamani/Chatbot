import { useCallback, useEffect, useRef, useState } from "react";
import {
  Maximize2,
  MessageSquareText,
  Minimize2,
  SlidersHorizontal,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import {
  ChatMessage,
  INITIAL_WELCOME_TEXT,
  NARRATOR_VOICES,
  SavedSession,
  StoryMode,
  VoiceEngineId,
} from "./types/story";
import {
  cleanVoiceText,
  detectGenreFromUserMessage,
  detectMessageKind,
  modeDisplayLabel,
} from "./lib/storyParser";
import { useStoryNarrator } from "./hooks/useStoryNarrator";
import { useVoiceInput } from "./hooks/useVoiceInput";
import { FrontScreen } from "./components/FrontScreen";
import { StudioSidebar } from "./components/StudioSidebar";
import { NarratorBar } from "./components/NarratorBar";
import { MessageItem } from "./components/MessageItem";
import { VoiceComposer } from "./components/VoiceComposer";

const STORAGE_SESSIONS_KEY = "storysphere_sessions_v1";
const STORAGE_THEME_KEY = "storysphere_theme_v1";

type ChatViewMode = "closed" | "panel" | "full";

function createId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function createWelcomeMessage(): ChatMessage {
  return {
    id: createId(),
    role: "model",
    text: INITIAL_WELCOME_TEXT,
    mode: "menu",
    kind: "menu",
    createdAt: Date.now(),
  };
}

function deriveSessionTitle(messages: ChatMessage[]): string {
  const firstUser = messages.find((m) => m.role === "user");
  if (!firstUser) return "Untitled Story";
  const cleaned = firstUser.text.trim().replace(/\s+/g, " ");
  return cleaned.length > 42 ? `${cleaned.slice(0, 42)}...` : cleaned;
}

export default function App() {
  const [isDark, setIsDark] = useState<boolean>(() => {
    try {
      return localStorage.getItem(STORAGE_THEME_KEY) === "dark";
    } catch {
      return false;
    }
  });

  const [sessions, setSessions] = useState<SavedSession[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_SESSIONS_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw) as SavedSession[];
      return Array.isArray(parsed) ? parsed.slice(0, 15) : [];
    } catch {
      return [];
    }
  });

  // App always opens on the FrontScreen with the consistent story visual and small bottom chatbot icon
  const [chatView, setChatView] = useState<ChatViewMode>("closed");
  const [sessionId, setSessionId] = useState<string>(() => createId());
  const [messages, setMessages] = useState<ChatMessage[]>(() => [
    createWelcomeMessage(),
  ]);
  const [currentMode, setCurrentMode] = useState<StoryMode>("menu");
  const [inputValue, setInputValue] = useState<string>("");
  const [isStreaming, setIsStreaming] = useState<boolean>(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState<boolean>(false);

  const narrator = useStoryNarrator();
  const voiceInput = useVoiceInput();

  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const activeStreamAbortRef = useRef<AbortController | null>(null);
  const autoDictateRef = useRef<boolean>(narrator.autoDictate);
  const speakRef = useRef(narrator.speak);

  useEffect(() => {
    autoDictateRef.current = narrator.autoDictate;
  }, [narrator.autoDictate]);

  useEffect(() => {
    speakRef.current = narrator.speak;
  }, [narrator.speak]);

  useEffect(() => {
    const root = document.documentElement;
    if (isDark) {
      root.classList.add("dark");
    } else {
      root.classList.remove("dark");
    }
    try {
      localStorage.setItem(STORAGE_THEME_KEY, isDark ? "dark" : "light");
    } catch {
      // Ignore storage errors
    }
  }, [isDark]);

  // Persist active conversation to session archive once the user starts chatting
  useEffect(() => {
    const hasUserTurn = messages.some((m) => m.role === "user");
    const hasActiveStream = messages.some((m) => m.isStreaming);
    if (!hasUserTurn || hasActiveStream) return;

    setSessions((prev) => {
      const updated: SavedSession = {
        id: sessionId,
        title: deriveSessionTitle(messages),
        mode: currentMode,
        updatedAt: Date.now(),
        messages,
      };
      const filtered = prev.filter((s) => s.id !== sessionId);
      const next = [updated, ...filtered].slice(0, 15);
      try {
        localStorage.setItem(STORAGE_SESSIONS_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }, [messages, sessionId, currentMode]);

  useEffect(() => {
    if (chatView !== "closed") {
      messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, chatView]);

  const sendMessage = useCallback(
    async (explicitText?: string) => {
      const text = (explicitText ?? inputValue).trim();
      if (!text || isStreaming) return;

      // Ensure chatbot is open whenever a prompt or mode command is triggered
      setChatView((prev) => (prev === "closed" ? "panel" : prev));

      narrator.stop();
      setInputValue("");
      setIsStreaming(true);

      const userMsg: ChatMessage = {
        id: createId(),
        role: "user",
        text,
        mode: currentMode,
        createdAt: Date.now(),
      };

      const assistantId = createId();
      const matchedGenre =
        currentMode === "tell" ? detectGenreFromUserMessage(text) : undefined;

      const placeholderAssistant: ChatMessage = {
        id: assistantId,
        role: "model",
        text: "",
        mode: currentMode,
        genreLabel: matchedGenre,
        createdAt: Date.now(),
        isStreaming: true,
      };

      const historyPayload = messages
        .filter((m) => m.kind !== "error" && m.text.trim().length > 0)
        .slice(-12)
        .map((m) => ({ role: m.role, text: m.text }));

      setMessages((prev) => [...prev, userMsg, placeholderAssistant]);

      const controller = new AbortController();
      activeStreamAbortRef.current = controller;

      let accumulated = "";
      let resolvedMode: StoryMode = currentMode;

      try {
        const response = await fetch("/api/chat/stream", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            history: historyPayload,
            message: text,
            mode: currentMode,
          }),
          signal: controller.signal,
        });

        if (!response.ok || !response.body) {
          let errMsg = "Unable to connect to StorySphere right now.";
          try {
            const errJson = (await response.json()) as { error?: string };
            if (errJson.error) errMsg = errJson.error;
          } catch {
            // Use fallback message
          }
          throw new Error(errMsg);
        }

        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";

        while (true) {
          const { value, done } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const events = buffer.split("\n\n");
          buffer = events.pop() ?? "";

          for (const block of events) {
            const line = block.split("\n").find((l) => l.startsWith("data: "));
            if (!line) continue;

            let eventData: {
              type?: string;
              text?: string;
              mode?: StoryMode;
              error?: string;
            };
            try {
              eventData = JSON.parse(line.slice(6));
            } catch {
              continue;
            }

            if (eventData.type === "meta" && eventData.mode) {
              resolvedMode = eventData.mode;
              setCurrentMode(eventData.mode);
            } else if (eventData.type === "chunk" && eventData.text) {
              accumulated += eventData.text;
              const currentText = cleanVoiceText(accumulated);
              const detectedKind = detectMessageKind(currentText, resolvedMode);

              setMessages((prev) =>
                prev.map((m) =>
                  m.id === assistantId
                    ? {
                        ...m,
                        text: currentText,
                        mode: resolvedMode,
                        kind: detectedKind,
                      }
                    : m
                )
              );
            } else if (eventData.type === "done") {
              if (eventData.mode) {
                resolvedMode = eventData.mode;
                setCurrentMode(eventData.mode);
              }
            } else if (eventData.type === "error") {
              throw new Error(
                eventData.error || "Something went wrong generating your story."
              );
            }
          }
        }

        const finalText = cleanVoiceText(accumulated);
        const finalKind = detectMessageKind(finalText, resolvedMode);

        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantId
              ? {
                  ...m,
                  text: finalText || "Let us try that again—pick any mode or say Menu.",
                  mode: resolvedMode,
                  kind: finalKind,
                  isStreaming: false,
                }
              : m
          )
        );

        // Automatically dictate new story replies when Auto-Dictate is enabled
        if (autoDictateRef.current && finalText) {
          void speakRef.current(assistantId, finalText);
        }
      } catch (err) {
        if (controller.signal.aborted) return;
        const message =
          err instanceof Error
            ? err.message
            : "Something went wrong generating your story.";

        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantId
              ? {
                  ...m,
                  text: message,
                  kind: "error",
                  isStreaming: false,
                }
              : m
          )
        );
      } finally {
        activeStreamAbortRef.current = null;
        setIsStreaming(false);
      }
    },
    [inputValue, isStreaming, currentMode, messages, narrator]
  );

  const handleOpenChatbot = useCallback(() => {
    setChatView((prev) => (prev === "closed" ? "panel" : prev));
  }, []);

  const handleNewStory = useCallback(() => {
    if (activeStreamAbortRef.current) {
      activeStreamAbortRef.current.abort();
      activeStreamAbortRef.current = null;
    }
    narrator.stop();
    voiceInput.cancelRecording();
    setIsStreaming(false);
    setSessionId(createId());
    setCurrentMode("menu");
    setMessages([createWelcomeMessage()]);
    setInputValue("");
    setChatView((prev) => (prev === "closed" ? "panel" : prev));
  }, [narrator, voiceInput]);

  const handleLoadSession = useCallback(
    (id: string) => {
      const target = sessions.find((s) => s.id === id);
      if (!target) return;
      if (activeStreamAbortRef.current) {
        activeStreamAbortRef.current.abort();
      }
      narrator.stop();
      setIsStreaming(false);
      setSessionId(target.id);
      setMessages(target.messages);
      setCurrentMode(target.mode);
      setChatView((prev) => (prev === "closed" ? "panel" : prev));
    },
    [sessions, narrator]
  );

  const handleDeleteSession = useCallback(
    (id: string) => {
      setSessions((prev) => {
        const next = prev.filter((s) => s.id !== id);
        try {
          localStorage.setItem(STORAGE_SESSIONS_KEY, JSON.stringify(next));
        } catch {
          // ignore
        }
        return next;
      });
      if (id === sessionId) {
        handleNewStory();
      }
    },
    [sessionId, handleNewStory]
  );

  const handleStartVoice = useCallback(async () => {
    narrator.stop();
    await voiceInput.startRecording();
  }, [narrator, voiceInput]);

  const handleStopAndSendVoice = useCallback(async () => {
    const transcript = await voiceInput.stopRecording();
    if (transcript) {
      void sendMessage(transcript);
    }
  }, [voiceInput, sendMessage]);

  const handleStopAndInsertVoice = useCallback(async () => {
    const transcript = await voiceInput.stopRecording();
    if (transcript) {
      setInputValue((prev) => (prev ? `${prev} ${transcript}` : transcript));
    }
  }, [voiceInput]);

  const handleFrontModeSelect = useCallback(
    (_mode: StoryMode, command: string) => {
      setChatView("panel");
      void sendMessage(command);
    },
    [sendMessage]
  );

  const navItems: Array<{ label: string; command: string; mode: StoryMode }> = [
    { label: "Menu", command: "Menu", mode: "menu" },
    { label: "Tell a Story", command: "Tell me a story", mode: "tell" },
    {
      label: "Interactive",
      command: "Be a part of the story",
      mode: "interactive",
    },
    { label: "Create Yours", command: "Create your own story", mode: "create" },
  ];

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-[#FAF9F7] text-[#111214] dark:bg-[#111214] dark:text-[#F4F4F5]">
      {/* Strictly 3-Zone Top Bar Contract */}
      <header className="flex h-16 shrink-0 items-center justify-between gap-8 border-b border-zinc-200/80 bg-[#FAF9F7] px-5 sm:px-7 dark:border-zinc-800/80 dark:bg-[#111214]">
        {/* Zone 1: Single-line brand wordmark */}
        <button
          type="button"
          onClick={() => setChatView("closed")}
          className="font-serif text-xl font-semibold tracking-tight text-[#111214] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-600 dark:text-white"
        >
          StorySphere
        </button>

        {/* Zone 2: 4 concise single-line text nav links */}
        <nav
          aria-label="Story modes"
          className="hidden items-center gap-7 text-sm font-medium md:flex"
        >
          {navItems.map((item) => {
            const active = chatView !== "closed" && currentMode === item.mode;
            return (
              <button
                key={item.label}
                type="button"
                disabled={isStreaming}
                onClick={() => {
                  if (chatView === "closed" && item.command === "Menu") {
                    handleOpenChatbot();
                  } else {
                    void sendMessage(item.command);
                  }
                }}
                className={`relative py-1 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-600 disabled:opacity-50 ${
                  active
                    ? "text-[#111214] underline decoration-blue-600 decoration-2 underline-offset-8 dark:text-white dark:decoration-blue-400"
                    : "text-zinc-600 hover:text-[#111214] hover:underline hover:decoration-zinc-300 hover:underline-offset-8 dark:text-zinc-400 dark:hover:text-zinc-100"
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: 1 primary action */}
        <div className="shrink-0">
          <button
            type="button"
            onClick={chatView === "closed" ? handleOpenChatbot : handleNewStory}
            className="inline-flex h-10 items-center justify-center rounded-lg bg-[#111214] px-4 text-xs font-semibold text-white transition-colors hover:bg-zinc-800 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:bg-white dark:text-[#111214] dark:hover:bg-zinc-200"
          >
            {chatView === "closed" ? "Open Chat" : "New Story"}
          </button>
        </div>
      </header>

      {/* Main Content Area: Front Screen OR Full Expanded Studio */}
      {chatView === "full" ? (
        <div className="flex min-h-0 flex-1 overflow-hidden">
          <StudioSidebar
            currentMode={currentMode}
            autoDictate={narrator.autoDictate}
            onToggleAutoDictate={narrator.setAutoDictate}
            voiceId={narrator.voiceId}
            onSelectVoice={narrator.setVoiceId}
            speed={narrator.speed}
            onSelectSpeed={narrator.setSpeed}
            isDark={isDark}
            onToggleTheme={setIsDark}
            sessions={sessions}
            activeSessionId={sessionId}
            onLoadSession={handleLoadSession}
            onDeleteSession={handleDeleteSession}
            mobileOpen={mobileSidebarOpen}
            onCloseMobile={() => setMobileSidebarOpen(false)}
          />

          <main className="flex min-w-0 flex-1 flex-col overflow-hidden">
            {/* Compact Full-Studio Utility Strip */}
            <div className="flex items-center justify-between border-b border-zinc-200/70 bg-[#F5F4F1]/80 px-4 py-2 dark:border-zinc-800/70 dark:bg-[#14161A]/80">
              <div className="flex items-center gap-2 text-xs text-zinc-600 dark:text-zinc-400">
                <span className="font-medium text-[#111214] dark:text-zinc-200">
                  {modeDisplayLabel(currentMode)}
                </span>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  disabled={isStreaming}
                  onClick={() => void sendMessage("Menu")}
                  className="font-medium text-blue-600 hover:underline dark:text-blue-400"
                >
                  Menu
                </button>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setMobileSidebarOpen(true)}
                  className="inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium text-zinc-700 hover:bg-zinc-200/60 whitespace-nowrap shrink-0 lg:hidden dark:text-zinc-300 dark:hover:bg-zinc-800"
                >
                  <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                  Voice &amp; Archive
                </button>
                <button
                  type="button"
                  onClick={() => setChatView("panel")}
                  className="inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-200/60 whitespace-nowrap shrink-0 dark:text-zinc-300 dark:hover:bg-zinc-800"
                >
                  <Minimize2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Dock Chat
                </button>
              </div>
            </div>

            <NarratorBar
              status={narrator.status}
              excerpt={narrator.activeExcerpt}
              voiceId={narrator.voiceId}
              speed={narrator.speed}
              notice={narrator.notice}
              onPause={narrator.pause}
              onResume={narrator.resume}
              onStop={narrator.stop}
              onDismissNotice={narrator.clearNotice}
            />

            <div className="flex-1 overflow-y-auto px-4 py-6 sm:px-8 sm:py-8">
              <div className="mx-auto flex max-w-3xl flex-col gap-7">
                {messages.map((msg, idx) => (
                  <MessageItem
                    key={msg.id}
                    message={msg}
                    isLatest={idx === messages.length - 1}
                    isBusy={isStreaming}
                    narratorStatus={narrator.status}
                    activeNarratingId={narrator.activeMessageId}
                    onDictate={(id, text) => void narrator.speak(id, text)}
                    onStopDictate={narrator.stop}
                    onQuickSend={(prompt) => void sendMessage(prompt)}
                  />
                ))}
                <div ref={messagesEndRef} />
              </div>
            </div>

            <VoiceComposer
              value={inputValue}
              onChange={setInputValue}
              onSend={(override) => void sendMessage(override)}
              disabled={isStreaming}
              currentMode={currentMode}
              voiceStatus={voiceInput.status}
              liveTranscript={voiceInput.liveTranscript}
              durationSec={voiceInput.durationSec}
              levels={voiceInput.levels}
              voiceError={voiceInput.error}
              onStartVoice={() => void handleStartVoice()}
              onStopAndSendVoice={() => void handleStopAndSendVoice()}
              onStopAndInsertVoice={() => void handleStopAndInsertVoice()}
              onCancelVoice={voiceInput.cancelRecording}
              onDismissVoiceError={voiceInput.clearError}
            />
          </main>
        </div>
      ) : (
        /* Front Screen with Consistent Signature Story Visual */
        <FrontScreen
          isDark={isDark}
          onToggleTheme={setIsDark}
          onSelectMode={handleFrontModeSelect}
          onOpenChat={handleOpenChatbot}
          recentSession={sessions[0]}
          onResumeSession={handleLoadSession}
        />
      )}

      {/* Small Floating Bottom-Right Chatbot Launcher Icon (when chat is closed) */}
      {chatView === "closed" && (
        <button
          type="button"
          onClick={handleOpenChatbot}
          aria-label="Open StorySphere chatbot"
          title="Open StorySphere chatbot"
          className="group fixed right-5 bottom-5 z-40 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#111214] text-white shadow-lg shadow-black/20 transition-transform duration-150 hover:scale-[1.04] hover:bg-blue-600 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-600 sm:right-6 sm:bottom-6 dark:bg-blue-600 dark:hover:bg-blue-500"
        >
          <MessageSquareText className="h-6 w-6" aria-hidden="true" />
        </button>
      )}

      {/* Floating Docked StorySphere Chatbot Panel (opens when clicking the bottom chatbot icon) */}
      {chatView === "panel" && (
        <section
          aria-label="StorySphere chatbot"
          className="fixed right-3 bottom-3 z-50 flex h-[min(740px,calc(100dvh-5.25rem))] w-[min(520px,calc(100vw-1.5rem))] flex-col overflow-hidden rounded-2xl border border-zinc-200/90 bg-[#FAF9F7] shadow-2xl shadow-black/20 sm:right-6 sm:bottom-6 dark:border-zinc-800 dark:bg-[#111214] dark:shadow-black/50"
        >
          {/* Panel Header */}
          <div className="flex shrink-0 items-center justify-between gap-3 border-b border-zinc-200/80 bg-white px-4 py-3 dark:border-zinc-800 dark:bg-[#16181D]">
            <div className="min-w-0">
              <div className="font-serif text-base font-semibold text-[#111214] dark:text-white">
                StorySphere
              </div>
              <div className="flex items-center gap-1.5 text-xs text-zinc-500 dark:text-zinc-400">
                <span>{modeDisplayLabel(currentMode)}</span>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  disabled={isStreaming}
                  onClick={() => void sendMessage("Menu")}
                  className="font-medium text-blue-600 hover:underline dark:text-blue-400"
                >
                  Menu
                </button>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-1">
              {/* Compact Voice Selector */}
              <select
                aria-label="Narrator voice"
                value={narrator.voiceId}
                onChange={(e) =>
                  narrator.setVoiceId(e.target.value as VoiceEngineId)
                }
                className="h-8 rounded-lg border border-zinc-200 bg-[#FAF9F7] px-2 text-xs font-medium text-[#111214] focus:border-blue-600 focus:outline-none dark:border-zinc-700 dark:bg-[#111214] dark:text-zinc-200"
              >
                {NARRATOR_VOICES.map((voice) => (
                  <option key={voice.id} value={voice.id}>
                    {voice.label}
                  </option>
                ))}
              </select>

              {/* Quick Auto-Dictate Toggle */}
              <button
                type="button"
                onClick={() => narrator.setAutoDictate(!narrator.autoDictate)}
                aria-pressed={narrator.autoDictate}
                title={
                  narrator.autoDictate
                    ? "Auto-dictate is on"
                    : "Turn on auto-dictate"
                }
                className={`flex h-8 w-8 items-center justify-center rounded-lg border transition-colors focus-visible:outline-2 focus-visible:outline-blue-600 ${
                  narrator.autoDictate
                    ? "border-blue-600/40 bg-blue-600/10 text-blue-700 dark:border-blue-500/50 dark:bg-blue-500/20 dark:text-blue-300"
                    : "border-zinc-200 text-zinc-500 hover:bg-zinc-100 hover:text-[#111214] dark:border-zinc-700 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
                }`}
              >
                {narrator.autoDictate ? (
                  <Volume2 className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <VolumeX className="h-4 w-4" aria-hidden="true" />
                )}
              </button>

              {/* Expand to Full Studio */}
              <button
                type="button"
                onClick={() => setChatView("full")}
                aria-label="Expand to full studio"
                title="Expand to full studio"
                className="flex h-8 w-8 items-center justify-center rounded-lg text-zinc-500 transition-colors hover:bg-zinc-100 hover:text-[#111214] focus-visible:outline-2 focus-visible:outline-blue-600 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
              >
                <Maximize2 className="h-4 w-4" aria-hidden="true" />
              </button>

              {/* Minimize back to small bottom icon */}
              <button
                type="button"
                onClick={() => setChatView("closed")}
                aria-label="Minimize chatbot"
                title="Minimize chatbot"
                className="flex h-8 w-8 items-center justify-center rounded-lg text-zinc-500 transition-colors hover:bg-zinc-100 hover:text-[#111214] focus-visible:outline-2 focus-visible:outline-blue-600 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Active Dictation Strip inside panel */}
          <NarratorBar
            status={narrator.status}
            excerpt={narrator.activeExcerpt}
            voiceId={narrator.voiceId}
            speed={narrator.speed}
            notice={narrator.notice}
            onPause={narrator.pause}
            onResume={narrator.resume}
            onStop={narrator.stop}
            onDismissNotice={narrator.clearNotice}
          />

          {/* Scrollable Messages inside Floating Panel */}
          <div className="flex-1 overflow-y-auto px-4 py-5">
            <div className="flex flex-col gap-6">
              {messages.map((msg, idx) => (
                <MessageItem
                  key={msg.id}
                  message={msg}
                  isLatest={idx === messages.length - 1}
                  isBusy={isStreaming}
                  compact
                  narratorStatus={narrator.status}
                  activeNarratingId={narrator.activeMessageId}
                  onDictate={(id, text) => void narrator.speak(id, text)}
                  onStopDictate={narrator.stop}
                  onQuickSend={(prompt) => void sendMessage(prompt)}
                />
              ))}
              <div ref={messagesEndRef} />
            </div>
          </div>

          {/* Voice + Text Composer inside Floating Panel */}
          <VoiceComposer
            value={inputValue}
            onChange={setInputValue}
            onSend={(override) => void sendMessage(override)}
            disabled={isStreaming}
            currentMode={currentMode}
            voiceStatus={voiceInput.status}
            liveTranscript={voiceInput.liveTranscript}
            durationSec={voiceInput.durationSec}
            levels={voiceInput.levels}
            voiceError={voiceInput.error}
            onStartVoice={() => void handleStartVoice()}
            onStopAndSendVoice={() => void handleStopAndSendVoice()}
            onStopAndInsertVoice={() => void handleStopAndInsertVoice()}
            onCancelVoice={voiceInput.cancelRecording}
            onDismissVoiceError={voiceInput.clearError}
          />
        </section>
      )}
    </div>
  );
}

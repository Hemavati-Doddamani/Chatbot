import "dotenv/config";
import express from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI, ThinkingLevel } from "@google/genai";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === "production";

function getAiClient(apiVersion?: string): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not configured.");
  }
  return new GoogleGenAI({
    apiKey,
    ...(apiVersion ? { apiVersion } : {}),
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

const GENRE_LIST = [
  "Fantasy",
  "Mystery",
  "Romance",
  "Sci-Fi",
  "Horror",
  "Adventure",
  "Thriller",
  "Historical Fiction",
  "Comedy",
  "Fairy Tale",
  "Mythology",
  "Superhero",
  "Cyberpunk",
  "Slice of Life",
  "Fable",
] as const;

const MENU_REPLY = `Welcome to StorySphere, where every voice sparks a new world. Choose how you would like our story to begin:

1. Tell me a story
2. Be a part of the story
3. Create your own story

Pick a mode by clicking, typing, or tapping the microphone to speak your choice.`;

const GENRE_PROMPT_REPLY = `Wonderful! Let us dive into a tale. Here are 15 genres to choose from:

1. Fantasy | 2. Mystery | 3. Romance | 4. Sci-Fi | 5. Horror | 6. Adventure | 7. Thriller | 8. Historical Fiction | 9. Comedy | 10. Fairy Tale | 11. Mythology | 12. Superhero | 13. Cyberpunk | 14. Slice of Life | 15. Fable

Pick any number or genre name, and I will tell you a complete, vivid story right away.`;

const CREATE_PROMPT_REPLY = `Your imagination is in charge! Tell me any random prompt, characters, setting, or wild idea—speak it into your microphone or type it below—and I will weave it into a vivid story right away.`;

const STORYSPHERE_SYSTEM_INSTRUCTION = `You are "StorySphere", a warm, imaginative, and expressive storytelling chatbot.
Keep responses fast, engaging, and vivid.

Whenever a conversation starts or the user says "Menu", welcome them and present these exact 3 modes:
1. Tell me a story
2. Be a part of the story
3. Create your own story

Follow these rules strictly based on the mode the user picks:

MODE 1: "Tell me a story"
- Immediately list these 15 numbered genres and ask the user to pick one:
  1. Fantasy | 2. Mystery | 3. Romance | 4. Sci-Fi | 5. Horror | 6. Adventure | 7. Thriller | 8. Historical Fiction | 9. Comedy | 10. Fairy Tale | 11. Mythology | 12. Superhero | 13. Cyberpunk | 14. Slice of Life | 15. Fable
- Once they pick a genre (by name or number 1 to 15), immediately write an immersive, complete short story (around 300 to 420 words, 4 to 6 crisp paragraphs) in that genre with a vivid opening, compelling heart, and satisfying ending. Do not add meta commentary before or after the story except a brief optional closing line inviting another genre or Menu.

MODE 2: "Be a part of the story"
- Start an interactive second-person ("You...") adventure immediately—never ask what setting they want first unless they explicitly request one.
- Write one short, suspenseful, richly atmospheric scene (strictly 2 to 3 paragraphs).
- Always end your turn on a new paragraph asking the exact question:
  What will you do in this case?
- Immediately underneath that question, provide 3 distinct action choices formatted cleanly on separate lines as:
  A. [Choice A]
  B. [Choice B]
  C. [Choice C]
- Wait for the user's choice (A, B, C, or their own custom spoken/typed action), then continue the story based directly on what they chose in 2 to 3 vivid paragraphs, ending again with "What will you do in this case?" and 3 new choices (A, B, C).

MODE 3: "Create your own story"
- Ask the user to share any random prompt, characters, setting, or wild idea.
- Enthusiastically accept whatever prompt they give you and immediately turn it into a cohesive, entertaining, complete story (around 300 to 420 words, 4 to 6 clean paragraphs).

CRITICAL FORMATTING RULE FOR VOICE DICTATION:
- Write ALL story text in clean, natural prose paragraphs.
- NEVER use markdown formatting: no asterisks (* or **), no hashes (#), no underscores (_), no backticks, no bullet symbols, and no bracketed stage directions like [sighs] or (whispers).
- Keep punctuation natural and rhythmic so text-to-speech readers can dictate every sentence smoothly and expressively.`;

interface IncomingHistoryItem {
  role: "user" | "model";
  text: string;
}

type StoryMode = "menu" | "tell" | "interactive" | "create";

function normalizeText(value: string): string {
  return value.trim().toLowerCase().replace(/[.!?]+$/g, "").trim();
}

function resolveGenreFromInput(input: string): string | null {
  const norm = normalizeText(input);
  const numMatch = norm.match(/^(?:genre\s*)?(\d{1,2})$/);
  if (numMatch) {
    const idx = parseInt(numMatch[1], 10) - 1;
    if (idx >= 0 && idx < GENRE_LIST.length) {
      return GENRE_LIST[idx];
    }
  }
  for (const genre of GENRE_LIST) {
    if (norm === genre.toLowerCase()) {
      return genre;
    }
  }
  return null;
}

function getFastPathResponse(
  message: string,
  mode: StoryMode
): { text: string; nextMode: StoryMode } | null {
  const norm = normalizeText(message);

  if (
    norm === "menu" ||
    norm === "main menu" ||
    norm === "show menu" ||
    norm === "go back to menu" ||
    norm === "back to menu"
  ) {
    return { text: MENU_REPLY, nextMode: "menu" };
  }

  if (
    norm === "tell me a story" ||
    norm === "mode 1" ||
    (mode === "menu" && (norm === "1" || norm === "one"))
  ) {
    return { text: GENRE_PROMPT_REPLY, nextMode: "tell" };
  }

  if (
    norm === "create your own story" ||
    norm === "mode 3" ||
    (mode === "menu" && (norm === "3" || norm === "three"))
  ) {
    return { text: CREATE_PROMPT_REPLY, nextMode: "create" };
  }

  return null;
}

function buildModeGuidance(message: string, mode: StoryMode): {
  augmentedMessage: string;
  nextMode: StoryMode;
} {
  const norm = normalizeText(message);

  if (
    norm === "be a part of the story" ||
    norm === "mode 2" ||
    (mode === "menu" && (norm === "2" || norm === "two"))
  ) {
    return {
      augmentedMessage:
        "I choose Mode 2: Be a part of the story. Begin a fresh, suspenseful second-person interactive adventure right now in 2 to 3 vivid paragraphs, ending with 'What will you do in this case?' and 3 distinct choices (A., B., C.).",
      nextMode: "interactive",
    };
  }

  if (mode === "tell") {
    const matchedGenre = resolveGenreFromInput(message);
    if (matchedGenre) {
      return {
        augmentedMessage: `I pick genre: ${matchedGenre}. Immediately write a complete, immersive, vivid short story in the ${matchedGenre} genre using clean prose paragraphs ready for voice dictation.`,
        nextMode: "tell",
      };
    }
  }

  if (mode === "interactive") {
    return {
      augmentedMessage: `${message}\n\n[Remember Mode 2 rules: continue directly from my choice in 2 to 3 vivid second-person paragraphs, clean prose with no markdown symbols, ending with "What will you do in this case?" and choices A., B., C.]`,
      nextMode: "interactive",
    };
  }

  if (mode === "create") {
    return {
      augmentedMessage: `${message}\n\n[Remember Mode 3 rules: enthusiastically embrace my idea and immediately turn it into a cohesive, vivid, complete short story in clean voice-ready prose paragraphs with no markdown symbols.]`,
      nextMode: "create",
    };
  }

  return { augmentedMessage: message, nextMode: mode };
}

function sanitizeVoiceProse(text: string): string {
  return text
    .replace(/\*\*/g, "")
    .replace(/(^|\s)\*([^*\n]+)\*/g, "$1$2")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/`+/g, "");
}

function formatErrorMessage(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes("GEMINI_API_KEY")) {
    return {
      status: 500,
      message: "API key is missing. Please verify your Gemini API key in Settings > Secrets.",
    };
  }
  if (raw.includes("PERMISSION_DENIED") || raw.includes("API_KEY_INVALID") || raw.includes("403")) {
    return {
      status: 403,
      message: "API key could not be verified. Please check your Gemini API key in Settings > Secrets.",
    };
  }
  if (raw.includes("RESOURCE_EXHAUSTED") || raw.includes("429")) {
    return {
      status: 429,
      message: "StorySphere is experiencing high demand right now. Please try again in a moment.",
    };
  }
  if (raw.includes("UNAVAILABLE") || raw.includes("503") || raw.includes("high demand")) {
    return {
      status: 503,
      message: "The storytelling engine is briefly busy. Please try sending your prompt again.",
    };
  }
  return {
    status: 500,
    message: "Unable to complete the story request right now. Please try again.",
  };
}

function isTransientError(err: unknown): boolean {
  const raw = err instanceof Error ? err.message : String(err);
  return (
    raw.includes("503") ||
    raw.includes("UNAVAILABLE") ||
    raw.includes("high demand") ||
    raw.includes("500") ||
    raw.includes("INTERNAL")
  );
}

async function createServer() {
  const app = express();

  app.use(express.json({ limit: "15mb" }));

  // Health check
  app.get("/api/health", (_req, res) => {
    res.json({ ok: true });
  });

  // Streaming Story Chat Endpoint (SSE)
  app.post("/api/chat/stream", async (req, res) => {
    const {
      history = [],
      message = "",
      mode = "menu",
    } = req.body as {
      history?: IncomingHistoryItem[];
      message?: string;
      mode?: StoryMode;
    };

    const cleanMessage = typeof message === "string" ? message.trim() : "";
    if (!cleanMessage) {
      res.status(400).json({ error: "Message is required." });
      return;
    }

    res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
    res.setHeader("Cache-Control", "no-cache, no-transform");
    res.setHeader("Connection", "keep-alive");
    res.flushHeaders();

    const sendEvent = (payload: Record<string, unknown>) => {
      res.write(`data: ${JSON.stringify(payload)}\n\n`);
    };

    try {
      // Ultra-fast deterministic path for Menu, Mode 1 genre list, and Mode 3 prompt invitation
      const fastPath = getFastPathResponse(cleanMessage, mode);
      if (fastPath) {
        sendEvent({ type: "meta", mode: fastPath.nextMode });
        sendEvent({ type: "chunk", text: fastPath.text });
        sendEvent({ type: "done", mode: fastPath.nextMode });
        res.end();
        return;
      }

      const ai = getAiClient();
      const { augmentedMessage, nextMode } = buildModeGuidance(cleanMessage, mode);

      sendEvent({ type: "meta", mode: nextMode });

      // Keep last 12 turns for snappy, focused context
      const recentHistory = Array.isArray(history)
        ? history
            .filter(
              (item) =>
                item &&
                (item.role === "user" || item.role === "model") &&
                typeof item.text === "string" &&
                item.text.trim().length > 0
            )
            .slice(-12)
        : [];

      const contents = [
        ...recentHistory.map((item) => ({
          role: item.role,
          parts: [{ text: item.text }],
        })),
        {
          role: "user" as const,
          parts: [{ text: augmentedMessage }],
        },
      ];

      const modelAttempts: Array<{
        model: string;
        thinkingLevel: ThinkingLevel;
      }> = [
        { model: "gemini-4-hydrogen", thinkingLevel: ThinkingLevel.LOW },
        { model: "gemini-3.1-flash-lite", thinkingLevel: ThinkingLevel.MINIMAL },
      ];

      let lastErr: unknown = null;
      let streamedAnyChunk = false;

      for (const attempt of modelAttempts) {
        try {
          const responseStream = await ai.models.generateContentStream({
            model: attempt.model,
            contents,
            config: {
              systemInstruction: STORYSPHERE_SYSTEM_INSTRUCTION,
              thinkingConfig: {
                thinkingLevel: attempt.thinkingLevel,
              },
            },
          });

          for await (const chunk of responseStream) {
            const chunkText = chunk.text;
            if (chunkText) {
              streamedAnyChunk = true;
              sendEvent({ type: "chunk", text: sanitizeVoiceProse(chunkText) });
            }
          }

          lastErr = null;
          break;
        } catch (err) {
          lastErr = err;
          if (streamedAnyChunk || !isTransientError(err)) {
            throw err;
          }
          await new Promise((r) => setTimeout(r, 350));
        }
      }

      if (lastErr) {
        throw lastErr;
      }

      sendEvent({ type: "done", mode: nextMode });
      res.end();
    } catch (err) {
      const formatted = formatErrorMessage(err);
      sendEvent({ type: "error", error: formatted.message });
      res.end();
    }
  });

  // Streaming Story Dictation (TTS) Endpoint using gemini-3.8-flash-lite-tts
  app.post("/api/tts/stream", async (req, res) => {
    const {
      text = "",
      voiceName = "Kore",
    } = req.body as {
      text?: string;
      voiceName?: string;
    };

    const cleanText = sanitizeVoiceProse(typeof text === "string" ? text.trim() : "");
    if (!cleanText) {
      res.status(400).json({ error: "Text is required for story dictation." });
      return;
    }

    const allowedVoices = new Set(["Kore", "Puck", "Charon", "Fenrir", "Zephyr"]);
    const selectedVoice = allowedVoices.has(voiceName) ? voiceName : "Kore";

    res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
    res.setHeader("Cache-Control", "no-cache, no-transform");
    res.setHeader("Connection", "keep-alive");
    res.flushHeaders();

    const sendEvent = (payload: Record<string, unknown>) => {
      res.write(`data: ${JSON.stringify(payload)}\n\n`);
    };

    try {
      const ai = getAiClient("v1beta");
      const inputText = cleanText.slice(0, 4500);
      let sentAnyAudio = false;
      let streamErr: unknown = null;

      try {
        const responseStream = await ai.models.generateContentStream({
          model: "gemini-3.8-flash-lite-tts",
          contents: [
            {
              role: "user",
              parts: [{ text: inputText }],
            },
          ],
          config: {
            responseModalities: ["AUDIO"],
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: { voiceName: selectedVoice },
              },
            },
          },
        });

        for await (const chunk of responseStream) {
          const audioData =
            chunk.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
          if (audioData) {
            sentAnyAudio = true;
            sendEvent({ type: "audio", data: audioData });
          }
        }
      } catch (err) {
        streamErr = err;
      }

      if (!sentAnyAudio) {
        // Fallback to unary WAV generation on gemini-3.8-flash-lite-tts
        const unaryResponse = await ai.models.generateContent({
          model: "gemini-3.8-flash-lite-tts",
          contents: [
            {
              role: "user",
              parts: [
                {
                  text: inputText,
                  speechMetadata: {
                    style:
                      "Warm, expressive, vivid literary storyteller with natural pacing",
                  },
                },
              ],
            },
          ],
          config: {
            responseModalities: ["AUDIO"],
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: { voiceName: selectedVoice },
              },
            },
          },
        });

        const wavData =
          unaryResponse.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
        if (wavData) {
          sentAnyAudio = true;
          sendEvent({ type: "wav", data: wavData });
        } else if (streamErr) {
          throw streamErr;
        }
      }

      if (!sentAnyAudio) {
        sendEvent({
          type: "error",
          error: "No audio was returned from the narrator model.",
        });
      } else {
        sendEvent({ type: "done" });
      }
      res.end();
    } catch (err) {
      const rawMsg = err instanceof Error ? err.message : String(err);
      console.error("TTS stream error:", rawMsg);
      const formatted = formatErrorMessage(err);
      sendEvent({ type: "error", error: formatted.message });
      res.end();
    }
  });

  // Audio Transcription Endpoint using gemini-3.5-transcribe
  app.post("/api/transcribe", async (req, res) => {
    const { audioBase64 = "", mimeType = "audio/webm" } = req.body as {
      audioBase64?: string;
      mimeType?: string;
    };

    if (!audioBase64 || typeof audioBase64 !== "string") {
      res.status(400).json({ error: "Audio payload is required." });
      return;
    }

    try {
      const ai = getAiClient();
      const cleanMime =
        typeof mimeType === "string" && mimeType.startsWith("audio/")
          ? mimeType.split(";")[0]
          : "audio/webm";

      const response = await ai.models.generateContent({
        model: "gemini-3.5-transcribe",
        contents: {
          parts: [
            {
              inlineData: {
                mimeType: cleanMime,
                data: audioBase64,
              },
            },
            {
              text: "Transcribe this spoken storytelling prompt accurately into clean plain text without commentary or markdown.",
            },
          ],
        },
      });

      res.json({ text: (response.text ?? "").trim() });
    } catch (err) {
      const formatted = formatErrorMessage(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, "dist");
    app.use(express.static(distDir));
    app.get("/{*splat}", (_req, res) => {
      const indexFile = path.join(distDir, "index.html");
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send("Not found");
      }
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`StorySphere server listening on http://0.0.0.0:${PORT}`);
  });
}

createServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});

import { GENRES, StoryChoice, StoryMode } from "../types/story";

export function cleanVoiceText(raw: string): string {
  return raw
    .replace(/\*\*/g, "")
    .replace(/(^|\s)\*([^*\n]+)\*/g, "$1$2")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/`+/g, "")
    .trim();
}

export interface ParsedInteractiveScene {
  storyParagraphs: string[];
  questionLine: string | null;
  choices: StoryChoice[];
}

export function parseInteractiveScene(rawText: string): ParsedInteractiveScene {
  const cleaned = cleanVoiceText(rawText);
  const lines = cleaned.split(/\r?\n/);

  const choices: StoryChoice[] = [];
  const bodyLines: string[] = [];
  let questionLine: string | null = null;

  const choiceRegex = /^(?:[1-3]\.\s*)?([ABC])[\.\)\:\-]\s+(.+)$/i;

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) {
      bodyLines.push("");
      continue;
    }

    const match = trimmed.match(choiceRegex);
    if (match) {
      const letter = match[1].toUpperCase() as "A" | "B" | "C";
      if (!choices.some((c) => c.letter === letter)) {
        choices.push({ letter, text: match[2].trim() });
        continue;
      }
    }

    if (/what will you do in this case\??/i.test(trimmed)) {
      questionLine = trimmed;
      continue;
    }

    bodyLines.push(trimmed);
  }

  const storyParagraphs = bodyLines
    .join("\n")
    .split(/\n{2,}/)
    .map((p) => p.replace(/\n/g, " ").trim())
    .filter(Boolean);

  return {
    storyParagraphs,
    questionLine,
    choices: choices.length >= 2 ? choices : [],
  };
}

export function splitCleanParagraphs(rawText: string): string[] {
  return cleanVoiceText(rawText)
    .split(/\n{2,}/)
    .map((p) => p.replace(/\n/g, " ").trim())
    .filter(Boolean);
}

export function detectMessageKind(
  text: string,
  mode: StoryMode
): "menu" | "genre_picker" | "create_prompt" | "story" | "interactive_scene" {
  const lower = text.toLowerCase();

  if (
    lower.includes("1. tell me a story") &&
    lower.includes("2. be a part of the story") &&
    lower.includes("3. create your own story")
  ) {
    return "menu";
  }

  if (
    lower.includes("1. fantasy") &&
    lower.includes("15. fable")
  ) {
    return "genre_picker";
  }

  if (
    mode === "create" &&
    text.length < 320 &&
    (lower.includes("prompt") || lower.includes("wild idea") || lower.includes("imagination"))
  ) {
    return "create_prompt";
  }

  if (mode === "interactive") {
    const parsed = parseInteractiveScene(text);
    if (parsed.choices.length >= 2 || parsed.questionLine) {
      return "interactive_scene";
    }
  }

  return "story";
}

export function detectGenreFromUserMessage(input: string): string | undefined {
  const normalized = input.trim().toLowerCase().replace(/[.!?]+$/g, "");
  const numMatch = normalized.match(/^(?:genre\s*)?(\d{1,2})$/);
  if (numMatch) {
    const idx = parseInt(numMatch[1], 10) - 1;
    if (idx >= 0 && idx < GENRES.length) {
      return GENRES[idx].name;
    }
  }
  const found = GENRES.find(
    (g) =>
      normalized === g.name.toLowerCase() ||
      normalized.includes(g.name.toLowerCase())
  );
  return found?.name;
}

export function modeDisplayLabel(mode: StoryMode): string {
  switch (mode) {
    case "tell":
      return "Genre Story";
    case "interactive":
      return "Interactive Adventure";
    case "create":
      return "Custom Story";
    default:
      return "Menu";
  }
}
